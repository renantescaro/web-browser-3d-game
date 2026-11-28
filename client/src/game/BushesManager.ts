import * as THREE from "three";
import type { BushData } from "@jogo/shared/protocol";
import { BushModels } from "../entities/bushes/BushModels";
import { freezeStatic } from "../entities/bakeStatic";

/**
 * Arbustos e plantas do `welcome`: decorativos e sem colisão. Cada modelo vira uma InstancedMesh
 * com todas as cópias dele (poucos draw calls para o mapa inteiro).
 */
export class BushesManager {
  private meshes: THREE.InstancedMesh[] = [];
  private list: BushData[] = [];

  constructor(private readonly scene: THREE.Scene) {}

  /** Substitui os arbustos atuais (no reconectar, o servidor pode ter reiniciado). */
  load(list: BushData[]): void {
    this.clear();
    this.list = list;
    const byModel = new Map<string, BushData[]>();
    for (const bush of list) {
      const key = `${bush.type}_${bush.variant}`;
      byModel.set(key, [...(byModel.get(key) ?? []), bush]);
    }
    const matrix = new THREE.Matrix4();
    const rotation = new THREE.Quaternion();
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    for (const bushes of byModel.values()) {
      const first = bushes[0]!;
      const { geometry, material } = BushModels.bush(first.type, first.variant);
      const mesh = new THREE.InstancedMesh(geometry, material, bushes.length);
      bushes.forEach((b, i) => {
        position.set(b.position.x, 0, b.position.z);
        rotation.setFromAxisAngle(up, b.rotationY);
        scale.setScalar(b.scale);
        mesh.setMatrixAt(i, matrix.compose(position, rotation, scale));
      });
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      this.scene.add(mesh);
      freezeStatic(mesh);
      this.meshes.push(mesh);
    }
  }

  debugInfo(): { type: string; x: number; z: number }[] {
    return this.list.map((b) => ({ type: b.type, x: b.position.x, z: b.position.z }));
  }

  /** Só tira da cena: geometria e materiais são do modelo compartilhado. */
  clear(): void {
    for (const mesh of this.meshes) mesh.removeFromParent();
    this.meshes = [];
    this.list = [];
  }
}
