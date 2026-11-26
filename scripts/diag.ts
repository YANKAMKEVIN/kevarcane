import { botChoose } from "../src/bot/bot";
import { dispatch, isOver, newRun } from "../src/engine/run";
const N = Number(process.argv[2] ?? 200);
const killers: Record<string, number> = {};
const floors: Record<number, number> = {};
for (let s = 1; s <= N; s++) {
  const run = newRun(s * 7919);
  let last = "";
  while (!isOver(run)) {
    if (run.combat) last = run.combat.enemies.map((e) => e.id).join("+");
    dispatch(run, botChoose(run));
  }
  if (run.screen === "defaite") { killers[last] = (killers[last] ?? 0) + 1; floors[run.stats.floors] = (floors[run.stats.floors] ?? 0) + 1; }
}
console.log(killers); console.log(floors);
