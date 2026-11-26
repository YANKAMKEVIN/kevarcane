import { botChoose } from "../src/bot/bot";
import { cardName } from "../src/engine/cards";
import { dispatch, newRun } from "../src/engine/run";
const run = newRun(7919);
let guard = 0;
while (run.screen !== "defaite" && run.screen !== "victoire" && guard++ < 400) {
  const a = botChoose(run);
  if (run.combat) {
    const c = run.combat;
    if (a.t === "play") console.log(`  T${c.turn} E${c.player.energy} hp${c.player.hp} blk${c.player.block} chain ${c.chain.prism}:${c.chain.n} -> ${cardName(c.hand.find(h=>h.uid===a.uid)!)} | main: ${c.hand.map(cardName).join(", ")}`);
    else console.log(`  T${c.turn} FIN (E${c.player.energy}) ennemis: ${c.enemies.filter(e=>!e.dead).map(e=>`${e.id} ${e.hp} ${e.moveId}`).join(" / ")}`);
  } else console.log(run.screen, JSON.stringify(a));
  dispatch(run, a);
}
