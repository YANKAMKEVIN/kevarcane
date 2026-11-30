import { expect, test, type Page } from "@playwright/test";

/**
 * Jouer au clavier seulement : Tab, Entrée, Espace, Échap, chiffres.
 * Chaque écran qui se joue au doigt doit aussi se jouer ainsi.
 */

type Card = { uid: number; id: string; up: boolean };
type Enemy = { uid: number; hp: number; block: number; dead: boolean };
type Kev = {
  run: {
    screen: string;
    gold: number;
    deck: Card[];
    map: { nodes: { row: number; type: string }[] };
    combat: { turn: number; hand: Card[]; enemies: Enemy[]; player: { energy: number } } | null;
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

const run = (page: Page) => page.evaluate(() => (window as unknown as { __kev: Kev }).__kev.run);
const idle = (page: Page) => page.waitForFunction(() => !(window as unknown as { __kev: Kev }).__kev.busy);

/** Appuie sur Tab jusqu'à ce que l'élément visé ait le focus. */
async function tabTo(page: Page, selector: string, max = 40) {
  for (let i = 0; i < max; i++) {
    await page.keyboard.press("Tab");
    if (await page.evaluate((s) => document.activeElement?.matches(s) ?? false, selector)) return;
  }
  throw new Error(`Tab n'atteint jamais ${selector}`);
}

async function start(page: Page, seed: number) {
  await page.goto(`/?anim=0.05&seed=${seed}`);
  await page.evaluate(() => localStorage.clear());
  await page.goto(`/?anim=0.05&seed=${seed}`);
  await expect(page).toHaveTitle("Kevarcane");
  await tabTo(page, "[data-test=new-run]");
  await page.keyboard.press("Enter");
  await expect(page.locator(".map-screen")).toBeVisible();
}

async function enterRoomByKeyboard(page: Page, type: string) {
  await page.evaluate((t) => {
    const k = (window as unknown as { __kev: Kev }).__kev;
    for (const n of k.run.map.nodes) if (n.row === 0) n.type = t;
    k.render();
  }, type);
  await tabTo(page, ".map-node.reach");
  await page.keyboard.press("Enter");
}

/** Combat contre deux ennemis, main imposée. */
async function combat(page: Page, seed: number, handIds: string[]) {
  await start(page, seed);
  await enterRoomByKeyboard(page, "combat");
  await expect(page.locator(".combat-screen")).toBeVisible();
  await idle(page);
  await page.evaluate((ids) => {
    const k = (window as unknown as { __kev: Kev }).__kev;
    const c = k.run.combat!;
    c.enemies.splice(1);
    const twin = JSON.parse(JSON.stringify(c.enemies[0])) as Enemy;
    twin.uid = 777;
    c.enemies.push(twin);
    for (const e of c.enemies) e.hp = 40;
    c.hand = ids.map((id, i) => ({ uid: 9000 + i, id, up: false }));
    c.player.energy = 3;
    document.querySelector(".tuto")?.remove();
    k.render();
  }, handIds);
  await idle(page);
}

test("titre et carte au clavier : Tab puis Entrée", async ({ page }) => {
  const errors = watchErrors(page);
  await start(page, 501);
  await enterRoomByKeyboard(page, "tresor");
  await expect(page.locator(".treasure-screen")).toBeVisible();
  await tabTo(page, "[data-test=take-relic]");
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-test=take-relic]")).toHaveCount(0);
  await tabTo(page, "[data-test=leave]");
  await page.keyboard.press("Enter");
  await expect(page.locator(".map-screen")).toBeVisible();
  expect(errors).toEqual([]);
});

test("combat : un chiffre choisit la carte, Tab et Entrée choisissent l'ennemi visé", async ({ page }) => {
  const errors = watchErrors(page);
  await combat(page, 502, ["etincelle", "garde_ecume"]);
  await page.keyboard.press("1");
  // deux ennemis : la carte est sélectionnée et le focus passe sur le premier ennemi
  await expect(page.locator(".card.in-hand.selected")).toHaveCount(1);
  await expect(page.locator(".enemy").first()).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator(".enemy").nth(1)).toBeFocused();
  await page.keyboard.press("Enter");
  await idle(page);
  const r = await run(page);
  expect(r.combat!.enemies[0]!.hp).toBe(40);
  expect(r.combat!.enemies[1]!.hp).toBeLessThan(40);
  expect(r.combat!.hand.map((c) => c.id)).toEqual(["garde_ecume"]);
  expect(errors).toEqual([]);
});

test("combat : Échap annule la sélection, une carte se joue aussi par Tab + Entrée", async ({ page }) => {
  const errors = watchErrors(page);
  await combat(page, 503, ["etincelle", "garde_ecume"]);
  await page.keyboard.press("1");
  await expect(page.locator(".card.in-hand.selected")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(page.locator(".card.in-hand.selected")).toHaveCount(0);
  await tabTo(page, ".card.in-hand[data-id=garde_ecume]");
  await page.keyboard.press("Enter");
  await expect(page.locator(".card.in-hand.selected")).toHaveCount(1);
  await page.keyboard.press(" ");
  await idle(page);
  expect((await run(page)).combat!.hand.map((c) => c.id)).toEqual(["etincelle"]);
  // la main redessinée garde le focus au clavier
  await expect(page.locator(".card.in-hand").first()).toBeFocused();
  expect(errors).toEqual([]);
});

test("combat : Entrée sur la pioche ouvre la pioche sans finir le tour ; Échap la referme", async ({ page }) => {
  const errors = watchErrors(page);
  await combat(page, 504, ["etincelle", "garde_ecume"]);
  const turn = (await run(page)).combat!.turn;
  await tabTo(page, "button.pile");
  await page.keyboard.press("Enter");
  await expect(page.locator(".modal")).toBeVisible();
  await page.waitForTimeout(400);
  expect((await run(page)).combat!.turn).toBe(turn);
  // fenêtre ouverte : les raccourcis du combat ne jouent rien derrière elle
  await page.keyboard.press("1");
  await page.keyboard.press("e");
  expect((await run(page)).combat!.hand).toHaveLength(2);
  expect((await run(page)).combat!.turn).toBe(turn);
  await page.keyboard.press("Escape");
  await expect(page.locator(".modal")).toHaveCount(0);
  await expect(page.locator("button.pile").first()).toBeFocused();
  // « E » finit le tour
  await page.keyboard.press("e");
  await page.waitForFunction((t) => ((window as unknown as { __kev: Kev }).__kev.run.combat?.turn ?? t + 1) > t, turn);
  expect(errors).toEqual([]);
});

test("récompenses : choisir une carte au clavier", async ({ page }) => {
  const errors = watchErrors(page);
  await combat(page, 505, ["souffle"]);
  await page.evaluate(() => {
    const k = (window as unknown as { __kev: Kev }).__kev;
    const c = k.run.combat!;
    c.enemies.splice(1);
    c.enemies[0]!.hp = 1;
    c.enemies[0]!.block = 0;
    k.render();
  });
  await page.keyboard.press("1");
  await expect(page.locator(".reward-screen")).toBeVisible();
  const before = (await run(page)).deck.length;
  await idle(page);
  await tabTo(page, ".card-row .card");
  await page.keyboard.press("Enter");
  await expect(page.locator(".card-choice")).toHaveCount(0);
  expect((await run(page)).deck.length).toBe(before + 1);
  expect(errors).toEqual([]);
});

test("marchand : acheter une carte au clavier", async ({ page }) => {
  const errors = watchErrors(page);
  await start(page, 506);
  await page.evaluate(() => ((window as unknown as { __kev: Kev }).__kev.run.gold = 400));
  await enterRoomByKeyboard(page, "marchand");
  await expect(page.locator(".shop-screen")).toBeVisible();
  const before = (await run(page)).deck.length;
  await tabTo(page, ".shop-item:not(.sold)");
  await expect(page.locator(":focus")).toHaveAttribute("aria-label", /^Acheter .*Prix : \d+ pièces\.$/);
  await page.keyboard.press("Enter");
  await expect(page.locator(".shop-item.sold")).toHaveCount(1);
  expect((await run(page)).deck.length).toBe(before + 1);
  expect(errors).toEqual([]);
});

test("feu de camp : améliorer une carte au clavier dans la fenêtre du deck", async ({ page }) => {
  const errors = watchErrors(page);
  await start(page, 507);
  await enterRoomByKeyboard(page, "feu");
  await expect(page.locator(".rest-screen")).toBeVisible();
  await tabTo(page, "[data-test=rest-upgrade]");
  await page.keyboard.press("Enter");
  await expect(page.locator(".modal")).toBeVisible();
  // le focus entre dans la fenêtre
  await expect(page.locator(".modal .btn-x")).toBeFocused();
  await tabTo(page, ".modal .card[tabindex]");
  await page.keyboard.press("Enter");
  await expect(page.locator(".map-screen")).toBeVisible();
  expect((await run(page)).deck.filter((c) => c.up)).toHaveLength(1);
  expect(errors).toEqual([]);
});

test("fenêtres : Tab et Maj+Tab tournent dans la fenêtre sans sortir vers le jeu derrière", async ({ page }) => {
  const errors = watchErrors(page);
  await start(page, 506);
  await tabTo(page, ".hud [aria-label=Menu]");
  await page.keyboard.press("Enter");
  await expect(page.locator(".modal[aria-label=Menu]")).toBeVisible();
  const dedans = () => page.evaluate(() => !!document.activeElement?.closest(".modal"));
  const vus = new Set<number>();
  for (let i = 0; i < 16; i++) {
    await page.keyboard.press("Tab");
    expect(await dedans(), `Tab n° ${i + 1} sort de la fenêtre`).toBe(true);
    vus.add(await page.evaluate(() => [...document.querySelectorAll(".modal input, .modal button")].indexOf(document.activeElement!)));
  }
  // fermer, deux curseurs, deux cases, deux boutons : tout est atteint
  expect(vus.size).toBe(7);
  for (let i = 0; i < 9; i++) {
    await page.keyboard.press("Shift+Tab");
    expect(await dedans(), `Maj+Tab n° ${i + 1} sort de la fenêtre`).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(page.locator(".modal")).toHaveCount(0);
  await expect(page.locator(".hud [aria-label=Menu]")).toBeFocused();
  expect(errors).toEqual([]);
});
