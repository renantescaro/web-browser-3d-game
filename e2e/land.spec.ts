// O rio, a ponte e a outra margem: o piso da ponte e o fundo do rio seguram o jogador na altura certa,
// e o servidor aceita posições do outro lado do rio (os outros jogadores o veem lá).
import { expect, test, type Browser, type Page } from "@playwright/test";
import { io } from "socket.io-client";
import { BRIDGE_RISE, BRIDGE_Z, RIVER_BED_Y, SERVER_PORT } from "@jogo/shared/constants";
import { BRIDGE_MAX_X, DIRT_PATH_END, EAST_LAND, RIVER_MAX_X, RIVER_MIN_X } from "@jogo/shared/land";

const SERVER_URL = `http://localhost:${SERVER_PORT}`;

/** Liga ou desliga o Fred (o bot do servidor); os testes contam os jogadores da sala. */
async function setFred(enabled: boolean): Promise<void> {
  const socket = io(SERVER_URL, { transports: ["websocket"], forceNew: true });
  await new Promise((resolve) => socket.once("lobby", resolve));
  socket.emit("debugFred", { enabled });
  await new Promise((resolve) => setTimeout(resolve, 100));
  socket.disconnect();
}

async function waitForEmptyRoom(): Promise<void> {
  await setFred(false);
  await expect
    .poll(
      async () => {
        const socket = io(SERVER_URL, { transports: ["websocket"], forceNew: true });
        const count = await new Promise<number>((resolve) => socket.once("lobby", (l) => resolve(l.playerCount)));
        socket.disconnect();
        return count;
      },
      { timeout: 10_000 },
    )
    .toBe(0);
}

async function joinAs(browser: Browser, name: string, colorIndex: number): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  page.on("pageerror", (err) => {
    throw err;
  });
  await page.goto("/");
  await page.getByPlaceholder("Seu nome").fill(name);
  await page.locator(".color-swatch").nth(colorIndex).click();
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.locator(".join-screen")).toBeHidden({ timeout: 45_000 });
  await page.waitForFunction(() => window.__jogo !== undefined);
  return page;
}

/** Teleporta para (x, z) e espera o personagem assentar em `y` (ele cai de 2 m; no headless, devagar). */
async function expectLandsAt(page: Page, x: number, z: number, y: number): Promise<void> {
  await page.evaluate(([px, pz]) => window.__jogo!.teleport(px, pz), [x, z] as const);
  await expect
    .poll(() => page.evaluate(() => window.__jogo!.local().y), { timeout: 15_000 })
    .toBeCloseTo(y, 1);
}

test.beforeEach(async () => {
  await waitForEmptyRoom();
});

test.afterAll(async () => {
  await setFred(true);
});

test("rio e ponte: piso da ponte, fundo do rio e a outra margem visível para os outros", async ({ browser }) => {
  // Duas entradas e a espera do servidor alcançar a outra margem (no headless, devagar).
  test.setTimeout(120_000);
  const ana = await joinAs(browser, "Ana", 0);
  const riverMid = (RIVER_MIN_X + RIVER_MAX_X) / 2;

  // No meio da ponte: em cima do piso, no alto do arco.
  await expectLandsAt(ana, riverMid, BRIDGE_Z, BRIDGE_RISE);
  // Ao lado da ponte: cai na água até o fundo do rio.
  await expectLandsAt(ana, riverMid, BRIDGE_Z + 15, RIVER_BED_Y);
  // Do outro lado: chão firme, no começo do caminho e na clareira.
  await expectLandsAt(ana, BRIDGE_MAX_X + 3, BRIDGE_Z, 0);
  await expectLandsAt(ana, DIRT_PATH_END.x, DIRT_PATH_END.z, 0);

  // Outro jogador vê a Ana do outro lado: o servidor alcança a posição aos poucos (limite de
  // velocidade) e a aceita além do rio.
  const beto = await joinAs(browser, "Beto", 1);
  await expect
    .poll(async () => (await beto.evaluate(() => window.__jogo!.remotes().find((r) => r.name === "Ana")?.x ?? 0)), {
      timeout: 20_000,
    })
    .toBeGreaterThan(EAST_LAND.minX);

  await ana.context().close();
  await beto.context().close();
});
