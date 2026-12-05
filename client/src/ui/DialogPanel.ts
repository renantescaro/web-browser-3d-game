// Caixa de diálogo das conversas com os moradores das fazendas: o nome de quem fala e a fala. A
// Ação pede outra fala; Q/Esc, o botão Sair ou se afastar fecham.
import { shopButton } from "./shopUi";

export class DialogPanel {
  private readonly root = document.createElement("div");
  private readonly name = document.createElement("div");
  private readonly text = document.createElement("p");
  /** Clique em "Sair". */
  onExit: (() => void) | null = null;

  constructor(container: HTMLElement, touchMode: boolean) {
    this.root.className = touchMode ? "dialog-box dialog-box--touch" : "dialog-box";
    this.root.dataset.testid = "dialog-box";
    this.root.hidden = true;
    this.name.className = "dialog-name";
    this.name.dataset.testid = "dialog-name";
    this.text.className = "dialog-text";
    this.text.dataset.testid = "dialog-text";

    const footer = document.createElement("div");
    footer.className = "dialog-footer";
    const hint = document.createElement("span");
    hint.className = "dialog-hint";
    hint.textContent = touchMode ? "Conversar de novo: outro assunto" : "F: outro assunto · Q: sair";
    const exit = shopButton("shop-exit dialog-exit", "Sair", () => this.onExit?.());
    exit.dataset.testid = "dialog-exit";
    footer.append(hint, exit);

    this.root.append(this.name, this.text, footer);
    container.appendChild(this.root);
  }

  get visible(): boolean {
    return !this.root.hidden;
  }

  show(name: string, line: string): void {
    this.name.textContent = `💬 ${name}`;
    this.text.textContent = line;
    this.root.hidden = false;
  }

  hide(): void {
    this.root.hidden = true;
  }

  dispose(): void {
    this.root.remove();
  }
}
