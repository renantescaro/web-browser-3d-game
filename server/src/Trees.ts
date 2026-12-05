// Geração das árvores do cenário: sorteadas uma vez quando o servidor inicia.
import { TREE_EDGE_MARGIN, TREE_MAX_SCALE, TREE_MIN_SCALE, TREE_MIN_SPACING, TREE_VARIANTS } from "@jogo/shared/constants";
import type { LandBounds } from "@jogo/shared/land";
import { TREE_TYPES, type TreeData } from "@jogo/shared/protocol";

/** Tentativas por árvore antes de desistir de achar um lugar livre. */
const MAX_ATTEMPTS = 50;

function rand(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

/** Área circular onde não pode nascer árvore (ex.: a praça). */
export interface BlockedArea {
  x: number;
  z: number;
  radius: number;
}

/** Um terreno onde nascem árvores: os limites, quantas e as áreas que elas evitam. */
export interface TreeRegion {
  bounds: Readonly<LandBounds>;
  count: number;
  blocked: BlockedArea[];
}

/** Ponto livre: dentro do terreno (longe das bordas), fora das áreas bloqueadas e longe das outras árvores. */
function findSpot(placed: TreeData[], region: TreeRegion): { x: number; z: number } | null {
  const { bounds, blocked } = region;
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    const x = rand(bounds.minX + TREE_EDGE_MARGIN, bounds.maxX - TREE_EDGE_MARGIN);
    const z = rand(bounds.minZ + TREE_EDGE_MARGIN, bounds.maxZ - TREE_EDGE_MARGIN);
    if (blocked.some((b) => Math.hypot(b.x - x, b.z - z) < b.radius)) continue;
    const tooClose = placed.some((t) => Math.hypot(t.position.x - x, t.position.z - z) < TREE_MIN_SPACING);
    if (!tooClose) return { x, z };
  }
  return null;
}

export function generateTrees(regions: TreeRegion[]): TreeData[] {
  const trees: TreeData[] = [];
  for (const region of regions) {
    for (let i = 0; i < region.count; i++) {
      const spot = findSpot(trees, region);
      if (!spot) break;
      trees.push({
        id: `tree-${trees.length}`,
        type: TREE_TYPES[Math.floor(Math.random() * TREE_TYPES.length)]!,
        variant: Math.floor(Math.random() * TREE_VARIANTS),
        position: { x: spot.x, y: 0, z: spot.z },
        rotationY: rand(0, Math.PI * 2),
        scale: rand(TREE_MIN_SCALE, TREE_MAX_SCALE),
        chopped: false,
      });
    }
  }
  return trees;
}
