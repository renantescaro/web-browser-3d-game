// O que é fixo no mapa (shared/land.ts): o chão das duas margens, o rio, a ponte e o caminho de terra.
// Não vem no `welcome`, então é montado uma vez só; os colisores do chão e do rio ficam no `Physics`,
// os da ponte (rampas, piso, corrimãos e pilares) ficam aqui.
import * as THREE from "three";
import { BRIDGE_RAMP_LENGTH, BRIDGE_RISE, BRIDGE_WIDTH, BRIDGE_Z, RIVER_BED_Y } from "@jogo/shared/constants";
import { BRIDGE_MAX_X, BRIDGE_MIN_X, EAST_LAND, WEST_LAND, type LandBounds } from "@jogo/shared/land";
import { freezeStatic } from "../entities/bakeStatic";
import { Bridge, BRIDGE_PIER_HALF_X, BRIDGE_PIER_XS } from "../entities/land/Bridge";
import { DirtPath } from "../entities/land/DirtPath";
import { River } from "../entities/land/River";
import type { Physics } from "./Physics";

const GROUND_COLOR = 0x7fb069;
/** Meia-espessura das placas do piso da ponte (m). */
const DECK_HALF_THICKNESS = 0.15;
/** Altura dos colisores dos corrimãos (m): um pouco acima do corrimão de verdade. */
const RAIL_COLLIDER_HEIGHT = 1.8;
const NO_ROTATION = { x: 0, y: 0, z: 0, w: 1 };

export class Landscape {
  private readonly river = new River();
  private readonly bridge = new Bridge();
  private readonly path = new DirtPath();
  private readonly disposables: { dispose(): void }[] = [];

  constructor(physics: Physics, scene: THREE.Scene) {
    const groundMat = new THREE.MeshStandardMaterial({ color: GROUND_COLOR, roughness: 0.95 });
    this.disposables.push(groundMat);
    for (const land of [WEST_LAND, EAST_LAND]) scene.add(this.ground(land, groundMat));

    for (const model of [this.river.root, this.bridge.root, this.path.root]) {
      scene.add(model);
      freezeStatic(model);
    }
    this.createBridgeColliders(physics);
  }

  private ground(b: Readonly<LandBounds>, mat: THREE.Material): THREE.Mesh {
    const geo = new THREE.PlaneGeometry(b.maxX - b.minX, b.maxZ - b.minZ);
    this.disposables.push(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((b.minX + b.maxX) / 2, 0, (b.minZ + b.maxZ) / 2);
    mesh.receiveShadow = true;
    freezeStatic(mesh);
    return mesh;
  }

  /** Piso da ponte: rampa, trecho reto e rampa (o topo segue `bridgeDeckHeight`), corrimãos e pilares. */
  private createBridgeColliders(physics: Physics): void {
    const halfZ = BRIDGE_WIDTH / 2;
    const ramp = (from: number, to: number) => {
      // De `from` (no chão) até `to` (no alto), inclinada em volta do eixo Z.
      const angle = Math.atan2(BRIDGE_RISE, to - from);
      const halfLength = Math.hypot(to - from, BRIDGE_RISE) / 2;
      // O centro fica abaixo do meio do topo, na direção da normal da rampa.
      const dir = Math.sign(to - from);
      const normalX = -Math.sin(angle) * dir;
      const normalY = Math.cos(angle);
      const center = {
        x: (from + to) / 2 - normalX * DECK_HALF_THICKNESS,
        y: BRIDGE_RISE / 2 - normalY * DECK_HALF_THICKNESS,
        z: BRIDGE_Z,
      };
      const half = Math.sin((angle * dir) / 2);
      physics.createFixedBox(center, { x: halfLength, y: DECK_HALF_THICKNESS, z: halfZ }, { x: 0, y: 0, z: half, w: Math.cos(angle / 2) });
    };
    const flatStart = BRIDGE_MIN_X + BRIDGE_RAMP_LENGTH;
    const flatEnd = BRIDGE_MAX_X - BRIDGE_RAMP_LENGTH;
    ramp(BRIDGE_MIN_X, flatStart);
    ramp(BRIDGE_MAX_X, flatEnd);
    physics.createFixedBox(
      { x: (flatStart + flatEnd) / 2, y: BRIDGE_RISE - DECK_HALF_THICKNESS, z: BRIDGE_Z },
      { x: (flatEnd - flatStart) / 2, y: DECK_HALF_THICKNESS, z: halfZ },
      NO_ROTATION,
    );

    // Corrimãos dos dois lados, da cabeceira de uma margem à da outra.
    const halfX = (BRIDGE_MAX_X - BRIDGE_MIN_X) / 2;
    for (const z of [BRIDGE_Z - halfZ - 0.1, BRIDGE_Z + halfZ + 0.1]) {
      physics.createFixedBox(
        { x: BRIDGE_MIN_X + halfX, y: RAIL_COLLIDER_HEIGHT / 2, z },
        { x: halfX, y: RAIL_COLLIDER_HEIGHT / 2, z: 0.1 },
        NO_ROTATION,
      );
    }

    // Pilares, do fundo do rio até o piso.
    const pierHalfY = (BRIDGE_RISE - RIVER_BED_Y) / 2;
    for (const x of BRIDGE_PIER_XS) {
      physics.createFixedBox(
        { x, y: RIVER_BED_Y + pierHalfY, z: BRIDGE_Z },
        { x: BRIDGE_PIER_HALF_X, y: pierHalfY, z: halfZ },
        NO_ROTATION,
      );
    }
  }

  /** A correnteza do rio. */
  update(dt: number): void {
    this.river.update(dt);
  }

  dispose(): void {
    this.river.dispose();
    this.bridge.dispose();
    this.path.dispose();
    for (const d of this.disposables) d.dispose();
  }
}
