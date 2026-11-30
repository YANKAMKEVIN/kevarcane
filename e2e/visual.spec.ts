import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";

/**
 * Captures de référence de l'interface (images dans e2e/visual.spec.ts-snapshots/).
 * Chaque écran est atteint avec une graine fixe et des animations quasi nulles.
 * Les polices Google sont bloquées (police de repli identique en local et en CI)
 * et le canvas des particules est caché (visual.css) : on compare la mise en page.
 *
 * Évolution visuelle voulue : `npx playwright test visual --update-snapshots`,
 * puis relire les images modifiées avant de les committer.
 */

type Kev = {
  run: Record<string, unknown> & {
    screen: string;
    map: { nodes: { row: number; type: string }[] };
    flags: { seenEvents: string[] };
    combat: unknown;
  };
  render: () => void;
  busy: boolean;
};

const SEED = 31337;

async function start(page: Page) {
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await page.goto(`/?anim=0&seed=${SEED}`);
  await page.evaluate(() => localStorage.clear());
  await page.goto(`/?anim=0&seed=${SEED}`);
  await expect(page).toHaveTitle("Kevarcane");
  await expect(page.locator("[data-test=new-run]")).toBeVisible();
}

async function newRun(page: Page) {
  await page.click("[data-test=new-run]");
  await expect(page.locator(".map-screen")).toBeVisible();
}

/** Toutes les images chargées, plus aucune animation finie en cours. */
async function settled(page: Page) {
  await page.waitForFunction(() => !(window as unknown as { __kev?: Kev }).__kev?.busy);
  await page.waitForFunction(() => [...document.images].every((i) => i.complete));
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity));
  await page.evaluate(() => document.fonts.ready);
}

async function enterRoom(page: Page, type: string) {
  await page.evaluate((t) => {
    const k = (window as unknown as { __kev: Kev }).__kev;
    k.run.flags.seenEvents = ["caravane", "verrier", "autel", "lucioles", "duelliste", "bibliotheque", "forge"];
    for (const n of k.run.map.nodes) if (n.row === 0) n.type = t;
    k.render();
  }, type);
  await page.locator(".map-node.reach").first().click({ force: true });
}

async function shoot(page: Page, name: string) {
  await settled(page);
  await expect(page).toHaveScreenshot(`${name}.png`, {
    stylePath: fileURLToPath(new URL("visual.css", import.meta.url)),
    animations: "disabled",
    caret: "hide",
    scale: "css",
    // rendu des dégradés et de l'anticrénelage : légers écarts selon la machine
    maxDiffPixelRatio: 0.02,
  });
}

test("titre", async ({ page }) => {
  await start(page);
  await shoot(page, "titre");
});

test("carte du voyage", async ({ page }) => {
  await start(page);
  await newRun(page);
  await shoot(page, "carte");
});

test("combat", async ({ page }) => {
  await start(page);
  await newRun(page);
  await enterRoom(page, "combat");
  await expect(page.locator(".combat-screen")).toBeVisible();
  await shoot(page, "combat");
});

for (const [type, cls] of [
  ["marchand", ".shop-screen"],
  ["feu", ".rest-screen"],
  ["evenement", ".event-screen"],
  ["tresor", ".treasure-screen"],
] as const) {
  test(`salle : ${type}`, async ({ page }) => {
    await start(page);
    await newRun(page);
    await enterRoom(page, type);
    await expect(page.locator(cls)).toBeVisible();
    await shoot(page, type);
  });
}

test("fenêtre du deck", async ({ page }) => {
  await start(page);
  await newRun(page);
  await page.evaluate(() => (window as unknown as { __kev: { showDeck: () => void } }).__kev.showDeck());
  await expect(page.locator(".modal .deck-grid")).toBeVisible();
  await shoot(page, "deck");
});

test("fin d'acte et défaite", async ({ page }) => {
  await start(page);
  await newRun(page);
  await page.evaluate(() => {
    const k = (window as unknown as { __kev: Kev }).__kev;
    k.run.screen = "acte";
    k.render();
  });
  await expect(page.locator("[data-test=next-act]")).toBeVisible();
  await shoot(page, "fin-acte");
  await page.evaluate(() => (window as unknown as { __kev: { abandon: () => void } }).__kev.abandon());
  await expect(page.locator(".end-screen.lose")).toBeVisible();
  await shoot(page, "defaite");
});
