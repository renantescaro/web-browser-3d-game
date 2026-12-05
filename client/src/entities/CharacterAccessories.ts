// Acessórios opcionais da aparência de um personagem (cabelo, chapéu, saia, avental, colete,
// gravata-borboleta, bigode).
import * as THREE from "three";
import type { CharacterAppearance, HairStyle, HatStyle } from "@jogo/shared/protocol";

/** Fábricas do `Character`, que registram os recursos para o dispose(). */
export interface AccessoryKit {
  material: (color: THREE.ColorRepresentation) => THREE.MeshStandardMaterial;
  mesh: (geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D) => THREE.Mesh;
}

/** Raio da cabeça (m), igual ao do `Character`. */
const HEAD_RADIUS = 0.16;
/** Tronco do `Character`: cápsula de raio 0,23 centrada em y = 1,2. */
const TORSO_RADIUS = 0.23;
const TORSO_Y = 1.2;
/** Gravata-borboleta logo abaixo do queixo, encostada no topo arredondado do tronco. */
const BOW_TIE = { y: 1.43, z: 0.2 };
const BOATER_BAND_COLOR = 0x1d1d1d;
/** Pele padrão (igual à do `Character`), para o queixo de quem não define a própria. */
const DEFAULT_SKIN = 0xe0b48f;

/** Boné: copa arredondada e aba para a frente. Também é vendido pela Deendi. */
export function buildCap(kit: AccessoryKit, mat: THREE.Material, head: THREE.Object3D): void {
  const crown = kit.mesh(new THREE.SphereGeometry(HEAD_RADIUS + 0.012, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat, head);
  crown.position.y = 0.03;
  const brim = kit.mesh(new THREE.BoxGeometry(0.22, 0.02, 0.14), mat, head);
  brim.position.set(0, 0.04, HEAD_RADIUS + 0.03);
}

const HATS: Record<HatStyle, (kit: AccessoryKit, mat: THREE.Material, head: THREE.Object3D) => void> = {
  cap: buildCap,
  // Chapéu de aba larga (palha).
  wide: (kit, mat, head) => {
    const brim = kit.mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.025, 24), mat, head);
    brim.position.y = 0.09;
    const crown = kit.mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.14, 18), mat, head);
    crown.position.y = 0.16;
  },
  // Chapéu-coco de palha de parque de diversões: copa reta e baixa, aba curta e fita escura.
  boater: (kit, mat, head) => {
    const brim = kit.mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.02, 24), mat, head);
    brim.position.y = 0.1;
    const crown = kit.mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 20), mat, head);
    crown.position.y = 0.16;
    const band = kit.mesh(new THREE.CylinderGeometry(0.152, 0.152, 0.03, 20), kit.material(BOATER_BAND_COLOR), head);
    band.position.y = 0.13;
  },
};

const HAIR: Record<HairStyle, (kit: AccessoryKit, mat: THREE.Material, head: THREE.Object3D) => void> = {
  // Calota no alto da cabeça e, dos lados e atrás, descendo até a nuca; o rosto (+Z) fica livre.
  // (Na SphereGeometry, o ângulo phi = π/2 é a frente, +Z.)
  short: (kit, mat, head) => {
    const r = HEAD_RADIUS + 0.012;
    kit.mesh(new THREE.SphereGeometry(r, 18, 5, 0, Math.PI * 2, 0, Math.PI * 0.3), mat, head);
    const faceGap = Math.PI * 0.6;
    const sides = new THREE.SphereGeometry(r, 18, 10, Math.PI / 2 + faceGap / 2, Math.PI * 2 - faceGap, 0, Math.PI * 0.62);
    const back = kit.mesh(sides, mat, head);
    (back.material as THREE.Material).side = THREE.DoubleSide;
  },
  // Cabelo preso: a mesma calota e um coque atrás, no alto da nuca.
  bun: (kit, mat, head) => {
    HAIR.short(kit, mat, head);
    const bun = kit.mesh(new THREE.SphereGeometry(0.075, 14, 10), mat, head);
    bun.position.set(0, 0.07, -HEAD_RADIUS - 0.02);
  },
};

/** Saia: tronco de cone da cintura até perto dos joelhos, aberto embaixo. */
const SKIRT = { top: 1.0, bottom: 0.42, topRadius: 0.25, bottomRadius: 0.36 } as const;

/** Monta os acessórios pedidos em `appearance` na cabeça e no corpo. */
export function buildAccessories(
  appearance: CharacterAppearance,
  kit: AccessoryKit,
  head: THREE.Object3D,
  body: THREE.Object3D,
): void {
  if (appearance.hair) HAIR[appearance.hair.style](kit, kit.material(appearance.hair.color), head);
  if (appearance.hat) HATS[appearance.hat.style](kit, kit.material(appearance.hat.color), head);

  if (appearance.skirtColor) {
    const height = SKIRT.top - SKIRT.bottom;
    const mat = kit.material(appearance.skirtColor);
    mat.side = THREE.DoubleSide;
    const skirt = kit.mesh(new THREE.CylinderGeometry(SKIRT.topRadius, SKIRT.bottomRadius, height, 20, 1, true), mat, body);
    skirt.position.y = SKIRT.bottom + height / 2;
  }

  if (appearance.apronColor) {
    // Na frente do tronco (cápsula de raio 0,23 centrada em y = 1,2), da cintura ao peito.
    const apron = kit.mesh(new THREE.BoxGeometry(0.34, 0.56, 0.02), kit.material(appearance.apronColor), body);
    apron.position.set(0, 1.08, TORSO_RADIUS + 0.005);
  }

  if (appearance.vestColor) {
    // Colete aberto na frente: um cilindro sem a fatia da frente, cobrindo o tronco.
    const open = 0.9;
    const vest = kit.mesh(
      new THREE.CylinderGeometry(TORSO_RADIUS + 0.012, TORSO_RADIUS + 0.012, 0.42, 20, 1, true, open / 2, Math.PI * 2 - open),
      kit.material(appearance.vestColor),
      body,
    );
    vest.position.y = TORSO_Y;
  }

  if (appearance.bowTieColor) {
    const mat = kit.material(appearance.bowTieColor);
    const wing = new THREE.ConeGeometry(0.04, 0.07, 4);
    for (const side of [-1, 1]) {
      // Dois triângulos com a ponta no nó, apontando para os lados.
      const half = kit.mesh(wing, mat, body);
      half.rotation.z = (side * Math.PI) / 2;
      half.position.set(side * 0.035, BOW_TIE.y, BOW_TIE.z - 0.01);
    }
    kit.mesh(new THREE.SphereGeometry(0.018, 8, 6), mat, body).position.set(0, BOW_TIE.y, BOW_TIE.z);
  }

  if (appearance.bigChin) {
    // Queixão projetado para a frente, com uma covinha no meio.
    const skin = kit.material(appearance.skinColor ?? DEFAULT_SKIN);
    const chin = kit.mesh(new THREE.SphereGeometry(0.1, 18, 12), skin, head);
    chin.scale.set(1.3, 0.85, 1.2);
    chin.position.set(0, -0.11, 0.1);
    const dimple = kit.mesh(new THREE.BoxGeometry(0.008, 0.05, 0.01), kit.material(0x9c6b4e), head);
    dimple.position.set(0, -0.115, 0.218);
    const smile = kit.mesh(new THREE.BoxGeometry(0.08, 0.012, 0.01), kit.material(0x7a3b2e), head);
    smile.position.set(0, -0.045, 0.158);
  }

  if (appearance.mustacheColor) {
    const mustache = kit.mesh(new THREE.BoxGeometry(0.11, 0.025, 0.03), kit.material(appearance.mustacheColor), head);
    mustache.position.set(0, -0.045, HEAD_RADIUS - 0.015);
  }
}
