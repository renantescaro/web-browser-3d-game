import * as THREE from "three";
import { BRIDGE_RAMP_LENGTH, BRIDGE_RISE, BRIDGE_WIDTH, BRIDGE_Z, RIVER_BED_Y, RIVER_WIDTH } from "@jogo/shared/constants";
import { BRIDGE_MAX_X, BRIDGE_MIN_X, bridgeDeckHeight, RIVER_MAX_X, RIVER_MIN_X } from "@jogo/shared/land";
import { Model } from "../Model";

const PLANK_WIDTH = 0.28;
const PLANK_GAP = 0.04;
const PLANK_THICKNESS = 0.08;
const POST_SPACING = 2.2;
const RAIL_HEIGHT = 1;
/** Espessura das vigas que seguram as tábuas (m). */
const BEAM_HEIGHT = 0.3;

/** Os pilares no meio do rio (x), em terços do vão. */
export const BRIDGE_PIER_XS: readonly number[] = [RIVER_MIN_X + RIVER_WIDTH / 3, RIVER_MIN_X + (RIVER_WIDTH * 2) / 3];
/** Meia-largura (x) de cada pilar, para o colisor. */
export const BRIDGE_PIER_HALF_X = 0.3;

/** Inclinação do piso em `x` (rad): positiva subindo no sentido +X. */
function slopeAt(x: number): number {
  const d = 0.05;
  return Math.atan2(bridgeDeckHeight(x + d) - bridgeDeckHeight(x - d), 2 * d);
}

/** Ponte de madeira em arco baixo sobre o rio: tábuas, vigas, corrimãos, cabeceiras de pedra e pilares. */
export class Bridge extends Model {
  constructor() {
    super();
    const wood = this.mat(0x8a5a32);
    const darkWood = this.mat(0x5e3b20);
    const stone = this.mat(0x8f8b84, true);
    const z0 = BRIDGE_Z;
    const half = BRIDGE_WIDTH / 2;

    // Tábuas atravessadas, com o topo na altura do piso (a mesma do colisor).
    const plank = new THREE.BoxGeometry(PLANK_WIDTH, PLANK_THICKNESS, BRIDGE_WIDTH + 0.3);
    for (let x = BRIDGE_MIN_X + PLANK_WIDTH / 2; x < BRIDGE_MAX_X; x += PLANK_WIDTH + PLANK_GAP) {
      const p = this.mesh(plank, wood);
      p.position.set(x, bridgeDeckHeight(x) - PLANK_THICKNESS / 2, z0);
      p.rotation.z = slopeAt(x);
    }

    // Vigas por baixo e corrimãos: um trecho por rampa e um no meio.
    const flatStart = BRIDGE_MIN_X + BRIDGE_RAMP_LENGTH;
    const flatEnd = BRIDGE_MAX_X - BRIDGE_RAMP_LENGTH;
    const sections: [number, number][] = [
      [BRIDGE_MIN_X, flatStart],
      [flatStart, flatEnd],
      [flatEnd, BRIDGE_MAX_X],
    ];
    for (const [a, b] of sections) {
      for (const z of [z0 - half + 0.35, z0 + half - 0.35]) {
        this.segment(a, b, -PLANK_THICKNESS - BEAM_HEIGHT / 2, z, 0.22, BEAM_HEIGHT, darkWood);
      }
    }

    // Corrimãos: postes a cada POST_SPACING e duas travessas entre eles, dos dois lados.
    const posts: number[] = [];
    const count = Math.round((BRIDGE_MAX_X - BRIDGE_MIN_X - 0.3) / POST_SPACING);
    for (let i = 0; i <= count; i++) posts.push(BRIDGE_MIN_X + 0.15 + (i * (BRIDGE_MAX_X - BRIDGE_MIN_X - 0.3)) / count);
    const post = new THREE.BoxGeometry(0.14, RAIL_HEIGHT + 0.1, 0.14);
    for (const z of [z0 - half - 0.05, z0 + half + 0.05]) {
      for (const x of posts) this.mesh(post, darkWood).position.set(x, bridgeDeckHeight(x) + (RAIL_HEIGHT + 0.1) / 2 - 0.05, z);
      for (let i = 0; i < posts.length - 1; i++) {
        this.segment(posts[i]!, posts[i + 1]!, RAIL_HEIGHT, z, 0.1, 0.1, wood);
        this.segment(posts[i]!, posts[i + 1]!, RAIL_HEIGHT * 0.5, z, 0.06, 0.08, wood);
      }
    }

    // Cabeceiras de pedra nos barrancos, do fundo do rio até o chão.
    const depth = -RIVER_BED_Y;
    const abutment = new THREE.BoxGeometry(1, depth, BRIDGE_WIDTH + 1.2);
    for (const x of [RIVER_MIN_X + 0.5, RIVER_MAX_X - 0.5]) {
      this.mesh(abutment, stone).position.set(x, RIVER_BED_Y + depth / 2 - 0.02, z0);
    }

    // Pilares: dois troncos por pilar, do leito até as vigas, com uma travessa.
    const top = BRIDGE_RISE - PLANK_THICKNESS - BEAM_HEIGHT;
    const pillarHeight = top - RIVER_BED_Y;
    const pillar = new THREE.CylinderGeometry(0.2, 0.24, pillarHeight, 8);
    const cross = new THREE.BoxGeometry(BRIDGE_PIER_HALF_X * 2 - 0.2, 0.22, BRIDGE_WIDTH - 0.3);
    for (const x of BRIDGE_PIER_XS) {
      for (const z of [z0 - half + 0.35, z0 + half - 0.35]) {
        this.mesh(pillar, darkWood).position.set(x, RIVER_BED_Y + pillarHeight / 2, z);
      }
      this.mesh(cross, darkWood).position.set(x, top - 0.11, z0);
    }

    this.bake();
  }

  /** Peça reta de `a` a `b` (x) acompanhando o piso, `dy` acima dele. */
  private segment(a: number, b: number, dy: number, z: number, width: number, height: number, mat: THREE.Material): void {
    const ya = bridgeDeckHeight(a) + dy;
    const yb = bridgeDeckHeight(b) + dy;
    const length = Math.hypot(b - a, yb - ya);
    const m = this.mesh(new THREE.BoxGeometry(length, height, width), mat);
    m.position.set((a + b) / 2, (ya + yb) / 2, z);
    m.rotation.z = Math.atan2(yb - ya, b - a);
  }
}
