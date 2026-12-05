// Os moradores e os bichos das fazendas no cliente: seguem as posições do servidor (interpoladas,
// como os animais da praça), tocam a animação de andar e mostram os emojis. Também diz com qual
// morador o jogador pode conversar.
import * as THREE from "three";
import { FARM_TALK_FACING_DEG, FARM_TALK_RANGE } from "@jogo/shared/constants";
import { FARM_ANIMALS, FARM_NPCS } from "@jogo/shared/farms";
import { isFacingPoint, wrapAngle } from "@jogo/shared/math";
import { FARM_NPC_IDS, type FarmActorSnapshot, type FarmNpcId, type FarmSnapshot } from "@jogo/shared/protocol";
import { Animal } from "../../entities/Animal";
import { Character } from "../../entities/Character";
import { Cow } from "../../entities/farm/Cow";

/** Rapidez (1/s) com que a posição e o giro alcançam os do servidor. */
const FOLLOW_RATE = 8;
const TURN_RATE = 6;

/** O que cada um sabe fazer: andar (com a velocidade da animação), mostrar emoji e sumir. */
interface Body {
  root: THREE.Object3D;
  animate(dt: number, speed: number): void;
  emoji(emoji: string): void;
  dispose(): void;
}

interface Actor {
  body: Body;
  target: THREE.Vector3;
  targetRotY: number;
  moving: boolean;
  /** Velocidade suavizada (m/s), medida pelo quanto andou no quadro. */
  speed: number;
}

export interface FarmActorDebug {
  id: string;
  x: number;
  z: number;
  moving: boolean;
}

function characterBody(npc: FarmNpcId): Body {
  const info = FARM_NPCS[npc];
  const character = new Character(info.name, info.appearance);
  return {
    root: character.root,
    animate: (dt, speed) => character.update(dt, speed > 0.2 ? "walk" : "idle", speed),
    emoji: (e) => character.playReaction(e),
    dispose: () => character.dispose(),
  };
}

function animalBody(kind: "dog" | "horse" | "cow", color: string): Body {
  if (kind === "cow") {
    const cow = new Cow(color);
    return { root: cow.root, animate: (dt, s) => cow.update(dt, s), emoji: (e) => cow.playEmoji(e), dispose: () => cow.dispose() };
  }
  const animal = new Animal(kind, color);
  return {
    root: animal.root,
    animate: (dt, s) => animal.update(dt, s > 0.2 ? s : 0),
    emoji: (e) => animal.playEmoji(e),
    dispose: () => animal.dispose(),
  };
}

export class FarmActors {
  private readonly npcs = new Map<FarmNpcId, Actor>();
  private readonly animals = new Map<string, Actor>();

  constructor(
    private readonly scene: THREE.Scene,
    initial: FarmSnapshot,
  ) {
    for (const id of FARM_NPC_IDS) this.npcs.set(id, this.add(characterBody(id)));
    for (const info of FARM_ANIMALS) this.animals.set(info.id, this.add(animalBody(info.kind, info.color)));
    this.applySnapshot(initial, true);
  }

  private add(body: Body): Actor {
    this.scene.add(body.root);
    return { body, target: new THREE.Vector3(), targetRotY: 0, moving: false, speed: 0 };
  }

  /** Posições novas do servidor; `snap` põe todos direto no lugar (ao entrar). */
  applySnapshot(snapshot: FarmSnapshot, snap = false): void {
    const apply = (actor: Actor | undefined, s: FarmActorSnapshot) => {
      if (!actor) return;
      actor.target.set(s.x, 0, s.z);
      actor.targetRotY = s.rotationY;
      actor.moving = s.moving;
      if (snap) {
        actor.body.root.position.copy(actor.target);
        actor.body.root.rotation.y = s.rotationY;
      }
    };
    for (const s of snapshot.npcs) apply(this.npcs.get(s.id as FarmNpcId), s);
    for (const s of snapshot.animals) apply(this.animals.get(s.id), s);
  }

  update(dt: number): void {
    for (const actor of [...this.npcs.values(), ...this.animals.values()]) {
      const root = actor.body.root;
      const before = root.position.clone();
      root.position.lerp(actor.target, Math.min(1, dt * FOLLOW_RATE));
      root.rotation.y += wrapAngle(actor.targetRotY - root.rotation.y) * Math.min(1, dt * TURN_RATE);
      const measured = dt > 0 ? before.distanceTo(root.position) / dt : 0;
      actor.speed += ((actor.moving ? measured : 0) - actor.speed) * Math.min(1, dt * 6);
      actor.body.animate(dt, actor.speed);
    }
  }

  /** Um morador ou bicho mostra um emoji. */
  playReaction(actorId: string, emoji: string): void {
    (this.npcs.get(actorId as FarmNpcId) ?? this.animals.get(actorId))?.body.emoji(emoji);
  }

  /** O morador mais perto à frente do jogador, ao alcance para conversar, ou null. */
  talkTarget(player: { x: number; z: number }, rotationY: number): FarmNpcId | null {
    let best: { id: FarmNpcId; dist: number } | null = null;
    for (const [id, actor] of this.npcs) {
      const pos = actor.body.root.position;
      if (!isFacingPoint(player, rotationY, pos, FARM_TALK_RANGE, FARM_TALK_FACING_DEG)) continue;
      const dist = Math.hypot(pos.x - player.x, pos.z - player.z);
      if (!best || dist < best.dist) best = { id, dist };
    }
    return best?.id ?? null;
  }

  /** Onde o morador está agora (o desenhado). */
  npcPosition(id: FarmNpcId): { x: number; z: number } {
    const p = this.npcs.get(id)!.body.root.position;
    return { x: p.x, z: p.z };
  }

  debugInfo(): { npcs: FarmActorDebug[]; animals: FarmActorDebug[] } {
    const info = (id: string, a: Actor) => ({ id, x: a.body.root.position.x, z: a.body.root.position.z, moving: a.moving });
    return {
      npcs: [...this.npcs].map(([id, a]) => info(id, a)),
      animals: [...this.animals].map(([id, a]) => info(id, a)),
    };
  }

  dispose(): void {
    for (const actor of [...this.npcs.values(), ...this.animals.values()]) actor.body.dispose();
    this.npcs.clear();
    this.animals.clear();
  }
}
