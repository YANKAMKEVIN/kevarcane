import { expect, test, type Locator, type Page } from "@playwright/test";

/**
 * Grille tirée du top 10 mobile, mesurée au téléphone (le projet « desktop » passe ce fichier) :
 * accueil à une seule lame majeure sous le pouce, deux touchers avant de jouer, main fantôme sur le
 * combat puis sur la carte à jouer, première carte jouée en moins de 10 s, cibles d'au moins
 * 44 px, contrastes, et fin de voyage qui arrive en file et finit sur ce qui attend la joueuse.
 */
type Kev = {
  run: { screen: string; combat: { player: { hp: number }; enemies: { st: { strength: number } }[] } | null } | null;
  save: { profile: { tutorialDone?: boolean; runs: number } };
  render: () => void;
  busy: boolean;
};

// Le jeu marque ses éléments par « data-test ».
test.use({ testIdAttribute: "data-test" });

test.beforeEach(({ page: _ }, info) => {
  test.skip(info.project.name !== "mobile", "grille mesurée sur le téléphone");
});

const lum = (c: number[]) => {
  const f = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(c[0]!) + 0.7152 * f(c[1]!) + 0.0722 * f(c[2]!);
};
/** Contraste WCAG d'une couleur CSS (rgb ou rgba, alpha composé) posée sur un fond opaque. */
function contrast(css: string, bg: number[]): number {
  const [r, g, b, a = 1] = css.match(/[\d.]+/g)!.map(Number) as [number, number, number, number?];
  const c = [r, g, b].map((v, k) => v * a + bg[k]! * (1 - a));
  const [hi, lo] = [lum(c), lum(bg)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}
const NIGHT = [13, 16, 48]; // --night, sous les textes clairs posés sur les illustrations assombries
const PANEL = [42, 21, 86]; // haut du cadre de fin de voyage (#2a1556), sa partie la plus claire
const CARTON = [243, 234, 219]; // carton des lames (boutons)

async function readable(page: Page, selectors: string[], bg: number[]) {
  for (const sel of selectors) {
    const css = await page.locator(sel).first().evaluate((el) => getComputedStyle(el).color);
    expect(contrast(css, bg), `contraste de « ${sel} »`).toBeGreaterThanOrEqual(4.5);
  }
}

/** Plus aucune animation finie en cours (entrées d'écran, cartes distribuées, file de fin). */
const settled = (page: Page) =>
  page.waitForFunction(() => !(window as unknown as { __kev?: Kev }).__kev?.busy &&
    document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity));

/**
 * Chaque bouton visible répond sur un carré de 44 × 44 px centré sur lui : les quatre coins et le
 * centre de ce carré touchent le bouton (ou sa zone de toucher agrandie), jamais un voisin.
 */
async function targetsAtLeast44(page: Page, scope: string) {
  const bad = await page.locator(scope).evaluate((root) => {
    const out: string[] = [];
    for (const el of root.querySelectorAll<HTMLElement>("button:not(:disabled), [role=button]:not(.card), .set-row")) {
      const r = el.getBoundingClientRect();
      if (!r.width || r.bottom < 0 || r.top > innerHeight || getComputedStyle(el).visibility === "hidden") continue;
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const ok = [[-21, -21], [21, -21], [-21, 21], [21, 21], [0, 0]].every(([dx, dy]) => {
        const hit = document.elementFromPoint(cx + dx!, cy + dy!);
        return !!hit && (hit === el || el.contains(hit));
      });
      if (!ok) out.push(`${el.className} « ${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 24)} » ${Math.round(r.width)}×${Math.round(r.height)}`);
    }
    return out;
  });
  expect(bad, `cibles de moins de 44 px dans ${scope}`).toEqual([]);
}

async function center(l: Locator) {
  const b = (await l.boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

test("grille : une lame majeure à l'accueil, deux touchers avant de jouer, première carte guidée en moins de 10 s", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?seed=101");
  await page.evaluate(() => localStorage.clear());
  const t0 = Date.now();
  await page.goto("/?seed=101");
  const h = page.viewportSize()!.height;

  // Accueil : une seule lame majeure (« Tirer une lame »), centrée entre 72 et 79 % de la hauteur, au moins 240 × 52.
  const hero = page.getByTestId("new-run");
  await expect(hero.locator(".lame-nom")).toHaveText("Tirer une lame");
  await expect(hero).toHaveAccessibleName("Tirer une lame. Premier voyage");
  await expect(page.locator(".title-screen .majeure")).toHaveCount(1);
  await settled(page);
  const b = (await hero.boundingBox())!;
  expect((b.y + b.height / 2) / h).toBeGreaterThanOrEqual(0.72);
  expect((b.y + b.height / 2) / h).toBeLessThanOrEqual(0.79);
  expect(b.width).toBeGreaterThanOrEqual(240);
  expect(b.height).toBeGreaterThanOrEqual(52);
  await targetsAtLeast44(page, ".title-screen");
  await readable(page, [".tagline", ".title-stats span", ".version"], NIGHT);
  await readable(page, [".majeure .lame-nom", ".majeure .lame-sous", ".tirage-cote .lame-nom", ".tirage .lame-num"], CARTON);

  // Toucher 1 : la carte du voyage, la main désigne un combat de départ, les autres salles s'effacent.
  let taps = 0;
  await hero.tap();
  taps++;
  const node = page.locator(".map-node.is-guide");
  await expect(node).toHaveCount(1);
  await expect(node).toHaveClass(/t-combat/);
  await expect(page.locator(".map-node.is-dim").first()).toHaveCSS("filter", "brightness(0.45) saturate(0.6)");
  await expect(page.locator(".guide-tip")).toHaveText("Touche un combat pour partir.");
  const hand = page.getByTestId("main-guide");
  await expect(hand).toBeVisible();
  await settled(page);
  await expect.poll(async () => { const r = (await hand.boundingBox())!; return r.y > 0 && r.y + r.height < h; }).toBe(true);
  await targetsAtLeast44(page, ".map-screen .hud");
  await targetsAtLeast44(page, ".map-node.is-guide");
  await readable(page, [".guide-tip", ".map-legend span"], NIGHT);

  // Toucher 2, à travers la main (elle ne prend aucun toucher) : le premier combat.
  const p1 = await center(hand);
  await page.touchscreen.tap(p1.x, p1.y);
  taps++;
  await expect(page.locator(".combat-screen")).toBeVisible();
  expect(taps, "touchers entre l'accueil et le premier geste de jeu").toBeLessThanOrEqual(2);

  // Combat : la main se pose sur une carte jouable, les autres cartes s'assombrissent.
  await settled(page);
  const card = page.locator(".card.in-hand.is-guide");
  await expect(card).toHaveCount(1);
  await expect(card).not.toHaveClass(/\boff\b/);
  await expect(page.locator(".card.in-hand.is-dim").first()).toHaveCSS("filter", "brightness(0.45) saturate(0.6)");
  await expect(hand).toBeVisible();
  await settled(page);
  await targetsAtLeast44(page, ".combat-screen .hud");
  await targetsAtLeast44(page, ".combat-screen .controls");
  await readable(page, [".guide-tip", ".res-hint", ".pile small", ".enemy-name"], NIGHT);
  const energy = page.locator("[data-test=energy] span");
  const before = await energy.textContent();
  // Un toucher sur la main choisit la carte ; un second (sur la carte, ou sur l'ennemi désigné) la joue.
  for (let i = 0; i < 3 && (await energy.textContent()) === before; i++) {
    await settled(page);
    if (!(await hand.count())) break;
    const p = await center(hand);
    await page.touchscreen.tap(p.x, p.y);
  }
  await expect(energy).not.toHaveText(before!);
  expect(Date.now() - t0, "première carte jouée en moins de 10 s").toBeLessThan(10_000);

  // Le guidage disparaît et ne revient plus, même après un rechargement.
  await expect(hand).toHaveCount(0);
  await expect(page.locator(".is-dim")).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { __kev: Kev }).__kev.save.profile.tutorialDone)).toBe(true);
  await settled(page);
  await page.reload();
  await page.getByTestId("continue").tap();
  await expect(page.locator(".combat-screen")).toBeVisible();
  await settled(page);
  await expect(page.getByTestId("main-guide")).toHaveCount(0);

  // Les réglages se touchent aussi au doigt (curseurs, cases, boutons).
  await page.getByRole("button", { name: "Menu" }).tap();
  await expect(page.locator(".modal")).toBeVisible();
  await settled(page);
  await targetsAtLeast44(page, ".modal");
  expect(errors).toEqual([]);
});

async function freshRun(page: Page, seed: number) {
  await page.goto(`/?anim=0.05&seed=${seed}`);
  await page.evaluate(() => localStorage.clear());
  await page.goto(`/?anim=0.05&seed=${seed}`);
  await page.getByTestId("new-run").tap();
  await expect(page.locator(".map-screen")).toBeVisible();
}

/** Lignes de la fin de voyage, dans l'ordre de la file (--i). */
const file = (page: Page) =>
  page.locator(".panel.file [style*='--i']").evaluateAll((els) => els.map((e) => Number((e as HTMLElement).style.getPropertyValue("--i"))));

test("grille : l'échec est court, dit pourquoi et se relance en un toucher", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await freshRun(page, 409);
  await page.locator(".map-node.reach").first().tap({ force: true });
  await expect(page.locator(".combat-screen")).toBeVisible();
  await settled(page);
  await page.evaluate(() => {
    const k = (window as unknown as { __kev: Kev }).__kev;
    k.run!.combat!.player.hp = 1;
    for (const e of k.run!.combat!.enemies) e.st.strength = 99;
    k.render();
  });
  for (let i = 0; i < 6 && (await page.locator(".end-screen").count()) === 0; i++) {
    await settled(page);
    if (await page.getByTestId("end-turn").count()) await page.getByTestId("end-turn").tap();
    await page.waitForTimeout(300);
  }
  await expect(page.locator(".end-screen.lose")).toBeVisible();
  await settled(page);
  await expect(page.locator(".panel-title")).toHaveText("La lanterne s'est éteinte");
  await expect(page.getByTestId("exploit")).toContainText(/Tes PV sont tombés à zéro face à .+, à l'étape 1 de Les Dunes d'Opale\./);
  await expect(page.getByTestId("suite")).toHaveText(/^(Premier record : \d+ points|Ton premier record)/);
  const ranks = await file(page);
  expect(ranks).toEqual(ranks.map((_, i) => i));
  expect(ranks.length).toBeLessThanOrEqual(6);
  await expect(page.locator(".panel.file [style*='--i']").last()).toHaveAttribute("data-test", "suite");
  await targetsAtLeast44(page, ".end-screen");
  await readable(page, [".exploit", ".next-goal", ".stat span", ".stat strong"], PANEL);
  // Relance en un toucher : on repart sur la carte d'un nouveau voyage.
  await page.getByTestId("rejouer").tap();
  await expect(page.locator(".map-screen")).toBeVisible();
});

test("grille : la victoire arrive en file toutes les 300 ms, nomme l'exploit et finit sur le record", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await freshRun(page, 31337);
  await page.evaluate(() => {
    const k = (window as unknown as { __kev: Kev }).__kev;
    k.run!.screen = "victoire";
    k.render();
  });
  await expect(page.locator(".end-screen.win")).toBeVisible();
  await expect(page.locator(".panel-title")).toHaveText("Le Phare-Monde brille à nouveau");
  await expect(page.getByTestId("exploit")).toContainText(/^Trois contrées en \d+ étapes? :/);
  const ranks = await file(page);
  expect(ranks).toEqual(ranks.map((_, i) => i));
  expect(ranks.length).toBeGreaterThanOrEqual(6);
  const last = page.locator(".panel.file [style*='--i']").last();
  await expect(last).toHaveAttribute("data-test", "suite");
  expect(parseFloat(await last.evaluate((e) => getComputedStyle(e).animationDelay))).toBeCloseTo((ranks.length - 1) * 0.3, 2);
  await settled(page);
  await expect(last).toBeVisible();
  await readable(page, [".exploit", ".next-goal", ".chip"], PANEL);

  // Mouvement réduit : tout arrive d'un coup.
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(parseFloat(await last.evaluate((e) => getComputedStyle(e).animationDelay))).toBe(0);
});
