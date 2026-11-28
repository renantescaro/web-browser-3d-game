import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { BUSH_VARIANTS } from "@jogo/shared/constants";
import { BUSH_TYPES, type BushType } from "@jogo/shared/protocol";
import bushesUrl from "../../assets/bushes/bushes.glb?url";

/**
 * Arbustos e plantas do "Ultimate Nature Pack" do Quaternius (CC0), num GLB só gerado por
 * `scripts/convert-bushes.mjs`: um nó por modelo (`bush_0`…), com a base no chão e em metros.
 * Geometria e materiais são compartilhados (o `BushesManager` os desenha instanciados) e vivem
 * enquanto a página viver.
 */
export interface BushTemplate {
  geometry: THREE.BufferGeometry;
  material: THREE.Material | THREE.Material[];
}

let templates: Map<string, BushTemplate> | null = null;

function readTemplate(scene: THREE.Object3D, name: string): BushTemplate {
  const object = scene.getObjectByName(name);
  // O GLTFLoader transforma um mesh com vários materiais num grupo de meshes (um por material).
  const meshes: THREE.Mesh[] = [];
  object?.traverse((o) => o instanceof THREE.Mesh && meshes.push(o));
  const first = meshes[0];
  if (!first) throw new Error(`bushes.glb sem o modelo ${name}`);
  if (meshes.length === 1) return { geometry: first.geometry, material: first.material };
  // Junta as partes de volta num só geometry com um grupo por material: uma InstancedMesh por modelo.
  const geos = meshes.map((m) => m.geometry);
  const merged = mergeGroups(geos);
  return { geometry: merged, material: meshes.map((m) => m.material as THREE.Material) };
}

/** Une geometrias indexadas (mesmos atributos) num só buffer, com um grupo para cada uma. */
function mergeGroups(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const positions: number[] = [];
  const index: number[] = [];
  const merged = new THREE.BufferGeometry();
  for (const geo of geos) {
    const pos = geo.getAttribute("position");
    const offset = positions.length / 3;
    for (let i = 0; i < pos.count; i++) positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
    const start = index.length;
    const src = geo.getIndex();
    if (src) for (let i = 0; i < src.count; i++) index.push(src.getX(i) + offset);
    else for (let i = 0; i < pos.count; i++) index.push(i + offset);
    merged.addGroup(start, index.length - start, merged.groups.length);
  }
  merged.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  merged.setIndex(index);
  return merged;
}

export const BushModels = {
  /** Baixa o GLB. Chamado na tela de entrada, junto com o WASM do Rapier. */
  async load(): Promise<void> {
    const gltf = await new GLTFLoader().loadAsync(bushesUrl);
    const map = new Map<string, BushTemplate>();
    for (const type of BUSH_TYPES) {
      for (let v = 0; v < BUSH_VARIANTS[type]; v++) map.set(`${type}_${v}`, readTemplate(gltf.scene, `${type}_${v}`));
    }
    // O GLB vem sem normais (arquivo menor); o low poly fica facetado como no original.
    for (const { material } of map.values()) {
      for (const m of Array.isArray(material) ? material : [material]) {
        if (m instanceof THREE.MeshStandardMaterial) m.flatShading = true;
      }
    }
    templates = map;
  },

  /** Modelo do arbusto; variação fora da faixa cai na primeira. */
  bush(type: BushType, variant: number): BushTemplate {
    if (!templates) throw new Error("BushModels.load() ainda não terminou");
    const t = templates.get(`${type}_${variant}`) ?? templates.get(`${type}_0`);
    if (!t) throw new Error(`modelo de arbusto desconhecido: ${type}`);
    return t;
  },
};
