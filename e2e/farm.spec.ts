// As fazendas do outro lado do rio: o Chico anda em zigue-zague na frente de casa, os cachorros
// seguem o Cleitinho, a Benedita fica entre a casa e o curral com os bichos dentro, e conversar com
// um morador abre a caixa de diálogo (F muda de assunto, Q fecha).
import { expect, test, type Browser, type Page } from "@playwright/test";
import { io } from "socket.io-client";
import { SERVER_PORT } from "@jogo/shared/constants";
import { FARM_ANIMALS, FARM_CORRAL, FARM_HOUSES, houseFront } from "@jogo/shared/farms";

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

const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

test.beforeEach(async () => {
  await waitForEmptyRoom();
});

test.afterAll(async () => {
  await setFred(true);
});

test("fazendas: moradores, bichos e conversa com o Chico", async ({ browser }) => {
  // A espera do servidor alcançar a outra margem e o headless lento.
  test.setTimeout(150_000);
  const ana = await joinAs(browser, "Ana", 0);
  const farm = () => ana.evaluate(() => window.__jogo!.farm());

  // Todos estão lá, cada um no seu canto.
  const first = await farm();
  expect(first.npcs.map((n) => n.id).sort()).toEqual(["benedita", "chico", "cleitinho"]);
  expect(first.animals).toHaveLength(FARM_ANIMALS.length);
  const chicoFront = houseFront("chico", 4);
  for (const n of first.npcs.filter((n) => n.id === "chico")) expect(dist(n, chicoFront)).toBeLessThan(10);
  const benedita = first.npcs.find((n) => n.id === "benedita")!;
  const nearHome = dist(benedita, FARM_HOUSES.benedita) < 12;
  const nearCorral =
    benedita.x > FARM_CORRAL.minX - 3 &&
    benedita.x < FARM_CORRAL.maxX + 3 &&
    benedita.z > FARM_CORRAL.minZ - 3 &&
    benedita.z < FARM_CORRAL.maxZ + 3;
  expect(nearHome || nearCorral).toBe(true);
  // Os bichos da Benedita ficam dentro do curral; os cachorros, perto do Cleitinho.
  for (const id of FARM_ANIMALS.filter((a) => a.owner === "benedita").map((a) => a.id)) {
    const a = first.animals.find((x) => x.id === id)!;
    expect(a.x).toBeGreaterThan(FARM_CORRAL.minX);
    expect(a.x).toBeLessThan(FARM_CORRAL.maxX);
    expect(a.z).toBeGreaterThan(FARM_CORRAL.minZ);
    expect(a.z).toBeLessThan(FARM_CORRAL.maxZ);
  }
  const cleitinho = first.npcs.find((n) => n.id === "cleitinho")!;
  for (const dog of first.animals.filter((a) => a.id.startsWith("farm-dog"))) {
    expect(dist(dog, cleitinho)).toBeLessThan(8);
  }

  // Eles andam: em alguns segundos, alguém sai do lugar.
  await expect
    .poll(async () => {
      const now = await farm();
      return now.npcs.some((n) => dist(n, first.npcs.find((f) => f.id === n.id)!) > 0.5);
    }, { timeout: 30_000 })
    .toBe(true);

  // Vai até o Chico e espera o servidor alcançar a posição (limite de velocidade).
  await ana.evaluate(([x, z]) => window.__jogo!.teleport(x, z), [chicoFront.x, chicoFront.z] as const);
  await ana.waitForTimeout(15_000);

  // De frente para ele, a Ação vira "Conversar" e abre a caixa com a fala dele.
  await expect(async () => {
    const chico = (await farm()).npcs.find((n) => n.id === "chico")!;
    await ana.evaluate(([x, z]) => {
      window.__jogo!.teleport(x + 1.5, z + 1);
      window.__jogo!.lookAt(x, z);
    }, [chico.x, chico.z] as const);
    // Um passo curto gira o boneco para onde a câmera olha.
    await ana.keyboard.down("w");
    await ana.waitForTimeout(250);
    await ana.keyboard.up("w");
    const label = await ana.evaluate(() => window.__jogo!.fishing().label);
    expect(label).toBe("Conversar");
    await ana.keyboard.press("f");
    await expect.poll(async () => (await farm()).talk.open, { timeout: 3_000 }).toBe(true);
  }).toPass({ timeout: 60_000 });

  await expect(ana.getByTestId("dialog-box")).toBeVisible();
  await expect(ana.getByTestId("dialog-name")).toContainText("Chico");
  const firstLine = (await farm()).talk.line;
  expect(firstLine).toBeTruthy();
  await expect(ana.getByTestId("dialog-text")).toHaveText(firstLine!);

  // F muda de assunto (nunca repete a fala anterior).
  await ana.keyboard.press("f");
  await expect.poll(async () => (await farm()).talk.line, { timeout: 5_000 }).not.toBe(firstLine);
  expect((await farm()).talk.open).toBe(true);

  // Q fecha.
  await ana.keyboard.press("q");
  await expect(ana.getByTestId("dialog-box")).toBeHidden();
  expect((await farm()).talk.open).toBe(false);

  await ana.context().close();
});
