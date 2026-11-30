// Courbe de difficulté : chaque niveau du bot (src/bot/profiles.ts) joue les
// mêmes voyages. Ne modifie rien au jeu ; sert à situer la difficulté humaine.
// Usage : npx tsx scripts/niveaux.ts [N=300] [niveau…]
// Graines : i × 104729 (celles du rapport d'équilibrage, pas celles de la CI).
import { playFullRun, setBotLevel } from "../src/bot/bot";
import { LEVEL_NAMES, type BotLevel } from "../src/bot/profiles";
import { newRun } from "../src/engine/run";
import type { RunState } from "../src/engine/types";

const N = Number(process.argv[2] ?? 300);
const asked = process.argv.slice(3) as BotLevel[];
const levels = asked.length ? asked : LEVEL_NAMES;
const pct = (n: number) => `${((100 * n) / N).toFixed(1)} %`;

console.log(`| Niveau | Victoires | Acte 2 atteint | Acte 3 atteint | Étages moyens | Rencontres qui arrêtent le plus de voyages | Durée |`);
console.log(`|---|---|---|---|---|---|---|`);
for (const lv of levels) {
  if (!LEVEL_NAMES.includes(lv)) throw new Error(`Niveau inconnu : ${lv} (${LEVEL_NAMES.join(", ")})`);
  setBotLevel(lv);
  const t0 = Date.now();
  let wins = 0, act2 = 0, act3 = 0, floors = 0;
  const killers = new Map<string, number>();
  for (let i = 1; i <= N; i++) {
    let last = "";
    const r = playFullRun(newRun(i * 104729), 20000, (st: RunState) => {
      if (st.combat) last = `${st.combat.kind === "boss" ? "boss" : st.combat.kind === "elite" ? "élite" : "combat"} acte ${st.act} (${st.combat.enemies.map((e) => e.id).join("+")})`;
    });
    if (r.result === "defaite") killers.set(last, (killers.get(last) ?? 0) + 1);
    if (r.result === "bloque") throw new Error(`niveau ${lv}, graine ${i * 104729} : voyage bloqué`);
    if (r.result === "victoire") wins++;
    if (r.act >= 2) act2++;
    if (r.act >= 3) act3++;
    floors += r.floors;
  }
  const top = [...killers.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${k} : ${n}`).join(" ; ");
  console.log(`| ${lv} | ${pct(wins)} | ${pct(act2)} | ${pct(act3)} | ${(floors / N).toFixed(1)} | ${top || "—"} | ${((Date.now() - t0) / 1000).toFixed(0)} s |`);
}
