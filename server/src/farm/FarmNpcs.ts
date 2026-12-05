// Os moradores das fazendas e o que cada um faz o dia todo:
// - Chico anda em zigue-zague na frente de casa, devagar, parando para tomar fôlego.
// - Cleitinho fica um tempo em casa e sai andando pelas fazendas (casas dos vizinhos, campo, clareira).
// - Benedita vai e volta entre a varanda e a cerca do curral, chamando os bichos para um carinho.
import { BENEDITA_WALK_SPEED, CHICO_WALK_SPEED, CLEITINHO_WALK_SPEED } from "@jogo/shared/constants";
import { beneditaFenceSpots, chicoZigzag, FARM_HOUSES, houseFront } from "@jogo/shared/farms";
import { forwardFromYaw } from "@jogo/shared/math";
import type { FarmNpcId } from "@jogo/shared/protocol";
import type { FarmNav } from "./FarmNav.js";
import { insidePen, type PenAnimal } from "./FarmAnimals.js";
import { Walker, type Point } from "./Walker.js";

const rand = (min: number, max: number) => Math.random() * (max - min) + min;
const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;

/** Ponto à frente da casa (olhando para fora dela), para ficar parado no quintal. */
function lookingOut(npc: FarmNpcId): Point {
  const h = FARM_HOUSES[npc];
  const f = forwardFromYaw(h.rotationY);
  const yard = houseFront(npc, 2.5);
  return { x: yard.x + f.x * 10, z: yard.z + f.z * 10 };
}

export interface FarmNpc {
  readonly id: FarmNpcId;
  readonly walker: Walker;
  update(dt: number): void;
}

/** Chico: zigue-zague na frente de casa, ida e volta. */
export class Chico implements FarmNpc {
  readonly id = "chico";
  readonly walker: Walker;
  private readonly points = chicoZigzag();
  private index = 0;
  private direction = 1;

  constructor() {
    this.walker = new Walker(this.id, this.points[0]!, FARM_HOUSES.chico.rotationY, CHICO_WALK_SPEED);
  }

  update(dt: number): void {
    if (this.walker.idle) {
      const next = this.index + this.direction;
      if (next < 0 || next >= this.points.length) {
        // Na ponta: vira e descansa um pouco olhando o caminho.
        this.direction = -this.direction;
        this.walker.wait(rand(2, 5), lookingOut("chico"));
      } else {
        this.index = next;
        this.walker.setRoute([this.points[next]!]);
        // De vez em quando para no meio para tomar fôlego.
        if (Math.random() < 0.15) this.walker.wait(rand(3, 7));
      }
    }
    this.walker.update(dt);
  }
}

/** Cleitinho: em casa um tempo, depois um passeio de 2 a 4 paradas pelas fazendas e de volta. */
export class Cleitinho implements FarmNpc {
  readonly id = "cleitinho";
  readonly walker: Walker;
  private readonly home: number;
  private readonly destinations: number[];
  private stopsLeft = 0;

  constructor(private readonly nav: FarmNav) {
    this.home = nav.nearest(houseFront("cleitinho", 2.5));
    this.walker = new Walker(this.id, nav.nodes[this.home]!, FARM_HOUSES.cleitinho.rotationY, CLEITINHO_WALK_SPEED);
    // Aonde ele vai: a frente das outras casas, a clareira e os pontos do campo.
    const others = (["chico", "benedita"] as const).map((npc) => nav.nearest(houseFront(npc, 2.5)));
    this.destinations = [...others, ...others, ...nav.fieldNodes, nav.nearest({ x: 226, z: 7 })];
    this.walker.wait(rand(4, 10), lookingOut("cleitinho"));
  }

  update(dt: number): void {
    if (this.walker.idle) {
      if (this.stopsLeft > 0) {
        this.stopsLeft--;
        this.go(pick(this.destinations));
      } else if (this.atHome()) {
        this.stopsLeft = Math.floor(rand(2, 5));
        this.walker.wait(rand(8, 16), lookingOut("cleitinho"));
      } else {
        this.go(this.home);
      }
    }
    this.walker.update(dt);
  }

  private atHome(): boolean {
    const home = this.nav.nodes[this.home]!;
    return Math.hypot(home.x - this.walker.x, home.z - this.walker.z) < 1;
  }

  /** Sai para `node` depois de olhar em volta um pouco (sem caminho, só espera e tenta outro). */
  private go(node: number): void {
    this.walker.setRoute(this.nav.route(this.walker.position, node));
    this.walker.wait(rand(1.5, 4));
  }
}

/** Emojis da Benedita com os bichos. */
const BENEDITA_REACTIONS = ["❤️", "😊", "🥰", "😄"] as const;
/** Quanto tempo (s) ela espera um bicho chegar na cerca. */
const CALL_TIMEOUT = 12;

/** Benedita: da varanda para a cerca do curral, onde chama um bicho e faz um carinho. */
export class Benedita implements FarmNpc {
  readonly id = "benedita";
  readonly walker: Walker;
  private readonly porch: number;
  private readonly spots: number[];
  /** Na cerca, esperando o bicho chamado. */
  private calling: { animal: PenAnimal; spot: Point; timeLeft: number } | null = null;
  private atFence = false;

  constructor(
    private readonly nav: FarmNav,
    private readonly animals: readonly PenAnimal[],
    private readonly react: (actorId: string, emoji: string) => void,
  ) {
    this.porch = nav.nearest(houseFront("benedita", 2.5));
    this.spots = beneditaFenceSpots().map((p) => nav.nearest(p));
    this.walker = new Walker(this.id, nav.nodes[this.porch]!, FARM_HOUSES.benedita.rotationY, BENEDITA_WALK_SPEED);
    this.walker.wait(rand(2, 6), lookingOut("benedita"));
  }

  update(dt: number): void {
    if (this.calling) this.updateCall(dt);
    else if (this.walker.idle) {
      if (this.atFence) this.callAnimal();
      else this.next();
    }
    this.walker.update(dt);
  }

  /** Escolhe a próxima parada: quase sempre a cerca, às vezes a varanda. */
  private next(): void {
    const toPorch = Math.random() < 0.3;
    const node = toPorch ? this.porch : pick(this.spots);
    this.walker.setRoute(this.nav.route(this.walker.position, node));
    this.atFence = !toPorch;
    if (toPorch) this.walker.wait(0.5);
  }

  /** Chegou na cerca: chama o bicho mais perto e fica olhando para o curral. */
  private callAnimal(): void {
    this.atFence = false;
    const spot = this.walker.position;
    const animal = this.animals.reduce<PenAnimal | null>((best, a) => {
      const d = Math.hypot(a.walker.x - spot.x, a.walker.z - spot.z);
      return !best || d < Math.hypot(best.walker.x - spot.x, best.walker.z - spot.z) ? a : best;
    }, null);
    if (!animal) return;
    animal.callTo(spot);
    this.calling = { animal, spot, timeLeft: CALL_TIMEOUT };
    this.walker.wait(CALL_TIMEOUT, insidePen(spot));
  }

  private updateCall(dt: number): void {
    const call = this.calling!;
    call.timeLeft -= dt;
    if (call.animal.arrivedNear(call.spot)) {
      this.react(this.id, pick(BENEDITA_REACTIONS));
      this.react(call.animal.id, "❤️");
      call.animal.release(call.spot);
      this.walker.hold(rand(3, 6), call.animal.walker.position);
      this.calling = null;
    } else if (call.timeLeft <= 0) {
      call.animal.release(call.spot);
      this.calling = null;
    }
  }
}
