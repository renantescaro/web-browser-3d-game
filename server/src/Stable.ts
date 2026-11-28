// Cavalos com sela, doma e montaria, com autoridade do servidor. A sela sai do inventário e fica
// no cavalo para sempre. Montar num cavalo que este jogador não domou começa a doma (o minigame
// roda no cliente); ela só vale depois de `TAME_MIN_MS`. Montado, o cavalo acompanha o cavaleiro.
import { HORSE_ACTION_COOLDOWN_MS, HORSE_RANGE, TAME_MIN_MS } from "@jogo/shared/constants";
import { countOf, withItem, type Inventory } from "@jogo/shared/inventory";
import { distanceXZ } from "@jogo/shared/math";
import type { ClientToServerEvents, HorseStateMessage, ServerToClientEvents } from "@jogo/shared/protocol";
import type { Socket } from "socket.io";
import type { AnimalAgent } from "./Animals.js";
import type { Room } from "./Room.js";
import { parseHorseTarget, parseTameHorse } from "./validation.js";

/** Folga (m) na distância até o cavalo: latência e a interpolação do cavalo no cliente. */
const DISTANCE_SLACK = 1.5;

const IDLE: HorseStateMessage = { phase: "idle", animalId: null };

export class Stable {
  private readonly lastActionAt = new Map<string, number>();
  /** Quem está domando: o cavalo e quando montou (ms). */
  private readonly taming = new Map<string, { horse: AnimalAgent; since: number }>();

  constructor(
    private readonly animals: readonly AnimalAgent[],
    private readonly room: Room,
  ) {}

  /** O cavalo em que o jogador está (montado ou domando), ou null. */
  horseOf(playerId: string): AnimalAgent | null {
    return this.animals.find((a) => a.riderId === playerId) ?? null;
  }

  /** Põe a sela do inventário num cavalo sem sela, perto. Retorna o novo inventário ou null. */
  saddle(playerId: string, animalId: string): Inventory | null {
    const inventory = this.room.inventoryOf(playerId);
    const horse = this.nearHorse(playerId, animalId);
    if (!inventory || !horse || horse.saddled || countOf(inventory, "saddle") < 1) return null;
    if (this.horseOf(playerId) || !this.allow(playerId)) return null;
    const next = withItem(inventory, "saddle", -1);
    this.room.setInventory(playerId, next);
    horse.saddled = true;
    return next;
  }

  /** Monta num cavalo com sela e livre: direto se este jogador o domou, senão começa a doma. */
  mount(playerId: string, animalId: string): HorseStateMessage | null {
    const horse = this.nearHorse(playerId, animalId);
    if (!horse?.saddled || horse.riderId || this.horseOf(playerId) || !this.allow(playerId)) return null;
    horse.riderId = playerId;
    if (horse.tamedBy === playerId) return { phase: "riding", animalId: horse.id };
    horse.bucking = true;
    this.taming.set(playerId, { horse, since: Date.now() });
    return { phase: "taming", animalId: horse.id };
  }

  /** Fim da doma: vale se o cliente conseguiu e já passou o tempo mínimo; senão o jogador cai. */
  tame(playerId: string, success: boolean): HorseStateMessage | null {
    const attempt = this.taming.get(playerId);
    if (!attempt || attempt.horse.riderId !== playerId) return null;
    this.taming.delete(playerId);
    const horse = attempt.horse;
    horse.bucking = false;
    if (success && Date.now() - attempt.since >= TAME_MIN_MS) {
      horse.tamedBy = playerId;
      return { phase: "riding", animalId: horse.id };
    }
    horse.riderId = null;
    return IDLE;
  }

  /** Desce do cavalo (ou desiste da doma). O cavalo fica onde está, com a sela. */
  dismount(playerId: string): HorseStateMessage | null {
    if (!this.horseOf(playerId)) return null;
    this.release(playerId);
    return IDLE;
  }

  /** Montado ou domando (não pode correr de kart nem jogar Tiro ao Alvo). */
  isMounted(playerId: string): boolean {
    return this.horseOf(playerId) !== null;
  }

  /** A cada tick: o cavalo montado vai junto com o cavaleiro (que saiu = cavalo solto). */
  update(): void {
    for (const horse of this.animals) {
      if (!horse.riderId) continue;
      const rider = this.room.playerOf(horse.riderId);
      if (!rider) {
        this.release(horse.riderId);
        continue;
      }
      horse.x = rider.position.x;
      horse.z = rider.position.z;
      horse.rotationY = rider.rotationY;
    }
  }

  /** O jogador saiu: solta o cavalo e esquece o intervalo. */
  forget(playerId: string): void {
    this.release(playerId);
    this.lastActionAt.delete(playerId);
  }

  private release(playerId: string): void {
    this.taming.delete(playerId);
    const horse = this.horseOf(playerId);
    if (!horse) return;
    horse.riderId = null;
    horse.bucking = false;
  }

  private nearHorse(playerId: string, animalId: string): AnimalAgent | null {
    const position = this.room.positionOf(playerId);
    const horse = this.animals.find((a) => a.id === animalId && a.type === "horse");
    if (!position || !horse || distanceXZ(position, horse) > HORSE_RANGE + DISTANCE_SLACK) return null;
    return horse;
  }

  private allow(playerId: string): boolean {
    const now = Date.now();
    if (now - (this.lastActionAt.get(playerId) ?? 0) < HORSE_ACTION_COOLDOWN_MS) return false;
    this.lastActionAt.set(playerId, now);
    return true;
  }
}

/** O que os eventos de cavalo de um socket precisam saber dele. */
export interface HorseSocketChecks {
  /** Já entrou na sala. */
  inRoom: () => boolean;
  /** Limite de taxa dos pedidos de cavalo. */
  allow: () => boolean;
  /** Inscrito numa corrida de kart (não pode montar). */
  racing: () => boolean;
}

/** Liga os eventos de cavalo do socket: selar, montar, terminar a doma e desmontar. */
export function bindHorseEvents(
  socket: Socket<ClientToServerEvents, ServerToClientEvents>,
  stable: Stable,
  checks: HorseSocketChecks,
): void {
  const ok = () => checks.inRoom() && checks.allow();
  socket.on("saddleHorse", (raw: unknown) => {
    const msg = ok() ? parseHorseTarget(raw) : null;
    const inventory = msg && stable.saddle(socket.id, msg.animalId);
    if (inventory) socket.emit("inventory", { inventory });
  });
  socket.on("mountHorse", (raw: unknown) => {
    const msg = ok() && !checks.racing() ? parseHorseTarget(raw) : null;
    const state = msg && stable.mount(socket.id, msg.animalId);
    if (state) socket.emit("horse", state);
  });
  socket.on("tameHorse", (raw: unknown) => {
    const msg = ok() ? parseTameHorse(raw) : null;
    const state = msg && stable.tame(socket.id, msg.success);
    if (state) socket.emit("horse", state);
  });
  socket.on("dismountHorse", () => {
    const state = ok() ? stable.dismount(socket.id) : null;
    if (state) socket.emit("horse", state);
  });
}
