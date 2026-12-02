import { expect, test } from "@playwright/test";

/** Téléphone couché : la carte du voyage passe en paysage et se lit de gauche à droite. */
test.use({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });

test("paysage : la carte prend toute la largeur, chemin de gauche à droite, cibles d'au moins 44 px", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?anim=0.05&seed=3");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/?anim=0.05&seed=3");
  // L'écran titre reste en colonne.
  await expect(page.locator("#stage")).not.toHaveClass(/paysage/);
  await page.click("[data-test=new-run]");
  await expect(page.locator(".map-screen")).toBeVisible();
  await expect(page.locator("#stage")).toHaveClass(/paysage/);

  const stage = (await page.locator("#stage").boundingBox())!;
  // La scène occupe l'essentiel de la largeur (en colonne, elle n'en prendrait que 26 %).
  expect(stage.width).toBeGreaterThan(844 * 0.75);

  // Le Gardien est au bout, à droite de toutes les autres salles.
  const xs = await page.locator(".map-node").evaluateAll((els) =>
    els.map((e) => ({ boss: e.classList.contains("t-boss"), x: parseFloat((e as HTMLElement).style.left) })));
  const boss = xs.find((n) => n.boss)!;
  expect(Math.max(...xs.filter((n) => !n.boss).map((n) => n.x))).toBeLessThan(boss.x);

  // Les salles accessibles sont entièrement à l'écran et assez grandes au doigt.
  const reach = page.locator(".map-node.reach");
  expect(await reach.count()).toBeGreaterThan(0);
  for (const b of await reach.evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { l: r.width, t: r.top, b: r.bottom }; }))) {
    expect(b.l + 8 * 0.54).toBeGreaterThanOrEqual(44);
    expect(b.t).toBeGreaterThanOrEqual(0);
    expect(b.b).toBeLessThanOrEqual(390);
  }

  // Entrer dans une salle : le combat revient en colonne.
  await reach.first().click({ force: true });
  await expect(page.locator(".map-screen")).toHaveCount(0);
  await expect(page.locator("#stage")).not.toHaveClass(/paysage/);
  expect(errors).toEqual([]);
});
