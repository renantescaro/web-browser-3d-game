// Os bichos das fazendas (decorativos: ninguém monta nem dá peixe). Os do curral passeiam dentro da
// cerca e vão até a Benedita quando ela chama; os cachorros acompanham o Cleitinho aonde ele for.
import { FARM_DOG_MAX_SPEED, FARM_PEN_ANIMAL_SPEED } from "@jogo/shared/constants";
import { FARM_CORRAL } from "@jogo/shared/farms";
import { localToWorldXZ, wrapAngle } from "@jogo/shared/math";
import type { FarmActorSnapshot } from "@jogo/shared/protocol";
import { Walker, type Point } from "./Walker.js";

/** Distância (m) da cerca por dentro: os bichos não encostam nela. */
const PEN_INSET = 1.5;
/** Espera (s) entre um passeio e outro no curral. */
const PEN_REST = { min: 2, max: 7 } as const;

const rand = (min: number, max: number) => Math.random() * (max - min) + min;

/** Ponto de dentro do curral mais perto de `p`. */
export function insidePen(p: Point): Point {
  const c = FARM_CORRAL;
  return {
    x: Math.min(c.maxX - PEN_INSET, Math.max(c.minX + PEN_INSET, p.x)),
    z: Math.min(c.maxZ - PEN_INSET, Math.max(c.minZ + PEN_INSET, p.z)),
  };
}

function randomInPen(): Point {
  const c = FARM_CORRAL;
  return { x: rand(c.minX + PEN_INSET, c.maxX - PEN_INSET), z: rand(c.minZ + PEN_INSET, c.maxZ - PEN_INSET) };
}

/** Cavalo ou vaca do curral. */
export class PenAnimal {
  readonly walker: Walker;
  /** Indo até a Benedita (não sorteia passeio no caminho). */
  private called = false;

  constructor(id: string) {
    this.walker = new Walker(id, randomInPen(), rand(0, Math.PI * 2), FARM_PEN_ANIMAL_SPEED);
    this.walker.wait(rand(0, PEN_REST.max));
  }

  get id(): string {
    return this.walker.id;
  }

  /** A Benedita chamou: vai até o ponto de dentro da cerca mais perto dela e fica olhando para ela. */
  callTo(p: Point): void {
    this.called = true;
    this.walker.setRoute([insidePen(p)]);
  }

  /** Chegou perto da Benedita? */
  arrivedNear(p: Point): boolean {
    return this.walker.idle && Math.hypot(this.walker.x - p.x, this.walker.z - p.z) < 3;
  }

  /** Fica um pouco com a Benedita e depois volta a passear. */
  release(face: Point): void {
    this.called = false;
    this.walker.wait(rand(3, 6), face);
  }

  update(dt: number): void {
    if (this.walker.idle && !this.called) {
      this.walker.setRoute([randomInPen()]);
      this.walker.wait(rand(PEN_REST.min, PEN_REST.max));
    }
    this.walker.update(dt);
  }

  snapshot(): FarmActorSnapshot {
    return this.walker.snapshot();
  }
}

/** Velocidade base (m/s) do cachorro e quanto acelera por metro de atraso. */
const DOG_SPEED = 2.2;
const DOG_CATCH_UP = 0.9;
/** Perto o bastante do lugar dele (m): para. */
const DOG_SETTLE = 0.5;
/** Com o dono parado, o cachorro fuça em volta dele (raio, m) e troca de lugar a cada tanto (s). */
const SNIFF_RADIUS = 3.5;
const SNIFF_INTERVAL = { min: 3, max: 7 } as const;

/** Cachorro do Cleitinho: fica num lugar em volta dele (atrás, de um lado) e corre para alcançá-lo. */
export class FarmDog {
  x: number;
  z: number;
  rotationY = 0;
  moving = false;
  /** Lugar dele em volta do dono (m, no espaço do dono: x para o lado, z para a frente). */
  private offset: Point;
  private sniffTimer = rand(SNIFF_INTERVAL.min, SNIFF_INTERVAL.max);

  constructor(
    readonly id: string,
    start: Point,
    private readonly side: number,
  ) {
    this.x = start.x + side;
    this.z = start.z;
    this.offset = this.followOffset();
  }

  /** Andando: atrás e de um lado do dono. */
  private followOffset(): Point {
    return { x: this.side * 1.2, z: -1.6 - Math.random() * 0.6 };
  }

  update(dt: number, owner: { x: number; z: number; rotationY: number; moving: boolean }): void {
    if (owner.moving) {
      this.offset = this.followOffset();
    } else if ((this.sniffTimer -= dt) <= 0) {
      // Dono parado: escolhe outro canto em volta dele para fuçar.
      this.sniffTimer = rand(SNIFF_INTERVAL.min, SNIFF_INTERVAL.max);
      const angle = rand(0, Math.PI * 2);
      const r = rand(1.2, SNIFF_RADIUS);
      this.offset = { x: Math.cos(angle) * r, z: Math.sin(angle) * r };
    }
    const target = localToWorldXZ(owner, owner.rotationY, this.offset.x, this.offset.z);
    const dx = target.x - this.x;
    const dz = target.z - this.z;
    const dist = Math.hypot(dx, dz);
    this.moving = dist > DOG_SETTLE;
    if (!this.moving) {
      // Parado: olha para o dono.
      this.turn(Math.atan2(owner.x - this.x, owner.z - this.z), dt);
      return;
    }
    const speed = Math.min(FARM_DOG_MAX_SPEED, DOG_SPEED + dist * DOG_CATCH_UP);
    const step = Math.min(dist, speed * dt);
    this.x += (dx / dist) * step;
    this.z += (dz / dist) * step;
    this.turn(Math.atan2(dx, dz), dt);
  }

  private turn(angle: number, dt: number): void {
    this.rotationY = wrapAngle(this.rotationY + wrapAngle(angle - this.rotationY) * Math.min(1, dt * 6));
  }

  snapshot(): FarmActorSnapshot {
    return { id: this.id, x: this.x, z: this.z, rotationY: this.rotationY, moving: this.moving };
  }
}
