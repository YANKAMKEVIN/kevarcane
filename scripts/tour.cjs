// Capture une fois chaque type d'écran pendant une partie jouée par le bot : node scripts/tour.cjs <dossier> [seed]
const { chromium } = require("playwright");
const out = process.argv[2] || "shots";
const seed = process.argv[3] || "293003";
(async () => {
  const b = await chromium.launch(process.env.CI ? {} : { executablePath: "/opt/pw-browsers/chromium" });
  const p = await b.newPage({ viewport: { width: 400, height: 860 }, deviceScaleFactor: 1 });
  p.on("pageerror", (e) => console.log("PAGEERR", e.message));
  await p.goto(`http://localhost:4173/?anim=0&seed=${seed}&bot`);
  await p.evaluate(() => localStorage.clear());
  await p.goto(`http://localhost:4173/?anim=0&seed=${seed}&bot`);
  await p.waitForFunction(() => !!window.__bot);
  await p.click("[data-test=new-run]");
  const seen = new Set();
  for (let i = 0; i < 4000; i++) {
    const scr = await p.evaluate(() => window.__kev.run && window.__kev.run.screen);
    if (!scr) break;
    const key = scr === "combat" ? "combat" + (await p.evaluate(() => window.__kev.run.act)) : scr;
    if (!seen.has(key)) {
      seen.add(key);
      await p.waitForTimeout(500);
      await p.screenshot({ path: `${out}/t_${key}.png` });
      console.log("shot", key);
    }
    if (scr === "victoire" || scr === "defaite") break;
    await p.evaluate(async () => { const w = window; await w.__kev.act(w.__bot.botChoose(w.__kev.run)); });
  }
  await b.close();
})();
