import * as THREE from "three";

/** Folhas por tufo. */
const BLADES = 5;
/** Largura da base e altura de uma folha em escala 1 (m). */
const BLADE_WIDTH = 0.08;
const BLADE_HEIGHT = 0.3;
/** Cor da base (sombra entre as folhas) e da ponta. */
const BASE_COLOR = new THREE.Color(0x6b9b52);
const TIP_COLOR = new THREE.Color(0xb2da84);
/** Vento: deslocamento da ponta (m) e direção no mundo (XZ). */
const WIND_STRENGTH = 0.22;
const WIND_DIR = new THREE.Vector2(0.85, 0.5).normalize();
/**
 * Só desenha os blocos com alguma parte até esta distância (m) de quem olha: mais longe a névoa já
 * quase esconde a grama, e desenhar o mapa inteiro pesa em GPU fraca (e no SwiftShader dos testes).
 */
const VIEW_DISTANCE = 55;

/** Um tufo já sorteado: posição (pés), giro, escala e o tom (multiplica as cores das folhas). */
export interface GrassTuft {
  x: number;
  z: number;
  rotationY: number;
  scale: number;
  tint: THREE.Color;
}

/**
 * Tufo low poly: algumas folhas (um triângulo cada) abertas em leque, mais escuras na base.
 * As normais apontam para cima, como as do chão: a grama fica com a mesma luz dele, sem lado escuro.
 */
function tuftGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  for (let i = 0; i < BLADES; i++) {
    const angle = (i / BLADES) * Math.PI * 2 + i * 0.7;
    const spread = 0.04 + (i % 3) * 0.03;
    const height = BLADE_HEIGHT * (0.7 + ((i * 37) % 10) / 25);
    const cx = Math.cos(angle) * spread;
    const cz = Math.sin(angle) * spread;
    // A folha fica de lado para o centro do tufo e a ponta se inclina para fora.
    const sx = -Math.sin(angle) * (BLADE_WIDTH / 2);
    const sz = Math.cos(angle) * (BLADE_WIDTH / 2);
    const lean = 0.35 * height;
    positions.push(cx - sx, 0, cz - sz, cx + sx, 0, cz + sz, cx + Math.cos(angle) * lean, height, cz + Math.sin(angle) * lean);
    colors.push(...BASE_COLOR.toArray(), ...BASE_COLOR.toArray(), ...TIP_COLOR.toArray());
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  const normals = new Float32Array(positions.length);
  for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
  geo.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  return geo;
}

/** Material com vento no vertex shader: a ponta balança mais que a base, com fase pela posição do tufo. */
function windMaterial(time: { value: number }): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = time;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
#ifdef USE_INSTANCING
  vec2 tuft = instanceMatrix[3].xz;
  float sway = sin(uTime * 1.6 + tuft.x * 0.23 + tuft.y * 0.17) * 0.65
    + sin(uTime * 2.7 + tuft.x * 0.61 - tuft.y * 0.47) * 0.35;
  // Direção do vento levada para o espaço do tufo (que tem giro e escala próprios).
  vec3 wind = transpose(mat3(instanceMatrix)) * vec3(${WIND_DIR.x.toFixed(3)}, 0.0, ${WIND_DIR.y.toFixed(3)});
  wind.y = 0.0;
  float bend = transformed.y / ${BLADE_HEIGHT.toFixed(3)};
  transformed += normalize(wind) * sway * bend * bend * ${WIND_STRENGTH.toFixed(3)};
#endif`,
      );
    // Dos dois lados a folha usa a normal para cima (o padrão do DoubleSide a inverteria, deixando o verso escuro).
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <normal_fragment_begin>",
      THREE.ShaderChunk.normal_fragment_begin.replace("normal *= faceDirection;", ""),
    );
  };
  // Identifica o shader com vento no cache de programas do Three.js.
  material.customProgramCacheKey = () => "grass-wind";
  return material;
}

/**
 * A grama de todo o mapa: os tufos divididos em blocos (um InstancedMesh por bloco), para que o
 * frustum culling descarte os que estão fora da tela. Geometria e material são compartilhados.
 */
export class GrassField {
  readonly root = new THREE.Group();
  private readonly time = { value: 0 };
  private readonly geometry = tuftGeometry();
  private readonly material = windMaterial(this.time);

  /** `chunks`: os tufos já agrupados por bloco. */
  constructor(chunks: GrassTuft[][]) {
    const matrix = new THREE.Matrix4();
    const rotation = new THREE.Quaternion();
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    for (const tufts of chunks) {
      if (tufts.length === 0) continue;
      const mesh = new THREE.InstancedMesh(this.geometry, this.material, tufts.length);
      tufts.forEach((t, i) => {
        position.set(t.x, 0, t.z);
        rotation.setFromAxisAngle(up, t.rotationY);
        scale.setScalar(t.scale);
        mesh.setMatrixAt(i, matrix.compose(position, rotation, scale));
        mesh.setColorAt(i, t.tint);
      });
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      this.root.add(mesh);
    }
  }

  get tuftCount(): number {
    let count = 0;
    for (const child of this.root.children) if (child instanceof THREE.InstancedMesh) count += child.count;
    return count;
  }

  /** Vento e quais blocos aparecem, pela posição de quem olha (o jogador). */
  update(dt: number, viewer: THREE.Vector3): void {
    this.time.value += dt;
    for (const child of this.root.children) {
      const sphere = (child as THREE.InstancedMesh).boundingSphere;
      if (!sphere) continue;
      const dx = sphere.center.x - viewer.x;
      const dz = sphere.center.z - viewer.z;
      child.visible = Math.hypot(dx, dz) - sphere.radius < VIEW_DISTANCE;
    }
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const child of this.root.children) if (child instanceof THREE.InstancedMesh) child.dispose();
    this.geometry.dispose();
    this.material.dispose();
  }
}
