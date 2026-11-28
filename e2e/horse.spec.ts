// Cavalos: comprar a sela no Gabriel, selar, domar (minigame), montar, cavalgar e desmontar.
import { expect, test, type Browser, type Page } from "@playwright/test";
import { io } from "socket.io-client";
import { HORSE_WALK_SPEED, SERVER_PORT } from "@jogo/shared/constants";
import { TOOL_ITEMS } from "@jogo/shared/tools";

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

/** Vai (teleportando) para perto de `spot`, olhando para `look`, e espera o servidor alcançar. */
async function goTo(page: Page, spot: { x: number; z: number }, look: { x: number; z: number }): Promise<void> {
  await page.evaluate(([x, z]) => window.__jogo!.teleport(x, z), [spot.x, spot.z] as const);
  await page.waitForTimeout(3000);
  await page.evaluate(([x, z]) => window.__jogo!.lookAt(x, z), [look.x, look.z] as const);
  // Um passinho para o personagem virar para onde a câmera olha (ele gira aos poucos).
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(150);
  await page.keyboard.up("KeyW");
}

/**
 * Persegue o cavalo (que passeia) e aperta a Ação quando ela mostrar `label`, até `done()` dar
 * certo. Cada volta põe o jogador logo atrás do cavalo, olhando para ele. O servidor só aceita a
 * posição nova aos poucos (limite de velocidade), então os primeiros pedidos podem ser recusados.
 */
async function reachHorse(page: Page, horseId: string, label: string, done: () => Promise<boolean>): Promise<void> {
  const action = page.getByTestId("action-label");
  for (let i = 0; i < 60; i++) {
    await page.evaluate((id) => {
      const api = window.__jogo!;
      const horse = api.animals().find((a) => a.id === id)!;
      const me = api.local();
      const d = Math.hypot(me.x - horse.x, me.z - horse.z) || 1;
      api.teleport(horse.x + ((me.x - horse.x) / d) * 1.6, horse.z + ((me.z - horse.z) / d) * 1.6);
      api.lookAt(horse.x, horse.z);
    }, horseId);
    await page.waitForTimeout(250);
    await page.keyboard.down("KeyW");
    await page.waitForTimeout(100);
    await page.keyboard.up("KeyW");
    if ((await action.textContent())?.includes(label)) {
      await page.keyboard.press("KeyF");
      await page.waitForTimeout(500);
    }
    if (await done()) return;
  }
  throw new Error(`não conseguiu "${label}" no cavalo`);
}

/** Equilibra no minigame de domar como um jogador atento: segura A ou D para voltar ao meio. */
async function balanceWhileTaming(page: Page): Promise<void> {
  await page.evaluate(() => {
    const press = (code: string, down: boolean) =>
      window.dispatchEvent(new KeyboardEvent(down ? "keydown" : "keyup", { code, bubbles: true }));
    let held: string | null = null;
    const tick = () => {
      const taming = window.__jogo?.horse().taming;
      if (!taming || taming.phase !== "playing") {
        if (held) press(held, false);
        return;
      }
      const want = Math.abs(taming.balance) > 0.15 ? (taming.balance > 0 ? "KeyA" : "KeyD") : null;
      if (want !== held) {
        if (held) press(held, false);
        if (want) press(want, true);
        held = want;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

test.beforeEach(async () => {
  await waitForEmptyRoom();
});

test.afterAll(async () => {
  await setFred(true);
});

test("cavalo: compra a sela no Gabriel, sela, doma, monta, cavalga e desmonta", async ({ browser }) => {
  test.setTimeout(150_000);
  const page = await joinAs(browser, "Vaqueira", 4);
  const action = page.getByTestId("action-label");
  const horseInfo = () => page.evaluate(() => window.__jogo!.horse());
  const saddleCount = () => page.evaluate(() => window.__jogo!.inventory().saddle ?? 0);

  // Compra a sela no Gabriel.
  await page.evaluate((money) => window.__jogo!.rejoin({ money }), TOOL_ITEMS.saddle.price + 5);
  await page.waitForTimeout(1500);
  const shop = (await page.evaluate(() => window.__jogo!.tools()))!;
  const dx = shop.counter.x - shop.x;
  const dz = shop.counter.z - shop.z;
  const d = Math.hypot(dx, dz);
  await goTo(page, { x: shop.counter.x + (dx / d) * 1.2, z: shop.counter.z + (dz / d) * 1.2 }, shop.counter);
  await expect(action).toContainText("Comprar ferramentas");
  await page.keyboard.press("KeyF");
  await page.getByTestId("tools-buy-saddle").click();
  await expect.poll(saddleCount).toBe(1);
  await expect(page.getByTestId("money")).toHaveText("💰 R$ 5");
  await page.keyboard.press("KeyQ");

  // Põe a sela num cavalo: ela sai do inventário e o cavalo fica selado (para todos). A sela não
  // sai mais e a sala vive enquanto o servidor de dev rodar: se todos os cavalos já tiverem sela
  // (de rodadas anteriores), usa um selado e livre.
  const horses = await page.evaluate(() => window.__jogo!.animals().filter((a) => a.type === "horse"));
  const fresh = horses.find((h) => !h.saddled);
  const horse = fresh ?? horses.find((h) => !h.riderId)!;
  if (fresh) {
    await reachHorse(page, horse.id, "Colocar sela", async () => (await saddleCount()) === 0);
    await expect
      .poll(async () => (await page.evaluate(() => window.__jogo!.animals())).find((a) => a.id === horse.id)?.saddled)
      .toBe(true);
  }

  // Monta: ainda não foi domado por ela, então começa a doma.
  await reachHorse(page, horse.id, "Montar", async () => (await horseInfo()).phase === "taming");
  await expect(page.getByTestId("taming-panel")).toBeVisible();
  expect((await page.evaluate(() => window.__jogo!.local())).anim).toBe("ride");
  await balanceWhileTaming(page);
  await expect.poll(async () => (await horseInfo()).phase, { timeout: 30_000 }).toBe("riding");
  await expect(page.getByTestId("taming-panel")).toBeHidden();
  await expect(action).toContainText("Desmontar");
  await expect
    .poll(async () => (await page.evaluate(() => window.__jogo!.animals())).find((a) => a.id === horse.id)?.tamedBy)
    .toBe(await page.evaluate(() => window.__jogo!.selfId()));

  // Cavalga: anda mais rápido que a pé e o cavalo vai junto.
  const before = await page.evaluate(() => window.__jogo!.local());
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(1000);
  await page.keyboard.up("KeyW");
  const after = await page.evaluate(() => window.__jogo!.local());
  expect(Math.hypot(after.x - before.x, after.z - before.z)).toBeGreaterThan(HORSE_WALK_SPEED * 0.6);
  await expect
    .poll(async () => {
      const me = await page.evaluate(() => window.__jogo!.local());
      const h = (await page.evaluate(() => window.__jogo!.animals())).find((a) => a.id === horse.id)!;
      return Math.hypot(me.x - h.x, me.z - h.z);
    })
    .toBeLessThan(0.5);

  // Desmonta (Ação) e monta de novo: já domado por ela, monta direto.
  await page.keyboard.press("KeyF");
  await expect.poll(async () => (await horseInfo()).phase).toBe("idle");
  expect((await page.evaluate(() => window.__jogo!.local())).anim).not.toBe("ride");
  await reachHorse(page, horse.id, "Montar", async () => (await horseInfo()).phase === "riding");
  await page.keyboard.press("KeyQ");
  await expect.poll(async () => (await horseInfo()).phase).toBe("idle");
  await page.context().close();
});
