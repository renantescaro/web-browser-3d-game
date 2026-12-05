// Rede de caminhos das fazendas. O servidor não conhece os colisores, então os moradores andam por
// um grafo de pontos ligados por retas já conferidas contra as árvores, as casas e o curral: o
// caminho de terra, a frente de cada casa, a volta do curral e pontos soltos pelo campo.
import { FARM_FIELD_SPOTS } from "@jogo/shared/constants";
import { beneditaFenceSpots, FARM_CORRAL, houseFront, insideFarmObstacle } from "@jogo/shared/farms";
import { DIRT_PATH_END, DIRT_PATH_POINTS, EAST_LAND } from "@jogo/shared/land";
import { FARM_NPC_IDS, type TreeData } from "@jogo/shared/protocol";

export interface Point {
  x: number;
  z: number;
}

/** Folga (m) de quem anda até as árvores (vezes a escala), as casas e o curral. */
const TREE_CLEARANCE = 1.1;
const BUILDING_CLEARANCE = 0.8;
/** De quanto em quanto (m) a reta é conferida. */
const SAMPLE_STEP = 0.6;
/** Reta mais longa que vira ligação (m). */
const MAX_EDGE = 45;
/** Distância (m) entre os nós tirados do caminho de terra. */
const PATH_NODE_SPACING = 12;
/** Folga (m) das bordas da margem para os pontos do campo. */
const FIELD_EDGE_MARGIN = 12;
const MAX_ATTEMPTS = 40;

const rand = (min: number, max: number) => Math.random() * (max - min) + min;

export class FarmNav {
  readonly nodes: Point[] = [];
  /** Índices dos nós soltos pelo campo. */
  readonly fieldNodes: number[] = [];
  private readonly edges: { to: number; cost: number }[][] = [];
  private readonly trees: TreeData[];

  constructor(trees: TreeData[]) {
    this.trees = trees.filter((t) => t.position.x > EAST_LAND.minX - 5);
    let last: Point | null = null;
    for (const p of DIRT_PATH_POINTS) {
      if (last && Math.hypot(p.x - last.x, p.z - last.z) < PATH_NODE_SPACING) continue;
      this.nodes.push(p);
      last = p;
    }
    this.nodes.push({ ...DIRT_PATH_END });
    for (const npc of FARM_NPC_IDS) this.nodes.push(houseFront(npc, 2.5));
    // A volta do curral: os pontos da Benedita e os cantos de fora.
    const c = FARM_CORRAL;
    const gap = 1.3;
    this.nodes.push(...beneditaFenceSpots(), { x: c.minX - gap, z: c.maxZ + gap }, { x: c.maxX + gap, z: c.maxZ + gap });
    for (let i = 0; i < FARM_FIELD_SPOTS; i++) {
      const spot = this.fieldSpot();
      if (!spot) continue;
      this.fieldNodes.push(this.nodes.length);
      this.nodes.push(spot);
    }
    for (let i = 0; i < this.nodes.length; i++) this.edges.push([]);
    for (let i = 0; i < this.nodes.length; i++) {
      for (let j = i + 1; j < this.nodes.length; j++) {
        const a = this.nodes[i]!;
        const b = this.nodes[j]!;
        const cost = Math.hypot(a.x - b.x, a.z - b.z);
        if (cost > MAX_EDGE || !this.isClear(a, b)) continue;
        this.edges[i]!.push({ to: j, cost });
        this.edges[j]!.push({ to: i, cost });
      }
    }
  }

  /** O ponto está livre (fora das árvores, das casas e do curral, e dentro da margem)? */
  isFree(p: Point, extra = 0): boolean {
    if (p.x < EAST_LAND.minX + 3 || p.x > EAST_LAND.maxX - 3 || p.z < EAST_LAND.minZ + 3 || p.z > EAST_LAND.maxZ - 3) return false;
    if (insideFarmObstacle(p.x, p.z, BUILDING_CLEARANCE + extra)) return false;
    return !this.trees.some((t) => Math.hypot(t.position.x - p.x, t.position.z - p.z) < TREE_CLEARANCE * t.scale + extra);
  }

  /** A reta de `a` até `b` não passa por nenhum obstáculo? */
  isClear(a: Point, b: Point): boolean {
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(1, Math.ceil(length / SAMPLE_STEP));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      if (!this.isFree({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t })) return false;
    }
    return true;
  }

  /** Índice do nó mais perto de `p` (de preferência um alcançável em linha reta). */
  nearest(p: Point): number {
    let best = 0;
    let bestScore = Infinity;
    this.nodes.forEach((n, i) => {
      const d = Math.hypot(n.x - p.x, n.z - p.z);
      const score = this.isClear(p, n) ? d : d + 1000;
      if (score < bestScore) {
        bestScore = score;
        best = i;
      }
    });
    return best;
  }

  /** Pontos do trajeto mais curto de `from` até o nó `to` (sem o ponto de partida), ou [] se não houver. */
  route(from: Point, to: number): Point[] {
    const target = this.nodes[to];
    if (!target) return [];
    if (this.isClear(from, target)) return [target];
    const start = this.nearest(from);
    const dist = this.nodes.map(() => Infinity);
    const prev: number[] = this.nodes.map(() => -1);
    const done = new Set<number>();
    dist[start] = 0;
    while (done.size < this.nodes.length) {
      let u = -1;
      for (let i = 0; i < dist.length; i++) if (!done.has(i) && (u < 0 || dist[i]! < dist[u]!)) u = i;
      if (u < 0 || dist[u] === Infinity || u === to) break;
      done.add(u);
      for (const { to: v, cost } of this.edges[u]!) {
        if (dist[u]! + cost < dist[v]!) {
          dist[v] = dist[u]! + cost;
          prev[v] = u;
        }
      }
    }
    if (dist[to] === Infinity) return [];
    const path: Point[] = [];
    for (let i = to; i >= 0; i = prev[i]!) path.unshift(this.nodes[i]!);
    return path;
  }

  /** Ponto solto no campo, longe dos obstáculos. */
  private fieldSpot(): Point | null {
    const m = FIELD_EDGE_MARGIN;
    for (let i = 0; i < MAX_ATTEMPTS; i++) {
      const p = { x: rand(EAST_LAND.minX + m, EAST_LAND.maxX - m), z: rand(EAST_LAND.minZ + m, EAST_LAND.maxZ - m) };
      if (this.isFree(p, 2)) return p;
    }
    return null;
  }
}
