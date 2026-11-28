// Navegação do Fred. O servidor não conhece os colisores (só o cliente tem a física), então o Fred
// anda por uma rede de caminhos já conferida contra os obstáculos: um anel dentro da praça (entre
// os bancos e a borda do piso) e "raios" que saem dele até o destino (a beira da fonte, a frente
// de uma barraca, um ponto no campo). Todo trajeto é: voltar do raio ao anel, andar pelo anel e
// seguir o raio do destino. Cada raio é conferido contra os obstáculos antes de ser usado.
import { FOUNTAIN_RADIUS, KART_TRACK_WIDTH, PLAYER_RADIUS, SQUARE_RADIUS, WORLD_HALF } from "@jogo/shared/constants";
import { insideTrack, nearestOnPath, type KartPath } from "@jogo/shared/kart";
import { forwardFromYaw } from "@jogo/shared/math";
import type { ClearArea, SquareData, TreeData } from "@jogo/shared/protocol";

export interface Point {
  x: number;
  z: number;
}

/** Uma barraca da praça: o centro do balcão, para onde ele olha (lado dos clientes) e a área dela. */
export interface StallInfo {
  counter: Point;
  rotationY: number;
  area: ClearArea;
}

/** Destino: a ponta de um raio que sai do ponto `ring` do anel; o Fred termina olhando para `face`. */
export interface Spoke {
  ring: number;
  end: Point;
  face: Point;
}

/** Pontos do anel e seu raio (m, a partir do centro da praça): por dentro da borda e por fora dos bancos. */
const RING_POINTS = 16;
const RING_RADIUS = SQUARE_RADIUS - 2.5;
/** Distância da borda da fonte onde ele pesca (m). */
const FISHING_GAP = 0.9;
/** Distância da frente do balcão onde ele para (m). */
const COUNTER_GAP = 1.5;
/** Raios dos obstáculos (m): fonte, bancos, placa e árvores (vezes a escala). */
const BENCH_RADIUS = 1.2;
const SIGN_RADIUS = 1;
const TREE_RADIUS = 1;
/** Pontos no campo: distância do centro da praça (m) e folga da pista (m, além da metade da largura). */
const FIELD_DISTANCE = { min: 15, max: 42 } as const;
const TRACK_MARGIN = 3;
const MAX_ATTEMPTS = 30;

const rand = (min: number, max: number) => Math.random() * (max - min) + min;

/** Distância do ponto `p` ao segmento a–b. */
function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len2 = dx * dx + dz * dz;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / len2));
  return Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z);
}

export class FredNav {
  private readonly center: Point;
  private readonly obstacles: ClearArea[];
  private readonly fishingSpokes: Spoke[];
  private readonly stallSpokes: Spoke[];

  constructor(
    square: SquareData,
    private readonly stalls: StallInfo[],
    trees: TreeData[],
    private readonly track: KartPath,
  ) {
    this.center = { x: square.position.x, z: square.position.z };
    this.obstacles = [
      { ...this.center, radius: FOUNTAIN_RADIUS + 0.3 },
      ...square.benches.map((b) => ({ x: b.position.x, z: b.position.z, radius: BENCH_RADIUS })),
      { x: square.sign.position.x, z: square.sign.position.z, radius: SIGN_RADIUS },
      ...stalls.map((s) => s.area),
      ...trees.map((t) => ({ x: t.position.x, z: t.position.z, radius: TREE_RADIUS * t.scale })),
    ];
    this.fishingSpokes = this.buildFishingSpokes();
    this.stallSpokes = stalls.flatMap((s) => this.buildStallSpoke(s) ?? []);
  }

  get ringCount(): number {
    return RING_POINTS;
  }

  ringPoint(i: number): Point {
    const angle = (i / RING_POINTS) * Math.PI * 2;
    return { x: this.center.x + Math.sin(angle) * RING_RADIUS, z: this.center.z + Math.cos(angle) * RING_RADIUS };
  }

  /** Pontos do anel de `from` até `to`, pelo lado mais curto (sem incluir `from`). */
  ringWalk(from: number, to: number): Point[] {
    const n = RING_POINTS;
    const forward = (to - from + n) % n;
    const step = forward <= n / 2 ? 1 : -1;
    const points: Point[] = [];
    for (let i = from; i !== to; ) {
      i = (i + step + n) % n;
      points.push(this.ringPoint(i));
    }
    return points;
  }

  randomFishingSpoke(): Spoke | null {
    return this.fishingSpokes[Math.floor(Math.random() * this.fishingSpokes.length)] ?? null;
  }

  randomStallSpoke(): Spoke | null {
    return this.stallSpokes[Math.floor(Math.random() * this.stallSpokes.length)] ?? null;
  }

  /** Um ponto no campo, dentro da pista e longe dela, alcançável em linha reta a partir do anel. */
  randomFieldSpoke(): Spoke | null {
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      const ring = Math.floor(Math.random() * RING_POINTS);
      const start = this.ringPoint(ring);
      const angle = (ring / RING_POINTS) * Math.PI * 2 + rand(-0.35, 0.35);
      const dist = rand(FIELD_DISTANCE.min, FIELD_DISTANCE.max);
      const end = { x: this.center.x + Math.sin(angle) * dist, z: this.center.z + Math.cos(angle) * dist };
      if (Math.abs(end.x) > WORLD_HALF - 5 || Math.abs(end.z) > WORLD_HALF - 5) continue;
      if (!insideTrack(this.track, end)) continue;
      if (nearestOnPath(this.track, end).distance < KART_TRACK_WIDTH / 2 + TRACK_MARGIN) continue;
      if (!this.isClear(start, end)) continue;
      // Olha para um lado qualquer, como quem passeia.
      const look = forwardFromYaw(rand(0, Math.PI * 2));
      return { ring, end, face: { x: end.x + look.x, z: end.z + look.z } };
    }
    return null;
  }

  /** O segmento a–b passa longe de todos os obstáculos (menos `ignore`)? */
  isClear(a: Point, b: Point, ignore?: ClearArea): boolean {
    return this.obstacles.every((o) => o === ignore || distanceToSegment(o, a, b) > o.radius + PLAYER_RADIUS);
  }

  /** Raios até a beira da fonte que não passam por cima de um banco. */
  private buildFishingSpokes(): Spoke[] {
    const spokes: Spoke[] = [];
    const fountain = this.obstacles[0]!;
    for (let ring = 0; ring < RING_POINTS; ring++) {
      const start = this.ringPoint(ring);
      const angle = (ring / RING_POINTS) * Math.PI * 2;
      const r = FOUNTAIN_RADIUS + FISHING_GAP;
      const end = { x: this.center.x + Math.sin(angle) * r, z: this.center.z + Math.cos(angle) * r };
      if (this.isClear(start, end, fountain)) spokes.push({ ring, end, face: this.center });
    }
    return spokes;
  }

  /** Raio até a frente do balcão, saindo do ponto do anel mais perto dele. */
  private buildStallSpoke(stall: StallInfo): Spoke | null {
    const front = forwardFromYaw(stall.rotationY);
    const end = { x: stall.counter.x + front.x * COUNTER_GAP, z: stall.counter.z + front.z * COUNTER_GAP };
    const angle = Math.atan2(end.x - this.center.x, end.z - this.center.z);
    const ring = Math.round(((angle + Math.PI * 2) % (Math.PI * 2)) / ((Math.PI * 2) / RING_POINTS)) % RING_POINTS;
    // A última perna entra na área da própria barraca (é lá que fica o balcão).
    return this.isClear(this.ringPoint(ring), end, stall.area) ? { ring, end, face: stall.counter } : null;
  }
}
