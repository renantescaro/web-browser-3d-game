// As fazendas no cliente: as construções fixas (casas e curral) e os moradores e bichos que o
// servidor move. Montadas a cada `welcome`, junto com o resto do cenário.
import type * as THREE from "three";
import type { FarmNpcId, FarmSnapshot } from "@jogo/shared/protocol";
import type { Physics } from "../Physics";
import { FarmActors, type FarmActorDebug } from "./FarmActors";
import { FarmBuildings } from "./FarmBuildings";

export class FarmManager {
  private buildings: FarmBuildings | null = null;
  private actors: FarmActors | null = null;

  constructor(
    private readonly physics: Physics,
    private readonly scene: THREE.Scene,
  ) {}

  load(snapshot: FarmSnapshot): void {
    this.clear();
    this.buildings = new FarmBuildings(this.physics, this.scene);
    this.actors = new FarmActors(this.scene, snapshot);
  }

  applySnapshot(snapshot: FarmSnapshot): void {
    this.actors?.applySnapshot(snapshot);
  }

  playReaction(actorId: string, emoji: string): void {
    this.actors?.playReaction(actorId, emoji);
  }

  /** O morador à frente do jogador, ao alcance para conversar, ou null. */
  talkTarget(player: { x: number; z: number }, rotationY: number): FarmNpcId | null {
    return this.actors?.talkTarget(player, rotationY) ?? null;
  }

  npcPosition(id: FarmNpcId): { x: number; z: number } | null {
    return this.actors?.npcPosition(id) ?? null;
  }

  update(dt: number): void {
    this.actors?.update(dt);
  }

  debugInfo(): { npcs: FarmActorDebug[]; animals: FarmActorDebug[] } {
    return this.actors?.debugInfo() ?? { npcs: [], animals: [] };
  }

  clear(): void {
    this.buildings?.dispose();
    this.actors?.dispose();
    this.buildings = null;
    this.actors = null;
  }
}
