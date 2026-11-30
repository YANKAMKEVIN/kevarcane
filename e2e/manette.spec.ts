import { expect, test, type Page } from "@playwright/test";

/**
 * Jouer à la manette (fausse manette « standard » injectée dans la page) :
 * croix = déplacer le focus vers la cible voisine, A = valider, B = retour,
 * X = fin du tour, Start = menu.
 */

type Kev = {
  run: {
    screen: string;
    map: { nodes: { row: number; type: string }[] };
    combat: { turn: number; hand: { uid: number; id: string; up: boolean }[]; enemies: unknown[]; player: { energy: number } } | null;
  };
  save: { settings: { sfx: number } };
  render: () => void;
  busy: boolean;
};

const BOUTON = { A: 0, B: 1, X: 2, START: 9, HAUT: 12, BAS: 13, GAUCHE: 14, DROITE: 15 } as const;

async function installerManette(page: Page) {
  await page.addInitScript(() => {
    const pad = {
      index: 0, id: "Manette de test (STANDARD GAMEPAD)", connected: true, mapping: "standard", timestamp: 0,
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
      axes: [0, 0, 0, 0],
    };
    (window as unknown as { __pad: typeof pad }).__pad = pad;
    Object.defineProperty(navigator, "getGamepads", { value: () => [pad, null, null, null] });
  });
}

/** Deux images : la manette est lue à chaque image. */
const images = (page: Page) => page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));

async function appui(page: Page, b: number) {
  await page.evaluate((i) => ((window as unknown as { __pad: { buttons: { pressed: boolean }[] } }).__pad.buttons[i]!.pressed = true), b);
  await images(page);
  await page.evaluate((i) => ((window as unknown as { __pad: { buttons: { pressed: boolean }[] } }).__pad.buttons[i]!.pressed = false), b);
  await images(page);
}

const actif = (page: Page, sel: string) => page.evaluate((s) => document.activeElement?.matches(s) ?? false, sel);
const run = (page: Page) => page.evaluate(() => (window as unknown as { __kev: Kev }).__kev.run);
const idle = (page: Page) => page.waitForFunction(() => !(window as unknown as { __kev: Kev }).__kev.busy);

/** Appuie sur une direction jusqu'à ce que le focus atteigne l'élément visé. */
async function allerA(page: Page, dir: number, sel: string, max = 12) {
  for (let i = 0; i < max; i++) {
    if (await actif(page, sel)) return;
    await appui(page, dir);
  }
  expect(await actif(page, sel), `la croix n'atteint jamais ${sel}`).toBe(true);
}

async function start(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await installerManette(page);
  await page.goto("/?anim=0.05&seed=515");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/?anim=0.05&seed=515");
  await expect(page.locator("[data-test=new-run]")).toBeVisible();
  return errors;
}

test("titre → carte → combat à la manette ; le contour suit le focus", async ({ page }) => {
  const errors = await start(page);
  // premier appui : le focus entre dans l'écran
  await appui(page, BOUTON.BAS);
  await allerA(page, BOUTON.HAUT, "[data-test=new-run]");
  expect(await page.evaluate(() => document.documentElement.classList.contains("manette"))).toBe(true);
  const contour = await page.locator("[data-test=new-run]").evaluate((el) => getComputedStyle(el).outlineStyle);
  expect(contour).toBe("solid");
  await appui(page, BOUTON.A);
  await expect(page.locator(".map-screen")).toBeVisible();
  await page.evaluate(() => {
    const k = (window as unknown as { __kev: Kev }).__kev;
    for (const n of k.run.map.nodes) if (n.row === 0) n.type = "combat";
    k.render();
  });
  await appui(page, BOUTON.BAS);
  await allerA(page, BOUTON.BAS, ".map-node.reach");
  await appui(page, BOUTON.A);
  await expect(page.locator(".combat-screen")).toBeVisible();
  await idle(page);
  // le doigt reprend la main : plus de contour imposé
  await page.mouse.click(5, 5);
  expect(await page.evaluate(() => document.documentElement.classList.contains("manette"))).toBe(false);
  expect(errors).toEqual([]);
});

test("combat : la croix choisit une carte, A la joue ; X finit le tour", async ({ page }) => {
  const errors = await start(page);
  await page.click("[data-test=new-run]");
  await page.evaluate(() => {
    const k = (window as unknown as { __kev: Kev }).__kev;
    for (const n of k.run.map.nodes) if (n.row === 0) n.type = "combat";
    k.render();
  });
  await page.locator(".map-node.reach").first().click({ force: true });
  await expect(page.locator(".combat-screen")).toBeVisible();
  await idle(page);
  await page.evaluate(() => {
    const k = (window as unknown as { __kev: Kev }).__kev;
    const c = k.run.combat!;
    c.enemies.splice(1);
    c.hand = [{ uid: 9001, id: "garde_ecume", up: false }, { uid: 9002, id: "garde_ecume", up: false }];
    c.player.energy = 3;
    document.querySelector(".tuto")?.remove();
    k.render();
  });
  await idle(page);
  await appui(page, BOUTON.BAS);
  await allerA(page, BOUTON.BAS, ".hand .card");
  await appui(page, BOUTON.A);
  await expect(page.locator(".hand .card.selected")).toHaveCount(1);
  await appui(page, BOUTON.A);
  await idle(page);
  await expect(page.locator(".hand .card")).toHaveCount(1);
  expect((await run(page)).combat!.player.energy).toBe(2);
  // B annule une sélection en cours
  await page.locator(".hand .card").first().focus();
  await appui(page, BOUTON.A);
  await expect(page.locator(".hand .card.selected")).toHaveCount(1);
  await appui(page, BOUTON.B);
  await expect(page.locator(".hand .card.selected")).toHaveCount(0);
  const tour = (await run(page)).combat!.turn;
  await appui(page, BOUTON.X);
  await page.waitForFunction((t) => {
    const k = (window as unknown as { __kev: Kev }).__kev;
    return !k.busy && (k.run.combat === null || k.run.combat.turn > t);
  }, tour);
  expect(errors).toEqual([]);
});

test("Start ouvre le menu : la croix règle le volume, B le referme sans toucher au jeu", async ({ page }) => {
  const errors = await start(page);
  await page.click("[data-test=new-run]");
  await expect(page.locator(".map-screen")).toBeVisible();
  await appui(page, BOUTON.START);
  await expect(page.locator(".modal[aria-label=Menu]")).toBeVisible();
  // le focus reste dans la fenêtre : on ne sort pas vers la carte derrière
  for (let i = 0; i < 8; i++) {
    await appui(page, BOUTON.BAS);
    expect(await actif(page, ".modal *")).toBe(true);
  }
  await allerA(page, BOUTON.HAUT, ".modal input[type=range]");
  await allerA(page, BOUTON.HAUT, ".modal .btn-x");
  await appui(page, BOUTON.BAS);
  expect(await actif(page, ".modal input[type=range]")).toBe(true);
  const avant = await page.evaluate(() => (window as unknown as { __kev: Kev }).__kev.save.settings.sfx);
  await appui(page, BOUTON.GAUCHE);
  const apres = await page.evaluate(() => (window as unknown as { __kev: Kev }).__kev.save.settings.sfx);
  expect(apres).toBeCloseTo(Math.max(0, avant - 0.1), 5);
  await appui(page, BOUTON.B);
  await expect(page.locator(".modal")).toHaveCount(0);
  expect((await run(page)).screen).toBe("map");
  // Start rouvre, Start referme
  await appui(page, BOUTON.START);
  await expect(page.locator(".modal")).toHaveCount(1);
  await appui(page, BOUTON.START);
  await expect(page.locator(".modal")).toHaveCount(0);
  expect(errors).toEqual([]);
});
