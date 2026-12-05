import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { FarmHouseModel } from "@jogo/shared/farms";
import farmUrl from "../../assets/farm/farm.glb?url";

/**
 * Casas e cerca das fazendas num GLB só, gerado por `scripts/convert-farm.mjs` a partir do
 * "Buildings Pack" do Quaternius e do "City Kit Suburban" do Kenney (CC0): um nó por modelo, com a
 * porta para +Z, a base no chão e o centro na origem, em metros. Geometrias e materiais são
 * compartilhados por todas as cópias e vivem enquanto a página viver.
 */
export interface FarmTemplate {
  /** Um Mesh, ou um Group com um Mesh por material (é assim que o GLTFLoader lê várias primitivas). */
  object: THREE.Object3D;
  width: number;
  depth: number;
  height: number;
}

export type FarmModelName = FarmHouseModel | "fence";
const NAMES: readonly FarmModelName[] = ["house_porch", "house_cottage", "house_garage", "fence"];

let templates: Map<FarmModelName, FarmTemplate> | null = null;

function readTemplate(scene: THREE.Object3D, name: string): FarmTemplate {
  const object = scene.getObjectByName(name);
  if (!object) throw new Error(`farm.glb sem o modelo ${name}`);
  const { width, depth, height } = object.userData as Record<string, unknown>;
  if (typeof width !== "number" || typeof depth !== "number" || typeof height !== "number") {
    throw new Error(`farm.glb: medidas de ${name}`);
  }
  object.removeFromParent();
  object.position.set(0, 0, 0);
  return { object, width, depth, height };
}

export const FarmModels = {
  /** Baixa o GLB. Chamado na tela de entrada, junto com o WASM do Rapier. */
  async load(): Promise<void> {
    const gltf = await new GLTFLoader().loadAsync(farmUrl);
    gltf.scene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.castShadow = true;
      obj.receiveShadow = true;
      // O GLB vem sem normais (arquivo menor); o low poly fica facetado.
      for (const m of Array.isArray(obj.material) ? obj.material : [obj.material]) {
        if (m instanceof THREE.MeshStandardMaterial) m.flatShading = true;
      }
    });
    templates = new Map(NAMES.map((name) => [name, readTemplate(gltf.scene, name)]));
  },

  get(name: FarmModelName): FarmTemplate {
    const t = templates?.get(name);
    if (!t) throw new Error(`FarmModels.load() ainda não terminou (${name})`);
    return t;
  },

  /** Cópia do modelo (geometria e materiais compartilhados). */
  instantiate(name: FarmModelName): THREE.Object3D {
    return this.get(name).object.clone();
  },

  /** As malhas do modelo (uma por material), para desenhar muitas cópias com InstancedMesh. */
  meshes(name: FarmModelName): THREE.Mesh[] {
    const list: THREE.Mesh[] = [];
    this.get(name).object.traverse((o) => {
      if (o instanceof THREE.Mesh) list.push(o);
    });
    return list;
  },
};
