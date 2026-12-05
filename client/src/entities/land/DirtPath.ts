import * as THREE from "three";
import { DIRT_PATH_CLEARING_RADIUS, DIRT_PATH_WIDTH } from "@jogo/shared/constants";
import { DIRT_PATH_END, DIRT_PATH_POINTS } from "@jogo/shared/land";

/** Altura do caminho acima do chão (m): o bastante para não piscar com ele. */
const LIFT = 0.02;
/** Faixas no sentido da largura (mais vértices = mais variação de cor). */
const ACROSS = 6;
const DIRT = new THREE.Color(0x9a7650);
const DARK_DIRT = new THREE.Color(0x7a5a3a);

/** Ruído determinístico (0 a 1) por ponto: o caminho fica igual em todos os clientes. */
function hash(x: number, z: number): number {
  const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/** Cor de terra com manchas; mais escura na beira, onde encosta na grama. */
function dirtColor(x: number, z: number, edge: number, out: number[]): void {
  const c = DIRT.clone().lerp(DARK_DIRT, Math.min(1, hash(x, z) * 0.6 + edge * edge * 0.7));
  out.push(c.r, c.g, c.b);
}

function material(order: number): THREE.MeshStandardMaterial {
  // polygonOffset: o caminho ganha do chão (e a clareira, do caminho) na disputa de profundidade.
  return new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
    polygonOffset: true,
    polygonOffsetFactor: -order,
    polygonOffsetUnits: -order,
  });
}

/**
 * O caminho de terra da outra margem: uma faixa que começa no fim da ponte, serpenteia de leve e
 * termina numa clareira redonda. A beira varia um pouco de largura para não parecer régua.
 */
export class DirtPath {
  readonly root = new THREE.Group();
  private readonly disposables: { dispose(): void }[] = [];

  constructor() {
    this.root.add(this.strip(), this.clearing());
  }

  private strip(): THREE.Mesh {
    // Para um pouco antes da clareira, que cobre o fim.
    const points = DIRT_PATH_POINTS.filter(
      (p) => Math.hypot(p.x - DIRT_PATH_END.x, p.z - DIRT_PATH_END.z) > DIRT_PATH_CLEARING_RADIUS - 1.5,
    );
    const positions: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    points.forEach((p, i) => {
      const prev = points[Math.max(0, i - 1)]!;
      const next = points[Math.min(points.length - 1, i + 1)]!;
      const len = Math.hypot(next.x - prev.x, next.z - prev.z) || 1;
      // Normal à direita do sentido do caminho.
      const nx = -(next.z - prev.z) / len;
      const nz = (next.x - prev.x) / len;
      const left = (DIRT_PATH_WIDTH / 2) * (0.9 + hash(p.x, 1) * 0.2);
      const right = (DIRT_PATH_WIDTH / 2) * (0.9 + hash(p.x, 2) * 0.2);
      for (let j = 0; j <= ACROSS; j++) {
        const u = j / ACROSS;
        const offset = -left + u * (left + right);
        const x = p.x + nx * offset;
        const z = p.z + nz * offset;
        positions.push(x, LIFT, z);
        dirtColor(x, z, Math.abs(u * 2 - 1), colors);
      }
      if (i === 0) return;
      const row = (ACROSS + 1) * i;
      const prevRow = row - (ACROSS + 1);
      for (let j = 0; j < ACROSS; j++) {
        // Ordem anti-horária vista de cima: a normal sai para +Y.
        indices.push(prevRow + j, prevRow + j + 1, row + j, prevRow + j + 1, row + j + 1, row + j);
      }
    });
    return this.build(positions, colors, indices, 1);
  }

  private clearing(): THREE.Mesh {
    const segments = 40;
    const rings = 4;
    const positions: number[] = [DIRT_PATH_END.x, LIFT, DIRT_PATH_END.z];
    const colors: number[] = [];
    dirtColor(DIRT_PATH_END.x, DIRT_PATH_END.z, 0, colors);
    const indices: number[] = [];
    for (let r = 1; r <= rings; r++) {
      for (let s = 0; s < segments; s++) {
        const angle = (s / segments) * Math.PI * 2;
        // A borda varia de raio; os anéis de dentro acompanham.
        const wobble = 0.88 + hash(s, 3) * 0.24;
        const radius = (DIRT_PATH_CLEARING_RADIUS * r * (r === rings ? wobble : 1)) / rings;
        const x = DIRT_PATH_END.x + Math.cos(angle) * radius;
        const z = DIRT_PATH_END.z + Math.sin(angle) * radius;
        positions.push(x, LIFT, z);
        dirtColor(x, z, r / rings, colors);
      }
    }
    const at = (r: number, s: number) => (r === 0 ? 0 : 1 + (r - 1) * segments + (s % segments));
    for (let s = 0; s < segments; s++) indices.push(0, at(1, s + 1), at(1, s));
    for (let r = 1; r < rings; r++) {
      for (let s = 0; s < segments; s++) {
        indices.push(at(r, s), at(r, s + 1), at(r + 1, s), at(r, s + 1), at(r + 1, s + 1), at(r + 1, s));
      }
    }
    return this.build(positions, colors, indices, 2);
  }

  private build(positions: number[], colors: number[], indices: number[], order: number): THREE.Mesh {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mat = material(order);
    this.disposables.push(geo, mat);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    return mesh;
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const d of this.disposables) d.dispose();
  }
}
