// Converte arbustos e plantas do "Ultimate Nature Pack" do Quaternius (CC0) em
// client/src/assets/bushes/bushes.glb.
// Uso: node scripts/convert-bushes.mjs <pasta FBX do pacote>
//
// Cada modelo vira um nó do GLB chamado `<tipo>_<variação>` (ex.: `bush_0`), com a base no chão,
// centrado em XZ e em metros. No pacote eles têm a escala das árvores (um arbusto com ~2 m, metade
// de uma árvore); aqui cada um é reduzido para a altura de `HEIGHTS`. O raio (metade da largura média)
// vai em `extras` (o cliente lê como `userData`). A leitura do FBX fica em `lib/fbx.mjs`.
import { join } from "node:path";
import * as THREE from "three";
import { createMaterialCache, loadMesh, round, writeGlb } from "./lib/fbx.mjs";

/**
 * Tipo do jogo (BUSH_VARIANTS em constants.ts) → arquivos (um por variação) e altura final (m).
 * O Plant_2 (muda com tronco) ficou de fora.
 */
const TYPES = {
  bush: { files: ["Bush_1", "Bush_2"], height: 1.05 },
  berries: { files: ["BushBerries_1", "BushBerries_2"], height: 1.05 },
  flowers: { files: ["Flowers", "Plant_5"], height: 0.75 },
  plant: { files: ["Plant_1", "Plant_3", "Plant_4"], height: 0.6 },
};

const inputDir = process.argv[2];
if (!inputDir) {
  console.error("Uso: node scripts/convert-bushes.mjs <pasta com os .fbx>");
  process.exit(1);
}
const output = join(import.meta.dirname, "..", "client", "src", "assets", "bushes", "bushes.glb");
const material = createMaterialCache();

/** Põe a base no chão, centra em XZ e reduz para a altura pedida. */
function place(mesh, name, height) {
  const geo = mesh.geometry;
  geo.computeBoundingBox();
  const box = geo.boundingBox;
  const center = box.getCenter(new THREE.Vector3());
  geo.translate(-center.x, -box.min.y, -center.z);
  const k = height / (box.max.y - box.min.y);
  geo.scale(k, k, k);
  geo.computeBoundingBox();
  const size = geo.boundingBox.getSize(new THREE.Vector3());
  mesh.name = name;
  mesh.userData = { height: round(size.y), radius: round((size.x + size.z) / 4) };
  return mesh;
}

const root = new THREE.Group();
root.name = "Bushes";
for (const [type, { files, height }] of Object.entries(TYPES)) {
  files.forEach((file, v) => {
    const mesh = place(loadMesh(inputDir, `${file}.fbx`, material), `${type}_${v}`, height);
    root.add(mesh);
    console.log(`${mesh.name} (${file}): altura ${mesh.userData.height} m, raio ${mesh.userData.radius} m`);
  });
}

const bytes = await writeGlb(root, output);
console.log(`bushes.glb: ${(bytes / 1024).toFixed(0)} KB`);
