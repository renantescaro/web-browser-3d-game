// As fazendas, na outra margem do rio: as casas dos três moradores (Chico, Cleitinho e Benedita), o
// curral da Benedita e os bichos. O layout é fixo e igual no cliente e no servidor, ao longo do
// caminho de terra (land.ts). Os modelos das casas e da cerca ficam em client/src/assets/farm/farm.glb
// (scripts/convert-farm.mjs); as medidas aqui são as do GLB.
import { localToWorldXZ } from "./math";
import type { CharacterAppearance, FarmAnimalKind, FarmNpcId } from "./protocol";

type Point = { x: number; z: number };

/** Nós do farm.glb. */
export type FarmHouseModel = "house_porch" | "house_cottage" | "house_garage";

export interface FarmHouse {
  model: FarmHouseModel;
  /** Centro da casa no chão. */
  x: number;
  z: number;
  /** Giro: a porta olha para `forwardFromYaw(rotationY)`. */
  rotationY: number;
  /** Largura (x local) e fundo (z local) da casa, em metros. */
  width: number;
  depth: number;
}

export interface FarmNpcInfo {
  name: string;
  appearance: CharacterAppearance;
}

export const FARM_NPCS: Readonly<Record<FarmNpcId, FarmNpcInfo>> = {
  // Quase 80 anos: cabelo e bigode brancos, óculos e chapéu de palha.
  chico: {
    name: "Chico",
    appearance: {
      shirtColor: "#c9b27c",
      pantsColor: "#5b4636",
      skinColor: "#d9a07a",
      hat: { style: "wide", color: "#e3c878" },
      hair: { style: "short", color: "#e8e8e8" },
      mustacheColor: "#f2f2f2",
      outfit: { eyes: "glasses" },
    },
  },
  // Uns 20 anos, de boné e bota, com graxa de trator na camisa.
  cleitinho: {
    name: "Cleitinho",
    appearance: {
      shirtColor: "#e76f51",
      pantsColor: "#33507a",
      skinColor: "#c68642",
      hat: { style: "cap", color: "#1d3557" },
      hair: { style: "short", color: "#2b1d12" },
      outfit: { feet: "boots" },
    },
  },
  benedita: {
    name: "Benedita",
    appearance: {
      shirtColor: "#d1495b",
      pantsColor: "#5a3e2b",
      skinColor: "#e0b48f",
      skirtColor: "#6a4c93",
      apronColor: "#f1faee",
      hair: { style: "bun", color: "#8a7766" },
    },
  },
};

/** As casas: viradas para o caminho de terra (medidas do farm.glb). */
export const FARM_HOUSES: Readonly<Record<FarmNpcId, FarmHouse>> = {
  chico: { model: "house_porch", x: 148, z: -14, rotationY: 0, width: 5.79, depth: 8.76 },
  cleitinho: { model: "house_garage", x: 180, z: 20, rotationY: Math.PI, width: 10.81, depth: 8.64 },
  benedita: { model: "house_cottage", x: 200, z: -16, rotationY: 0, width: 8.47, depth: 7.17 },
};

/** Ponto `distance` m à frente da porta da casa do morador (no meio da fachada). */
export function houseFront(npc: FarmNpcId, distance: number): Point {
  const h = FARM_HOUSES[npc];
  return localToWorldXZ(h, h.rotationY, 0, h.depth / 2 + distance);
}

/** O curral da Benedita (retângulo cercado), ao lado da casa dela. */
export const FARM_CORRAL = { minX: 210, maxX: 228, minZ: -32, maxZ: -12 } as const;

export interface FarmAnimalInfo {
  id: string;
  kind: FarmAnimalKind;
  owner: FarmNpcId;
  color: string;
}

/** Os cachorros do Cleitinho e os cavalos e as vacas da Benedita (a cor das vacas é a das manchas). */
export const FARM_ANIMALS: readonly FarmAnimalInfo[] = [
  { id: "farm-dog-1", kind: "dog", owner: "cleitinho", color: "#c8960c" },
  { id: "farm-dog-2", kind: "dog", owner: "cleitinho", color: "#1a1a1a" },
  { id: "farm-horse-1", kind: "horse", owner: "benedita", color: "#7b4f2e" },
  { id: "farm-horse-2", kind: "horse", owner: "benedita", color: "#d8cbb5" },
  { id: "farm-cow-1", kind: "cow", owner: "benedita", color: "#1f1f1f" },
  { id: "farm-cow-2", kind: "cow", owner: "benedita", color: "#6b3e26" },
  { id: "farm-cow-3", kind: "cow", owner: "benedita", color: "#1f1f1f" },
];

/**
 * O zigue-zague do Chico na frente da casa: pontos alternando perto e longe da fachada (m, à frente
 * da porta), de um lado ao outro.
 */
export function chicoZigzag(): Point[] {
  const h = FARM_HOUSES.chico;
  const points: Point[] = [];
  for (let i = 0; i <= 6; i++) {
    const lateral = -6 + i * 2;
    const ahead = h.depth / 2 + (i % 2 === 0 ? 2 : 5.5);
    points.push(localToWorldXZ(h, h.rotationY, lateral, ahead));
  }
  return points;
}

/** Onde a Benedita para, do lado de fora da cerca, para ver os bichos (1,3 m da cerca). */
export function beneditaFenceSpots(): Point[] {
  const c = FARM_CORRAL;
  const gap = 1.3;
  return [
    { x: c.minX - gap, z: -16 },
    { x: c.minX - gap, z: -22 },
    { x: c.minX - gap, z: -28 },
    { x: 214, z: c.maxZ + gap },
    { x: 220, z: c.maxZ + gap },
    { x: 225, z: c.maxZ + gap },
  ];
}

/** Obstáculo retangular (casa ou curral): centro, meias-medidas e giro. */
export interface FarmObstacle {
  x: number;
  z: number;
  halfX: number;
  halfZ: number;
  rotationY: number;
}

/** As casas e o curral, para quem anda pelas fazendas desviar. */
export const FARM_OBSTACLES: readonly FarmObstacle[] = [
  ...Object.values(FARM_HOUSES).map((h) => ({ x: h.x, z: h.z, halfX: h.width / 2, halfZ: h.depth / 2, rotationY: h.rotationY })),
  {
    x: (FARM_CORRAL.minX + FARM_CORRAL.maxX) / 2,
    z: (FARM_CORRAL.minZ + FARM_CORRAL.maxZ) / 2,
    halfX: (FARM_CORRAL.maxX - FARM_CORRAL.minX) / 2,
    halfZ: (FARM_CORRAL.maxZ - FARM_CORRAL.minZ) / 2,
    rotationY: 0,
  },
];

/** O ponto está dentro de uma casa ou do curral (com `margin` m de folga)? */
export function insideFarmObstacle(x: number, z: number, margin: number): boolean {
  return FARM_OBSTACLES.some((o) => {
    // Leva o ponto para o espaço local do obstáculo (o inverso do giro).
    const dx = x - o.x;
    const dz = z - o.z;
    const c = Math.cos(o.rotationY);
    const s = Math.sin(o.rotationY);
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    return Math.abs(lx) < o.halfX + margin && Math.abs(lz) < o.halfZ + margin;
  });
}

/** Só as casas (onde a grama não nasce: apareceria pela porta e pelas janelas). */
export function insideFarmHouse(x: number, z: number, margin: number): boolean {
  return Object.values(FARM_HOUSES).some((h) => {
    const dx = x - h.x;
    const dz = z - h.z;
    const c = Math.cos(h.rotationY);
    const s = Math.sin(h.rotationY);
    return Math.abs(dx * c - dz * s) < h.width / 2 + margin && Math.abs(dx * s + dz * c) < h.depth / 2 + margin;
  });
}

/**
 * Áreas livres de árvores e arbustos: cada casa com o quintal da frente (até o caminho), o
 * zigue-zague do Chico e o curral com a volta da Benedita.
 */
export function farmClearAreas(): { x: number; z: number; radius: number }[] {
  const areas = Object.entries(FARM_HOUSES).map(([npc, h]) => {
    const yard = houseFront(npc as FarmNpcId, 3);
    return [
      { x: h.x, z: h.z, radius: Math.hypot(h.width, h.depth) / 2 + 3 },
      { x: yard.x, z: yard.z, radius: 7 },
    ];
  });
  const c = FARM_CORRAL;
  return [
    ...areas.flat(),
    ...chicoZigzag().map((p) => ({ ...p, radius: 3 })),
    { x: (c.minX + c.maxX) / 2, z: (c.minZ + c.maxZ) / 2, radius: Math.hypot(c.maxX - c.minX, c.maxZ - c.minZ) / 2 + 4 },
  ];
}
