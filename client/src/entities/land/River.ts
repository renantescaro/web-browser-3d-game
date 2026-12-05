import * as THREE from "three";
import { RIVER_BED_Y, RIVER_WATER_Y, RIVER_WIDTH } from "@jogo/shared/constants";
import { RIVER_MAX_X, RIVER_MIN_X, WORLD_BOUNDS } from "@jogo/shared/land";
import { Model } from "../Model";

/** Tamanho (m) de cada repetição da textura da água. */
const WATER_TILE = 6;
/** Velocidade da correnteza (m/s, no sentido +Z). */
const FLOW_SPEED = 0.6;
const ROCK_COUNT = 70;

/** Textura de ondinhas (traços claros e compridos no sentido da correnteza), tingida pela cor do material. */
function rippleTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "rgb(205, 225, 240)";
  ctx.fillRect(0, 0, size, size);
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 40; i++) {
    const x = random() * size;
    const y = random() * size;
    const length = 8 + random() * 22;
    ctx.fillStyle = `rgba(255, 255, 255, ${0.25 + random() * 0.45})`;
    // Repete nas bordas para a textura emendar sem costura.
    for (const dx of [-size, 0, size]) {
      for (const dy of [-size, 0, size]) {
        ctx.beginPath();
        ctx.ellipse(x + dx, y + dy, 1 + random() * 1.5, length / 2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/**
 * O rio que separa os dois terrenos: leito de areia, barrancos de terra, pedras e a água (que não é
 * sólida) correndo devagar. Montado já nas coordenadas do mundo.
 */
export class River extends Model {
  private readonly texture: THREE.CanvasTexture;

  constructor() {
    super();
    const length = WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ;
    const centerX = (RIVER_MIN_X + RIVER_MAX_X) / 2;
    const centerZ = (WORLD_BOUNDS.minZ + WORLD_BOUNDS.maxZ) / 2;
    const depth = -RIVER_BED_Y;

    const bed = this.mesh(new THREE.PlaneGeometry(RIVER_WIDTH, length), this.mat(0x9c8a66));
    bed.rotation.x = -Math.PI / 2;
    bed.position.set(centerX, RIVER_BED_Y, centerZ);
    bed.castShadow = false;

    // Barrancos: um pouco abaixo de y = 0 para não brigar com o chão.
    const dirt = this.mat(0x6f5338);
    const bankGeo = new THREE.BoxGeometry(0.3, depth, length);
    for (const x of [RIVER_MIN_X - 0.15, RIVER_MAX_X + 0.15]) {
      this.mesh(bankGeo, dirt).position.set(x, RIVER_BED_Y + depth / 2 - 0.01, centerZ);
    }

    // Pedras no leito e encostadas nos barrancos (sempre as mesmas: sorteio com semente).
    const stone = this.mat(0x85817a, true);
    const rockGeo = new THREE.DodecahedronGeometry(1, 0);
    let seed = 11;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < ROCK_COUNT; i++) {
      const nearBank = random() < 0.6;
      const side = random() < 0.5 ? RIVER_MIN_X + 0.4 : RIVER_MAX_X - 0.4;
      const x = nearBank ? side + (random() - 0.5) * 1.2 : RIVER_MIN_X + 1 + random() * (RIVER_WIDTH - 2);
      const size = 0.25 + random() * (nearBank ? 0.55 : 0.3);
      const rock = this.mesh(rockGeo, stone);
      rock.scale.set(size * (1 + random() * 0.5), size * 0.7, size * (1 + random() * 0.6));
      rock.rotation.set(random(), random() * Math.PI * 2, random());
      rock.position.set(x, RIVER_BED_Y + size * 0.25, WORLD_BOUNDS.minZ + 2 + random() * (length - 4));
    }

    this.texture = this.track(rippleTexture());
    this.texture.repeat.set(RIVER_WIDTH / WATER_TILE, length / WATER_TILE);
    const waterMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x3b86bf,
        map: this.texture,
        roughness: 0.15,
        metalness: 0.1,
        transparent: true,
        opacity: 0.82,
      }),
    );
    const water = this.mesh(new THREE.PlaneGeometry(RIVER_WIDTH + 0.3, length), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(centerX, RIVER_WATER_Y, centerZ);
    water.castShadow = false;

    this.bake([water]);
  }

  /** A correnteza: a textura da água desliza no sentido +Z. */
  update(dt: number): void {
    this.texture.offset.y = (this.texture.offset.y + (dt * FLOW_SPEED) / WATER_TILE) % 1;
  }
}
