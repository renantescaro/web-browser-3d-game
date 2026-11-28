// Geração dos arbustos e plantas: sorteados uma vez quando o servidor inicia, depois das árvores.
// Uma parte nasce em volta das árvores (como na mata) e o resto solto pelo campo.
import {
  BUSH_COUNT,
  BUSH_MAX_SCALE,
  BUSH_MIN_SCALE,
  BUSH_MIN_SPACING,
  BUSH_NEAR_TREE_RATIO,
  BUSH_VARIANTS,
  TREE_EDGE_MARGIN,
  WORLD_HALF,
} from "@jogo/shared/constants";
import { BUSH_TYPES, type BushData, type BushType, type ClearArea, type TreeData } from "@jogo/shared/protocol";

/** Tentativas por arbusto antes de desistir de achar um lugar livre. */
const MAX_ATTEMPTS = 40;
/** Folga além das áreas livres (m): a copa do arbusto não invade a pista nem as barracas. */
const AREA_MARGIN = 0.9;
/** Distância do tronco das árvores (m): perto o bastante para parecer mata, sem atravessar o tronco. */
const TREE_RING = { min: 1.4, max: 4 } as const;
/** Peso de cada tipo no sorteio: mais arbustos que plantas floridas. */
const WEIGHTS: Readonly<Record<BushType, number>> = { bush: 4, berries: 2, flowers: 2, plant: 3 };

function rand(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

function pickType(): BushType {
  const total = BUSH_TYPES.reduce((sum, t) => sum + WEIGHTS[t], 0);
  let r = Math.random() * total;
  for (const t of BUSH_TYPES) {
    r -= WEIGHTS[t];
    if (r < 0) return t;
  }
  return "bush";
}

/** Ponto candidato: em volta de uma árvore sorteada ou em qualquer lugar do mapa. */
function candidate(trees: TreeData[], nearTree: boolean): { x: number; z: number } {
  const tree = trees[Math.floor(Math.random() * trees.length)];
  if (nearTree && tree) {
    const angle = rand(0, Math.PI * 2);
    const dist = rand(TREE_RING.min, TREE_RING.max) * tree.scale;
    return { x: tree.position.x + Math.cos(angle) * dist, z: tree.position.z + Math.sin(angle) * dist };
  }
  const limit = WORLD_HALF - TREE_EDGE_MARGIN;
  return { x: rand(-limit, limit), z: rand(-limit, limit) };
}

function isFree(p: { x: number; z: number }, placed: BushData[], trees: TreeData[], blocked: ClearArea[]): boolean {
  const limit = WORLD_HALF - TREE_EDGE_MARGIN / 2;
  if (Math.abs(p.x) > limit || Math.abs(p.z) > limit) return false;
  if (blocked.some((b) => Math.hypot(b.x - p.x, b.z - p.z) < b.radius + AREA_MARGIN)) return false;
  if (trees.some((t) => Math.hypot(t.position.x - p.x, t.position.z - p.z) < TREE_RING.min * t.scale)) return false;
  return !placed.some((b) => Math.hypot(b.position.x - p.x, b.position.z - p.z) < BUSH_MIN_SPACING);
}

/** `blocked`: as mesmas áreas sem grama (praça, pista e barracas). */
export function generateBushes(trees: TreeData[], blocked: ClearArea[]): BushData[] {
  const bushes: BushData[] = [];
  for (let i = 0; i < BUSH_COUNT; i++) {
    const nearTree = i < BUSH_COUNT * BUSH_NEAR_TREE_RATIO;
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      const spot = candidate(trees, nearTree);
      if (!isFree(spot, bushes, trees, blocked)) continue;
      const type = pickType();
      bushes.push({
        type,
        variant: Math.floor(Math.random() * BUSH_VARIANTS[type]),
        position: { x: spot.x, y: 0, z: spot.z },
        rotationY: rand(0, Math.PI * 2),
        scale: rand(BUSH_MIN_SCALE, BUSH_MAX_SCALE),
      });
      break;
    }
  }
  return bushes;
}
