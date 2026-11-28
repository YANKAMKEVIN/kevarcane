// Le bot joue N voyages complets en headless ; échoue au moindre plantage,
// voyage bloqué ou invariant violé. Usage : npx tsx scripts/bot-ci.ts [N]
// Écrit bot-report.json et, en CI, un résumé dans $GITHUB_STEP_SUMMARY.
import { appendFileSync, writeFileSync } from "node:fs";
import { playFullRun } from "../src/bot/bot";
import { checkInvariants } from "../src/bot/invariants";
import { newRun } from "../src/engine/run";

const N = Number(process.argv[2] ?? 200);
const MIN_WIN_RATE = Number(process.env.BOT_MIN_WIN_RATE ?? 0);
// garde-fou de vitesse : la recherche du bot ne doit pas ralentir la CI
const MAX_SECONDS = Number(process.env.BOT_MAX_SECONDS ?? Infinity);
const t0 = Date.now();
const res = { victoire: 0, defaite: 0, bloque: 0, crash: 0 };
const acts = [0, 0, 0];
const failures: string[] = [];
let floors = 0;
let fusions = 0;
for (let i = 1; i <= N; i++) {
  const seed = i * 7919;
  try {
    const r = playFullRun(newRun(seed), 20000, checkInvariants);
    res[r.result]++;
    acts[r.act - 1]!++;
    floors += r.floors;
    fusions += r.fusions;
    if (r.result === "bloque") failures.push(`graine ${seed} : voyage bloqué après ${r.steps} actions`);
  } catch (e) {
    res.crash++;
    failures.push(`graine ${seed} : ${(e as Error).message}`);
  }
}
const winRate = res.victoire / N;
const report = { N, ...res, winRate, actsReached: acts, avgFloors: floors / N, avgFusions: fusions / N, seconds: (Date.now() - t0) / 1000, failures };
writeFileSync("bot-report.json", JSON.stringify(report, null, 2));
console.log(JSON.stringify(report));
if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    [
      `### Bot : ${N} voyages complets`,
      "",
      "| Victoires | Défaites | Bloqués | Plantages | Taux de victoire | Actes atteints (1/2/3) | Fusions moy. | Durée |",
      "|---|---|---|---|---|---|---|---|",
      `| ${res.victoire} | ${res.defaite} | ${res.bloque} | ${res.crash} | ${(winRate * 100).toFixed(1)} % | ${acts.join(" / ")} | ${(fusions / N).toFixed(1)} | ${report.seconds.toFixed(1)} s |`,
      "",
      ...failures.map((f) => `- ${f}`),
      "",
    ].join("\n"),
  );
}
if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
if (winRate < MIN_WIN_RATE) {
  console.error(`Taux de victoire ${winRate} < ${MIN_WIN_RATE}`);
  process.exit(1);
}
if (report.seconds > MAX_SECONDS) {
  console.error(`Bot trop lent : ${report.seconds} s > ${MAX_SECONDS} s`);
  process.exit(1);
}
