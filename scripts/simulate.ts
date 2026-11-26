// Équilibrage : npx tsx scripts/simulate.ts [N]
import { playFullRun } from "../src/bot/bot";
import { newRun } from "../src/engine/run";
const N = Number(process.argv[2] ?? 100);
const res: Record<string, number> = { victoire: 0, defaite: 0, bloque: 0 };
const acts = [0, 0, 0, 0];
const wins: number[] = [];
let fus = 0, chain = 0;
for (let s = 1; s <= N; s++) {
  const seed = s * 7919;
  const r = playFullRun(newRun(seed));
  res[r.result] = (res[r.result] ?? 0) + 1;
  acts[r.act]!++;
  if (r.result === "victoire") wins.push(seed);
  fus += r.fusions;
  chain = Math.max(chain, r.maxChain);
}
console.log(JSON.stringify({ N, res, winRate: res.victoire! / N, actsReached: acts.slice(1), avgFusions: fus / N, maxChain: chain, winSeeds: wins.slice(0, 10) }));
