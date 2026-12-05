// Emoji que surge acima de um modelo (coração do animal que ganhou peixe, carinho da Benedita),
// com a mesma animação CSS das reações dos jogadores.
import type * as THREE from "three";
import { CSS2DObject } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import { REACTION_DURATION_MS } from "@jogo/shared/constants";

export class EmojiBubble {
  private label: CSS2DObject | null = null;
  private bubble: HTMLDivElement | null = null;
  private timeout: ReturnType<typeof setTimeout> | null = null;

  /** `height`: altura (m, no espaço do `parent`) onde o emoji aparece; medida na primeira vez. */
  constructor(
    private readonly parent: THREE.Object3D,
    private readonly height: () => number,
  ) {}

  play(emoji: string): void {
    const bubble = this.bubble ?? this.create();
    bubble.textContent = emoji;
    if (this.timeout !== null) clearTimeout(this.timeout);
    bubble.classList.remove("reaction-bubble--active");
    void bubble.offsetWidth; // força reflow para reiniciar a animação
    bubble.classList.add("reaction-bubble--active");
    this.timeout = setTimeout(() => {
      bubble.classList.remove("reaction-bubble--active");
      this.timeout = null;
    }, REACTION_DURATION_MS);
  }

  private create(): HTMLDivElement {
    // O CSS2DRenderer sobrescreve o transform do wrapper; a animação fica no filho.
    const wrapper = document.createElement("div");
    wrapper.className = "reaction-wrapper";
    const bubble = document.createElement("div");
    bubble.className = "reaction-bubble";
    wrapper.appendChild(bubble);
    const label = new CSS2DObject(wrapper);
    label.position.y = this.height();
    this.parent.add(label);
    this.label = label;
    this.bubble = bubble;
    return bubble;
  }

  dispose(): void {
    if (this.timeout !== null) clearTimeout(this.timeout);
    this.label?.removeFromParent();
    this.label?.element.remove();
  }
}
