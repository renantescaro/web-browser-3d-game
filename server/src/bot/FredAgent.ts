// O que o Fred faz, a cada tick do servidor: anda pela rede do `FredNav` (às vezes correndo), pesca
// na fonte, olha as barracas, passeia pelo campo (às vezes pulando), cumprimenta quem chega perto e
// reage ao levar um soco. Tudo decorativo: ele não pesca peixe de verdade nem gasta dinheiro.
import {
  GRAVITY,
  JUMP_VELOCITY,
  KNOCKBACK_DAMPING,
  REACTIONS,
  RUN_SPEED,
  WALK_SPEED,
} from "@jogo/shared/constants";
import type { AnimState, ReactionId, Vec3 } from "@jogo/shared/protocol";
import type { FredNav, Point, Spoke } from "./FredNav.js";

/** Peso de cada atividade no sorteio. */
const ACTIVITIES = { fish: 4, stall: 2, field: 3, rest: 1 } as const;
type Activity = keyof typeof ACTIVITIES;
/** Quanto tempo (s) ele fica em cada atividade, ao chegar. */
const DURATION: Readonly<Record<Activity, readonly [number, number]>> = {
  fish: [18, 40],
  stall: [5, 10],
  field: [3, 8],
  rest: [3, 7],
};
/** Chance de ir correndo até o campo e de pular lá. */
const RUN_CHANCE = 0.35;
const JUMP_CHANCE = 0.4;
/** Pescando: intervalo (s) entre as "fisgadas" (😊 pegou, 😢 escapou). */
const FISH_BITE_INTERVAL: readonly [number, number] = [6, 12];
/** Cumprimenta quem chega a esta distância (m), no máximo uma vez a cada tantos segundos por jogador. */
const GREET_RANGE = 4;
const GREET_COOLDOWN_S = 45;
/** Reage ao soco depois deste tempo (s), já se recompondo. */
const ANGRY_DELAY_S = 0.5;
/** Abaixo desta velocidade (m/s) o empurrão acabou. */
const KNOCK_STOP = 0.3;
/** Giro máximo (rad/s) ao virar para o próximo ponto. */
const TURN_SPEED = 8;

const reaction = (emoji: (typeof REACTIONS)[number]) => REACTIONS.indexOf(emoji) as ReactionId;
const rand = (min: number, max: number) => Math.random() * (max - min) + min;

export interface FredFrame {
  position: Vec3;
  rotationY: number;
  velocity: Vec3;
  anim: AnimState;
}

export class FredAgent {
  private position: Vec3;
  private rotationY = 0;
  private velocity: Vec3 = { x: 0, y: 0, z: 0 };
  private anim: AnimState = "idle";
  /** Pontos a percorrer, em ordem; vazio = chegou e está na atividade. */
  private route: Point[] = [];
  private running = false;
  /** O raio onde ele está (null = no anel, no ponto `ring`). */
  private spoke: Spoke | null = null;
  private ring: number;
  private activity: Activity = "rest";
  private timer = 0;
  private biteTimer = 0;
  private verticalSpeed = 0;
  private knock = { x: 0, z: 0 };
  /** Onde estava ao ser empurrado: volta para lá antes de seguir. */
  private knockedFrom: Point | null = null;
  private angryTimer = 0;
  private readonly greeted = new Map<string, number>();
  private clock = 0;

  constructor(
    private readonly nav: FredNav,
    private readonly react: (reactionId: ReactionId) => void,
  ) {
    this.ring = Math.floor(Math.random() * nav.ringCount);
    const start = nav.ringPoint(this.ring);
    this.position = { x: start.x, y: 0, z: start.z };
    this.timer = rand(...DURATION.rest);
  }

  /** Levou um soco (ou batida de kart): sai deslizando e reclama. */
  push(knockback: Vec3): void {
    this.knock = { x: knockback.x, z: knockback.z };
    this.verticalSpeed = Math.max(this.verticalSpeed, knockback.y);
    this.knockedFrom ??= { x: this.position.x, z: this.position.z };
    this.angryTimer = ANGRY_DELAY_S;
  }

  update(dt: number, humans: { id: string; position: Vec3 }[]): FredFrame {
    this.clock += dt;
    const before = { ...this.position };
    if (this.angryTimer > 0) {
      this.angryTimer -= dt;
      if (this.angryTimer <= 0) this.react(reaction("😠"));
    }
    if (Math.hypot(this.knock.x, this.knock.z) > KNOCK_STOP) this.slide(dt);
    else if (this.knockedFrom) {
      // Volta ao ponto da rede onde estava e retoma o trajeto.
      this.route.unshift(this.knockedFrom);
      this.knockedFrom = null;
    } else if (this.route.length > 0) this.walk(dt);
    else this.doActivity(dt);
    this.fall(dt);
    this.greet(humans);
    this.velocity = {
      x: (this.position.x - before.x) / dt,
      y: this.verticalSpeed,
      z: (this.position.z - before.z) / dt,
    };
    return { position: { ...this.position }, rotationY: this.rotationY, velocity: this.velocity, anim: this.anim };
  }

  private slide(dt: number): void {
    this.position.x += this.knock.x * dt;
    this.position.z += this.knock.z * dt;
    const decay = Math.exp(-KNOCKBACK_DAMPING * dt);
    this.knock.x *= decay;
    this.knock.z *= decay;
    this.anim = this.position.y > 0 ? "jump" : "idle";
  }

  private fall(dt: number): void {
    if (this.position.y <= 0 && this.verticalSpeed <= 0) return;
    this.verticalSpeed += GRAVITY * dt;
    this.position.y = Math.max(0, this.position.y + this.verticalSpeed * dt);
    if (this.position.y === 0) this.verticalSpeed = 0;
    else this.anim = "jump";
  }

  private walk(dt: number): void {
    const target = this.route[0]!;
    const dx = target.x - this.position.x;
    const dz = target.z - this.position.z;
    const dist = Math.hypot(dx, dz);
    const step = (this.running ? RUN_SPEED : WALK_SPEED) * dt;
    this.turnTowards(Math.atan2(dx, dz), dt);
    if (dist <= step) {
      this.position.x = target.x;
      this.position.z = target.z;
      this.route.shift();
      if (this.route.length === 0) this.arrive();
    } else {
      this.position.x += (dx / dist) * step;
      this.position.z += (dz / dist) * step;
    }
    this.anim = this.running ? "run" : "walk";
  }

  private arrive(): void {
    this.running = false;
    this.timer = rand(...DURATION[this.activity]);
    this.biteTimer = rand(...FISH_BITE_INTERVAL);
    if (this.activity === "field" && Math.random() < JUMP_CHANCE) this.verticalSpeed = JUMP_VELOCITY;
  }

  private doActivity(dt: number): void {
    const face = this.spoke?.face;
    if (face) this.turnTowards(Math.atan2(face.x - this.position.x, face.z - this.position.z), dt);
    this.anim = this.activity === "fish" ? "fish" : "idle";
    if (this.activity === "fish") {
      this.biteTimer -= dt;
      if (this.biteTimer <= 0) {
        this.react(reaction(Math.random() < 0.7 ? "😊" : "😢"));
        this.biteTimer = rand(...FISH_BITE_INTERVAL);
      }
    }
    this.timer -= dt;
    if (this.timer <= 0) this.planNext();
  }

  /** Sorteia a próxima atividade e monta o trajeto: sair do raio, andar pelo anel e entrar no novo. */
  private planNext(): void {
    const activity = this.pickActivity();
    const spoke =
      activity === "fish"
        ? this.nav.randomFishingSpoke()
        : activity === "stall"
          ? this.nav.randomStallSpoke()
          : activity === "field"
            ? this.nav.randomFieldSpoke()
            : null;
    const route: Point[] = [];
    if (this.spoke) route.push(this.nav.ringPoint(this.spoke.ring));
    const from = this.spoke?.ring ?? this.ring;
    const to = spoke?.ring ?? Math.floor(Math.random() * this.nav.ringCount);
    route.push(...this.nav.ringWalk(from, to));
    if (spoke) route.push(spoke.end);
    this.activity = spoke || activity === "rest" ? activity : "rest";
    this.spoke = spoke;
    this.ring = to;
    this.running = activity === "field" && Math.random() < RUN_CHANCE;
    this.route = route;
    if (route.length === 0) this.arrive();
  }

  private pickActivity(): Activity {
    const entries = Object.entries(ACTIVITIES) as [Activity, number][];
    let r = Math.random() * entries.reduce((sum, [, w]) => sum + w, 0);
    for (const [activity, weight] of entries) {
      r -= weight;
      if (r < 0) return activity;
    }
    return "rest";
  }

  private greet(humans: { id: string; position: Vec3 }[]): void {
    for (const h of humans) {
      if (Math.hypot(h.position.x - this.position.x, h.position.z - this.position.z) > GREET_RANGE) continue;
      const last = this.greeted.get(h.id);
      if (last !== undefined && this.clock - last < GREET_COOLDOWN_S) continue;
      this.greeted.set(h.id, this.clock);
      this.react(reaction("😊"));
      return;
    }
  }

  private turnTowards(yaw: number, dt: number): void {
    let diff = yaw - this.rotationY;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    const max = TURN_SPEED * dt;
    this.rotationY += Math.max(-max, Math.min(max, diff));
  }
}
