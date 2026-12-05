// Conversar com os moradores das fazendas: de frente para o Chico, o Cleitinho ou a Benedita, a Ação
// vira "Conversar" e abre a caixa de diálogo com uma fala sorteada; com ela aberta, a Ação sorteia
// outra. O servidor só é avisado para o morador parar e olhar para o jogador (as falas são daqui).
import { FARM_TALK_RANGE } from "@jogo/shared/constants";
import { FARM_NPCS } from "@jogo/shared/farms";
import { distanceXZ } from "@jogo/shared/math";
import type { FarmNpcId } from "@jogo/shared/protocol";
import type { LocalPlayer } from "../../entities/LocalPlayer";
import type { Network } from "../../net/Network";
import { DialogPanel } from "../../ui/DialogPanel";
import { ACTION_LABELS, type ActionHandler, type ActionLabel } from "../ActionResolver";
import type { Intents } from "../Input";
import { randomLine } from "./farmDialogues";
import type { FarmManager } from "./FarmManager";

/** Folga (m) além do alcance antes de a conversa fechar porque o jogador se afastou. */
const LEAVE_SLACK = 2;

export interface FarmTalkDebugInfo {
  open: boolean;
  npc: FarmNpcId | null;
  name: string | null;
  line: string | null;
}

export class FarmTalkController implements ActionHandler {
  private readonly panel: DialogPanel;
  private npc: FarmNpcId | null = null;
  private line: string | null = null;

  constructor(
    container: HTMLElement,
    touchMode: boolean,
    private readonly local: LocalPlayer,
    private readonly farm: FarmManager,
    private readonly network: Network,
  ) {
    this.panel = new DialogPanel(container, touchMode);
    this.panel.onExit = () => this.close();
  }

  get active(): boolean {
    return this.panel.visible;
  }

  private target(): FarmNpcId | null {
    return this.farm.talkTarget(this.local.renderPosition, this.local.rotationY);
  }

  actionLabel(): ActionLabel | null {
    if (this.active) return ACTION_LABELS.talkMore;
    return this.target() ? ACTION_LABELS.talk : null;
  }

  /** Abre a conversa com quem está à frente ou, já conversando, muda de assunto. */
  act(): void {
    const npc = this.active ? this.npc : this.target();
    if (npc) this.say(npc);
  }

  /** Chamar todo frame: fecha com Q/Esc ou se o jogador se afastar (andar perto não fecha). */
  update(intents: Intents): void {
    if (!this.active || !this.npc) return;
    const at = this.farm.npcPosition(this.npc);
    const far = !at || distanceXZ(this.local.renderPosition, at) > FARM_TALK_RANGE + LEAVE_SLACK;
    if (intents.cancel || far) this.close();
  }

  private say(npc: FarmNpcId): void {
    this.npc = npc;
    this.line = randomLine(npc, this.line);
    this.panel.show(FARM_NPCS[npc].name, this.line);
    const at = this.farm.npcPosition(npc);
    if (at) this.local.faceTowards(at.x, at.z);
    // O morador para e olha para o jogador enquanto conversam.
    this.network.farmTalk(npc);
  }

  close(): void {
    this.panel.hide();
    this.npc = null;
  }

  debugInfo(): FarmTalkDebugInfo {
    return {
      open: this.active,
      npc: this.npc,
      name: this.npc ? FARM_NPCS[this.npc].name : null,
      line: this.active ? this.line : null,
    };
  }

  dispose(): void {
    this.panel.dispose();
  }
}
