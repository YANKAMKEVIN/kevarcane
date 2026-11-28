import { expect, test, type Page } from "@playwright/test";

const WIN_SEED = 293003;

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && !m.text().includes("fonts.g") && errors.push(m.text()));
  return errors;
}

async function freshStart(page: Page, query = "") {
  await page.goto(`/?anim=0.05${query}`);
  await page.evaluate(() => localStorage.clear());
  await page.goto(`/?anim=0.05${query}`);
  await expect(page.locator("[data-test=new-run]")).toBeVisible();
}

/** Attend la fin des animations d'entrée en combat (interactions bloquées pendant ce temps). */
async function settled(page: Page) {
  await page.waitForFunction(() => !(window as unknown as { __kev: { busy: boolean } }).__kev.busy);
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity));
}

test("écran titre → carte → combat : jouer une carte au toucher puis finir le tour", async ({ page }) => {
  const errors = watchErrors(page);
  await freshStart(page, "&seed=101");
  await page.click("[data-test=new-run]");
  await expect(page.locator(".map-node.reach").first()).toBeVisible();
  await page.locator(".map-node.reach").first().click({ force: true });
  await expect(page.locator(".combat-screen")).toBeVisible();
  await expect(page.locator(".card.in-hand")).toHaveCount(5);
  const energy = page.locator("[data-test=energy] span");
  await expect(energy).toHaveText("3");
  await settled(page);
  // touche une carte jouable deux fois (sélection puis lancement)
  const card = page.locator(".card.in-hand:not(.off)").first();
  const needsTarget = (await page.locator(".enemy").count()) > 1;
  await card.click({ force: true });
  if (needsTarget) {
    await page.locator(".enemy").first().click({ force: true });
    // si la carte ne cible pas, un second toucher la lance
    if ((await energy.textContent()) === "3") await card.click({ force: true });
  } else await card.click({ force: true });
  await expect(energy).not.toHaveText("3");
  await page.click("[data-test=end-turn]");
  await expect(energy).toHaveText(/^[34]$/);
  await expect(page.locator(".card.in-hand")).toHaveCount(5);
  expect(errors).toEqual([]);
});

test("glisser une carte vers le haut la joue", async ({ page }) => {
  await freshStart(page, "&seed=202");
  await page.click("[data-test=new-run]");
  await page.locator(".map-node.reach").first().click({ force: true });
  await expect(page.locator(".card.in-hand")).toHaveCount(5);
  await settled(page);
  const before = await page.locator(".card.in-hand").count();
  const enemy = await page.locator(".enemy .enemy-sprite").first().boundingBox();
  const card = await page.locator(".card.in-hand:not(.off)").nth(1).boundingBox();
  if (!enemy || !card) throw new Error("éléments introuvables");
  await page.mouse.move(card.x + card.width / 2, card.y + card.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++)
    await page.mouse.move(card.x + card.width / 2 + ((enemy.x + enemy.width / 2 - card.x - card.width / 2) * i) / 12, card.y + card.height / 2 + ((enemy.y + enemy.height / 2 - card.y - card.height / 2) * i) / 12);
  await page.mouse.up();
  await expect(page.locator(".card.in-hand")).toHaveCount(before - 1);
});

test("la partie reprend après rechargement (sauvegarde)", async ({ page }) => {
  await freshStart(page, "&seed=303");
  await page.click("[data-test=new-run]");
  await page.locator(".map-node.reach").first().click({ force: true });
  await expect(page.locator(".combat-screen")).toBeVisible();
  const hp = await page.locator(".hero .hp-text").textContent();
  await page.reload();
  await expect(page.locator("[data-test=continue]")).toBeVisible();
  await page.click("[data-test=continue]");
  await expect(page.locator(".combat-screen")).toBeVisible();
  await expect(page.locator(".hero .hp-text")).toHaveText(hp!);
});

test("la scène tient dans l'écran sans défilement horizontal", async ({ page }) => {
  await freshStart(page);
  const vp = page.viewportSize()!;
  const box = await page.locator("#stage").boundingBox();
  expect(box!.width).toBeLessThanOrEqual(vp.width + 1);
  expect(box!.height).toBeLessThanOrEqual(vp.height + 1);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
});

test("parcours complet : le bot termine le jeu à travers l'interface", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "un seul parcours complet suffit");
  test.setTimeout(600_000);
  const errors = watchErrors(page);
  await freshStart(page, `&seed=${WIN_SEED}&bot`);
  await page.click("[data-test=new-run]");
  await page.waitForFunction(() => !!(window as unknown as { __bot?: unknown }).__bot);
  const screens = await page.evaluate(async () => {
    type W = { __kev: { run: { screen: string } | null; act: (a: unknown) => Promise<void>; busy: boolean }; __bot: { botChoose: (r: unknown) => unknown } };
    const w = window as unknown as W;
    const seen = new Set<string>();
    for (let i = 0; i < 20000; i++) {
      const run = w.__kev.run!;
      seen.add(run.screen);
      if (run.screen === "victoire" || run.screen === "defaite") break;
      await w.__kev.act(w.__bot.botChoose(run));
    }
    return [...seen];
  });
  await expect(page.locator(".end-screen.win")).toBeVisible();
  for (const s of ["map", "combat", "reward", "acte", "victoire"]) expect(screens).toContain(s);
  await page.screenshot({ path: "test-results/victoire.png" });
  expect(errors).toEqual([]);
});
