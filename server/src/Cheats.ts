// Trapaças para testar o jogo. Hoje uma só: reagir com 😠 `CHEAT_ANGRY_COUNT` vezes bem perto da
// Deendi (a vendedora de roupas) dá `CHEAT_ANGRY_PRIZE` reais. A contagem zera se o jogador se
// afastar dela ou demorar mais que `CHEAT_ANGRY_WINDOW_MS` entre uma reação e outra.
import {
  CHEAT_ANGRY_COUNT,
  CHEAT_ANGRY_PRIZE,
  CHEAT_ANGRY_RANGE,
  CHEAT_ANGRY_WINDOW_MS,
  REACTIONS,
} from "@jogo/shared/constants";
import { distanceXZ } from "@jogo/shared/math";
import type { ReactionId } from "@jogo/shared/protocol";
import type { Room } from "./Room.js";

const ANGRY = REACTIONS.indexOf("😠");

export class Cheats {
  private readonly angry = new Map<string, { count: number; lastAt: number }>();

  constructor(
    private readonly room: Room,
    /** Onde a Deendi fica (pés). */
    private readonly deendi: { x: number; z: number },
  ) {}

  /** A cada reação. Retorna o novo saldo quando a trapaça paga, senão null. */
  onReaction(playerId: string, reactionId: ReactionId): number | null {
    const position = this.room.positionOf(playerId);
    const now = Date.now();
    const streak = this.angry.get(playerId);
    const near = position !== null && distanceXZ(position, this.deendi) <= CHEAT_ANGRY_RANGE;
    if (reactionId !== ANGRY || !near) {
      this.angry.delete(playerId);
      return null;
    }
    const count = streak && now - streak.lastAt <= CHEAT_ANGRY_WINDOW_MS ? streak.count + 1 : 1;
    if (count < CHEAT_ANGRY_COUNT) {
      this.angry.set(playerId, { count, lastAt: now });
      return null;
    }
    this.angry.delete(playerId);
    console.log(`[trapaça] ${this.room.playerOf(playerId)?.name ?? playerId} ganhou R$ ${CHEAT_ANGRY_PRIZE} com a Deendi`);
    return this.room.earnMoney(playerId, CHEAT_ANGRY_PRIZE);
  }

  /** O jogador saiu: esquece a contagem. */
  forget(playerId: string): void {
    this.angry.delete(playerId);
  }
}
