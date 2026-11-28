// Otimizações dos modelos parados (barracas, praça, pista). Eles são montados com dezenas de
// primitivas, e cada malha custa um draw call (dois, com o passe de sombra) e uma matriz
// recalculada por quadro. `bakeStatic` junta as malhas paradas em uma por material e
// `freezeStatic` tira as peças paradas do recálculo de matrizes de cada quadro.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Peças com raio menor que este (m) não projetam sombra: a sombra delas mal aparece e custa um draw call. */
const SMALL_PIECE_RADIUS = 0.2;

/** Materiais iguais na prática (cada `mat(cor)` cria um novo) caem na mesma malha. */
function materialKey(m: THREE.Material): string {
  if (!(m instanceof THREE.MeshStandardMaterial) || m.type !== "MeshStandardMaterial") return m.uuid;
  return [
    m.color.getHex(),
    m.emissive.getHex(),
    m.emissiveIntensity,
    m.roughness,
    m.metalness,
    m.flatShading,
    m.side,
    m.transparent,
    m.opacity,
    m.depthWrite,
    m.vertexColors,
    m.map?.uuid ?? "",
  ].join("|");
}

/** Cópia da geometria já no espaço do `root`, só com posição, normal e uv, e sempre indexada. */
function prepare(mesh: THREE.Mesh, toRoot: THREE.Matrix4): THREE.BufferGeometry {
  const src = mesh.geometry;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", src.getAttribute("position").clone());
  const normal = src.getAttribute("normal");
  if (normal) geo.setAttribute("normal", normal.clone());
  else geo.computeVertexNormals();
  const uv = src.getAttribute("uv");
  const count = geo.getAttribute("position").count;
  geo.setAttribute("uv", uv ? uv.clone() : new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
  const index = src.getIndex();
  geo.setIndex(index ? index.clone() : [...Array(count).keys()]);
  geo.applyMatrix4(toRoot);
  // Escala negativa espelha a peça e inverte a ordem dos vértices: desfaz para a face continuar de frente.
  if (toRoot.determinant() < 0) {
    const idx = geo.getIndex()!;
    for (let i = 0; i < idx.count; i += 3) {
      const b = idx.getX(i + 1);
      idx.setX(i + 1, idx.getX(i + 2));
      idx.setX(i + 2, b);
    }
  }
  return geo;
}

/**
 * Junta as malhas paradas de `root` (fora das subárvores de `keep`, que se mexem) em uma malha por
 * material e por sombra. Peças pequenas param de projetar sombra. Devolve as geometrias novas,
 * para o dono registrar no `dispose()`; as antigas e os materiais continuam com quem os criou.
 */
export function bakeStatic(root: THREE.Object3D, keep: readonly THREE.Object3D[] = []): THREE.BufferGeometry[] {
  root.updateMatrixWorld(true);
  const toRootSpace = root.matrixWorld.clone().invert();
  const kept = new Set(keep);
  const groups = new Map<string, { material: THREE.Material; cast: boolean; receive: boolean; geos: THREE.BufferGeometry[] }>();
  const baked: THREE.Mesh[] = [];
  const visit = (obj: THREE.Object3D): void => {
    if (kept.has(obj)) return;
    const mesh = obj as THREE.Mesh;
    const plain = mesh.isMesh && !(obj instanceof THREE.InstancedMesh) && !(obj instanceof THREE.SkinnedMesh);
    if (plain && !Array.isArray(mesh.material) && mesh.visible) {
      const toRoot = toRootSpace.clone().multiply(mesh.matrixWorld);
      const geo = prepare(mesh, toRoot);
      geo.computeBoundingSphere();
      const cast = mesh.castShadow && geo.boundingSphere!.radius >= SMALL_PIECE_RADIUS;
      const key = `${materialKey(mesh.material)}#${cast}#${mesh.receiveShadow}`;
      const group = groups.get(key) ?? { material: mesh.material, cast, receive: mesh.receiveShadow, geos: [] };
      group.geos.push(geo);
      groups.set(key, group);
      baked.push(mesh);
    }
    for (const child of obj.children) visit(child);
  };
  for (const child of root.children) visit(child);

  for (const mesh of baked) mesh.removeFromParent();
  // Grupos que ficaram vazios (só tinham malhas) saem também.
  const prune = (obj: THREE.Object3D): void => {
    for (const child of [...obj.children]) prune(child);
    if (obj !== root && obj.children.length === 0 && obj.type === "Group" && !kept.has(obj)) obj.removeFromParent();
  };
  prune(root);

  const created: THREE.BufferGeometry[] = [];
  for (const { material, cast, receive, geos } of groups.values()) {
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    mesh.matrixAutoUpdate = false;
    root.add(mesh);
    created.push(merged);
  }
  return created;
}

/**
 * Tira as peças paradas do recálculo de matrizes de cada quadro: a matriz de cada uma fica pronta e
 * o render só a percorre. Chame depois de posicionar o `root`. Para mexer de novo, mude a posição
 * ou o giro e chame `root.updateMatrix()` (o render então refaz as matrizes do mundo dos filhos).
 */
export function freezeStatic(root: THREE.Object3D): void {
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    o.matrixAutoUpdate = false;
  });
}
