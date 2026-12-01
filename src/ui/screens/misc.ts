import { eventDef } from "../../data/events";
import { relicDef } from "../../data/relics";
import { canUpgrade, cardName } from "../../engine/cards";
import { nextGoal, performanceLine, RUN_LOSE_TITLE, RUN_WIN_TITLE, winTitle } from "../../engine/praise";
import { score } from "../../engine/run";
import type { App } from "../app";
import { ACT_NAME } from "../app";
import { artUrl } from "../assets";
import { audio } from "../audio";
import { cardEl } from "../card";
import { activatable, h } from "../dom";
import { hud, relicIcon } from "../hud";

function panel(title: string, sub: string | null, ...body: (HTMLElement | null)[]): HTMLElement {
  return h("div", { class: "panel" }, h("h2", { class: "panel-title" }, title), sub ? h("p", { class: "panel-sub" }, sub) : null, ...body);
}

function relicBlock(app: App, id: string, onTake: (() => void) | null): HTMLElement {
  const r = relicDef(id);
  return h("div", { class: "relic-offer" }, relicIcon(app, id, "big"),
    h("div", {}, h("strong", {}, r.name), h("p", {}, r.text)),
    onTake ? h("button", { class: "btn primary", "data-test": "take-relic", onclick: onTake }, "Prendre") : null);
}

export function renderScreen(app: App): HTMLElement {
  const run = app.run!;
  switch (run.screen) {
    case "reward": return reward(app);
    case "shop": return shop(app);
    case "feu": return rest(app);
    case "evenement": return event(app);
    case "tresor": return treasure(app);
    case "acte": return actEnd(app);
    case "victoire":
    case "defaite": return runEnd(app);
    default: return h("div", {}, run.screen);
  }
}

function reward(app: App): HTMLElement {
  const run = app.run!;
  const r = run.reward!;
  app.setBackground(({ 1: "fond_dunes", 2: "fond_sylve", 3: "fond_citadelle" } as Record<number, string>)[run.act] ?? "fond_dunes", "dim");
  const items: HTMLElement[] = [];
  if (!r.goldTaken)
    items.push(h("button", { class: "loot gold-loot", "data-test": "take-gold", onclick: () => { audio.play("coin"); void app.act({ t: "takeGold" }); } }, h("i", { class: "ico-coin" }), `${r.gold} pièces d'or`));
  if (r.relic) items.push(relicBlock(app, r.relic, () => { audio.play("heal"); void app.act({ t: "takeRelic" }); }));
  if (r.relicChoices)
    items.push(h("div", { class: "relic-choices" }, h("h3", {}, "Choisis un talisman de gardien"),
      ...r.relicChoices.map((id, i) => relicBlock(app, id, () => { audio.play("heal"); void app.act({ t: "takeRelic", index: i }); }))));
  let cards: HTMLElement | null = null;
  if (r.cards) {
    cards = h("div", { class: "card-choice" },
      h("h3", {}, "Ajoute une carte à ton deck"),
      h("div", { class: "card-row" }, ...r.cards.map((c, i) => {
        const el = cardEl(c);
        el.classList.add("pickable", "deal");
        el.style.animationDelay = `${i * 120}ms`;
        el.addEventListener("click", () => { audio.play("card"); void app.act({ t: "takeCard", index: i }); });
        return activatable(el);
      })),
      h("button", { class: "btn ghost", "data-test": "skip-cards", onclick: () => { audio.play("click"); void app.act({ t: "skipCards" }); } }, "Passer"));
  }
  return h("section", { class: "screen reward-screen" }, hud(app),
    panel(winTitle(run), "Les Prismes vibrent encore de la bataille.", ...items, cards,
      h("button", { class: "btn big primary", "data-test": "leave", onclick: () => { audio.play("click"); void app.act({ t: "leave" }); } }, "Continuer le voyage")));
}

function shop(app: App): HTMLElement {
  const run = app.run!;
  const s = run.shop!;
  app.setBackground("fond_marchand", "dim");
  const cards = s.cards.map((it, i) => {
    const el = cardEl(it.card, { playable: !it.sold && run.gold >= it.price });
    const wrap = h("div", { class: `shop-item${it.sold ? " sold" : ""}` }, el, h("span", { class: `price${run.gold < it.price ? " cant" : ""}` }, h("i", { class: "ico-coin" }), it.sold ? "Vendu" : String(it.price)));
    if (!it.sold && run.gold >= it.price) {
      wrap.addEventListener("click", () => { audio.play("coin"); void app.act({ t: "buyCard", index: i }); });
      el.removeAttribute("role");
      activatable(wrap).setAttribute("aria-label", `Acheter ${el.getAttribute("aria-label")} Prix : ${it.price} pièces.`);
    }
    return wrap;
  });
  const relics = s.relics.map((it, i) =>
    h("div", { class: `shop-relic${it.sold ? " sold" : ""}` }, relicIcon(app, it.id, "big"),
      h("div", {}, h("strong", {}, relicDef(it.id).name), h("p", {}, relicDef(it.id).text)),
      it.sold ? h("span", { class: "price" }, "Vendu")
        : h("button", { class: "btn", disabled: run.gold < it.price, onclick: () => { audio.play("coin"); void app.act({ t: "buyRelic", index: i }); } }, h("i", { class: "ico-coin" }), String(it.price))));
  const remove = h("button", {
    class: "btn", disabled: s.removeUsed || run.gold < s.removePrice || run.deck.length <= 5,
    onclick: () => app.showDeck("Retirer une carte", (uid) => void app.act({ t: "removeCard", uid })),
  }, s.removeUsed ? "Service utilisé" : `Retirer une carte · ${s.removePrice} or`);
  return h("section", { class: "screen shop-screen" }, hud(app),
    panel("Le marchand ambulant", "« Des cartes qui brillent, des talismans qui chantent… »",
      h("div", { class: "shop-grid" }, ...cards),
      h("div", { class: "shop-relics" }, ...relics),
      h("div", { class: "row" }, remove,
        h("button", { class: "btn primary", "data-test": "leave", onclick: () => { audio.play("click"); void app.act({ t: "leave" }); } }, "Partir"))));
}

function rest(app: App): HTMLElement {
  const run = app.run!;
  app.setBackground("fond_feu", "dim");
  const healAmt = Math.round(run.maxHp * 0.3) + (run.relics.includes("tisane") ? 12 : 0);
  return h("section", { class: "screen rest-screen" }, hud(app),
    panel("Feu de camp", "Les flammes changent de couleur au rythme de ta respiration.",
      h("div", { class: "rest-options" },
        h("button", { class: "rest-opt", "data-test": "rest-heal", onclick: () => { audio.play("heal"); void app.act({ t: "restHeal" }); } },
          h("span", { class: "rest-ico heal" }, "✚"), h("strong", {}, "Se reposer"), h("small", {}, `Soigne ${Math.min(healAmt, run.maxHp - run.hp)} PV`)),
        h("button", {
          class: "rest-opt", "data-test": "rest-upgrade",
          disabled: !run.deck.some(canUpgrade),
          onclick: () => app.showDeck("Améliorer une carte", (uid) => { audio.play("chain"); void app.act({ t: "restUpgrade", uid }); }, (uid) => canUpgrade(run.deck.find((c) => c.uid === uid)!)),
        }, h("span", { class: "rest-ico up" }, "✦"), h("strong", {}, "Méditer"), h("small", {}, "Améliore une carte")))));
}

function event(app: App): HTMLElement {
  const run = app.run!;
  const e = run.event!;
  const d = eventDef(e.id);
  app.setBackground(d.art, "dim");
  const body = e.resolved === null
    ? h("div", { class: "event-choices" }, ...d.choices.map((c, i) => {
      const can = !c.needGold || run.gold >= c.needGold;
      return h("button", { class: "event-choice", disabled: !can, "data-test": `choice-${i}`, onclick: () => { audio.play("click"); void app.act({ t: "eventChoice", index: i }); } },
        h("strong", {}, c.label), h("small", {}, c.detail));
    }))
    : h("div", {}, h("p", { class: "event-result" }, `Tu as choisi : ${e.resolved}.`),
      h("button", { class: "btn big primary", "data-test": "leave", onclick: () => { audio.play("click"); void app.act({ t: "leave" }); } }, "Continuer"));
  return h("section", { class: "screen event-screen" }, hud(app), panel(d.title, null, h("p", { class: "event-text" }, d.text), body));
}

function treasure(app: App): HTMLElement {
  const run = app.run!;
  const t = run.treasure!;
  app.setBackground(({ 1: "fond_dunes", 2: "fond_sylve", 3: "fond_citadelle" } as Record<number, string>)[run.act] ?? "fond_dunes", "dim");
  const url = artUrl("n_tresor");
  return h("section", { class: "screen treasure-screen" }, hud(app),
    panel("Un coffre ancien", t.relic ? "Une lumière dorée s'échappe du couvercle." : "Le coffre contenait 75 pièces d'or.",
      h("div", { class: "chest", style: url ? `background-image:url(${url})` : "" }),
      t.relic && !t.taken ? relicBlock(app, t.relic, () => { audio.play("heal"); void app.act({ t: "takeRelic" }); }) : null,
      h("button", { class: "btn big primary", "data-test": "leave", onclick: () => { audio.play("click"); void app.act({ t: "leave" }); } }, "Continuer")));
}

function actEnd(app: App): HTMLElement {
  const run = app.run!;
  app.setBackground("fond_titre", "dim");
  return h("section", { class: "screen act-screen" },
    panel(`Acte ${run.act} accompli`, `${ACT_NAME[run.act]} retrouve sa lumière. Un fragment du Phare-Monde se rallume au loin. La caravane reprend la route.`,
      h("p", { class: "act-next" }, `Prochaine étape : ${ACT_NAME[run.act + 1] ?? ""}`),
      h("p", { class: "panel-sub" }, "Tu récupères une grande partie de tes forces."),
      h("button", { class: "btn big primary", "data-test": "next-act", onclick: () => { audio.play("turn"); void app.act({ t: "nextAct" }); } }, "Reprendre la route")));
}

function runEnd(app: App): HTMLElement {
  const run = app.run!;
  const win = run.screen === "victoire";
  app.setBackground(win ? "fond_titre" : "fond_citadelle", "dim");
  const s = run.stats;
  const sc = score(run);
  const prev = app.lastBest ?? { bestScore: app.save.profile.bestScore, bestAct: app.save.profile.bestAct };
  // Les éléments arrivent en file, toutes les 300 ms (--i), et ce qui attend la joueuse en dernier.
  let i = 0;
  const q = () => `--i:${i++}`;
  const title = h("h2", { class: "panel-title", style: q() }, win ? RUN_WIN_TITLE : RUN_LOSE_TITLE);
  const exploit = h("p", { class: "panel-sub exploit", "data-test": "exploit", style: q() },
    performanceLine(run, { actName: ACT_NAME[run.act] ?? "", foes: app.lastFoes ?? undefined, abandoned: app.lastFoes === null }));
  const stat = (k: string, v: string | number) => h("div", { class: "stat", style: q() }, h("span", {}, k), h("strong", {}, String(v)));
  const stats = win
    ? [stat("Score", sc), stat("Étapes", s.floors), stat("Ennemis vaincus", s.kills), stat("Fusions", s.fusions), stat("Résonance max", s.maxChain), stat("Dégâts infligés", s.damageDealt)]
    : [stat("Score", sc), stat("Étapes", s.floors), stat("Ennemis vaincus", s.kills)];
  const replay = () => { audio.unlock(); audio.play("click"); app.newGame(); };
  return h("section", { class: `screen end-screen ${win ? "win" : "lose"}` },
    h("div", { class: "panel file" },
      title,
      exploit,
      h("div", { class: "stats" }, ...stats),
      win ? h("div", { class: "end-deck", style: q() }, ...run.deck.slice(0, 40).map((c) => h("span", { class: "chip" }, cardName(c)))) : null,
      h("p", { class: "next-goal", "data-test": "suite", style: q() }, nextGoal(sc, prev, run.act, win, ACT_NAME[run.act + 1])),
      h("div", { class: "end-actions" },
        h("button", { class: "btn big primary", "data-test": "rejouer", onclick: replay }, win ? "Nouveau voyage" : "Rejouer"),
        h("button", { class: "btn ghost", "data-test": "to-title", onclick: () => app.endRunToTitle() }, "Écran titre"))));
}
