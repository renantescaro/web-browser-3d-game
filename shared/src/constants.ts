// Constantes de gameplay e rede compartilhadas entre cliente e servidor.
// 1 unidade = 1 metro.
import type { Outfit } from "./outfits";
import type { BushType, CharacterAppearance } from "./protocol";

// --- Sala / rede ---
export const MAX_PLAYERS = 10;
export const SERVER_PORT = 3000;
/** Frequência (Hz) com que o cliente envia o próprio estado e o servidor faz broadcast de snapshots. */
export const TICK_RATE = 20;
/** Atraso de interpolação dos jogadores remotos (ms). */
export const INTERPOLATION_DELAY_MS = 100;

// --- Nome / cor ---
export const NAME_MIN_LENGTH = 1;
export const NAME_MAX_LENGTH = 16;
export const PLAYER_COLORS = [
  "#e63946", // vermelho
  "#f4a261", // laranja
  "#f6d743", // amarelo
  "#2a9d8f", // verde-água
  "#57cc99", // verde
  "#4895ef", // azul
  "#3a0ca3", // anil
  "#9d4edd", // roxo
  "#ff70a6", // rosa
  "#6c4f3d", // marrom
] as const;
export type PlayerColor = (typeof PLAYER_COLORS)[number];

// --- Mundo ---
export const WORLD_SIZE = 200;
export const WORLD_HALF = WORLD_SIZE / 2;

// --- Rio, ponte e a outra margem (geometria em land.ts) ---
// O mapa é o terreno da praça (WORLD_SIZE x WORLD_SIZE, centrado na origem), o rio no lado +X e,
// do outro lado dele, mais um terreno do mesmo tamanho.
/** Largura do rio (m), de margem a margem. */
export const RIVER_WIDTH = 14;
/** Altura do fundo do rio (m): dá para sair pulando (o pulo alcança ~1,4 m). */
export const RIVER_BED_Y = -1.2;
/** Altura da superfície da água (m); a água não é sólida. */
export const RIVER_WATER_Y = -0.45;
/** Onde a ponte cruza o rio (z) e a largura do piso dela (m). */
export const BRIDGE_Z = 0;
export const BRIDGE_WIDTH = 4;
/** Quanto a ponte avança sobre cada margem (m). */
export const BRIDGE_OVERHANG = 3;
/** Comprimento de cada rampa (m) e altura do meio da ponte acima do chão (m). */
export const BRIDGE_RAMP_LENGTH = 5;
export const BRIDGE_RISE = 0.6;
/** Caminho de terra que começa no fim da ponte: largura, comprimento e quanto ele serpenteia (m). */
export const DIRT_PATH_WIDTH = 3.2;
export const DIRT_PATH_LENGTH = 110;
export const DIRT_PATH_SWAY = 7;
/** Clareira de terra onde o caminho termina (raio, m). */
export const DIRT_PATH_CLEARING_RADIUS = 7;
/** Faixa (m) dos dois lados do caminho com a grama mais cheia. */
export const DIRT_PATH_GRASS_BAND = 5;
// --- Fazendas (a outra margem; layout em farms.ts) ---
/** Velocidade (m/s) de cada morador: o Chico, com quase 80 anos, anda devagar. */
export const CHICO_WALK_SPEED = 0.8;
export const CLEITINHO_WALK_SPEED = 2.1;
export const BENEDITA_WALK_SPEED = 1.3;
/** Velocidade (m/s) dos bichos do curral e máxima dos cachorros correndo atrás do Cleitinho. */
export const FARM_PEN_ANIMAL_SPEED = 0.9;
export const FARM_DOG_MAX_SPEED = 4.5;
/** Para conversar: o jogador perto (m) e de frente (cone, graus) para o morador. */
export const FARM_TALK_RANGE = 2.8;
export const FARM_TALK_FACING_DEG = 100;
/** Quanto tempo (ms) o morador fica parado, olhando para quem puxou conversa. */
export const FARM_TALK_PAUSE_MS = 7000;
/** Quantos pontos soltos pelo campo o Cleitinho pode visitar (sorteados ao iniciar). */
export const FARM_FIELD_SPOTS = 24;

/** Árvores e arbustos da outra margem (o terreno da praça usa TREE_COUNT e BUSH_COUNT). */
export const EAST_TREE_COUNT = 40;
export const EAST_BUSH_COUNT = 90;

// --- Física / movimento ---
export const PHYSICS_HZ = 60;
export const GRAVITY = -25;
export const WALK_SPEED = 4;
export const RUN_SPEED = 7.5;
export const JUMP_VELOCITY = 8.5;
/** Velocidade (rad/s) com que o personagem gira para a direção do movimento. */
export const TURN_SPEED = 12;

// --- Corpo do jogador ---
export const PLAYER_HEIGHT = 1.8;
export const PLAYER_RADIUS = 0.35;

// --- Soco ---
export const PUNCH_COOLDOWN_MS = 500;
export const PUNCH_RANGE = 1.5;
/** Abertura total do cone de acerto, em graus. */
export const PUNCH_CONE_DEG = 60;
/** Duração total da animação de soco (estende + volta), em ms. */
export const PUNCH_ANIM_MS = 300;
export const KNOCKBACK_HORIZONTAL = 10;
export const KNOCKBACK_UP = 4.5;
/** Quão rápido o empurrão horizontal perde força (1/s). */
export const KNOCKBACK_DAMPING = 4;

// --- Câmera em terceira pessoa ---
export const CAMERA_DISTANCE = 5;
/** Altura do ponto que a câmera mira, acima dos pés. */
export const CAMERA_PIVOT_HEIGHT = 1.5;
export const CAMERA_DEFAULT_PITCH = 0.12;
export const CAMERA_MIN_PITCH = -0.25;
export const CAMERA_MAX_PITCH = 1.2;
export const CAMERA_SENSITIVITY = 0.0025;
/** Suavização do acompanhamento (1/s). Maior = mais rígido. */
export const CAMERA_FOLLOW = 14;

// --- Validação no servidor ---
/** Velocidade máxima plausível (m/s), já considerando knockback. */
export const MAX_PLAUSIBLE_SPEED = 25;
export const MAX_HEIGHT = 30;

// --- Controles de toque (celular) ---
/** Raio (px) que o analógico virtual percorre do centro até a borda. */
export const TOUCH_STICK_RADIUS = 50;
/** Acima desta inclinação do analógico (0–1) o personagem corre. */
export const TOUCH_RUN_THRESHOLD = 0.9;
/** Multiplicador do arrasto do dedo em relação ao movimento do mouse. */
export const TOUCH_LOOK_SCALE = 1.6;

// --- Música de fundo (gerada no cliente com Web Audio) ---
/** Andamento da música, em batidas por minuto. */
export const MUSIC_BPM = 100;
/** Volume geral da música (0–1); baixo para não abafar o jogo. */
export const MUSIC_VOLUME = 0.22;

// --- Animais ---
/** Cores disponíveis para cachorro e gato (branco, preto, cinza, amarelo). */
export const ANIMAL_COLORS_SMALL = ["#f0ede8", "#1a1a1a", "#7a7a7a", "#c8960c"] as const;
/** Cores disponíveis para cavalos (marrom, preto). */
export const ANIMAL_COLORS_HORSE = ["#7b4f2e", "#1a1a1a"] as const;

// --- Dar peixe aos animais ---
/** Distância máxima (m) do jogador até o gato/cachorro para dar peixe. */
export const FEED_RANGE = 2;
/** Abertura total (graus) do cone em que o jogador precisa estar olhando para o animal. */
export const FEED_FACING_DEG = 90;
/** Intervalo mínimo entre dois peixes dados, conferido no servidor (ms). */
export const FEED_COOLDOWN_MS = 500;
/** Distância (m) que o animal mantém do jogador que ele segue. */
export const ANIMAL_FOLLOW_DISTANCE = 1.6;
/** Seguindo: quanto a velocidade cresce por metro de atraso (1/s) e o máximo (m/s), acima da corrida. */
export const ANIMAL_FOLLOW_CATCH_UP = 1.5;
export const ANIMAL_FOLLOW_MAX_SPEED = 8.5;

// --- Cavalos: sela, doma e montaria ---
/** Alcance (m, do jogador ao centro do cavalo) para pôr a sela ou montar, e o ângulo à frente. */
export const HORSE_RANGE = 2.6;
export const HORSE_FACING_DEG = 100;
/** Intervalo mínimo entre pedidos de sela/montar/desmontar de um jogador (ms). */
export const HORSE_ACTION_COOLDOWN_MS = 400;
/** Velocidades montado (m/s): a passo e a galope (Correr). */
export const HORSE_WALK_SPEED = 6.5;
export const HORSE_RUN_SPEED = 12;
/** Raio do colisor de quem está montado (o cavalo é bem mais largo que uma pessoa). */
export const HORSE_RIDER_RADIUS = 0.6;
/** Domar: segundos em equilíbrio para domar e, no servidor, o mínimo entre montar e a doma valer (ms). */
export const TAME_SECONDS = 6;
export const TAME_MIN_MS = 4000;

// --- Trapaças (para testar) ---
/** Reagir com 😠 tantas vezes seguidas a até `CHEAT_ANGRY_RANGE` m da Deendi dá `CHEAT_ANGRY_PRIZE` reais. */
export const CHEAT_ANGRY_COUNT = 10;
export const CHEAT_ANGRY_RANGE = 3;
export const CHEAT_ANGRY_PRIZE = 500;
/** Pausa máxima (ms) entre uma reação e a próxima sem zerar a contagem. */
export const CHEAT_ANGRY_WINDOW_MS = 5000;

// --- Fred (bot do servidor que faz companhia a quem está sozinho) ---
export const FRED_NAME = "Fred";
/** O que o Fred veste (do catálogo da Deendi). */
export const FRED_OUTFIT: Readonly<Outfit> = { head: "cap", feet: "boots" };

// --- Árvores ---
/** Quantas árvores o servidor gera ao iniciar. */
export const TREE_COUNT = 50;
/** Faixa da escala aleatória de cada árvore (1 = tamanho do modelo, 4 a 8 m de altura). */
export const TREE_MIN_SCALE = 0.8;
export const TREE_MAX_SCALE = 1.3;
/** Variações de modelo por tipo de árvore (`TreeData.variant` vai de 0 a TREE_VARIANTS - 1). */
export const TREE_VARIANTS = 5;
/** Distância mínima entre árvores (m). */
export const TREE_MIN_SPACING = 8;
/** Raio livre no centro do mapa, onde os jogadores nascem (m). */
export const TREE_SPAWN_CLEAR_RADIUS = 20;
/** Distância mínima das bordas do mapa (m). */
export const TREE_EDGE_MARGIN = 10;

// --- Arbustos e plantas (decorativos, sem colisão) ---
/** Quantos o servidor sorteia ao iniciar. */
export const BUSH_COUNT = 110;
/** Variações de modelo por tipo (`BushData.variant` vai de 0 a n - 1); iguais às do `convert-bushes.mjs`. */
export const BUSH_VARIANTS: Readonly<Record<BushType, number>> = { bush: 2, berries: 2, flowers: 2, plant: 3 };
/** Faixa da escala aleatória (1 = tamanho do modelo: arbusto com ~1 m, plantas com 0,6–0,75 m). */
export const BUSH_MIN_SCALE = 0.75;
export const BUSH_MAX_SCALE = 1.3;
/** Parte dos arbustos que nasce em volta das árvores; o resto fica solto pelo campo. */
export const BUSH_NEAR_TREE_RATIO = 0.55;
/** Distância mínima entre arbustos (m). */
export const BUSH_MIN_SPACING = 1.8;

// --- Cortar árvores (com machado) ---
/** Distância máxima (m) do jogador até o centro do tronco para cortar. */
export const CHOP_RANGE = 1.8;
/** Abertura total (graus) do cone em que o jogador precisa estar olhando para o tronco. */
export const CHOP_FACING_DEG = 90;
/** Madeira que uma árvore derrubada dá. */
export const WOOD_PER_TREE = 2;
/** Golpes certos para derrubar a árvore e erros que encerram o minigame. */
export const CHOP_HITS_TO_FELL = 3;
export const CHOP_MAX_MISSES = 3;
/** Velocidade do marcador (larguras da barra por segundo) e largura da área certa (fração da barra). */
export const CHOP_SPEED = 1.1;
export const CHOP_ZONE_WIDTH = 0.2;
/** Pausa depois de cada golpe, mostrando o resultado (ms). */
export const CHOP_PAUSE_MS = 500;
/** Intervalo mínimo entre duas árvores derrubadas pelo mesmo jogador, conferido no servidor (ms). */
export const CHOP_COOLDOWN_MS = 1500;
/** Altura do toco que fica no lugar da árvore cortada (m, em escala 1). */
export const STUMP_HEIGHT = 0.45;

// --- Reações ---
/** Emojis disponíveis, indexados pelo ReactionId (0–3). */
export const REACTIONS = ["😊", "😢", "😠", "💡"] as const;
/** Duração total da animação de reação, em ms. */
export const REACTION_DURATION_MS = 2500;

// --- Praça da Cidade ---
/** Raio do piso de pedra da praça (m). */
export const SQUARE_RADIUS = 11;
/** Faixa de distância do centro do mapa até o centro da praça (m). O máximo deixa a pista de kart caber no mapa. */
export const SQUARE_MIN_DISTANCE = 30;
export const SQUARE_MAX_DISTANCE = 40;
/** Folga extra ao redor da praça onde não nascem árvores (m). */
export const SQUARE_TREE_CLEARANCE = 3;
/** Faixa sem grama em volta do piso da praça (m). */
export const GRASS_SQUARE_MARGIN = 0.5;
export const SQUARE_SIGN_TEXT = "Praça da Cidade";
/** Quantidade de bancos sorteada entre estes valores (inclusive). */
export const SQUARE_MIN_BENCHES = 2;
export const SQUARE_MAX_BENCHES = 5;
/** Distância do centro da praça até os bancos (m). */
export const SQUARE_BENCH_RING = 6.5;

// --- Fonte e peixes ---
/** Raio externo da borda da fonte (m). */
export const FOUNTAIN_RADIUS = 2.6;
export const FOUNTAIN_WALL_HEIGHT = 0.6;
export const FOUNTAIN_WALL_THICKNESS = 0.3;
/**
 * Os jogadores nascem na praça, de frente para a fonte, num anel entre ela e os bancos (m, a partir do
 * centro). O mínimo fica fora do alcance da pesca, para a Ação não começar como "Pescar".
 */
export const SPAWN_MIN_DISTANCE = 4.3;
export const SPAWN_MAX_DISTANCE = 5.4;
/** Raio da coluna central da fonte (m). */
export const FOUNTAIN_PILLAR_RADIUS = 0.35;
/** Quantidade de peixes sorteada entre estes valores (inclusive). */
export const FOUNTAIN_MIN_FISH = 2;
export const FOUNTAIN_MAX_FISH = 5;
/** Faixa do tamanho de cada peixe (1 = ~30 cm). Cada peixe recebe um valor diferente. */
export const FISH_MIN_SCALE = 0.6;
export const FISH_MAX_SCALE = 1.5;
/** Velocidade de nado (m/s). */
export const FISH_SPEED = 0.5;
export const FISH_COLORS = ["#ff7b25", "#ffd23f", "#f25c54", "#f5f5f5", "#e8a33d"] as const;

// --- Pesca (botão de Ação na fonte) ---
/** Distância máxima (m) do jogador até a borda da fonte para poder pescar. */
export const FISHING_REACH = 1.2;
/** Abertura total (graus) do cone em que o jogador precisa estar olhando para a fonte. */
export const FISHING_FACING_DEG = 100;
/** Intervalo mínimo entre dois peixes pescados, conferido no servidor (ms). */
export const FISH_CATCH_COOLDOWN_MS = 800;
/** Pausa entre uma rodada do minigame e a próxima, mostrando o resultado (ms). */
export const FISHING_ROUND_PAUSE_MS = 1200;
/** Velocidade do marcador (larguras da barra por segundo): base, ganho por peixe e máximo. */
export const FISHING_SPEED_BASE = 0.55;
export const FISHING_SPEED_PER_FISH = 0.08;
export const FISHING_SPEED_MAX = 2.4;
/** Largura da área certa (fração da barra): base, quanto encolhe por peixe e mínimo. */
export const FISHING_ZONE_BASE = 0.3;
export const FISHING_ZONE_SHRINK_PER_FISH = 0.015;
export const FISHING_ZONE_MIN = 0.07;

// --- Comerciante (preços e estoque de cada item ficam em `items.ts`) ---
export const MERCHANT_NAME = "Seu Joaquim";
/** Aparência do comerciante; mude à vontade (ver `CharacterAppearance`). */
export const MERCHANT_APPEARANCE: CharacterAppearance = {
  shirtColor: "#3d6b8c",
  pantsColor: "#4a3b2c",
  skinColor: "#c98f65",
  hat: { style: "wide", color: "#d9b56b" },
  apronColor: "#efe6d2",
  mustacheColor: "#3b2a1e",
};
export const MERCHANT_SIGN_TEXT = "Comerciante";
/** Distância (m) da borda da praça até onde o comerciante fica, do lado de fora. */
export const MERCHANT_SQUARE_GAP = 2.5;
/** Distância (m) do comerciante até o centro da mesa, à frente dele. */
export const MERCHANT_TABLE_OFFSET = 0.9;
/** Distância máxima (m) do jogador até o centro da mesa para negociar. */
export const MERCHANT_TRADE_RANGE = 2.2;
/** Abertura total (graus) do cone em que o jogador precisa estar olhando para a mesa. */
export const MERCHANT_FACING_DEG = 100;
/** Intervalo mínimo entre duas negociações, conferido no servidor (ms). */
export const TRADE_COOLDOWN_MS = 150;
/** Limite do dinheiro de um jogador (protege o `join` de valores absurdos). */
export const MAX_MONEY = 999_999;

// --- Tiro ao Alvo (barraca do Balotinho) ---
export const SHOOTING_OWNER_NAME = "Balotinho";
/** Aparência do dono da barraca: camisa listrada de parque, colete, gravata-borboleta e chapéu de palha. */
export const SHOOTING_OWNER_APPEARANCE: CharacterAppearance = {
  shirtColor: "#e9e4d8",
  pantsColor: "#2b2d42",
  skinColor: "#e3b48c",
  hat: { style: "boater", color: "#e8c766" },
  vestColor: "#c1121f",
  bowTieColor: "#1d3557",
  mustacheColor: "#5a3a22",
};
export const SHOOTING_SIGN_TEXT = "Tiro ao Alvo";
/** Quanto custa jogar uma partida (reais). */
export const SHOOTING_ENTRY_COST = 1;
/** Prêmio por acertar `SHOOTING_TARGETS_TO_WIN` patos em sequência (reais). */
export const SHOOTING_PRIZE = 10;
export const SHOOTING_TARGETS_TO_WIN = 5;
/** Intervalo mínimo entre dois tiros (ms). O servidor aceita uma pequena folga de rede. */
export const SHOOTING_SHOT_COOLDOWN_MS = 400;
/** Uma partida sem terminar expira depois disto (ms) e conta como derrota. */
export const SHOOTING_MAX_SESSION_MS = 120_000;
/** Distância (m) da borda da praça até o balcão, do lado de fora. */
export const SHOOTING_SQUARE_GAP = 3.5;
/** Meia-largura da barraca e profundidade do balcão até a parede do fundo (m). */
export const SHOOTING_BOOTH_HALF_WIDTH = 2.1;
export const SHOOTING_BOOTH_DEPTH = 3.4;
/** Onde o Balotinho fica, no espaço da barraca (+Z = frente do balcão): num canto, fora da linha de tiro. */
export const SHOOTING_OWNER_OFFSET = { x: 1.6, z: -0.8 } as const;
/** Distância máxima (m) do jogador até o centro do balcão para jogar. */
export const SHOOTING_PLAY_RANGE = 2.2;
/** Abertura total (graus) do cone em que o jogador precisa estar olhando para o balcão. */
export const SHOOTING_FACING_DEG = 100;
/** Velocidade (m/s) dos patos em cada fileira; fileiras alternam o sentido. */
export const SHOOTING_DUCK_SPEEDS = [1.1, 1.6] as const;
/** Patos por fileira. */
export const SHOOTING_DUCKS_PER_ROW = 3;
/** Mirando: distância da câmera e deslocamento para o lado (por cima do ombro direito), em m. */
export const AIM_CAMERA_DISTANCE = 2.2;
export const AIM_CAMERA_SHOULDER = 0.6;
/** Quão rápido a câmera entra/sai do modo de mira (1/s). */
export const AIM_CAMERA_BLEND = 10;

// --- Loja de roupas e acessórios (Deendi; itens e preços ficam em `outfits.ts`) ---
export const CLOTHING_SELLER_NAME = "Deendi";
/** Aparência da Deendi: veste os próprios produtos (cartola, óculos e botas). */
export const CLOTHING_SELLER_APPEARANCE: CharacterAppearance = {
  shirtColor: "#8e3b8f",
  pantsColor: "#22223b",
  skinColor: "#8d5a3b",
  vestColor: "#f2c14e",
  bowTieColor: "#e63946",
  outfit: { head: "topHat", eyes: "glasses", feet: "boots" },
};
export const CLOTHING_SIGN_TEXT = "Roupas e Acessórios";
/** Distância (m) da borda da praça até onde a Deendi fica, do lado de fora. */
export const CLOTHING_SQUARE_GAP = 2.5;
/** Distância (m) da Deendi até o centro do balcão, à frente dela. */
export const CLOTHING_COUNTER_OFFSET = 0.9;
/** Distância máxima (m) do jogador até o centro do balcão para comprar. */
export const CLOTHING_SHOP_RANGE = 2.2;
/** Abertura total (graus) do cone em que o jogador precisa estar olhando para o balcão. */
export const CLOTHING_FACING_DEG = 100;
/** Intervalo mínimo entre duas compras de roupa, conferido no servidor (ms). */
export const OUTFIT_BUY_COOLDOWN_MS = 300;

// --- Loja de ferramentas (Gabriel; ferramentas e preços ficam em `tools.ts`) ---
export const TOOL_SELLER_NAME = "Gabriel";
/** Aparência do Gabriel: camisa xadrez de lenhador, avental de couro, boné e bigode. */
export const TOOL_SELLER_APPEARANCE: CharacterAppearance = {
  shirtColor: "#b23a2e",
  pantsColor: "#2f3e46",
  skinColor: "#d8a47f",
  hat: { style: "cap", color: "#3a5a40" },
  apronColor: "#7f5539",
  mustacheColor: "#4a2f1b",
};
export const TOOL_SIGN_TEXT = "Ferramentas";
/** Distância (m) da borda da praça até onde o Gabriel fica, do lado de fora. */
export const TOOL_SQUARE_GAP = 2.5;
/** Distância (m) do Gabriel até o centro da bancada, à frente dele. */
export const TOOL_COUNTER_OFFSET = 0.9;
/** Distância máxima (m) do jogador até o centro da bancada para comprar. */
export const TOOL_SHOP_RANGE = 2.2;
/** Abertura total (graus) do cone em que o jogador precisa estar olhando para a bancada. */
export const TOOL_FACING_DEG = 100;
/** Intervalo mínimo entre duas compras de ferramenta, conferido no servidor (ms). */
export const TOOL_BUY_COOLDOWN_MS = 300;

// --- Madeireira (Brenno compra a madeira cortada das árvores) ---
export const LUMBER_BUYER_NAME = "Brenno";
/** Aparência do Brenno: camisa xadrez azul, suspensórios marrons (colete), gorro laranja e bigodão. */
export const LUMBER_BUYER_APPEARANCE: CharacterAppearance = {
  shirtColor: "#2f6690",
  pantsColor: "#3d405b",
  skinColor: "#c68642",
  hat: { style: "cap", color: "#e76f51" },
  vestColor: "#6b4f2c",
  mustacheColor: "#2b1d12",
};
export const LUMBER_SIGN_TEXT = "Madeireira";
/** Quanto o Brenno paga por madeira (reais). */
export const WOOD_SELL_PRICE = 5;
/** Distância (m) da borda da praça até onde o Brenno fica, do lado de fora. */
export const LUMBER_SQUARE_GAP = 2.5;
/** Distância (m) do Brenno até o centro do balcão, à frente dele. */
export const LUMBER_COUNTER_OFFSET = 0.9;
/** Distância máxima (m) do jogador até o centro do balcão para vender. */
export const LUMBER_RANGE = 2.2;
/** Abertura total (graus) do cone em que o jogador precisa estar olhando para o balcão. */
export const LUMBER_FACING_DEG = 100;
/** Intervalo mínimo entre duas vendas de madeira, conferido no servidor (ms). */
export const WOOD_SELL_COOLDOWN_MS = 300;

// --- Kartódromo (pista em volta da praça; o Vitinho Queixada aluga os karts) ---
export const KART_OWNER_NAME = "Vitinho Queixada";
/** Aparência do Vitinho: macacão vermelho de piloto, boné preto, gravata amarela e o queixão. */
export const KART_OWNER_APPEARANCE: CharacterAppearance = {
  shirtColor: "#d62828",
  pantsColor: "#a4161a",
  skinColor: "#e0ac83",
  hat: { style: "cap", color: "#161616" },
  bowTieColor: "#f6d743",
  bigChin: true,
};
export const KART_SIGN_TEXT = "Kartódromo";
/** Quanto custa correr (reais). */
export const KART_ENTRY_COST = 10;
/** Prêmio do 1º lugar (reais); só vale com 2 ou mais pilotos na largada. */
export const KART_PRIZE = 30;
export const KART_LAPS = 5;
/** Largura da pista (m): cabem dois karts lado a lado com folga. */
export const KART_TRACK_WIDTH = 8;
/** Altura das muretas de pneus (m): o kart não passa, mas a pé dá para pular. */
export const KART_WALL_HEIGHT = 0.6;
/** Distância (m) da borda de dentro da pista até onde o Vitinho fica (a barraca fica no meio da pista). */
export const KART_STALL_GAP = 2.2;
/** Onde fica a barraca, ao longo da reta principal: metros depois da linha de largada. */
export const KART_STALL_ALONG = 14;
/** Distância (m) do Vitinho até o centro do balcão, à frente dele. */
export const KART_COUNTER_OFFSET = 0.9;
/** Distância máxima (m) do jogador até o centro do balcão para se inscrever. */
export const KART_JOIN_RANGE = 2.2;
/** Abertura total (graus) do cone em que o jogador precisa estar olhando para o balcão. */
export const KART_FACING_DEG = 100;
/** Espera depois do primeiro piloto pagar, para outros entrarem (ms). */
export const KART_LOBBY_MS = 15_000;
/** Contagem regressiva antes da largada (ms). */
export const KART_COUNTDOWN_MS = 3_000;
/** Depois que o 1º chega, os outros têm este tempo para terminar (ms). */
export const KART_FINISH_GRACE_MS = 30_000;
/** Uma corrida sem terminar acaba sozinha depois disto (ms). */
export const KART_MAX_RACE_MS = 300_000;
/** Quanto tempo o resultado fica na tela antes de liberar a pista (ms). */
export const KART_RESULTS_MS = 8_000;
/** Grid de largada: distância entre as filas (m, ao longo da pista) e de cada kart até o meio da pista. */
export const KART_GRID_ROW_SPACING = 3.4;
export const KART_GRID_LANE_OFFSET = 1.9;
/** Velocidade máxima do kart: 60 km/h. */
export const KART_MAX_SPEED_KMH = 60;
export const KART_MAX_SPEED = KART_MAX_SPEED_KMH / 3.6;
/** Aceleração, freio e desaceleração sem pedal (m/s²). */
export const KART_ACCEL = 6.5;
export const KART_BRAKE = 16;
export const KART_COAST = 2.5;
/** Velocidade máxima de ré (m/s). */
export const KART_REVERSE_SPEED = 4;
/** Velocidade máxima de giro do volante (rad/s). */
export const KART_TURN_RATE = 2.1;
/** Raio da esfera de colisão do kart (m). */
export const KART_RADIUS = 0.7;
/** Abaixo desta velocidade (m/s) encostar em alguém não empurra. */
export const KART_BUMP_MIN_SPEED = 3;
/** Intervalo mínimo entre duas batidas do mesmo kart no mesmo alvo (ms). */
export const KART_BUMP_COOLDOWN_MS = 600;
/** Empurrão de uma batida a toda velocidade (m/s); diminui com a velocidade. */
export const KART_BUMP_KNOCKBACK = 9;
/** Câmera do kart: quão rápido ela volta para trás do kart (1/s) e a inclinação. */
export const KART_CAMERA_FOLLOW = 3.5;
export const KART_CAMERA_PITCH = 0.22;
/** Intervalo entre os placares da corrida enviados a todos (ms). */
export const KART_STATE_INTERVAL_MS = 250;
