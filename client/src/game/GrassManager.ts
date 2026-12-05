import * as THREE from "three";
import { DIRT_PATH_GRASS_BAND, DIRT_PATH_WIDTH } from "@jogo/shared/constants";
import { insideFarmHouse } from "@jogo/shared/farms";
import { distanceToDirtPath, EAST_LAND, isInRiver, isOnBridge, isOnDirtPath, WORLD_BOUNDS } from "@jogo/shared/land";
import type { ClearArea, GrassData, TreeData } from "@jogo/shared/protocol";
import { GrassField, type GrassTuft } from "../entities/grass/GrassField";
import { isTouchDevice } from "./TouchControls";
import { freezeStatic } from "../entities/bakeStatic";

/**
 * Espaço entre os pontos candidatos a tufo (m); no celular, mais espaçado (menos tufos). A quantidade
 * cai com o quadrado do espaço (0,97 m dá ~60% dos tufos de 0,75 m).
 */
const STEP = 0.97;
const TOUCH_STEP = 1.36;
/** Tamanho das manchas de grama (m) e dos blocos de culling (m). */
const PATCH_SIZE = 14;
const CHUNK_SIZE = 25;
/** Chance mínima de um ponto ter grama (fora das manchas a grama fica rala, não some). */
const MIN_DENSITY = 0.2;
/** Chance mínima nas faixas dos dois lados do caminho de terra: grama cheia margeando o caminho. */
const PATH_SIDE_DENSITY = 0.9;
/** Folga (m) do rio, da ponte e do caminho, para os tufos não invadirem a água nem a terra. */
const LAND_MARGIN = 0.3;
/** Folga em volta do tronco das árvores (m, já multiplicada pela escala da árvore). */
const TRUNK_CLEARANCE = 0.55;
/** Escala dos tufos: mais altos no meio das manchas. */
const MIN_SCALE = 0.7;
const MAX_SCALE = 1.35;

/** Gerador pseudoaleatório com semente (mulberry32): a mesma grama em todos os clientes. */
function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Ruído de valor 2D (0 a 1), suave entre os cantos de cada célula. */
function valueNoise(seed: number): (x: number, z: number) => number {
  const hash = (i: number, j: number) => {
    let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(seed, 2147483647);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const smooth = (t: number) => t * t * (3 - 2 * t);
  return (x, z) => {
    const i = Math.floor(x);
    const j = Math.floor(z);
    const u = smooth(x - i);
    const v = smooth(z - j);
    const top = hash(i, j) + (hash(i + 1, j) - hash(i, j)) * u;
    const bottom = hash(i, j + 1) + (hash(i + 1, j + 1) - hash(i, j + 1)) * u;
    return top + (bottom - top) * v;
  };
}

/**
 * Monta a grama do `welcome`: tufos em manchas pelas duas margens do rio, fora das áreas livres e dos
 * troncos, do rio, da ponte, do caminho de terra e das casas das fazendas (mais cheia dos dois
 * lados do caminho).
 */
export class GrassManager {
  private field: GrassField | null = null;

  constructor(private readonly scene: THREE.Scene) {}

  load(data: GrassData, trees: TreeData[]): void {
    this.clear();
    const trunks: ClearArea[] = trees.map((t) => ({
      x: t.position.x,
      z: t.position.z,
      radius: TRUNK_CLEARANCE * t.scale,
    }));
    this.field = new GrassField(this.place(data, trunks));
    this.scene.add(this.field.root);
    freezeStatic(this.field.root);
  }

  /** Sorteia os tufos numa grade com variação e os agrupa por bloco. */
  private place(data: GrassData, trunks: ClearArea[]): GrassTuft[][] {
    const random = seededRandom(data.seed);
    const noise = valueNoise(data.seed);
    const blocked = [...data.clearAreas, ...trunks];
    const step = isTouchDevice() ? TOUCH_STEP : STEP;
    const { minX, maxX, minZ, maxZ } = WORLD_BOUNDS;
    const chunksX = Math.ceil((maxX - minX) / CHUNK_SIZE);
    const chunksZ = Math.ceil((maxZ - minZ) / CHUNK_SIZE);
    const chunks: GrassTuft[][] = Array.from({ length: chunksX * chunksZ }, () => []);
    for (let gx = minX; gx < maxX; gx += step) {
      for (let gz = minZ; gz < maxZ; gz += step) {
        // Sorteia sempre os mesmos números por ponto, para a grama não depender do que foi descartado.
        const x = gx + random() * step;
        const z = gz + random() * step;
        const chance = random();
        const rotationY = random() * Math.PI * 2;
        const jitter = random();
        const shade = random();
        const patch = noise(x / PATCH_SIZE, z / PATCH_SIZE) * 0.7 + noise(x / (PATCH_SIZE / 3), z / (PATCH_SIZE / 3)) * 0.3;
        let density = Math.max(MIN_DENSITY, THREE.MathUtils.smoothstep(patch, 0.35, 0.7));
        if (x > EAST_LAND.minX && distanceToDirtPath(x, z) < DIRT_PATH_WIDTH / 2 + DIRT_PATH_GRASS_BAND) {
          density = Math.max(density, PATH_SIDE_DENSITY);
        }
        if (chance > density) continue;
        if (isInRiver(x - LAND_MARGIN) || isInRiver(x + LAND_MARGIN) || isOnBridge(x, z, LAND_MARGIN)) continue;
        if (x > EAST_LAND.minX && (isOnDirtPath(x, z, LAND_MARGIN) || insideFarmHouse(x, z, LAND_MARGIN))) continue;
        if (blocked.some((b) => (b.x - x) ** 2 + (b.z - z) ** 2 < b.radius ** 2)) continue;
        const cx = Math.min(chunksX - 1, Math.floor((x - minX) / CHUNK_SIZE));
        const cz = Math.min(chunksZ - 1, Math.floor((z - minZ) / CHUNK_SIZE));
        chunks[cz * chunksX + cx]!.push({
          x,
          z,
          rotationY,
          scale: MIN_SCALE + (MAX_SCALE - MIN_SCALE) * density * (0.5 + jitter * 0.5),
          // Tom: um pouco mais amarelado ou mais escuro de tufo para tufo.
          tint: new THREE.Color().setRGB(0.85 + shade * 0.25, 0.9 + shade * 0.15, 0.8 + (1 - shade) * 0.2),
        });
      }
    }
    return chunks;
  }

  update(dt: number, viewer: THREE.Vector3): void {
    this.field?.update(dt, viewer);
  }

  debugInfo(): { tufts: number } {
    return { tufts: this.field?.tuftCount ?? 0 };
  }

  clear(): void {
    this.field?.dispose();
    this.field = null;
  }
}
