// O Fred: um jogador controlado pelo servidor para fazer companhia. Entra quando alguém chega com
// o servidor vazio e sai quando o último humano sai, ou quando a sala precisa da vaga dele. Para os
// clientes ele é um jogador remoto como outro qualquer (vem no `snapshot`).
import { FRED_NAME, FRED_OUTFIT, MAX_PLAYERS, PLAYER_COLORS } from "@jogo/shared/constants";
import type { HitMessage, PlayerSnapshot, ReactionId } from "@jogo/shared/protocol";
import type { Room } from "../Room.js";
import { FredAgent } from "./FredAgent.js";
import type { FredNav } from "./FredNav.js";

/** Id do Fred na sala (os humanos usam o id do socket, que nunca tem esse formato). */
export const FRED_ID = "bot:fred";

export interface FredEvents {
  joined(player: PlayerSnapshot): void;
  left(id: string): void;
  reaction(playerId: string, reactionId: ReactionId): void;
}

export class Fred {
  private agent: FredAgent | null = null;
  /** Desligado pelos testes E2E (evento de depuração, só em desenvolvimento). */
  private enabled = true;

  constructor(
    private readonly room: Room,
    private readonly nav: FredNav,
    private readonly events: FredEvents,
  ) {}

  get present(): boolean {
    return this.agent !== null;
  }

  /** Humanos na sala (sem contar o Fred). */
  get humans(): number {
    return this.room.playerCount - (this.present ? 1 : 0);
  }

  /** Um humano entrou: o Fred chega se ele for o único; sai se a sala estiver quase cheia. */
  humanJoined(): void {
    if (this.present && this.humans >= MAX_PLAYERS - 1) this.leave();
    else if (!this.present && this.enabled && this.humans === 1) this.join();
  }

  /** Um humano saiu: sem ninguém, o Fred vai embora também. */
  humanLeft(): void {
    if (this.present && this.humans === 0) this.leave();
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled && this.present) this.leave();
  }

  /** Soco ou batida de kart: se o alvo foi o Fred, ele é empurrado aqui (não há cliente para isso). */
  onHit(hit: HitMessage): void {
    if (hit.targetId === FRED_ID) this.agent?.push(hit.knockback);
  }

  update(dt: number): void {
    if (!this.agent) return;
    const humans = this.room.snapshots().filter((p) => p.id !== FRED_ID);
    this.room.placeBot(FRED_ID, this.agent.update(dt, humans));
  }

  private join(): void {
    const color = PLAYER_COLORS.find((c) => !this.room.takenColors().includes(c));
    if (!color) return;
    const result = this.room.join(FRED_ID, FRED_NAME, color, { money: 0, outfit: { ...FRED_OUTFIT }, inventory: {} });
    if (!result.ok) return;
    this.agent = new FredAgent(this.nav, (reactionId) => this.events.reaction(FRED_ID, reactionId));
    // Já começa no anel da praça (o ponto sorteado pela sala poderia ficar fora da rede de caminhos).
    this.room.placeBot(FRED_ID, this.agent.update(0.001, []));
    this.events.joined(this.room.playerOf(FRED_ID) ?? result.player);
    console.log("[sala] + Fred entrou (bot)");
  }

  private leave(): void {
    this.agent = null;
    if (!this.room.leave(FRED_ID)) return;
    this.events.left(FRED_ID);
    console.log("[sala] - Fred saiu (bot)");
  }
}
