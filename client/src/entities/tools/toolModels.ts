// Modelo 3D de cada ferramenta do catálogo (`shared/src/tools.ts`), feito de primitivas.
// Ferramenta nova: crie a função aqui e registre em `TOOL_MODELS` (o tipo obriga a ter todas).
import * as THREE from "three";
import type { ToolId } from "@jogo/shared/tools";

/** Quem cria e guarda os recursos da ferramenta (ex.: um `WornItem`). */
export interface ToolKit {
  material(color: THREE.ColorRepresentation, options?: THREE.MeshStandardMaterialParameters): THREE.Material;
  mesh(geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D): THREE.Mesh;
}

/**
 * Monta a ferramenta dentro de `parent`. A origem é a ponta de baixo do cabo, o cabo sobe em +Y
 * e a parte de trabalho (lâmina, cabeça) fica em cima, virada para +X.
 */
export type ToolFactory = (kit: ToolKit, parent: THREE.Object3D) => void;

const AXE = {
  handleLength: 0.7,
  handleRadius: 0.02,
  woodColor: 0x9c6b3c,
  headColor: 0x6c757d,
  edgeColor: 0xdfe3e8,
} as const;

/** Machado: cabo de madeira, cabeça de ferro e o fio da lâmina mais claro. */
function axe(kit: ToolKit, parent: THREE.Object3D): void {
  const wood = kit.material(AXE.woodColor, { roughness: 0.8 });
  const iron = kit.material(AXE.headColor, { roughness: 0.4, metalness: 0.6 });
  const edge = kit.material(AXE.edgeColor, { roughness: 0.25, metalness: 0.8 });
  const top = AXE.handleLength - 0.06;

  const handle = kit.mesh(new THREE.CylinderGeometry(AXE.handleRadius * 0.9, AXE.handleRadius, AXE.handleLength, 8), wood, parent);
  handle.position.y = AXE.handleLength / 2;
  const head = kit.mesh(new THREE.BoxGeometry(0.13, 0.09, 0.035), iron, parent);
  head.position.set(0.045, top, 0);
  const blade = kit.mesh(new THREE.BoxGeometry(0.035, 0.17, 0.025), edge, parent);
  blade.position.set(0.125, top, 0);
  const poll = kit.mesh(new THREE.BoxGeometry(0.035, 0.07, 0.04), iron, parent);
  poll.position.set(-0.035, top, 0);
}

const SADDLE = {
  leather: 0x7a4a24,
  darkLeather: 0x4e2c14,
  blanket: 0xb5302b,
  blanketTrim: 0xf2d16b,
  metal: 0xc9ced6,
  /** Largura (X) e comprimento (Z) do assento; as abas descem até `flapDrop` abaixo da base. */
  width: 0.34,
  length: 0.5,
  flapDrop: 0.42,
} as const;

/**
 * Sela: manta colorida, assento de couro com a cabeça na frente (+Z) e a patilha atrás, abas dos
 * lados e estribos. A origem fica embaixo, no meio, onde ela encosta nas costas do cavalo.
 */
function saddle(kit: ToolKit, parent: THREE.Object3D): void {
  const leather = kit.material(SADDLE.leather, { roughness: 0.65 });
  const dark = kit.material(SADDLE.darkLeather, { roughness: 0.7 });
  const blanket = kit.material(SADDLE.blanket, { roughness: 0.95 });
  const trim = kit.material(SADDLE.blanketTrim, { roughness: 0.9 });
  const metal = kit.material(SADDLE.metal, { roughness: 0.3, metalness: 0.8 });
  const w = SADDLE.width;
  const l = SADDLE.length;

  kit.mesh(new THREE.BoxGeometry(w + 0.28, 0.025, l + 0.22), blanket, parent).position.y = 0.012;
  kit.mesh(new THREE.BoxGeometry(w + 0.32, 0.02, 0.04), trim, parent).position.set(0, 0.012, (l + 0.22) / 2);
  kit.mesh(new THREE.BoxGeometry(w + 0.32, 0.02, 0.04), trim, parent).position.set(0, 0.012, -(l + 0.22) / 2);

  const seat = kit.mesh(new THREE.BoxGeometry(w, 0.07, l), leather, parent);
  seat.position.y = 0.06;
  const pommel = kit.mesh(new THREE.BoxGeometry(w * 0.7, 0.1, 0.09), leather, parent);
  pommel.position.set(0, 0.12, l / 2 - 0.04);
  const horn = kit.mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.08, 8), dark, parent);
  horn.position.set(0, 0.2, l / 2 - 0.05);
  const cantle = kit.mesh(new THREE.BoxGeometry(w * 0.9, 0.12, 0.07), leather, parent);
  cantle.position.set(0, 0.13, -l / 2 + 0.035);

  for (const side of [-1, 1]) {
    const flap = kit.mesh(new THREE.BoxGeometry(0.02, SADDLE.flapDrop, 0.26), dark, parent);
    flap.position.set(side * (w / 2 + 0.11), 0.06 - SADDLE.flapDrop / 2, 0.02);
    const strap = kit.mesh(new THREE.BoxGeometry(0.015, 0.22, 0.03), dark, parent);
    strap.position.set(side * (w / 2 + 0.125), 0.06 - SADDLE.flapDrop - 0.08, 0.02);
    const stirrup = kit.mesh(new THREE.TorusGeometry(0.045, 0.01, 6, 12), metal, parent);
    stirrup.position.set(side * (w / 2 + 0.125), 0.06 - SADDLE.flapDrop - 0.22, 0.02);
    stirrup.rotation.y = Math.PI / 2;
  }
  // Cilha: a tira que passa por baixo da barriga (só a parte de cima aparece).
  const girth = kit.mesh(new THREE.BoxGeometry(w + 0.26, 0.012, 0.06), dark, parent);
  girth.position.set(0, -0.005, 0.02);
}

export const TOOL_MODELS: Record<ToolId, ToolFactory> = { axe, saddle };

/**
 * Como cada ferramenta aparece em cima da bancada do Gabriel: deitada (cabo para o cliente) ou
 * em pé, e a distância (m) do meio da bancada para o fundo.
 */
export const TOOL_SHOWCASE: Record<ToolId, { lying: boolean; z: number }> = {
  axe: { lying: true, z: -0.33 },
  saddle: { lying: false, z: -0.05 },
};
