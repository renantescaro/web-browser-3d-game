// Painel do minigame de domar o cavalo: barra de equilíbrio com a faixa segura no meio, marcador
// (para que lado o cavaleiro está caindo), progresso da doma, mensagem e botão de sair.
// Usa o visual do painel da pesca, com cores de couro.
import type { TamingMinigame } from "../game/TamingMinigame";
import { TAMING_SAFE } from "../game/TamingMinigame";
import { shopButton } from "./shopUi";

export class TamingPanel {
  private readonly root = document.createElement("div");
  private readonly marker = document.createElement("div");
  private readonly fill = document.createElement("div");
  private readonly message = document.createElement("div");
  /** Clique em "Sair". */
  onExit: (() => void) | null = null;

  constructor(
    container: HTMLElement,
    private readonly touchMode: boolean,
  ) {
    this.root.className = "fishing-panel taming-panel";
    this.root.dataset.testid = "taming-panel";
    this.root.hidden = true;

    const title = document.createElement("div");
    title.className = "fishing-title";
    title.textContent = "🐎 Domando o cavalo";

    const bar = document.createElement("div");
    bar.className = "fishing-bar";
    const zone = document.createElement("div");
    zone.className = "fishing-zone";
    zone.style.left = `${(0.5 - TAMING_SAFE / 2) * 100}%`;
    zone.style.width = `${TAMING_SAFE * 100}%`;
    this.marker.className = "fishing-marker";
    bar.append(zone, this.marker);

    const progress = document.createElement("div");
    progress.className = "taming-progress";
    this.fill.className = "taming-progress-fill";
    this.fill.dataset.testid = "taming-progress";
    progress.appendChild(this.fill);

    this.message.className = "fishing-message";

    const exit = shopButton("fishing-exit", touchMode ? "Sair" : "Sair (Q)", () => this.onExit?.());
    exit.dataset.testid = "taming-exit";

    this.root.append(title, bar, progress, this.message, exit);
    container.appendChild(this.root);
  }

  show(): void {
    this.root.hidden = false;
  }

  hide(): void {
    this.root.hidden = true;
  }

  render(game: TamingMinigame): void {
    this.marker.style.left = `${((game.balance + 1) / 2) * 100}%`;
    this.fill.style.width = `${game.progress * 100}%`;
    this.root.dataset.phase = game.phase;
    this.root.dataset.safe = String(Math.abs(game.balance) < TAMING_SAFE);
    const steer = this.touchMode ? "Incline o analógico" : "Use A e D";
    const messages: Record<typeof game.phase, string> = {
      playing: `${steer} para ficar na faixa verde!`,
      tamed: "Domado! 🐎",
      thrown: "O cavalo te derrubou!",
    };
    this.message.textContent = messages[game.phase];
  }

  dispose(): void {
    this.root.remove();
  }
}
