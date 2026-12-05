// Geometria do mapa, igual no cliente e no servidor: o terreno da praça (centrado na origem), o rio no
// lado +X, a ponte que o cruza em z = BRIDGE_Z e, do outro lado, mais um terreno do mesmo tamanho com
// um caminho de terra que começa no fim da ponte e termina numa clareira.
import {
  BRIDGE_OVERHANG,
  BRIDGE_RAMP_LENGTH,
  BRIDGE_RISE,
  BRIDGE_WIDTH,
  BRIDGE_Z,
  DIRT_PATH_CLEARING_RADIUS,
  DIRT_PATH_LENGTH,
  DIRT_PATH_SWAY,
  DIRT_PATH_WIDTH,
  RIVER_WIDTH,
  WORLD_HALF,
  WORLD_SIZE,
} from "./constants";

type Point = { x: number; z: number };

/** Retângulo no chão (m). */
export interface LandBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const RIVER_MIN_X = WORLD_HALF;
export const RIVER_MAX_X = RIVER_MIN_X + RIVER_WIDTH;

/** O terreno da praça (onde fica tudo o que já existia) e o da outra margem. */
export const WEST_LAND: Readonly<LandBounds> = { minX: -WORLD_HALF, maxX: WORLD_HALF, minZ: -WORLD_HALF, maxZ: WORLD_HALF };
export const EAST_LAND: Readonly<LandBounds> = {
  minX: RIVER_MAX_X,
  maxX: RIVER_MAX_X + WORLD_SIZE,
  minZ: -WORLD_HALF,
  maxZ: WORLD_HALF,
};
/** O mapa todo, com o rio no meio. */
export const WORLD_BOUNDS: Readonly<LandBounds> = { minX: WEST_LAND.minX, maxX: EAST_LAND.maxX, minZ: -WORLD_HALF, maxZ: WORLD_HALF };

/** Onde a ponte começa e termina (x), já avançando sobre as margens. */
export const BRIDGE_MIN_X = RIVER_MIN_X - BRIDGE_OVERHANG;
export const BRIDGE_MAX_X = RIVER_MAX_X + BRIDGE_OVERHANG;

export function isInRiver(x: number): boolean {
  return x > RIVER_MIN_X && x < RIVER_MAX_X;
}

/** Ponto (x, z) em cima do piso da ponte (com `margin` m de folga). */
export function isOnBridge(x: number, z: number, margin = 0): boolean {
  return x > BRIDGE_MIN_X - margin && x < BRIDGE_MAX_X + margin && Math.abs(z - BRIDGE_Z) < BRIDGE_WIDTH / 2 + margin;
}

/** Altura do piso da ponte em `x`: sobe numa rampa, fica reta no meio e desce na outra rampa. */
export function bridgeDeckHeight(x: number): number {
  const fromStart = x - BRIDGE_MIN_X;
  const fromEnd = BRIDGE_MAX_X - x;
  const edge = Math.min(fromStart, fromEnd);
  if (edge <= 0) return 0;
  return BRIDGE_RISE * Math.min(1, edge / BRIDGE_RAMP_LENGTH);
}

/**
 * Ponto do meio do caminho de terra, com `t` de 0 (onde a ponte toca a outra margem) a 1 (a clareira).
 * Sai reto da ponte e serpenteia de leve (seno ao quadrado: começa e cruza o eixo sem quina).
 */
export function dirtPathPoint(t: number): Point {
  const s = Math.sin(1.5 * Math.PI * t);
  return { x: EAST_LAND.minX + t * DIRT_PATH_LENGTH, z: BRIDGE_Z + DIRT_PATH_SWAY * s * s };
}

const PATH_SAMPLES = 80;
/** O caminho amostrado em pontos (do começo à clareira). */
export const DIRT_PATH_POINTS: readonly Point[] = Array.from({ length: PATH_SAMPLES + 1 }, (_, i) =>
  dirtPathPoint(i / PATH_SAMPLES),
);
/** Centro da clareira onde o caminho termina. */
export const DIRT_PATH_END: Readonly<Point> = dirtPathPoint(1);

/** Distância (m) de (x, z) até o meio do caminho de terra (sem contar a clareira). */
export function distanceToDirtPath(x: number, z: number): number {
  let best = Infinity;
  for (let i = 0; i < DIRT_PATH_POINTS.length - 1; i++) {
    const a = DIRT_PATH_POINTS[i]!;
    const b = DIRT_PATH_POINTS[i + 1]!;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t)));
  }
  return best;
}

/** Ponto em cima do caminho ou da clareira (com `margin` m de folga). */
export function isOnDirtPath(x: number, z: number, margin = 0): boolean {
  if (Math.hypot(x - DIRT_PATH_END.x, z - DIRT_PATH_END.z) < DIRT_PATH_CLEARING_RADIUS + margin) return true;
  return distanceToDirtPath(x, z) < DIRT_PATH_WIDTH / 2 + margin;
}

/** Círculos que cobrem o caminho e a clareira (com `margin` m de folga): para árvores e arbustos evitarem. */
export function dirtPathClearAreas(margin: number): { x: number; z: number; radius: number }[] {
  const radius = DIRT_PATH_WIDTH / 2 + margin;
  const areas: { x: number; z: number; radius: number }[] = [];
  let last: Point | null = null;
  for (const p of DIRT_PATH_POINTS) {
    if (last && Math.hypot(p.x - last.x, p.z - last.z) < radius / 2) continue;
    areas.push({ x: p.x, z: p.z, radius });
    last = p;
  }
  areas.push({ ...DIRT_PATH_END, radius: DIRT_PATH_CLEARING_RADIUS + margin });
  return areas;
}

/** Áreas em volta das cabeceiras da ponte (nas duas margens), livres de árvores e arbustos. */
export function bridgeClearAreas(radius: number): { x: number; z: number; radius: number }[] {
  return [
    { x: BRIDGE_MIN_X, z: BRIDGE_Z, radius },
    { x: BRIDGE_MAX_X, z: BRIDGE_Z, radius },
  ];
}
