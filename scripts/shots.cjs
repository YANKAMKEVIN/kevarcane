// Captures d'écran rapides pour la revue visuelle : node scripts/shots.cjs <dossier>
const { chromium } = require("playwright");
const out = process.argv[2] || "shots";
const W = Number(process.argv[3] || 400), H = Number(process.argv[4] || 860);
(async () => {
  const b = await chromium.launch(process.env.CI ? {} : { executablePath: "/opt/pw-browsers/chromium" });
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  p.on("console", (m) => { if (m.type() === "error") console.log("ERR", m.text()); });
  p.on("pageerror", (e) => console.log("PAGEERR", e.message));
  await p.goto("http://localhost:4173/");
  await p.waitForTimeout(1500);
  await p.screenshot({ path: out + "/1_title.png" });
  await p.click("[data-test=new-run]");
  await p.waitForTimeout(800);
  await p.screenshot({ path: out + "/2_map.png" });
  await p.click(".map-node.reach", { force: true });
  await p.waitForTimeout(1600);
  await p.screenshot({ path: out + "/3_combat.png" });
  const cards = await p.locator(".card.in-hand").all();
  await cards[0].click({ force: true });
  await p.waitForTimeout(400);
  await p.screenshot({ path: out + "/4_selected.png" });
  await b.close();
})();
