import * as THREE from "three";
import { WORLD_HALF } from "@jogo/shared/constants";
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

/** Monta a grama do `welcome`: tufos em manchas por todo o mapa, fora das áreas livres e dos troncos. */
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
    const perSide = Math.ceil((WORLD_HALF * 2) / CHUNK_SIZE);
    const chunks: GrassTuft[][] = Array.from({ length: perSide * perSide }, () => []);
    for (let gx = -WORLD_HALF; gx < WORLD_HALF; gx += step) {
      for (let gz = -WORLD_HALF; gz < WORLD_HALF; gz += step) {
        // Sorteia sempre os mesmos números por ponto, para a grama não depender do que foi descartado.
        const x = gx + random() * step;
        const z = gz + random() * step;
        const chance = random();
        const rotationY = random() * Math.PI * 2;
        const jitter = random();
        const shade = random();
        const patch = noise(x / PATCH_SIZE, z / PATCH_SIZE) * 0.7 + noise(x / (PATCH_SIZE / 3), z / (PATCH_SIZE / 3)) * 0.3;
        const density = Math.max(MIN_DENSITY, THREE.MathUtils.smoothstep(patch, 0.35, 0.7));
        if (chance > density) continue;
        if (blocked.some((b) => (b.x - x) ** 2 + (b.z - z) ** 2 < b.radius ** 2)) continue;
        const cx = Math.min(perSide - 1, Math.floor((x + WORLD_HALF) / CHUNK_SIZE));
        const cz = Math.min(perSide - 1, Math.floor((z + WORLD_HALF) / CHUNK_SIZE));
        chunks[cz * perSide + cx]!.push({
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
