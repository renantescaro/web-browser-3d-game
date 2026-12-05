// As fazendas no servidor: os três moradores e os bichos deles andando, a conversa (o morador para e
// olha para quem puxou papo) e os emojis (a Benedita com os bichos). Tudo é decorativo: ninguém
// ganha nem gasta nada aqui. As falas ficam no cliente; o servidor só cuida de onde cada um está.
import { FARM_TALK_PAUSE_MS, FARM_TALK_RANGE } from "@jogo/shared/constants";
import { FARM_ANIMALS } from "@jogo/shared/farms";
import type { FarmNpcId, FarmSnapshot, TreeData } from "@jogo/shared/protocol";
import { FarmDog, PenAnimal } from "./FarmAnimals.js";
import { FarmNav } from "./FarmNav.js";
import { Benedita, Chico, Cleitinho, type FarmNpc } from "./FarmNpcs.js";

/** Folga (m) na distância da conversa: a posição do jogador no servidor chega um pouco atrasada. */
const TALK_SLACK = 1.5;

export class Farm {
  private readonly npcs: Record<FarmNpcId, FarmNpc>;
  private readonly dogs: FarmDog[];
  private readonly pen: PenAnimal[];

  constructor(trees: TreeData[], react: (actorId: string, emoji: string) => void) {
    const nav = new FarmNav(trees);
    this.pen = FARM_ANIMALS.filter((a) => a.owner === "benedita").map((a) => new PenAnimal(a.id));
    const cleitinho = new Cleitinho(nav);
    this.npcs = { chico: new Chico(), cleitinho, benedita: new Benedita(nav, this.pen, react) };
    this.dogs = FARM_ANIMALS.filter((a) => a.kind === "dog").map(
      (a, i) => new FarmDog(a.id, cleitinho.walker.position, i % 2 === 0 ? 1 : -1),
    );
  }

  update(dt: number): void {
    for (const npc of Object.values(this.npcs)) npc.update(dt);
    const owner = this.npcs.cleitinho.walker;
    for (const dog of this.dogs) dog.update(dt, owner);
    for (const animal of this.pen) animal.update(dt);
  }

  /**
   * O jogador em `player` puxou conversa com `npcId`: se estiver perto, o morador para e olha para
   * ele. Retorna false se estiver longe demais.
   */
  talk(npcId: FarmNpcId, player: { x: number; z: number }): boolean {
    const walker = this.npcs[npcId].walker;
    if (Math.hypot(walker.x - player.x, walker.z - player.z) > FARM_TALK_RANGE + TALK_SLACK) return false;
    walker.hold(FARM_TALK_PAUSE_MS / 1000, player);
    return true;
  }

  snapshot(): FarmSnapshot {
    return {
      npcs: Object.values(this.npcs).map((n) => n.walker.snapshot()),
      animals: [...this.dogs.map((d) => d.snapshot()), ...this.pen.map((a) => a.snapshot())],
    };
  }
}
