// Wrapper do Rapier: mundo, chão (as duas margens e o fundo do rio), paredes invisíveis e corpos dos personagens.
import RAPIER from "@dimforge/rapier3d-compat";
import { HORSE_RIDER_RADIUS, KART_RADIUS, PHYSICS_HZ, PLAYER_HEIGHT, PLAYER_RADIUS, RIVER_BED_Y } from "@jogo/shared/constants";
import { EAST_LAND, RIVER_MAX_X, RIVER_MIN_X, WEST_LAND, WORLD_BOUNDS, type LandBounds } from "@jogo/shared/land";
import type { Vec3 } from "@jogo/shared/protocol";

/** Distância do centro da cápsula até os pés. */
export const CAPSULE_CENTER_Y = PLAYER_HEIGHT / 2;
const CAPSULE_HALF_HEIGHT = PLAYER_HEIGHT / 2 - PLAYER_RADIUS;
const WALL_HEIGHT = 20;
const WALL_THICKNESS = 1;

/** Forma do corpo de um personagem: cápsula a pé ou esfera no kart (com a base nos pés). */
/** Pessoa a pé, no kart (esfera) ou montada (cápsula larga como o cavalo). */
export type BodyShape = "person" | "kart" | "horse";

export interface CharacterBody {
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
}

let initPromise: Promise<void> | null = null;

export class Physics {
  readonly world: RAPIER.World;

  /** Carrega o WASM do Rapier (uma vez só). */
  static init(): Promise<void> {
    initPromise ??= RAPIER.init();
    return initPromise;
  }

  /** Só chame depois de `Physics.init()` resolver. */
  constructor() {
    // A gravidade é aplicada manualmente no character controller.
    this.world = new RAPIER.World({ x: 0, y: 0, z: 0 });
    this.world.timestep = 1 / PHYSICS_HZ;
    this.createGround();
    this.createWalls();
  }

  /** Os dois terrenos com o topo em y = 0 e, entre eles, o fundo do rio, mais baixo. */
  private createGround(): void {
    const slab = (b: Readonly<LandBounds>, top: number) => {
      const hx = (b.maxX - b.minX) / 2;
      const hz = (b.maxZ - b.minZ) / 2;
      const desc = RAPIER.ColliderDesc.cuboid(hx, 0.5, hz).setTranslation(b.minX + hx, top - 0.5, b.minZ + hz);
      this.world.createCollider(desc);
    };
    slab(WEST_LAND, 0);
    slab(EAST_LAND, 0);
    slab({ minX: RIVER_MIN_X, maxX: RIVER_MAX_X, minZ: WORLD_BOUNDS.minZ, maxZ: WORLD_BOUNDS.maxZ }, RIVER_BED_Y);
  }

  private createWalls(): void {
    const h = WALL_HEIGHT / 2;
    const t = WALL_THICKNESS / 2;
    const { minX, maxX, minZ, maxZ } = WORLD_BOUNDS;
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    const hx = (maxX - minX) / 2 + WALL_THICKNESS;
    const hz = (maxZ - minZ) / 2 + WALL_THICKNESS;
    const walls: [number, number, number, number][] = [
      [maxX + t, cz, t, hz],
      [minX - t, cz, t, hz],
      [cx, maxZ + t, hx, t],
      [cx, minZ - t, hx, t],
    ];
    for (const [x, z, wx, wz] of walls) {
      this.world.createCollider(RAPIER.ColliderDesc.cuboid(wx, h, wz).setTranslation(x, RIVER_BED_Y + h, z));
    }
  }

  /** Cria um corpo cinemático com cápsula, posicionado pelos pés. */
  createCharacterBody(feet: Vec3): CharacterBody {
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(feet.x, feet.y + CAPSULE_CENTER_Y, feet.z),
    );
    const collider = this.world.createCollider(this.shapeDesc("person"), body);
    return { body, collider };
  }

  /** Troca a forma do corpo (ao entrar ou sair do kart). Retorna o colisor novo. */
  replaceCharacterShape(body: RAPIER.RigidBody, old: RAPIER.Collider, shape: BodyShape): RAPIER.Collider {
    this.world.removeCollider(old, false);
    return this.world.createCollider(this.shapeDesc(shape), body);
  }

  private shapeDesc(shape: BodyShape): RAPIER.ColliderDesc {
    if (shape === "person") return RAPIER.ColliderDesc.capsule(CAPSULE_HALF_HEIGHT, PLAYER_RADIUS);
    if (shape === "horse") {
      // Mesma altura da pessoa, mais larga; o fundo continua nos pés.
      const half = Math.max(0.05, PLAYER_HEIGHT / 2 - HORSE_RIDER_RADIUS);
      return RAPIER.ColliderDesc.capsule(half, HORSE_RIDER_RADIUS);
    }
    // O corpo fica em CAPSULE_CENTER_Y acima dos pés; a esfera desce até encostar no chão.
    return RAPIER.ColliderDesc.ball(KART_RADIUS).setTranslation(0, KART_RADIUS - CAPSULE_CENTER_Y, 0);
  }

  createCharacterController(): RAPIER.KinematicCharacterController {
    const controller = this.world.createCharacterController(0.02);
    controller.setUp({ x: 0, y: 1, z: 0 });
    controller.setSlideEnabled(true);
    controller.enableSnapToGround(0.3);
    controller.enableAutostep(0.3, 0.2, false);
    controller.setMaxSlopeClimbAngle((50 * Math.PI) / 180);
    return controller;
  }

  /** Cilindro fixo apoiado no chão (ex.: tronco de árvore). */
  createStaticCylinder(x: number, z: number, height: number, radius: number): RAPIER.Collider {
    const desc = RAPIER.ColliderDesc.cylinder(height / 2, radius).setTranslation(x, height / 2, z);
    return this.world.createCollider(desc);
  }

  /** Caixa fixa apoiada no chão, girada no eixo Y (ex.: banco, placa). */
  createStaticBox(x: number, z: number, half: Vec3, rotationY: number): RAPIER.Collider {
    const desc = RAPIER.ColliderDesc.cuboid(half.x, half.y, half.z)
      .setTranslation(x, half.y, z)
      .setRotation({ x: 0, y: Math.sin(rotationY / 2), z: 0, w: Math.cos(rotationY / 2) });
    return this.world.createCollider(desc);
  }

  /** Caixa fixa em qualquer posição e rotação (ex.: as rampas da ponte, inclinadas). */
  createFixedBox(center: Vec3, half: Vec3, rotation: { x: number; y: number; z: number; w: number }): RAPIER.Collider {
    const desc = RAPIER.ColliderDesc.cuboid(half.x, half.y, half.z).setTranslation(center.x, center.y, center.z).setRotation(rotation);
    return this.world.createCollider(desc);
  }

  removeCollider(collider: RAPIER.Collider): void {
    this.world.removeCollider(collider, false);
  }

  removeBody(body: RAPIER.RigidBody): void {
    this.world.removeRigidBody(body);
  }

  removeController(controller: RAPIER.KinematicCharacterController): void {
    this.world.removeCharacterController(controller);
  }

  step(): void {
    this.world.step();
  }

  dispose(): void {
    this.world.free();
  }
}
