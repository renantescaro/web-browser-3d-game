// Tipos de TODAS as mensagens de rede. Fonte única da verdade para cliente e servidor.
import type { ItemId } from "./items";
import type { Inventory } from "./inventory";
import type { Outfit, OutfitItemId } from "./outfits";
import type { ToolId } from "./tools";

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/**
 * "fish" = parado pescando, com a vara na mão; "aim" = mirando com a espingarda de pressão;
 * "chop" = cortando uma árvore, com o machado erguido; "kart" = sentado num kart.
 */
export const ANIM_STATES = ["idle", "walk", "run", "jump", "punch", "fish", "aim", "chop", "kart", "ride"] as const;
export type AnimState = (typeof ANIM_STATES)[number];

export interface PlayerSnapshot {
  id: string;
  name: string;
  color: string;
  /** Posição dos pés do personagem. */
  position: Vec3;
  rotationY: number;
  velocity: Vec3;
  anim: AnimState;
  /** Dinheiro do jogador, em reais. */
  money: number;
  /** Roupas e acessórios que o jogador veste (comprados da Deendi). */
  outfit: Outfit;
  /** Tudo o que o jogador carrega: peixes, madeira e ferramentas (ver `inventory.ts`). */
  inventory: Inventory;
}

export type JoinRejectReason = "full" | "invalidName" | "colorTaken";

export type AnimalType = "dog" | "cat" | "horse";
/** Animais que comem peixe (cavalos não comem). */
export const FISH_EATING_ANIMALS: readonly AnimalType[] = ["dog", "cat"];

export interface AnimalData {
  id: string;
  type: AnimalType;
  color: string;
  position: Vec3;
  rotationY: number;
}

/**
 * Tipos de árvore (modelos do Quaternius em `client/src/assets/trees/trees.glb`). Para um tipo
 * novo: adicione aqui e em `scripts/convert-trees.mjs` e gere o GLB de novo.
 */
export const TREE_TYPES = ["oak", "pine", "birch"] as const;
export type TreeType = (typeof TREE_TYPES)[number];

/** Árvore estática do cenário, gerada pelo servidor ao iniciar. */
export interface TreeData {
  id: string;
  type: TreeType;
  /** Qual dos modelos do tipo, de 0 a `TREE_VARIANTS` - 1. */
  variant: number;
  /** Posição da base do tronco (y = 0). */
  position: Vec3;
  rotationY: number;
  /** Escala uniforme, entre `TREE_MIN_SCALE` e `TREE_MAX_SCALE`. */
  scale: number;
  /** Já foi derrubada: no lugar dela fica um toco. */
  chopped: boolean;
}

export interface BenchData {
  /** Posição dos pés do banco (y = 0), no mundo. */
  position: Vec3;
  /** O assento olha para a fonte. */
  rotationY: number;
}

export interface SignData {
  position: Vec3;
  /** A face com o texto olha para esta direção (yaw). */
  rotationY: number;
  text: string;
}

export interface FishData {
  id: string;
  color: string;
  /** Tamanho, entre `FISH_MIN_SCALE` e `FISH_MAX_SCALE`; diferente para cada peixe. */
  scale: number;
  /** Posição inicial relativa ao centro da fonte (só x e z importam). */
  position: Vec3;
  rotationY: number;
}

export interface FountainData {
  /** Centro da fonte, no mundo. */
  position: Vec3;
  fish: FishData[];
}

/** A praça da cidade: exatamente uma por servidor, gerada ao iniciar. */
export interface SquareData {
  /** Centro da praça, no mundo (y = 0). */
  position: Vec3;
  benches: BenchData[];
  sign: SignData;
  fountain: FountainData;
}

/** Estilos de chapéu de um personagem. */
export const HAT_STYLES = ["cap", "wide", "boater"] as const;
export type HatStyle = (typeof HAT_STYLES)[number];

/** Estilos de cabelo (por baixo do chapéu, se houver): curto ou preso num coque. */
export const HAIR_STYLES = ["short", "bun"] as const;
export type HairStyle = (typeof HAIR_STYLES)[number];

/** Aparência de um personagem humano. Jogadores só escolhem a cor da camisa; NPCs podem mudar tudo. */
export interface CharacterAppearance {
  /** Camisa (e a borda do rótulo do nome). Nos jogadores, a cor escolhida. */
  shirtColor: string;
  /** Calça; se ausente, a camisa escurecida. */
  pantsColor?: string;
  /** Pele; se ausente, o tom padrão. */
  skinColor?: string;
  hat?: { style: HatStyle; color: string };
  /** Avental na frente do tronco. */
  apronColor?: string;
  /** Bigode. */
  mustacheColor?: string;
  /** Gravata-borboleta. */
  bowTieColor?: string;
  /** Colete por cima da camisa. */
  vestColor?: string;
  /** Roupas e acessórios do catálogo (`outfits.ts`), os mesmos que os jogadores compram. */
  outfit?: Outfit;
  /** Queixo grande (o do Vitinho Queixada). */
  bigChin?: boolean;
  /** Cabelo. */
  hair?: { style: HairStyle; color: string };
  /** Saia (da cintura até os joelhos). */
  skirtColor?: string;
}

/** Quanto de cada item o comerciante tem. */
export type MerchantStock = Record<ItemId, number>;

/** O comerciante: um humano atrás de uma mesa com placa, ao lado da praça. */
export interface MerchantData {
  name: string;
  appearance: CharacterAppearance;
  /** Posição dos pés do comerciante. */
  position: Vec3;
  /** Olha para o lado dos clientes (a mesa fica à frente dele). */
  rotationY: number;
  /** Centro da mesa (y = 0). Para negociar, o jogador fica perto dela. */
  table: Vec3;
  /** Texto da placa da mesa. */
  signText: string;
  stock: MerchantStock;
}

/** A barraca de Tiro ao Alvo: balcão, patos andando no fundo e o Balotinho num canto. */
export interface ShootingBoothData {
  ownerName: string;
  appearance: CharacterAppearance;
  /** Pés do dono, atrás do balcão. */
  ownerPosition: Vec3;
  /** Centro do balcão (y = 0). Para jogar, o jogador fica perto dele. */
  position: Vec3;
  /** A frente do balcão (lado dos clientes) olha para esta direção (yaw). */
  rotationY: number;
  signText: string;
}

/** A loja de roupas e acessórios da Deendi: um balcão com arara, ao lado da praça. */
export interface ClothingShopData {
  sellerName: string;
  appearance: CharacterAppearance;
  /** Pés da vendedora, atrás do balcão. */
  position: Vec3;
  /** Olha para o lado dos clientes (o balcão fica à frente dela). */
  rotationY: number;
  /** Centro do balcão (y = 0). Para comprar, o jogador fica perto dele. */
  counter: Vec3;
  signText: string;
}

/** A loja de ferramentas do Gabriel: uma bancada com painel de ferramentas, ao lado da praça. */
export interface ToolShopData {
  sellerName: string;
  appearance: CharacterAppearance;
  /** Pés do vendedor, atrás da bancada. */
  position: Vec3;
  /** Olha para o lado dos clientes (a bancada fica à frente dele). */
  rotationY: number;
  /** Centro da bancada (y = 0). Para comprar, o jogador fica perto dela. */
  counter: Vec3;
  signText: string;
}

/** A madeireira do Brenno: um balcão com pilhas de toras e uma serra, ao lado da praça. */
export interface LumberMillData {
  buyerName: string;
  appearance: CharacterAppearance;
  /** Pés do Brenno, atrás do balcão. */
  position: Vec3;
  /** Olha para o lado dos clientes (o balcão fica à frente dele). */
  rotationY: number;
  /** Centro do balcão (y = 0). Para vender, o jogador fica perto dele. */
  counter: Vec3;
  signText: string;
  /** Quanto ele paga por madeira (reais). */
  woodPrice: number;
}

/**
 * O kartódromo: a pista com retas e curvas em volta da praça (traçado em `kart.ts`) e a barraca do
 * Vitinho, no meio dela, perto da largada.
 */
export interface KartTrackData {
  /** Centro do traçado (o mesmo da praça). */
  center: Vec3;
  /** Giro do traçado em volta do centro (múltiplo de 90°, escolhido para caber no mapa). */
  trackRotation: number;
  /** Largura da pista (m). */
  width: number;
  laps: number;
  ownerName: string;
  appearance: CharacterAppearance;
  /** Pés do Vitinho, atrás do balcão. */
  position: Vec3;
  /** Olha para o lado dos clientes (para o meio da pista, de costas para ela). */
  rotationY: number;
  /** Centro do balcão (y = 0). Para correr, o jogador fica perto dele. */
  counter: Vec3;
  signText: string;
  entryCost: number;
  prize: number;
}

/**
 * "idle" = pista livre; "lobby" = esperando mais pilotos; "countdown" = 3, 2, 1;
 * "racing" = valendo; "results" = mostrando o resultado.
 */
export type KartPhase = "idle" | "lobby" | "countdown" | "racing" | "results";

export interface KartRacer {
  id: string;
  name: string;
  color: string;
  /** Posição no grid de largada (0 = pole). */
  slot: number;
  /** Volta atual (1 a `laps`). */
  lap: number;
  /** Colocação atual (1 = primeiro). */
  place: number;
  /** Tempo de prova (ms) de quem terminou, ou null. */
  finishMs: number | null;
}

/** Estado da corrida, enviado a todos. */
export interface KartRaceMessage {
  phase: KartPhase;
  /** Quanto falta (ms) para a fase acabar sozinha (largada, fim da corrida ou fim do resultado). */
  msLeft: number;
  racers: KartRacer[];
  /** No resultado: quem ganhou e quanto levou (0 se correu sozinho). */
  winnerId: string | null;
  prize: number;
}

export type ReactionId = 0 | 1 | 2 | 3;

export interface ReactionMessage {
  playerId: string;
  reactionId: ReactionId;
}

// --- Cliente → servidor ---
export interface JoinMessage {
  name: string;
  color: string;
  /** Inventário; o cliente reenvia ao reconectar para não perder o que carrega. */
  inventory?: Inventory;
  /** Dinheiro (reais); reenviado ao reconectar, como os peixes. */
  money?: number;
  /** Roupas vestidas; reenviadas ao reconectar, como o dinheiro. */
  outfit?: Outfit;
}

export interface StateMessage {
  position: Vec3;
  rotationY: number;
  velocity: Vec3;
  anim: AnimState;
}

export type PunchMessage = Record<string, never>;

/** O cliente acertou o minigame; o servidor confere se ele está na fonte. */
export type FishCaughtMessage = Record<string, never>;

/** Dar um peixe do inventário a um gato ou cachorro, que passa a seguir o jogador. */
export interface FeedAnimalMessage {
  animalId: string;
}

/** Do ponto de vista do jogador: comprar do comerciante ou vender para ele. */
export type TradeAction = "buy" | "sell";

/** Compra ou venda de uma unidade de um item com o comerciante. */
export interface TradeMessage {
  item: ItemId;
  action: TradeAction;
}

/** Pagar a entrada e começar o Tiro ao Alvo. */
export type ShootingStartMessage = Record<string, never>;

/** Um tiro no Tiro ao Alvo: o cliente diz se acertou um pato (a mira roda no cliente). */
export interface ShootingShotMessage {
  hit: boolean;
}

/** Sair do Tiro ao Alvo no meio (perde a entrada). */
export type ShootingStopMessage = Record<string, never>;

/** Comprar (e já vestir) uma roupa ou acessório da Deendi. */
export interface BuyOutfitMessage {
  item: OutfitItemId;
}

/** Comprar uma ferramenta do Gabriel (vai para o inventário de ferramentas). */
export interface BuyToolMessage {
  item: ToolId;
}

/** O cliente acertou o minigame de cortar; o servidor confere machado, distância e espaço. */
export interface ChopTreeMessage {
  treeId: string;
}

/** Pagar a entrada e entrar na próxima corrida de kart. */
export type KartJoinMessage = Record<string, never>;

/** Sair do kart (desiste da corrida; a entrada não volta). */
export type KartLeaveMessage = Record<string, never>;

/** O kart do jogador bateu em `targetId`; o servidor confere e empurra o alvo (evento `hit`). */
export interface KartBumpMessage {
  targetId: string;
}

/** Vender `amount` madeiras ao Brenno. */
export interface SellWoodMessage {
  amount: number;
}

// --- Servidor → cliente ---
export interface LobbyMessage {
  takenColors: string[];
  playerCount: number;
}

/** Tipos de arbusto e planta (`bushes.glb`); as variações de cada um estão em `BUSH_VARIANTS`. */
export const BUSH_TYPES = ["bush", "berries", "flowers", "plant"] as const;
export type BushType = (typeof BUSH_TYPES)[number];

/** Arbusto ou planta: decorativo e sem colisão, sorteado pelo servidor ao iniciar. */
export interface BushData {
  type: BushType;
  /** Qual dos modelos do tipo, de 0 a `BUSH_VARIANTS[type]` - 1. */
  variant: number;
  /** Posição da base (y = 0). */
  position: Vec3;
  rotationY: number;
  /** Escala uniforme, entre `BUSH_MIN_SCALE` e `BUSH_MAX_SCALE`. */
  scale: number;
}

/** Área circular sem vegetação rasteira (praça, pista, barracas). */
export interface ClearArea {
  x: number;
  z: number;
  radius: number;
}

/**
 * A grama: decorativa, sem colisão. O cliente a gera a partir da semente (igual para todos),
 * fora das áreas livres e dos troncos das árvores.
 */
export interface GrassData {
  seed: number;
  clearAreas: ClearArea[];
}

export interface WelcomeMessage {
  selfId: string;
  players: PlayerSnapshot[];
  animals: AnimalData[];
  trees: TreeData[];
  grass: GrassData;
  bushes: BushData[];
  square: SquareData;
  merchant: MerchantData;
  shootingBooth: ShootingBoothData;
  clothingShop: ClothingShopData;
  toolShop: ToolShopData;
  lumberMill: LumberMillData;
  kartTrack: KartTrackData;
  kartRace: KartRaceMessage;
  /** Onde estão os moradores e os bichos das fazendas (as casas e o curral são fixos: `farms.ts`). */
  farm: FarmSnapshot;
}

export interface JoinRejectedMessage {
  reason: JoinRejectReason;
}

export interface PlayerJoinedMessage {
  player: PlayerSnapshot;
}

export interface PlayerLeftMessage {
  id: string;
}

export interface AnimalSnapshot {
  id: string;
  position: Vec3;
  rotationY: number;
  /** Jogador que o animal segue (o último que lhe deu peixe), ou null. */
  followingId: string | null;
  /** Cavalo com sela (só cavalos ganham sela; ela não sai mais). */
  saddled: boolean;
  /** Quem está montado (ou domando) agora, ou null. */
  riderId: string | null;
  /** Quem domou o cavalo por último: só ele monta sem precisar domar de novo. */
  tamedBy: string | null;
  /** Corcoveando: alguém está tentando domá-lo. */
  bucking: boolean;
}

// --- Fazendas (a outra margem do rio) ---
/** Moradores das fazendas (NPCs do servidor; os nomes e as casas ficam em `farms.ts`). */
export const FARM_NPC_IDS = ["chico", "cleitinho", "benedita"] as const;
export type FarmNpcId = (typeof FARM_NPC_IDS)[number];
/** Bichos das fazendas: os cachorros do Cleitinho e os cavalos e as vacas da Benedita (decorativos). */
export type FarmAnimalKind = "dog" | "horse" | "cow";

/** Posição de um morador ou bicho das fazendas (pés, y = 0). */
export interface FarmActorSnapshot {
  id: string;
  x: number;
  z: number;
  rotationY: number;
  /** Andando (o cliente toca a animação de andar). */
  moving: boolean;
}

export interface FarmSnapshot {
  npcs: FarmActorSnapshot[];
  animals: FarmActorSnapshot[];
}

/** O jogador puxou conversa: o morador para de andar um pouco e olha para ele. */
export interface FarmTalkMessage {
  npcId: FarmNpcId;
}

/** Um morador ou bicho das fazendas mostra um emoji (ex.: a Benedita com os bichos dela). */
export interface FarmReactionMessage {
  actorId: string;
  emoji: string;
}

export interface SnapshotMessage {
  players: PlayerSnapshot[];
  animals: AnimalSnapshot[];
  farm: FarmSnapshot;
  /** Horário do servidor (ms). */
  t: number;
}

/** Inventário atualizado do próprio jogador (pescou, cortou, comprou, vendeu…). */
export interface InventoryMessage {
  inventory: Inventory;
}

/** `playerId` derrubou a árvore: todos trocam a árvore por um toco. */
export interface TreeChoppedMessage {
  treeId: string;
  playerId: string;
}

/** Dinheiro atualizado do próprio jogador (reais). */
export interface MoneyMessage {
  amount: number;
}

/** O estoque do comerciante mudou porque `playerId` negociou com ele. Vai para todos. */
export interface MerchantStockMessage {
  stock: MerchantStock;
  playerId: string;
}

/** Um animal ganhou peixe: todos mostram o coração acima dele. */
export interface AnimalFedMessage {
  animalId: string;
  playerId: string;
}

/** "playing" = jogo valendo; "won"/"lost" = acabou (ganhou o prêmio ou errou um tiro). */
export type ShootingPhase = "playing" | "won" | "lost";

/** Estado do Tiro ao Alvo do próprio jogador, decidido pelo servidor. */
export interface ShootingStateMessage {
  phase: ShootingPhase;
  /** Patos acertados em sequência nesta partida. */
  hits: number;
}

/** Uma partida acabou: todos veem a reação do dono da barraca. */
export interface ShootingResultMessage {
  playerId: string;
  won: boolean;
}

/** Roupas atualizadas do próprio jogador, depois de uma compra. */
export interface OutfitMessage {
  outfit: Outfit;
}

/** `playerId` comprou na loja de roupas: todos veem a Deendi comemorar. */
export interface OutfitSoldMessage {
  playerId: string;
  item: OutfitItemId;
}

/** `playerId` comprou na loja de ferramentas: todos veem o Gabriel comemorar. */
export interface ToolSoldMessage {
  playerId: string;
  item: ToolId;
}

/** `playerId` vendeu madeira na madeireira: todos veem o Brenno comemorar. */
export interface WoodSoldMessage {
  playerId: string;
  amount: number;
}

export interface HitMessage {
  attackerId: string;
  targetId: string;
  knockback: Vec3;
}

/** Põe a sela do inventário no cavalo (de frente para ele e perto). */
export interface SaddleHorseMessage {
  animalId: string;
}

/** Monta num cavalo com sela: se ele não foi domado por este jogador, começa a doma. */
export interface MountHorseMessage {
  animalId: string;
}

/** Fim do minigame de domar (que roda no cliente). */
export interface TameHorseMessage {
  success: boolean;
}

export type DismountHorseMessage = Record<string, never>;

/** Situação do jogador com os cavalos (só para ele): a pé, domando ou montado. */
export interface HorseStateMessage {
  phase: "idle" | "taming" | "riding";
  animalId: string | null;
}

export interface DebugFredMessage {
  enabled: boolean;
}

/** Eventos que o cliente envia (tipagem do Socket.IO). */
export interface ClientToServerEvents {
  join: (msg: JoinMessage) => void;
  state: (msg: StateMessage) => void;
  punch: (msg: PunchMessage) => void;
  reaction: (reactionId: ReactionId) => void;
  fishCaught: (msg: FishCaughtMessage) => void;
  feedAnimal: (msg: FeedAnimalMessage) => void;
  trade: (msg: TradeMessage) => void;
  shootingStart: (msg: ShootingStartMessage) => void;
  shootingShot: (msg: ShootingShotMessage) => void;
  shootingStop: (msg: ShootingStopMessage) => void;
  buyOutfit: (msg: BuyOutfitMessage) => void;
  buyTool: (msg: BuyToolMessage) => void;
  chopTree: (msg: ChopTreeMessage) => void;
  sellWood: (msg: SellWoodMessage) => void;
  kartJoin: (msg: KartJoinMessage) => void;
  kartLeave: (msg: KartLeaveMessage) => void;
  kartBump: (msg: KartBumpMessage) => void;
  saddleHorse: (msg: SaddleHorseMessage) => void;
  mountHorse: (msg: MountHorseMessage) => void;
  tameHorse: (msg: TameHorseMessage) => void;
  dismountHorse: (msg: DismountHorseMessage) => void;
  farmTalk: (msg: FarmTalkMessage) => void;
  /** Só em desenvolvimento: liga/desliga o Fred (os testes E2E precisam da sala só com eles). */
  debugFred: (msg: DebugFredMessage) => void;
}

/** Eventos que o servidor envia (tipagem do Socket.IO). */
export interface ServerToClientEvents {
  lobby: (msg: LobbyMessage) => void;
  welcome: (msg: WelcomeMessage) => void;
  joinRejected: (msg: JoinRejectedMessage) => void;
  playerJoined: (msg: PlayerJoinedMessage) => void;
  playerLeft: (msg: PlayerLeftMessage) => void;
  snapshot: (msg: SnapshotMessage) => void;
  hit: (msg: HitMessage) => void;
  reaction: (msg: ReactionMessage) => void;
  inventory: (msg: InventoryMessage) => void;
  treeChopped: (msg: TreeChoppedMessage) => void;
  woodSold: (msg: WoodSoldMessage) => void;
  animalFed: (msg: AnimalFedMessage) => void;
  money: (msg: MoneyMessage) => void;
  merchantStock: (msg: MerchantStockMessage) => void;
  horse: (msg: HorseStateMessage) => void;
  shooting: (msg: ShootingStateMessage) => void;
  shootingResult: (msg: ShootingResultMessage) => void;
  outfit: (msg: OutfitMessage) => void;
  outfitSold: (msg: OutfitSoldMessage) => void;
  toolSold: (msg: ToolSoldMessage) => void;
  kartRace: (msg: KartRaceMessage) => void;
  farmReaction: (msg: FarmReactionMessage) => void;
}
