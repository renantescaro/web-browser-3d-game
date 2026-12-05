// As construções das fazendas (fixas, de farms.ts): as três casas e o curral cercado da Benedita,
// com os colisores. As cercas são muitas cópias do mesmo pedaço: uma InstancedMesh por material.
import type RAPIER from "@dimforge/rapier3d-compat";
import * as THREE from "three";
import { FARM_CORRAL, FARM_HOUSES } from "@jogo/shared/farms";
import { freezeStatic } from "../../entities/bakeStatic";
import { FarmModels } from "../../entities/farm/FarmModels";
import type { Physics } from "../Physics";

/** O colisor da casa é um pouco menor que o modelo (beirais e varanda ficam de fora). */
const HOUSE_COLLIDER_SCALE = 0.88;
/** Espessura do colisor da cerca (m). */
const FENCE_THICKNESS = 0.2;

interface FenceSide {
  /** Começo e fim do lado (no chão). */
  from: { x: number; z: number };
  to: { x: number; z: number };
}

export class FarmBuildings {
  private readonly root = new THREE.Group();
  private readonly colliders: RAPIER.Collider[] = [];
  private readonly instanced: THREE.InstancedMesh[] = [];

  constructor(
    private readonly physics: Physics,
    scene: THREE.Scene,
  ) {
    for (const house of Object.values(FARM_HOUSES)) {
      const model = FarmModels.instantiate(house.model);
      model.position.set(house.x, 0, house.z);
      model.rotation.y = house.rotationY;
      this.root.add(model);
      const t = FarmModels.get(house.model);
      const half = {
        x: (t.width / 2) * HOUSE_COLLIDER_SCALE,
        y: t.height / 2,
        z: (t.depth / 2) * HOUSE_COLLIDER_SCALE,
      };
      this.colliders.push(physics.createStaticBox(house.x, house.z, half, house.rotationY));
    }
    this.buildCorral();
    scene.add(this.root);
    freezeStatic(this.root);
  }

  /** A cerca em volta do curral: pedaços iguais esticados para fechar cada lado sem sobra. */
  private buildCorral(): void {
    const c = FARM_CORRAL;
    const sides: FenceSide[] = [
      { from: { x: c.minX, z: c.minZ }, to: { x: c.maxX, z: c.minZ } },
      { from: { x: c.maxX, z: c.minZ }, to: { x: c.maxX, z: c.maxZ } },
      { from: { x: c.maxX, z: c.maxZ }, to: { x: c.minX, z: c.maxZ } },
      { from: { x: c.minX, z: c.maxZ }, to: { x: c.minX, z: c.minZ } },
    ];
    const fence = FarmModels.get("fence");
    const matrices: THREE.Matrix4[] = [];
    const position = new THREE.Vector3();
    const rotation = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    for (const side of sides) {
      const dx = side.to.x - side.from.x;
      const dz = side.to.z - side.from.z;
      const length = Math.hypot(dx, dz);
      const count = Math.ceil(length / fence.width);
      // O pedaço fica ao longo do x local: gira para acompanhar o lado.
      rotation.setFromAxisAngle(up, Math.atan2(-dz, dx));
      scale.set(length / count / fence.width, 1, 1);
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        position.set(side.from.x + dx * t, 0, side.from.z + dz * t);
        matrices.push(new THREE.Matrix4().compose(position, rotation, scale));
      }
      const half = { x: length / 2, y: fence.height / 2, z: FENCE_THICKNESS / 2 };
      this.colliders.push(
        this.physics.createStaticBox(side.from.x + dx / 2, side.from.z + dz / 2, half, Math.atan2(-dz, dx)),
      );
    }
    for (const mesh of FarmModels.meshes("fence")) {
      const instanced = new THREE.InstancedMesh(mesh.geometry, mesh.material, matrices.length);
      matrices.forEach((m, i) => instanced.setMatrixAt(i, m));
      instanced.computeBoundingSphere();
      instanced.castShadow = true;
      instanced.receiveShadow = true;
      this.root.add(instanced);
      this.instanced.push(instanced);
    }
  }

  dispose(): void {
    this.root.removeFromParent();
    // Geometrias e materiais são do modelo compartilhado (FarmModels); só as instâncias são daqui.
    for (const i of this.instanced) i.dispose();
    for (const c of this.colliders) this.physics.removeCollider(c);
  }
}
