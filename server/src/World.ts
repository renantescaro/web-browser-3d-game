// O mapa, sorteado uma vez quando o servidor inicia: animais, praça, barracas, kartódromo, árvores,
// grama, arbustos e a rede de caminhos do Fred. A ordem importa: cada parte evita as anteriores.
import { GRASS_SQUARE_MARGIN, SQUARE_RADIUS, SQUARE_TREE_CLEARANCE } from "@jogo/shared/constants";
import type { GrassData } from "@jogo/shared/protocol";
import { generateAnimals } from "./Animals.js";
import { FredNav, type StallInfo } from "./bot/FredNav.js";
import { generateBushes } from "./Bushes.js";
import { ClothingShop } from "./ClothingShop.js";
import { KartTrack } from "./KartTrack.js";
import { LumberMill } from "./LumberMill.js";
import { Merchant, MERCHANT_CLEAR_RADIUS } from "./Merchant.js";
import { Room } from "./Room.js";
import { ShootingBooth } from "./ShootingBooth.js";
import { generateSquare } from "./Square.js";
import { ToolShop } from "./ToolShop.js";
import { generateTrees } from "./Trees.js";

export function generateWorld() {
  const animals = generateAnimals();
  // A praça é gerada antes das árvores para que elas não nasçam em cima dela.
  const square = generateSquare();
  const room = new Room(square.position);
  const merchant = new Merchant(square);
  const shootingBooth = new ShootingBooth(square);
  const clothingShop = new ClothingShop(square, room);
  // A última a escolher lugar: fica no lado mais livre, longe das outras barracas.
  const toolShop = new ToolShop(square, [merchant.position, shootingBooth.position, clothingShop.position], room);
  const lumberMill = new LumberMill(
    square,
    [merchant.position, shootingBooth.position, clothingShop.position, toolShop.position],
    room,
  );
  // A pista contorna a praça e todas as barracas; a do Vitinho fica do lado de fora dela.
  const kartTrack = new KartTrack(square);

  // As barracas da praça: o balcão, o lado dos clientes e a área que árvores, grama e o Fred evitam.
  const stalls: StallInfo[] = [
    {
      counter: merchant.table,
      rotationY: merchant.rotationY,
      area: { x: merchant.position.x, z: merchant.position.z, radius: MERCHANT_CLEAR_RADIUS },
    },
    { counter: shootingBooth.position, rotationY: shootingBooth.rotationY, area: shootingBooth.clearArea() },
    { counter: clothingShop.counter, rotationY: clothingShop.rotationY, area: clothingShop.clearArea() },
    { counter: toolShop.counter, rotationY: toolShop.rotationY, area: toolShop.clearArea() },
    { counter: lumberMill.counter, rotationY: lumberMill.rotationY, area: lumberMill.clearArea() },
  ];
  const stallAreas = stalls.map((s) => s.area);
  const center = { x: square.position.x, z: square.position.z };

  const trees = generateTrees([
    ...kartTrack.clearAreas(),
    { ...center, radius: SQUARE_RADIUS + SQUARE_TREE_CLEARANCE },
    ...stallAreas,
  ]);
  // A grama é gerada no cliente; o servidor só sorteia a semente e diz onde ela não nasce.
  const grass: GrassData = {
    seed: Math.floor(Math.random() * 2 ** 31),
    clearAreas: [...kartTrack.grassClearAreas(), { ...center, radius: SQUARE_RADIUS + GRASS_SQUARE_MARGIN }, ...stallAreas],
  };
  const bushes = generateBushes(trees, grass.clearAreas);
  const fredNav = new FredNav(square, stalls, trees, kartTrack.path);

  return { animals, square, room, merchant, shootingBooth, clothingShop, toolShop, lumberMill, kartTrack, trees, grass, bushes, fredNav };
}
