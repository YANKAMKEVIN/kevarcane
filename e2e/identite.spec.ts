import { expect, test, type Page } from "@playwright/test";

/**
 * Identité « vitrail et tarot » : le menu est un tirage de lames qu'on retourne, les boutons sont
 * des lames numérotées, les cadres et le bandeau sont en verre serti de plomb.
 * Vérifie le verbe et les entrées du menu, l'accessibilité des lames (nom, cible, focus) et le
 * mouvement coupé quand le mouvement est réduit.
 */
type Kev = {
  run: { screen: string; map: { nodes: { row: number; type: string }[] } } | null;
  save: { settings: { reducedMotion: boolean } };
  animScale: number;
  render: () => void;
  toTitle: () => void;
};

test.use({ testIdAttribute: "data-test" });

async function titre(page: Page, query = "") {
  await page.goto(`/?seed=77${query}`);
  await page.evaluate(() => localStorage.clear());
  await page.goto(`/?seed=77${query}`);
  await expect(page.locator(".tirage .majeure")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

/** Plus aucune animation finie en cours (les lames ont fini de se retourner). */
const pose = (page: Page) =>
  page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity));

/** Nom de l'animation d'un pseudo-élément ou d'un élément. */
const animation = (page: Page, sel: string, pseudo?: string) =>
  page.locator(sel).first().evaluate((el, p) => getComputedStyle(el, p ?? undefined).animationName, pseudo);

test("titre : on tire une lame ; le tirage propose trois lames nommées et numérotées", async ({ page }) => {
  await titre(page);
  const tirage = page.getByRole("navigation", { name: "Tirage" });
  const lames = tirage.getByRole("button");
  await expect(lames).toHaveCount(3);
  await expect(tirage.getByRole("button", { name: "Tirer une lame. Premier voyage" })).toHaveAttribute("data-test", "new-run");
  await expect(tirage.getByRole("button", { name: "Comment jouer", exact: true })).toBeVisible();
  await expect(tirage.getByRole("button", { name: "Réglages", exact: true })).toBeVisible();
  // le mot « Jouer » seul a disparu de l'accueil
  await expect(page.getByRole("button", { name: "Jouer", exact: true })).toHaveCount(0);
  // chaque lame : nom lisible d'abord, numéro romain décoratif (hors lecteur d'écran), vitrail décoratif
  expect(await lames.evaluateAll((els) => els.map((e) => ({
    debut: e.textContent!.trim().slice(0, 5),
    numero: e.querySelector(".lame-num")!.textContent,
    cache: e.querySelector(".lame-num")!.getAttribute("aria-hidden") === "true" && e.querySelector(".lame-vitrail")!.getAttribute("aria-hidden") === "true",
  })))).toEqual([
    { debut: "Tirer", numero: "I", cache: true },
    { debut: "Comme", numero: "II", cache: true },
    { debut: "Régla", numero: "XIV", cache: true },
  ]);
  // lettrage du titre : Cinzel Decorative, embarquée et chargée
  const h1 = page.getByRole("heading", { level: 1, name: "Le Grimoire" });
  await expect(h1).toBeVisible();
  expect(await h1.evaluate((e) => getComputedStyle(e).fontFamily)).toMatch(/^"?Cinzel Decorative/);
  expect(await page.evaluate(() => document.fonts.check('900 70px "Cinzel Decorative"'))).toBe(true);
  expect(await page.evaluate(() => [...document.fonts].filter((f) => f.family.replace(/"/g, "") === "Cinzel Decorative" && f.status === "loaded").length)).toBeGreaterThan(0);
});

test("titre : les anciens composants ont disparu (bouton doré, pastilles, logo en affiche)", async ({ page }) => {
  await titre(page);
  await expect(page.locator(".title-screen .primary, .title-screen .hero, .title-logo, .title-cta, .title-more")).toHaveCount(0);
  await page.getByTestId("new-run").click();
  await expect(page.locator(".map-screen")).toBeVisible();
  // bandeau : des pièces de verre à angles vifs, plus de pastilles arrondies
  for (const sel of [".hud-stat.hp", ".hud-stat.gold", ".hud-act", ".hud-btn", ".relic"]) {
    const rayon = await page.locator(sel).first().evaluate((e) => parseFloat(getComputedStyle(e).borderTopLeftRadius));
    expect(rayon, `rayon de ${sel}`).toBeLessThanOrEqual(4);
  }
  await expect(page.locator(".hud-act small")).toHaveText("Acte I");
});

test("lames : cibles d'au moins 48 px, focus clavier visible, activation au clavier", async ({ page }) => {
  await titre(page);
  await pose(page);
  for (const b of await page.locator(".tirage .lame-debout").evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { l: r.width, h: r.height }; }))) {
    expect(b.l).toBeGreaterThanOrEqual(48);
    expect(b.h).toBeGreaterThanOrEqual(48);
  }
  // Tab arrive d'abord sur la lame majeure, avec un contour visible
  await page.keyboard.press("Tab");
  const majeure = page.locator(".tirage .majeure");
  await expect(majeure).toBeFocused();
  const contour = await majeure.evaluate((e) => { const s = getComputedStyle(e); return { style: s.outlineStyle, largeur: parseFloat(s.outlineWidth), couleur: s.outlineColor }; });
  expect(contour.style).toBe("solid");
  expect(contour.largeur).toBeGreaterThanOrEqual(3);
  expect(contour.couleur).toBe("rgb(241, 210, 122)");
  // Entrée sur « Réglages » : la fenêtre s'ouvre, ses boutons sont des lames couchées de 48 px au moins
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Réglages", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  const fenetre = page.getByRole("dialog", { name: "Menu" });
  await expect(fenetre).toBeVisible();
  const lame = fenetre.getByRole("button", { name: "Écran titre" });
  await expect(lame).toBeVisible();
  await expect(lame.locator(".lame-num")).toHaveAttribute("aria-hidden", "true");
  expect((await lame.boundingBox())!.height).toBeGreaterThanOrEqual(48);
  expect((await fenetre.getByRole("button", { name: "Fermer" }).boundingBox())!.height + 2 * 12 * (await page.locator("#stage").evaluate((e) => e.getBoundingClientRect().width / (e as HTMLElement).offsetWidth))).toBeGreaterThanOrEqual(48);
  // les cases à cocher restent de vraies cases (petites lames qu'on retourne)
  const casee = fenetre.getByRole("checkbox", { name: "Réduire les effets visuels" });
  await expect(casee).not.toBeChecked();
  await casee.check();
  await expect(casee).toBeChecked();
  await expect(page.locator("html")).toHaveClass(/reduced/);
});

test("la lame choisie se retourne avant de partir ; voyage en cours : « Retourner la lame »", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await titre(page);
  await pose(page);
  const majeure = page.locator(".tirage .majeure");
  // on note chaque passage par l'état « retournée »
  await majeure.evaluate((e) => {
    (window as unknown as { __vu: boolean }).__vu = false;
    new MutationObserver(() => { if (e.classList.contains("retournee")) (window as unknown as { __vu: boolean }).__vu = true; }).observe(e, { attributes: true, attributeFilter: ["class"] });
  });
  await majeure.click();
  await expect(page.locator(".map-screen")).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __vu: boolean }).__vu)).toBe(true);

  // retour au titre : quatre lames, la majeure reprend le voyage, « Tirer une lame » reste proposé
  await page.evaluate(() => (window as unknown as { __kev: Kev }).__kev.toTitle());
  const tirage = page.getByRole("navigation", { name: "Tirage" });
  await expect(tirage.getByRole("button")).toHaveCount(4);
  await expect(page.getByTestId("continue")).toHaveAccessibleName("Retourner la lame. Acte 1 · Les Dunes d'Opale");
  await expect(page.getByTestId("continue")).toHaveClass(/majeure/);
  await expect(page.getByTestId("new-run")).toHaveAccessibleName("Tirer une lame. Nouveau voyage");
  await expect(page.getByTestId("new-run")).not.toHaveClass(/majeure/);
  await pose(page);
  await page.getByTestId("continue").click();
  await expect(page.locator(".map-screen")).toBeVisible();
});

test("mouvement réduit : la lumière du vitrail et les retournements sont coupés", async ({ page }) => {
  // mouvement normal : la lumière traverse le vitrail en boucle, les rais respirent
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await titre(page);
  expect(await animation(page, ".majeure .lame-vitrail", "::after")).toBe("lumiere");
  expect(await page.locator(".majeure .lame-vitrail").evaluate((e) => getComputedStyle(e, "::after").animationIterationCount)).toBe("infinite");
  expect(await animation(page, ".rai")).toBe("rai");
  expect(await animation(page, ".tirage .lame-corps")).toBe("retourne");

  // réglage du système
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await animation(page, ".majeure .lame-vitrail", "::after")).toBe("none");
  expect(await animation(page, ".rai")).toBe("none");
  expect(await animation(page, ".tirage .lame-corps")).toBe("none");
  expect(await page.locator(".tirage .majeure .lame-corps").evaluate((e) => getComputedStyle(e).transitionDuration)).toBe("0s");
  // la lame ne se retourne pas : l'action part tout de suite
  const majeure = page.locator(".tirage .majeure");
  await majeure.evaluate((e) => {
    (window as unknown as { __vu: boolean }).__vu = false;
    new MutationObserver(() => { if (e.classList.contains("retournee")) (window as unknown as { __vu: boolean }).__vu = true; }).observe(e, { attributes: true, attributeFilter: ["class"] });
  });
  await majeure.click();
  await expect(page.locator(".map-screen")).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __vu: boolean }).__vu)).toBe(false);

  // réglage du jeu (« Réduire les effets visuels ») : même effet, système sans préférence
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.evaluate(() => {
    const k = (window as unknown as { __kev: Kev }).__kev;
    k.save.settings.reducedMotion = true;
    document.documentElement.classList.add("reduced");
    k.toTitle();
  });
  await expect(page.locator(".tirage .majeure")).toBeVisible();
  expect(await animation(page, ".majeure .lame-vitrail", "::after")).toBe("none");
  expect(await animation(page, ".rai")).toBe("none");
  expect(await animation(page, ".tirage .lame-corps")).toBe("none");
});

test("feu de camp et événement : des lames numérotées, toujours des boutons nommés", async ({ page }) => {
  await titre(page, "&anim=0");
  await page.getByTestId("new-run").click();
  await expect(page.locator(".map-screen")).toBeVisible();
  await page.evaluate(() => {
    const k = (window as unknown as { __kev: Kev }).__kev;
    for (const n of k.run!.map.nodes) if (n.row === 0) n.type = "feu";
    k.render();
  });
  await page.locator(".map-node.reach").first().click({ force: true });
  await expect(page.locator(".rest-screen")).toBeVisible();
  await expect(page.getByTestId("rest-heal")).toHaveAccessibleName(/^Se reposer\. Soigne \d+ PV$/);
  await expect(page.getByTestId("rest-upgrade")).toHaveAccessibleName("Méditer. Améliore une carte");
  expect(await page.locator(".rest-opt .lame-num").allTextContents()).toEqual(["XVII", "IX"]);
  for (const b of await page.locator(".rest-opt").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width))) expect(b).toBeGreaterThanOrEqual(48);
});
