import { expect, test, type Page } from "@playwright/test";

/**
 * Au doigt, sur téléphone : chaque bouton de chaque écran offre une cible
 * d'au moins 44 × 44 px (CSS), entièrement dans l'écran et non recouverte
 * par un autre bouton. La scène (720 × 1280) est réduite d'environ moitié
 * sur un téléphone : sans zone de toucher élargie, les boutons ronds du
 * bandeau, les piles ou la croix des fenêtres tombaient à 22–30 px.
 *
 * Deux téléphones : le Pixel 7 du projet « mobile » et un petit écran de
 * 375 × 667 (iPhone SE), où la scène est la plus réduite.
 * Les cartes de la main (éventail qui se chevauche, jouées par glissé) et
 * les cases de la carte hors de la zone visible ne sont pas mesurées.
 */

type Kev = {
  run: Record<string, unknown> & {
    screen: string;
    gold: number;
    relics: string[];
    map: { nodes: { row: number; type: string }[] };
    flags: { seenEvents: string[] };
    combat: unknown;
  };
  render: () => void;
  busy: boolean;
};

const TAILLE = 44;

/** Liste des cibles trop petites, recouvertes ou hors de l'écran. */
async function ciblesFautives(page: Page): Promise<string[]> {
  return page.evaluate((taille) => {
    const out: string[] = [];
    const top = [...document.querySelectorAll<HTMLElement>(".overlay .modal")].pop();
    const scope: ParentNode = top ?? document;
    const half = taille / 2 - 1;
    for (const el of scope.querySelectorAll<HTMLElement>("button, [role=button], input, a[href]")) {
      if (el.closest(".hand") || (el as HTMLButtonElement).disabled) continue;
      // une case à cocher dans une étiquette : l'étiquette entière est la cible
      const cible = el instanceof HTMLInputElement && el.type === "checkbox" ? (el.closest("label") ?? el) : el;
      const r = cible.getBoundingClientRect();
      if (r.width === 0 || r.height === 0 || getComputedStyle(el).visibility === "hidden") continue;
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      // case de la carte en dehors de la zone qui défile : pas atteignable sans défiler
      const scroller = el.closest(".map-scroll, .deck-grid, .howto, .modal-box");
      if (scroller) {
        const s = scroller.getBoundingClientRect();
        if (cy < s.top || cy > s.bottom) continue;
      }
      const nom = `${el.tagName.toLowerCase()}.${[...el.classList].join(".")} « ${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 24)} »`;
      const points: [number, number][] = [[0, 0], [-half, -half], [half, -half], [-half, half], [half, half], [0, -half], [0, half], [-half, 0], [half, 0]];
      const rate: string[] = [];
      for (const [dx, dy] of points) {
        const x = cx + dx, y = cy + dy;
        if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) { rate.push(`hors écran (${Math.round(x)},${Math.round(y)})`); break; }
        const hit = document.elementFromPoint(x, y);
        // deux cases voisines de la carte peuvent se partager le bord de leur zone ; chacune garde son centre
        const voisine = dx !== 0 && el.matches(".map-node.reach") && !!hit?.closest(".map-node.reach");
        if (!voisine && (!hit || !(cible === hit || cible.contains(hit)))) {
          rate.push(`${dx},${dy} → ${hit ? `${hit.tagName.toLowerCase()}.${[...hit.classList].join(".")}` : "rien"}`);
          break;
        }
      }
      if (rate.length) out.push(`${nom} ${Math.round(r.width)}×${Math.round(r.height)} : ${rate.join(" ; ")}`);
    }
    return out;
  }, TAILLE);
}

async function settled(page: Page) {
  await page.waitForFunction(() => !(window as unknown as { __kev?: Kev }).__kev?.busy);
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity));
}

async function verifie(page: Page, ecran: string) {
  await settled(page);
  expect(await ciblesFautives(page), `${ecran} : cibles de moins de ${TAILLE} px au doigt`).toEqual([]);
}

async function start(page: Page) {
  await page.goto("/?anim=0&seed=4242");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/?anim=0&seed=4242");
  await expect(page.locator("[data-test=new-run]")).toBeVisible();
}

async function enterRoom(page: Page, type: string) {
  await page.evaluate((t) => {
    const k = (window as unknown as { __kev: Kev }).__kev;
    k.run.flags.seenEvents = ["caravane", "verrier", "autel", "lucioles", "duelliste", "bibliotheque", "forge"];
    k.run.gold = 400;
    for (const n of k.run.map.nodes) if (n.row === 0) n.type = t;
    k.render();
  }, type);
  await page.locator(".map-node.reach").first().tap({ force: true });
  await settled(page);
}

async function fermer(page: Page) {
  await page.locator(".modal .btn-x").last().tap();
  await expect(page.locator(".modal")).toHaveCount(0);
}

function parcours() {
  test("titre, réglages, règles, confirmation", async ({ page }) => {
    await start(page);
    await verifie(page, "titre");
    await page.getByRole("button", { name: "Réglages" }).tap();
    await verifie(page, "réglages");
    await fermer(page);
    await page.getByRole("button", { name: "Comment jouer" }).tap();
    await verifie(page, "règles");
    await fermer(page);
    await page.locator("[data-test=new-run]").tap();
    await page.locator(".hud [aria-label=Menu]").tap();
    await page.getByRole("button", { name: "Écran titre" }).tap();
    await verifie(page, "titre avec voyage en cours");
    await page.locator("[data-test=new-run]").tap();
    await verifie(page, "confirmation du nouveau voyage");
  });

  test("carte, deck, talismans et menu du voyage", async ({ page }) => {
    await start(page);
    await page.locator("[data-test=new-run]").tap();
    await expect(page.locator(".map-screen")).toBeVisible();
    // bandeau chargé : huit talismans sur deux lignes
    await page.evaluate(() => {
      const k = (window as unknown as { __kev: Kev }).__kev;
      k.run.relics = ["lanterne", "plume", "sablier", "miroir", "braise", "coquillage", "couronne", "dague"];
      k.render();
    });
    await verifie(page, "carte");
    await page.locator(".hud [aria-label='Voir le deck']").tap();
    await verifie(page, "deck");
    await fermer(page);
    await page.locator(".hud .relic").first().tap();
    await verifie(page, "talisman");
    await fermer(page);
    await page.locator(".hud [aria-label=Menu]").tap();
    await verifie(page, "menu du voyage");
  });

  test("combat : bandeau, piles, fin du tour, conseil, pioche", async ({ page }) => {
    await start(page);
    await page.locator("[data-test=new-run]").tap();
    await enterRoom(page, "combat");
    await expect(page.locator(".combat-screen")).toBeVisible();
    await expect(page.locator(".tuto")).toBeVisible();
    await verifie(page, "combat avec conseil");
    await page.locator(".tuto .btn").tap();
    await verifie(page, "combat");
    await page.locator(".pile").first().tap();
    await verifie(page, "pioche");
  });

  for (const salle of ["marchand", "feu", "evenement", "tresor"]) {
    test(`salle : ${salle}`, async ({ page }) => {
      await start(page);
      await page.locator("[data-test=new-run]").tap();
      await enterRoom(page, salle);
      await verifie(page, salle);
    });
  }

  test("récompenses, fin d'acte et défaite", async ({ page }) => {
    await start(page);
    await page.locator("[data-test=new-run]").tap();
    await enterRoom(page, "combat");
    // un seul ennemi à 1 PV et une attaque en main : deux touchers l'achèvent
    await page.evaluate(() => {
      const k = (window as unknown as { __kev: Kev }).__kev;
      const c = k.run.combat as { enemies: { hp: number; block: number }[]; hand: { uid: number; id: string; up: boolean }[] };
      c.enemies.splice(1);
      c.enemies[0]!.hp = 1;
      c.enemies[0]!.block = 0;
      c.hand = [{ uid: 9001, id: "souffle", up: false }];
      document.querySelector(".tuto")?.remove();
      k.render();
    });
    await settled(page);
    const carte = page.locator(".card.in-hand").first();
    await carte.tap({ force: true });
    await expect(carte).toHaveClass(/selected/);
    await carte.tap({ force: true });
    await expect(page.locator(".reward-screen")).toBeVisible();
    await verifie(page, "récompenses");
    await page.evaluate(() => {
      const k = (window as unknown as { __kev: Kev }).__kev;
      k.run.screen = "acte";
      k.render();
    });
    await verifie(page, "fin d'acte");
    await page.evaluate(() => {
      const k = (window as unknown as { __kev: Kev }).__kev;
      k.run.screen = "defaite";
      k.render();
    });
    await verifie(page, "défaite");
  });
}

test.describe("Pixel 7", () => {
  parcours();
});

test.describe("petit téléphone 375 × 667", () => {
  test.use({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  parcours();
});
