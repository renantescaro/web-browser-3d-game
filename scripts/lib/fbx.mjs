// Funções comuns dos scripts que convertem os FBX estáticos do "Ultimate Nature Pack" (Quaternius)
// em GLB: leitura do FBX em metros, cores corrigidas, um grupo por material e exportação binária.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** O GLTFExporter (binário) usa o FileReader do navegador; o Node só tem o Blob. */
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    void blob.arrayBuffer().then((result) => {
      this.result = result;
      this.onloadend?.();
    });
  }
};

/** Metros por unidade do pacote (o CommonTree_1 fica com ~4 m). */
export const METERS_PER_UNIT = 0.016;

/** Alguns arquivos repetem o material com sufixo do Blender (`White.001`). */
const baseName = (name) => name.replace(/\.\d+$/, "");

/** Materiais únicos por nome, dentro de um mesmo GLB. */
export function createMaterialCache() {
  const materials = new Map();
  return (source) => {
    const name = baseName(source.name);
    let m = materials.get(name);
    if (!m) {
      // O Blender grava a cor do FBX já linear, mas o FBXLoader a trata como sRGB e converte de
      // novo (fica quase preta): desfaz essa conversão.
      const raw = source.color.clone().convertLinearToSRGB();
      const color = new THREE.Color().setRGB(raw.r, raw.g, raw.b, THREE.LinearSRGBColorSpace);
      m = new THREE.MeshStandardMaterial({ name, color, roughness: 0.9 });
      materials.set(name, m);
    }
    return m;
  };
}

/** Junta os triângulos por material: um grupo (um draw call) por material, não dezenas. */
function groupByMaterial(geo, sourceMaterials, material) {
  const groups = geo.groups.length ? geo.groups : [{ start: 0, count: geo.index.count, materialIndex: 0 }];
  const byName = new Map();
  for (const g of groups) {
    const mat = material(sourceMaterials[g.materialIndex]);
    const list = byName.get(mat) ?? [];
    for (let i = g.start; i < g.start + g.count; i++) list.push(geo.index.getX(i));
    byName.set(mat, list);
  }
  const index = [];
  const mats = [];
  geo.clearGroups();
  for (const [mat, list] of byName) {
    geo.addGroup(index.length, list.length, mats.length);
    index.push(...list);
    mats.push(mat);
  }
  geo.setIndex(index);
  return mats;
}

/**
 * Lê um FBX e devolve um único Mesh em metros, com a geometria já transformada. As normais saem
 * (o cliente usa flatShading), o que deixa os vértices compartilháveis e o arquivo bem menor.
 */
export function loadMesh(dir, file, material) {
  const buf = readFileSync(join(dir, file));
  const fbx = new FBXLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "");
  fbx.scale.setScalar(METERS_PER_UNIT);
  fbx.updateMatrixWorld(true);
  const meshes = [];
  fbx.traverse((o) => o.isMesh && meshes.push(o));
  if (meshes.length !== 1) throw new Error(`${file}: esperava 1 mesh, achei ${meshes.length}`);
  const src = meshes[0];
  let geo = src.geometry.clone().applyMatrix4(src.matrixWorld);
  for (const name of Object.keys(geo.attributes)) if (name !== "position") geo.deleteAttribute(name);
  geo = mergeVertices(geo);
  const mats = groupByMaterial(geo, Array.isArray(src.material) ? src.material : [src.material], material);
  return new THREE.Mesh(geo, mats);
}

/**
 * Junta os grupos de mesmo material: o FBX costuma alternar materiais em dezenas de grupos, e o
 * GLTFExporter grava cada grupo como uma primitiva (um draw call). Deixa um grupo por material.
 */
export function consolidateGroups(geo) {
  if (geo.groups.length <= 1) return;
  if (!geo.index) geo.setIndex([...Array(geo.attributes.position.count).keys()]);
  const byMaterial = new Map();
  for (const g of geo.groups) {
    const list = byMaterial.get(g.materialIndex) ?? [];
    for (let i = g.start; i < g.start + g.count; i++) list.push(geo.index.getX(i));
    byMaterial.set(g.materialIndex, list);
  }
  const index = [];
  geo.clearGroups();
  for (const [materialIndex, list] of [...byMaterial].sort((a, b) => a[0] - b[0])) {
    geo.addGroup(index.length, list.length, materialIndex);
    index.push(...list);
  }
  geo.setIndex(index);
}

export const round = (n) => Math.round(n * 1000) / 1000;

/** Exporta o grupo como GLB binário. */
export async function writeGlb(root, output) {
  const glb = await new GLTFExporter().parseAsync(root, { binary: true });
  writeFileSync(output, Buffer.from(glb));
  return glb.byteLength;
}
