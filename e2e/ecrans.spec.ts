import { expect, test, type Page } from "@playwright/test";

/**
 * Traverse chaque écran du voyage par l'interface, comme une joueuse :
 * marchand, feu de camp, événement, trésor, récompenses, fin d'acte,
 * défaite. Les salles visitées sont imposées en modifiant la carte.
 */

type Kev = {
  run: Record<string, unknown> & {
    screen: string;
    gold: number;
    hp: number;
    maxHp: number;
    act: number;
    deck: { uid: number; id: string; up: boolean }[];
    relics: string[];
    map: { nodes: { row: number; type: string }[] };
    flags: { seenEvents: string[] };
    combat: { enemies: { hp: number; block: number; st: { strength: number }; moveId: string }[]; player: { hp: number } } | null;
  };
  render: () => void;
  busy: boolean;
};

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && !m.text().includes("fonts.g") && errors.push(m.text()));
  return errors;
}

async function start(page: Page, seed: number) {
  await page.goto(`/?anim=0.05&seed=${seed}`);
  await page.evaluate(() => localStorage.clear());
  await page.goto(`/?anim=0.05&seed=${seed}`);
  await page.click("[data-test=new-run]");
  await expect(page.locator(".map-screen")).toBeVisible();
}

/** Impose le type des salles de départ puis entre dans la première. */
async function enterRoom(page: Page, type: string) {
  await page.evaluate((t) => {
    const k = (window as unknown as { __kev: Kev }).__kev;
    for (const n of k.run.map.nodes) if (n.row === 0) n.type = t;
    k.render();
  }, type);
  await page.locator(".map-node.reach").first().click({ force: true });
}

const run = (page: Page) => page.evaluate(() => (window as unknown as { __kev: Kev }).__kev.run);
/** Attend la fin des animations (cartes distribuées, entrées d'écran). */
const settled = (page: Page) =>
  page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity));
const idle = (page: Page) => page.waitForFunction(() => !(window as unknown as { __kev: Kev }).__kev.busy);

test("marchand : acheter une carte, retirer une carte, partir", async ({ page }) => {
  const errors = watchErrors(page);
  await start(page, 404);
  await page.evaluate(() => ((window as unknown as { __kev: Kev }).__kev.run.gold = 400));
  await enterRoom(page, "marchand");
  await expect(page.locator(".shop-screen")).toBeVisible();
  const before = await run(page);
  await page.locator(".shop-item:not(.sold)").first().click({ force: true });
  await expect(page.locator(".shop-item.sold")).toHaveCount(1);
  const afterBuy = await run(page);
  expect(afterBuy.deck.length).toBe(before.deck.length + 1);
  expect(afterBuy.gold).toBeLessThan(before.gold);
  await page.getByRole("button", { name: /Retirer une carte/ }).click();
  await page.locator(".modal .card").first().click({ force: true });
  await expect(page.getByRole("button", { name: "Service utilisé" })).toBeVisible();
  expect((await run(page)).deck.length).toBe(before.deck.length);
  await page.click("[data-test=leave]");
  await expect(page.locator(".map-screen")).toBeVisible();
  expect(errors).toEqual([]);
});

test("feu de camp : se reposer, puis méditer sur une carte", async ({ page }) => {
  const errors = watchErrors(page);
  await start(page, 405);
  await page.evaluate(() => ((window as unknown as { __kev: Kev }).__kev.run.hp = 20));
  await enterRoom(page, "feu");
  await expect(page.locator(".rest-screen")).toBeVisible();
  await page.click("[data-test=rest-heal]");
  await expect(page.locator(".map-screen")).toBeVisible();
  const r = await run(page);
  expect(r.hp).toBe(20 + Math.round(r.maxHp * 0.3));
  // second feu : améliorer une carte via la fenêtre du deck
  await page.evaluate(() => {
    const k = (window as unknown as { __kev: Kev }).__kev;
    k.run.screen = "feu";
    k.render();
  });
  await page.click("[data-test=rest-upgrade]");
  await page.locator(".modal .card").first().click({ force: true });
  await expect(page.locator(".map-screen")).toBeVisible();
  expect((await run(page)).deck.filter((c) => c.up)).toHaveLength(1);
  expect(errors).toEqual([]);
});

test("événement : choisir puis continuer", async ({ page }) => {
  const errors = watchErrors(page);
  await start(page, 406);
  await page.evaluate(() => {
    // seule l'oasis reste inédite : c'est elle qui sera tirée
    const k = (window as unknown as { __kev: Kev }).__kev;
    k.run.flags.seenEvents = ["caravane", "verrier", "autel", "lucioles", "duelliste", "bibliotheque", "forge"];
    k.run.hp = 30;
  });
  await enterRoom(page, "evenement");
  await expect(page.locator(".event-screen")).toBeVisible();
  await expect(page.locator(".panel-title")).toHaveText("L'oasis aux miroirs");
  await page.click("[data-test=choice-0]");
  await expect(page.locator(".event-result")).toBeVisible();
  expect((await run(page)).hp).toBe(50);
  await page.click("[data-test=leave]");
  await expect(page.locator(".map-screen")).toBeVisible();
  expect(errors).toEqual([]);
});

test("trésor : prendre le talisman", async ({ page }) => {
  const errors = watchErrors(page);
  await start(page, 407);
  await enterRoom(page, "tresor");
  await expect(page.locator(".treasure-screen")).toBeVisible();
  await page.click("[data-test=take-relic]");
  await expect(page.locator("[data-test=take-relic]")).toHaveCount(0);
  expect((await run(page)).relics).toHaveLength(2);
  await page.click("[data-test=leave]");
  await expect(page.locator(".map-screen")).toBeVisible();
  expect(errors).toEqual([]);
});

test("combat gagné → récompenses : or, carte, retour à la carte", async ({ page }) => {
  const errors = watchErrors(page);
  await start(page, 408);
  await enterRoom(page, "combat");
  await expect(page.locator(".combat-screen")).toBeVisible();
  await idle(page);
  // un seul ennemi à 1 PV : la première attaque l'achève
  await page.evaluate(() => {
    const k = (window as unknown as { __kev: Kev }).__kev;
    const c = k.run.combat!;
    c.enemies.splice(1);
    c.enemies[0]!.hp = 1;
    c.enemies[0]!.block = 0;
    (c as unknown as { hand: { uid: number; id: string; up: boolean }[] }).hand = [{ uid: 9001, id: "souffle", up: false }];
    k.render();
  });
  await settled(page);
  const card = page.locator(".card.in-hand").first();
  await card.click({ force: true });
  await expect(card).toHaveClass(/selected/);
  await card.click({ force: true });
  await expect(page.locator(".reward-screen")).toBeVisible();
  const before = await run(page);
  await page.click("[data-test=take-gold]");
  await expect(page.locator("[data-test=take-gold]")).toHaveCount(0);
  expect((await run(page)).gold).toBeGreaterThan(before.gold);
  await settled(page);
  await page.locator(".card-row .card").first().click({ force: true });
  await expect(page.locator(".card-choice")).toHaveCount(0);
  expect((await run(page)).deck.length).toBe(before.deck.length + 1);
  await page.click("[data-test=leave]");
  await expect(page.locator(".map-screen")).toBeVisible();
  expect(errors).toEqual([]);
});

test("fin d'acte puis défaite : écrans de transition et retour au titre", async ({ page }) => {
  const errors = watchErrors(page);
  await start(page, 409);
  await page.evaluate(() => {
    const k = (window as unknown as { __kev: Kev }).__kev;
    k.run.screen = "acte";
    k.render();
  });
  await page.click("[data-test=next-act]");
  await expect(page.locator(".map-screen")).toBeVisible();
  expect((await run(page)).act).toBe(2);
  await enterRoom(page, "combat");
  await idle(page);
  await page.evaluate(() => {
    const k = (window as unknown as { __kev: Kev }).__kev;
    const c = k.run.combat!;
    c.player.hp = 1;
    for (const e of c.enemies) e.st.strength = 99;
    k.render();
  });
  // le premier ennemi n'attaque peut-être pas : on finit des tours jusqu'à la défaite
  for (let i = 0; i < 6 && (await page.locator(".end-screen").count()) === 0; i++) {
    await idle(page);
    if (await page.locator("[data-test=end-turn]").count()) await page.click("[data-test=end-turn]");
    await page.waitForTimeout(300);
  }
  await expect(page.locator(".end-screen.lose")).toBeVisible();
  await page.click("[data-test=to-title]");
  await expect(page.locator("[data-test=new-run]")).toBeVisible();
  await expect(page.locator("[data-test=continue]")).toHaveCount(0);
  expect(errors).toEqual([]);
});
