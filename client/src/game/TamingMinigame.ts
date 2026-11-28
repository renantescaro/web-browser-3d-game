// Minigame de domar o cavalo (só lógica). O cavalo corcoveia e joga o cavaleiro de um lado para o
// outro: o equilíbrio vai de −1 (caindo para a esquerda) a 1 (para a direita). O jogador compensa
// com A/D (ou o analógico). A doma avança enquanto ele fica na faixa segura; se o equilíbrio
// chegar à beirada, o cavalo o derruba. Os coices ficam mais fortes conforme a doma avança.
import { TAME_SECONDS } from "@jogo/shared/constants";

export type TamingPhase = "playing" | "tamed" | "thrown";

/** Metade da faixa segura (em unidades de equilíbrio) em que a doma avança. */
export const TAMING_SAFE = 0.45;
/** Força (1/s²) com que o jogador se joga para o lado e amortecimento (1/s) do balanço. */
const STEER_FORCE = 3.4;
const DAMPING = 2.2;
/** Coices: força (1/s²) no começo e a mais no fim da doma, e o intervalo entre eles (s). */
const KICK_BASE = 1.1;
const KICK_GROWTH = 1.3;
const KICK_INTERVAL: readonly [number, number] = [0.35, 0.9];

export class TamingMinigame {
  phase: TamingPhase = "playing";
  /** −1 a 1: para que lado o cavaleiro está caindo. */
  balance = 0;
  /** 0 a 1: quanto falta para o cavalo ficar domado. */
  progress = 0;
  private velocity = 0;
  private kick = 0;
  private kickTimer = 0;

  constructor(private readonly random: () => number = Math.random) {}

  /** `steer`: −1 (A, esquerda) a 1 (D, direita). */
  update(dt: number, steer: number): void {
    if (this.phase !== "playing") return;
    this.kickTimer -= dt;
    if (this.kickTimer <= 0) {
      const strength = KICK_BASE + KICK_GROWTH * this.progress;
      this.kick = (this.random() * 2 - 1) * strength;
      // Puxa um pouco mais para o lado em que ele já está: é o que derruba.
      this.kick += Math.sign(this.balance) * strength * 0.35;
      this.kickTimer = KICK_INTERVAL[0] + this.random() * (KICK_INTERVAL[1] - KICK_INTERVAL[0]);
    }
    const s = Math.max(-1, Math.min(1, steer));
    this.velocity += (this.kick + s * STEER_FORCE - this.velocity * DAMPING) * dt;
    this.balance += this.velocity * dt;
    if (Math.abs(this.balance) < TAMING_SAFE) this.progress = Math.min(1, this.progress + dt / TAME_SECONDS);
    if (Math.abs(this.balance) >= 1) {
      this.balance = Math.sign(this.balance);
      this.phase = "thrown";
    } else if (this.progress >= 1) {
      this.phase = "tamed";
    }
  }
}
