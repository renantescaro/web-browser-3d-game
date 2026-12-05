// Quem anda pelas fazendas (moradores e bichos do curral): segue uma lista de pontos numa
// velocidade, para quando mandam (esperando ou conversando) e gira aos poucos para onde vai ou
// para quem olha.
import type { FarmActorSnapshot } from "@jogo/shared/protocol";
import { wrapAngle } from "@jogo/shared/math";

export interface Point {
  x: number;
  z: number;
}

/** Rapidez do giro (1/s). */
const TURN_RATE = 5;
/** Chegou ao ponto (m). */
const ARRIVE = 0.15;

export class Walker {
  x: number;
  z: number;
  rotationY: number;
  moving = false;
  private route: Point[] = [];
  /** Parado esperando (s); o trajeto continua depois. */
  private waitLeft = 0;
  /** Para onde olha enquanto espera. */
  private face: Point | null = null;

  constructor(
    readonly id: string,
    start: Point,
    rotationY: number,
    private readonly speed: number,
  ) {
    this.x = start.x;
    this.z = start.z;
    this.rotationY = rotationY;
  }

  /** Sem trajeto e sem espera: pronto para a próxima atividade. */
  get idle(): boolean {
    return this.route.length === 0 && this.waitLeft <= 0;
  }

  get waiting(): boolean {
    return this.waitLeft > 0;
  }

  get position(): Point {
    return { x: this.x, z: this.z };
  }

  /** Troca o trajeto (o primeiro ponto é o próximo destino). */
  setRoute(points: Point[]): void {
    this.route = [...points];
  }

  /** Para por `seconds` (olhando para `face`, se houver) e depois segue o trajeto. */
  wait(seconds: number, face: Point | null = null): void {
    this.waitLeft = Math.max(this.waitLeft, seconds);
    this.face = face;
  }

  /** Para já, mesmo no meio do caminho, olhando para `face` (ex.: alguém puxou conversa). */
  hold(seconds: number, face: Point): void {
    this.waitLeft = seconds;
    this.face = face;
  }

  update(dt: number): void {
    if (this.waitLeft > 0) {
      this.waitLeft -= dt;
      this.moving = false;
      if (this.face) this.turnTowards(this.face, dt);
      if (this.waitLeft <= 0) this.face = null;
      return;
    }
    const target = this.route[0];
    if (!target) {
      this.moving = false;
      return;
    }
    const dx = target.x - this.x;
    const dz = target.z - this.z;
    const dist = Math.hypot(dx, dz);
    if (dist < ARRIVE) {
      this.route.shift();
      return;
    }
    const step = Math.min(dist, this.speed * dt);
    this.x += (dx / dist) * step;
    this.z += (dz / dist) * step;
    this.moving = true;
    this.turnTowards(target, dt);
  }

  private turnTowards(p: Point, dt: number): void {
    const dx = p.x - this.x;
    const dz = p.z - this.z;
    if (Math.hypot(dx, dz) < 0.01) return;
    this.rotationY = wrapAngle(this.rotationY + wrapAngle(Math.atan2(dx, dz) - this.rotationY) * Math.min(1, dt * TURN_RATE));
  }

  snapshot(): FarmActorSnapshot {
    return { id: this.id, x: this.x, z: this.z, rotationY: this.rotationY, moving: this.moving };
  }
}
