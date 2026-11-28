// Cavalos: com a sela no inventário e de frente para um cavalo sem sela, a Ação vira "Colocar sela";
// de frente para um cavalo com sela e livre, "Montar". O servidor responde com `horse`: se este
// jogador ainda não domou o cavalo, começa a doma (o minigame roda aqui e o resultado vai para o
// servidor); domado, ele monta e anda com a velocidade do cavalo até desmontar (Ação, Q ou Esc).
import type { HorseStateMessage } from "@jogo/shared/protocol";
import type { LocalPlayer } from "../entities/LocalPlayer";
import type { Network } from "../net/Network";
import { TamingPanel } from "../ui/TamingPanel";
import { ACTION_LABELS, type ActionHandler, type ActionLabel } from "./ActionResolver";
import type { AnimalsManager } from "./AnimalsManager";
import type { Intents } from "./Input";
import type { PlayerInventory } from "./PlayerInventory";
import { TamingMinigame } from "./TamingMinigame";

type Phase = "idle" | "waiting" | "taming" | "riding";

/** Sem resposta do servidor (pedido recusado) em tanto tempo (s), volta a esperar a Ação. */
const WAIT_TIMEOUT = 1.5;
/** Quanto (rad) o cavaleiro se inclina na beirada do equilíbrio. */
const MAX_LEAN = 0.4;
/** Ao descer, fica a esta distância (m) do lado direito do cavalo. */
const DISMOUNT_SIDE = 1.4;

export interface HorseDebugInfo {
  phase: Phase;
  animalId: string | null;
  taming: { phase: string; balance: number; progress: number } | null;
}

export class HorseController implements ActionHandler {
  /** Avisos curtos na HUD (ex.: "O cavalo te derrubou!"). */
  onNotice: ((text: string) => void) | null = null;
  private phase: Phase = "idle";
  private animalId: string | null = null;
  private game: TamingMinigame | null = null;
  private resultSent = false;
  private waitTimer = 0;
  private readonly panel: TamingPanel;

  constructor(
    container: HTMLElement,
    touchMode: boolean,
    private readonly local: LocalPlayer,
    private readonly animals: AnimalsManager,
    private readonly network: Network,
    private readonly inventory: PlayerInventory,
  ) {
    this.panel = new TamingPanel(container, touchMode);
    this.panel.onExit = () => this.leave();
    network.socket.on("horse", this.onState);
  }

  /** Domando ou montado: a Ação é dele (e nada de pescar, correr de kart etc.). */
  get active(): boolean {
    return this.phase === "taming" || this.phase === "riding";
  }

  /** Domando: o jogador fica parado (A/D viram o equilíbrio). */
  get taming(): boolean {
    return this.phase === "taming";
  }

  actionLabel(): ActionLabel | null {
    if (this.phase === "riding") return ACTION_LABELS.dismount;
    if (this.phase === "taming") return ACTION_LABELS.tame;
    if (this.phase === "waiting") return null;
    if (this.saddleTarget()) return ACTION_LABELS.saddle;
    return this.mountTarget() ? ACTION_LABELS.mount : null;
  }

  act(): void {
    if (this.phase === "riding") {
      this.leave();
      return;
    }
    if (this.phase !== "idle") return;
    const saddle = this.saddleTarget();
    if (saddle) {
      this.network.saddleHorse(saddle);
      return;
    }
    const horse = this.mountTarget();
    if (!horse) return;
    this.network.mountHorse(horse);
    this.phase = "waiting";
    this.waitTimer = WAIT_TIMEOUT;
  }

  update(dt: number, intents: Intents): void {
    if (this.phase === "waiting") {
      this.waitTimer -= dt;
      if (this.waitTimer <= 0) this.phase = "idle";
      return;
    }
    if (this.active && intents.cancel) {
      this.leave();
      return;
    }
    const game = this.game;
    if (this.phase !== "taming" || !game) return;
    game.update(dt, intents.moveX);
    this.local.lean = game.balance * MAX_LEAN;
    this.panel.render(game);
    if (game.phase !== "playing" && !this.resultSent) {
      this.resultSent = true;
      this.network.tameHorse(game.phase === "tamed");
    }
  }

  /** Estado vindo do servidor no `welcome` (também ao reconectar): desce do cavalo, se estiver nele. */
  reset(): void {
    if (this.local.mount) this.getOff();
    this.phase = "idle";
    this.animalId = null;
  }

  debugInfo(): HorseDebugInfo {
    const g = this.game;
    return {
      phase: this.phase,
      animalId: this.animalId,
      taming: g && this.phase === "taming" ? { phase: g.phase, balance: g.balance, progress: g.progress } : null,
    };
  }

  dispose(): void {
    this.network.socket.off("horse", this.onState);
    this.panel.dispose();
  }

  private readonly onState = (msg: HorseStateMessage): void => {
    const pose = msg.animalId ? this.animals.pose(msg.animalId) : null;
    if (msg.phase === "taming" && pose) {
      this.local.setMount("taming", pose.x, pose.z, pose.rotationY);
      this.game = new TamingMinigame();
      this.resultSent = false;
      this.panel.render(this.game);
      this.panel.show();
    } else if (msg.phase === "riding" && pose) {
      if (this.phase === "taming") this.onNotice?.("Cavalo domado! Agora ele é seu 🐎");
      this.local.setMount("riding", pose.x, pose.z, pose.rotationY);
      this.closeGame();
    } else {
      if (this.phase === "taming" && this.game?.phase === "thrown") this.onNotice?.("O cavalo te derrubou!");
      this.getOff();
    }
    this.phase = msg.phase === "idle" || !pose ? "idle" : msg.phase;
    this.animalId = this.phase === "idle" ? null : msg.animalId;
  };

  /** Desmonta (ou desiste da doma); o servidor confirma com `horse { phase: "idle" }`. */
  private leave(): void {
    if (this.active) this.network.dismountHorse();
  }

  /** Desce pelo lado direito do cavalo. */
  private getOff(): void {
    const p = this.local.renderPosition;
    const yaw = this.local.rotationY;
    this.local.setMount(null, p.x - Math.cos(yaw) * DISMOUNT_SIDE, p.z + Math.sin(yaw) * DISMOUNT_SIDE);
    this.closeGame();
  }

  private closeGame(): void {
    this.game = null;
    this.local.lean = 0;
    this.panel.hide();
  }

  private saddleTarget(): string | null {
    if (this.inventory.count("saddle") <= 0) return null;
    return this.animals.horseTarget(this.local.renderPosition, this.local.rotationY, "saddle");
  }

  private mountTarget(): string | null {
    return this.animals.horseTarget(this.local.renderPosition, this.local.rotationY, "mount");
  }
}
