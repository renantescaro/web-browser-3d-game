// O cenário que o servidor manda no `welcome`: árvores, grama, arbustos, praça, comerciante, Tiro ao Alvo,
// loja de roupas, loja de ferramentas, madeireira, kartódromo e as fazendas. Monta tudo de uma vez e recarrega ao reconectar.
import type * as THREE from "three";
import type { WelcomeMessage } from "@jogo/shared/protocol";
import { BushesManager } from "./BushesManager";
import { ClothingShopManager } from "./ClothingShopManager";
import { FarmManager } from "./farm/FarmManager";
import { GrassManager } from "./GrassManager";
import { KartTrackManager } from "./KartTrackManager";
import { LumberMillManager } from "./LumberMillManager";
import { MerchantManager } from "./MerchantManager";
import type { Physics } from "./Physics";
import { ShootingBoothManager } from "./ShootingBoothManager";
import { SquareManager } from "./SquareManager";
import { ToolShopManager } from "./ToolShopManager";
import { TreesManager } from "./TreesManager";

export class Scenery {
  readonly trees: TreesManager;
  readonly grass: GrassManager;
  readonly bushes: BushesManager;
  readonly square: SquareManager;
  readonly merchant: MerchantManager;
  readonly shootingBooth: ShootingBoothManager;
  readonly clothingShop: ClothingShopManager;
  readonly toolShop: ToolShopManager;
  readonly lumberMill: LumberMillManager;
  readonly kartTrack: KartTrackManager;
  readonly farm: FarmManager;

  constructor(physics: Physics, scene: THREE.Scene) {
    this.trees = new TreesManager(physics, scene);
    this.grass = new GrassManager(scene);
    this.bushes = new BushesManager(scene);
    this.square = new SquareManager(physics, scene);
    this.merchant = new MerchantManager(physics, scene);
    this.shootingBooth = new ShootingBoothManager(physics, scene);
    this.clothingShop = new ClothingShopManager(physics, scene);
    this.toolShop = new ToolShopManager(physics, scene);
    this.lumberMill = new LumberMillManager(physics, scene);
    this.kartTrack = new KartTrackManager(physics, scene);
    this.farm = new FarmManager(physics, scene);
  }

  /** Substitui o cenário atual (no reconectar, o servidor pode ter reiniciado). */
  load(welcome: WelcomeMessage): void {
    this.trees.load(welcome.trees);
    this.grass.load(welcome.grass, welcome.trees);
    this.bushes.load(welcome.bushes);
    this.square.load(welcome.square);
    this.merchant.load(welcome.merchant);
    this.shootingBooth.load(welcome.shootingBooth);
    this.clothingShop.load(welcome.clothingShop);
    this.toolShop.load(welcome.toolShop);
    this.lumberMill.load(welcome.lumberMill);
    this.kartTrack.load(welcome.kartTrack);
    this.farm.load(welcome.farm);
  }

  /** Animações decorativas: árvores e grama balançando, peixes, NPCs e patos. */
  /** `viewer`: posição do jogador (a grama só aparece perto dele). */
  update(dt: number, viewer: THREE.Vector3): void {
    this.trees.update(dt);
    this.grass.update(dt, viewer);
    this.square.update(dt);
    this.merchant.update(dt);
    this.shootingBooth.update(dt);
    this.clothingShop.update(dt);
    this.toolShop.update(dt);
    this.lumberMill.update(dt);
    this.kartTrack.update(dt);
    this.farm.update(dt);
  }

  clear(): void {
    this.trees.clear();
    this.grass.clear();
    this.bushes.clear();
    this.square.clear();
    this.merchant.clear();
    this.shootingBooth.clear();
    this.clothingShop.clear();
    this.toolShop.clear();
    this.lumberMill.clear();
    this.kartTrack.clear();
    this.farm.clear();
  }
}
