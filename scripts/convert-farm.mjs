// Converte as casas e a cerca das fazendas em client/src/assets/farm/farm.glb.
// Uso: node scripts/convert-farm.mjs <pasta FBX do "Buildings Pack" (Quaternius)> <pasta "Models" do "City Kit Suburban" (Kenney)>
//
// Os dois pacotes são CC0. Cada modelo vira um nó do GLB (ver MODELS), virado com a frente (a porta)
// para +Z, com a base no chão (y = 0) e o centro em x = z = 0, em metros. Largura (x), fundo (z) e
// altura vão em `extras` (o cliente lê como `userData`) para os colisores.
//
// O Kenney pinta os modelos com uma textura de paleta: aqui a cor de cada triângulo é lida dela e
// vira um material de cor lisa, como os do Quaternius (sem textura, um grupo por cor). As normais
// saem: o cliente usa flatShading.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { createMaterialCache, loadMesh as loadFbx, round, writeGlb } from "./lib/fbx.mjs";
import { readPng } from "./lib/png.mjs";

/**
 * Nó do GLB → arquivo de origem, giro (rad) para a porta ficar em +Z e altura final (m).
 * A paleta "variation-b" do Kenney tem telhados vermelhos, que combinam mais com fazenda.
 */
const MODELS = [
  { name: "house_porch", fbx: "House1.fbx", rotateY: 0, height: 7.2 },
  { name: "house_cottage", fbx: "House2.fbx", rotateY: 0, height: 6.8 },
  { name: "house_garage", glb: "building-type-i.glb", rotateY: 0, height: 6.2 },
  { name: "fence", glb: "fence.glb", rotateY: 0, height: 1.1 },
];
const KENNEY_PALETTE = "Textures/variation-b.png";

const [fbxDir, kenneyDir] = process.argv.slice(2);
if (!fbxDir || !kenneyDir) {
  console.error('Uso: node scripts/convert-farm.mjs <pasta FBX do Buildings Pack> <pasta "Models" do City Kit Suburban>');
  process.exit(1);
}
const output = join(import.meta.dirname, "..", "client", "src", "assets", "farm", "farm.glb");
const fbxMaterial = createMaterialCache();
const palette = readPng(join(kenneyDir, KENNEY_PALETTE));

/**
 * Cores mais próximas que isto (distância RGB, 0–255) viram a mesma: a paleta tem tons quase iguais
 * que, separados, custariam um draw call cada.
 */
const COLOR_MERGE_DISTANCE = 40;

/** Materiais de cor lisa, compartilhados entre os modelos do Kenney (a primeira cor de cada grupo vale). */
const flatMaterials = [];
function flatMaterial([r, g, b]) {
  let best = null;
  for (const entry of flatMaterials) {
    const d = Math.hypot(entry.rgb[0] - r, entry.rgb[1] - g, entry.rgb[2] - b);
    if (d < COLOR_MERGE_DISTANCE && (!best || d < best.d)) best = { entry, d };
  }
  if (best) return best.entry.material;
  const hex = ((r << 16) | (g << 8) | b).toString(16).padStart(6, "0");
  const material = new THREE.MeshStandardMaterial({ name: `k_${hex}`, color: new THREE.Color(`#${hex}`), roughness: 0.9 });
  flatMaterials.push({ rgb: [r, g, b], material });
  return material;
}

/** Tira a textura do GLB (o Node não carrega imagens): devolve o GLB só com a geometria. */
function withoutTextures(buf) {
  const jsonLength = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLength).toString());
  delete json.images;
  delete json.textures;
  delete json.samplers;
  for (const m of json.materials ?? []) delete m.pbrMetallicRoughness?.baseColorTexture;
  let text = JSON.stringify(json);
  while (text.length % 4) text += " ";
  const jsonChunk = Buffer.from(text);
  const rest = buf.subarray(20 + jsonLength);
  const header = Buffer.alloc(20);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(20 + jsonChunk.length + rest.length, 8);
  header.writeUInt32LE(jsonChunk.length, 12);
  header.writeUInt32LE(0x4e4f534a, 16);
  const out = Buffer.concat([header, jsonChunk, rest]);
  return out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength);
}

/** Lê um modelo do Kenney e pinta cada triângulo com a cor da paleta no centro do seu UV. */
async function loadKenney(file) {
  const gltf = await new GLTFLoader().parseAsync(withoutTextures(readFileSync(join(kenneyDir, "GLB format", file))), "");
  gltf.scene.updateMatrixWorld(true);
  const byColor = new Map();
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    geo.applyMatrix4(o.matrixWorld);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let t = 0; t < pos.count; t += 3) {
      const u = (uv.getX(t) + uv.getX(t + 1) + uv.getX(t + 2)) / 3;
      const v = (uv.getY(t) + uv.getY(t + 1) + uv.getY(t + 2)) / 3;
      const material = flatMaterial(palette.pixel(Math.floor(u * palette.width), Math.floor(v * palette.height)));
      const list = byColor.get(material) ?? [];
      for (let k = 0; k < 3; k++) list.push(pos.getX(t + k), pos.getY(t + k), pos.getZ(t + k));
      byColor.set(material, list);
    }
  });
  const positions = [];
  const groups = [];
  const materials = [];
  for (const [material, list] of byColor) {
    groups.push({ start: positions.length / 3, count: list.length / 3, materialIndex: materials.length });
    positions.push(...list);
    materials.push(material);
  }
  let geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  for (const g of groups) geo.addGroup(g.start, g.count, g.materialIndex);
  geo = mergeVertices(geo);
  return new THREE.Mesh(geo, materials);
}

/** Gira, põe na escala, apoia no chão e centraliza; guarda as medidas no userData. */
function place(mesh, model) {
  const geo = mesh.geometry;
  geo.rotateY(model.rotateY);
  geo.computeBoundingBox();
  const size = geo.boundingBox.getSize(new THREE.Vector3());
  geo.scale(model.height / size.y, model.height / size.y, model.height / size.y);
  geo.computeBoundingBox();
  const box = geo.boundingBox;
  geo.translate(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
  geo.computeBoundingBox();
  const final = geo.boundingBox.getSize(new THREE.Vector3());
  mesh.name = model.name;
  mesh.userData = { width: round(final.x), depth: round(final.z), height: round(final.y) };
  return mesh;
}

const root = new THREE.Group();
root.name = "Farm";
for (const model of MODELS) {
  const mesh = model.fbx ? loadFbx(fbxDir, model.fbx, fbxMaterial) : await loadKenney(model.glb);
  root.add(place(mesh, model));
  const tris = (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3;
  const { width, depth, height } = mesh.userData;
  console.log(`${model.name}: ${width} × ${depth} m, altura ${height} m, ${tris} triângulos, ${mesh.material.length} materiais`);
}
const bytes = await writeGlb(root, output);
console.log(`farm.glb: ${(bytes / 1024).toFixed(0)} KB`);
