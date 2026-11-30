/**
 * Fixtures de conformité : le jeu web (TypeScript) est la référence exécutable.
 * Ce script en tire des cas figés (hasard, textes des cartes, données, cartes du voyage,
 * voyages complets joués par le bot ou au hasard, combats sur mesure, sauvegarde) que la
 * version native Kotlin doit reproduire à l'identique. Un test Vitest
 * (`tests/natif-fixtures.test.ts`) vérifie que les fichiers commités sont à jour : toute
 * évolution des règles web casse la CI tant que les fixtures (et donc le natif) ne suivent pas.
 *
 *   npm run natif:fixtures      # régénère natif/spec/*.json
 */
import { botChoose, setBotLevel } from "../../src/bot/bot";
import { CARDS } from "../../src/data/cards";
import { ENCOUNTERS, ENEMIES } from "../../src/data/enemies";
import { EVENTS } from "../../src/data/events";
import { RELICS } from "../../src/data/relics";
import { canUpgrade, cardText, effCost, effExhaust, needsTarget } from "../../src/engine/cards";
import { fusionThreshold, intentDamage, startCombat } from "../../src/engine/combat";
import { generateMap } from "../../src/engine/map";
import { createRng, int, next, pick, shuffle, weighted } from "../../src/engine/rng";
import { dispatch, isOver, legalActions, mkCard, newRun, score } from "../../src/engine/run";
import type { Action, CombatState, GameEvent, RunState } from "../../src/engine/types";
import { checksum, defaultSave, deserialize, serialize as serializeSave, type SaveData } from "../../src/save/save";

type Json = unknown;

/** Empreinte d'une valeur : FNV-1a sur son JSON (le natif doit produire exactement le même texte). */
const fp = (x: unknown): string => checksum(JSON.stringify(x));

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

/** Hasard reproductible : suites brutes et tirages dérivés. */
function rngFixture(): Json {
  const seeds = [0, 1, 42, 7919, 123456789, 2147483647, 2147483648, 4294967295];
  return seeds.map((seed) => {
    const r = createRng(seed);
    const raw = Array.from({ length: 12 }, () => next(r));
    const ints = Array.from({ length: 12 }, () => int(r, -6, 8));
    const picks = Array.from({ length: 8 }, () => pick(r, ["a", "b", "c", "d", "e"]));
    const shuffled = shuffle(r, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    const w = Array.from({ length: 12 }, () => weighted(r, [["x", 46], ["y", 22], ["z", 13]] as const));
    return { seed, raw, ints, picks, shuffled, weighted: w, end: r.s };
  });
}

/** Chaque carte, normale et améliorée : coût, texte affiché, cible, consumée. */
function cardsFixture(): Json {
  return CARDS.flatMap((d) =>
    [false, true].map((up) => {
      const c = { uid: 1, id: d.id, up };
      return { id: d.id, up, cost: effCost(c), text: cardText(c), target: needsTarget(c), exhaust: effExhaust(c), upgradable: canUpgrade(c) };
    }),
  );
}

/** Les tables de données, telles quelles (le natif les recopie). */
function dataFixture(): Json {
  return { cards: CARDS, enemies: ENEMIES, events: EVENTS, relics: RELICS, encounters: ENCOUNTERS };
}

/** Cartes du voyage (graphe des étages) pour de nombreuses graines. */
function mapsFixture(): Json {
  return Array.from({ length: 40 }, (_, i) => {
    const seed = 1 + i * 7919;
    const r = createRng(seed);
    const map = generateMap(r);
    return { seed, nodes: map.nodes.map((n) => [n.id, n.row, n.col, n.type, n.next]), end: r.s };
  });
}

/** Ce que voit le joueur en combat : dégâts annoncés et seuil de Fusion. */
function combatView(run: RunState): Json {
  const c = run.combat as CombatState | null;
  if (!c) return null;
  return {
    intents: c.enemies.map((e) => (e.dead ? null : intentDamage(run, e))),
    thr: fusionThreshold(run),
  };
}

interface Step {
  a: Action;
  /** Empreinte de l'état après l'action. */
  h: string;
  /** Empreinte des événements émis. */
  e?: string;
  /** L'action est refusée (IllegalAction) et l'état ne change pas. */
  x?: true;
  /** Empreinte des actions légales et de la vue de combat après l'action. */
  l: string;
}

/** Une action refusée, tirée au hasard parmi des actions plausibles mais illégales. */
function illegalCandidate(run: RunState, r: ReturnType<typeof createRng>): Action | null {
  const all: Action[] = [
    { t: "node", id: int(r, -1, 120) },
    { t: "play", uid: int(r, 0, 400) },
    { t: "endTurn" },
    { t: "takeGold" },
    { t: "takeCard", index: int(r, 0, 4) },
    { t: "skipCards" },
    { t: "takeRelic", index: int(r, 0, 3) },
    { t: "leave" },
    { t: "restHeal" },
    { t: "restUpgrade", uid: int(r, 0, 400) },
    { t: "buyCard", index: int(r, 0, 6) },
    { t: "buyRelic", index: int(r, 0, 3) },
    { t: "removeCard", uid: int(r, 0, 400) },
    { t: "eventChoice", index: int(r, 0, 4) },
    { t: "nextAct" },
  ];
  for (let k = 0; k < 6; k++) {
    const a = pick(r, all);
    const probe = clone(run);
    try {
      dispatch(probe, a);
    } catch {
      return a;
    }
  }
  return null;
}

function view(run: RunState): string {
  return fp({ legal: legalActions(run), combat: combatView(run), over: isOver(run), score: score(run) });
}

/** Joue `run` jusqu'au bout (ou `maxSteps`) avec la politique donnée, en notant chaque pas. */
function record(run: RunState, choose: (run: RunState) => Action, chooser: ReturnType<typeof createRng>, maxSteps: number, until?: (run: RunState) => boolean): Step[] {
  const steps: Step[] = [];
  while (!isOver(run) && steps.length < maxSteps && !(until?.(run) ?? false)) {
    if (next(chooser) < 0.06) {
      const bad = illegalCandidate(run, chooser);
      if (bad) {
        try {
          dispatch(run, bad);
          throw new Error("action censée être illégale");
        } catch (err) {
          if (!(err instanceof Error) || err.message === "action censée être illégale") throw err;
        }
        steps.push({ a: bad, x: true, h: fp(run), l: view(run) });
      }
    }
    const a = choose(run);
    const ev: GameEvent[] = dispatch(run, a);
    steps.push({ a, h: fp(run), e: fp(ev), l: view(run) });
  }
  return steps;
}

/** Politique au hasard, un peu orientée (sinon les combats ne finissent jamais). */
function randomPolicy(chooser: ReturnType<typeof createRng>): (run: RunState) => Action {
  return (run) => {
    const legal = legalActions(run);
    if (run.screen === "combat") {
      const plays = legal.filter((a) => a.t === "play");
      if (plays.length && next(chooser) < 0.8) return pick(chooser, plays);
      return { t: "endTurn" };
    }
    const useful = legal.filter((a) => a.t !== "leave" && a.t !== "skipCards");
    if (useful.length && next(chooser) < 0.75) return pick(chooser, useful);
    return pick(chooser, legal);
  };
}

/** Voyages entiers : le bot « fort » (jusqu'à l'acte 3) et des joueurs au hasard. */
function runsFixture(): Json {
  const runs: Json[] = [];
  for (let i = 0; i < 6; i++) {
    const seed = 1000 + i * 7919;
    setBotLevel("fort");
    const run = newRun(seed);
    const start = clone(run);
    const steps = record(run, botChoose, createRng(seed ^ 0x5bd1e995), 3000);
    runs.push({ seed, policy: "bot", start: fp(start), steps, final: run });
  }
  for (let i = 0; i < 18; i++) {
    const seed = 50 + i * 104729;
    const chooser = createRng(seed ^ 0x9e3779b9);
    const run = newRun(seed);
    const start = clone(run);
    const steps = record(run, randomPolicy(chooser), chooser, 1500);
    runs.push({ seed, policy: "hasard", start: fp(start), steps, final: run });
  }
  return runs;
}

/**
 * Combats sur mesure : deck, talismans et ennemis imposés, pour que chaque carte (normale et
 * améliorée), chaque talisman et chaque rencontre soient joués au moins une fois.
 */
function combatsFixture(): Json {
  const groups: { kind: CombatState["kind"]; ids: string[]; act: 1 | 2 | 3 }[] = [];
  for (const act of [1, 2, 3] as const) {
    const enc = ENCOUNTERS[act];
    for (const g of [...enc.easy, ...enc.normal]) groups.push({ kind: "normal", ids: g, act });
    for (const g of enc.elite) groups.push({ kind: "elite", ids: g, act });
    groups.push({ kind: "boss", ids: enc.boss, act });
  }
  const playable = CARDS.filter((c) => c.rarity !== "fardeau");
  const relicIds = RELICS.map((r) => r.id);
  const out: Json[] = [];
  const n = Math.max(groups.length, Math.ceil((playable.length * 2) / 6), relicIds.length) + 6;
  for (let i = 0; i < n; i++) {
    const seed = 9000 + i * 31;
    const chooser = createRng(seed ^ 0x2545f491);
    const run = newRun(seed);
    const g = groups[i % groups.length]!;
    run.act = g.act;
    run.map = { nodes: [{ id: 0, row: 0, col: 3, type: g.kind === "boss" ? "boss" : g.kind === "elite" ? "elite" : "combat", next: [] }], rows: 15, cols: 7 };
    run.pos = 0;
    run.visited = [0];
    const deck: string[] = [];
    for (let k = 0; k < 6; k++) deck.push(playable[(i * 6 + k) % playable.length]!.id);
    deck.push("etincelle", "garde_ecume", "facette", "fouet_ronce", "garde_ecume", "etincelle");
    if (i % 5 === 4) deck.push("felure");
    run.deck = deck.map((id, k) => mkCard(run, id, (i + k) % 3 === 0));
    run.relics = [relicIds[i % relicIds.length]!, relicIds[(i * 7 + 3) % relicIds.length]!];
    if (i % 4 === 0) run.relics.push(relicIds[(i * 3 + 5) % relicIds.length]!);
    run.relics = [...new Set(run.relics)];
    if (i % 6 === 5) run.hp = 9;
    const ev = startCombat(run, g.kind, g.ids);
    const start = clone(run);
    const steps = record(run, randomPolicy(chooser), chooser, 400, (r) => r.screen !== "combat");
    out.push({ seed, start, startEvents: fp(ev), steps, final: fp(run) });
  }
  return out;
}

/** Sauvegarde : enveloppe octet pour octet, migrations, et refus des données abîmées. */
function saveFixture(): Json {
  const now = 1764500000000;
  const mid = newRun(77);
  setBotLevel("fort");
  for (let k = 0; k < 40 && !isOver(mid); k++) dispatch(mid, botChoose(mid));
  const full: SaveData = {
    run: mid,
    profile: { runs: 12, wins: 3, bestScore: 1875, bestAct: 3, totalFusions: 41, seenCards: ["etincelle", "vague", "eclipse"] },
    settings: { music: 1, sfx: 0.35, fastMode: true, reducedMotion: false },
  };
  const silent: SaveData = { ...defaultSave(), settings: { music: 0, sfx: 0, fastMode: false, reducedMotion: true } };
  const written = [defaultSave(), full, silent].map((d) => ({ data: d, raw: serializeSave(d, now) }));

  const env = (v: unknown, data: string, sum = checksum(data)) => JSON.stringify({ v, savedAt: now, sum, data });
  const body = (d: unknown) => JSON.stringify(d);
  const v1 = clone(full) as unknown as Record<string, unknown>;
  delete (v1.settings as Record<string, unknown>).reducedMotion;
  delete ((v1.run as Record<string, unknown>).flags as Record<string, unknown>).seenEvents;
  const badCard = clone(full);
  badCard.run!.deck[0]!.id = "carte_inconnue";
  const noCombat = clone(full);
  noCombat.run!.screen = "combat";
  noCombat.run!.combat = null;
  const badRelic = clone(full);
  badRelic.run!.relics.push("relique_inconnue");
  const badPos = clone(full);
  badPos.run!.pos = 999;
  const badAct = clone(full) as unknown as { run: { act: number } };
  badAct.run.act = 4;
  const badSettings = clone(full) as unknown as { settings: { music: unknown } };
  badSettings.settings.music = "fort";

  const cases: { name: string; raw: string | null }[] = [
    { name: "vide", raw: null },
    { name: "texte", raw: "pas du json" },
    { name: "tableau", raw: "[1,2,3]" },
    { name: "valide", raw: serializeSave(full, now) },
    { name: "somme fausse", raw: env(2, body(full), "deadbeef") },
    { name: "version future", raw: env(3, body(full)) },
    { name: "version nulle", raw: env(0, body(full)) },
    { name: "version texte", raw: env("2", body(full)) },
    { name: "version décimale", raw: env(1.5, body(full)) },
    { name: "données non texte", raw: JSON.stringify({ v: 2, savedAt: now, sum: "0", data: { a: 1 } }) },
    { name: "données tableau", raw: env(2, "[]") },
    { name: "migration v1", raw: env(1, body(v1)) },
    { name: "carte inconnue", raw: env(2, body(badCard)) },
    { name: "combat absent", raw: env(2, body(noCombat)) },
    { name: "talisman inconnu", raw: env(2, body(badRelic)) },
    { name: "position hors carte", raw: env(2, body(badPos)) },
    { name: "acte 4", raw: env(2, body(badAct)) },
    { name: "réglage texte", raw: env(2, body(badSettings)) },
    { name: "sans voyage", raw: env(2, body({ ...full, run: null })) },
  ];
  const decoded = cases.map((c) => {
    const d = deserialize(c.raw);
    return { name: c.name, raw: c.raw, ok: d !== null, data: d };
  });
  return { now, written, decoded };
}

export function buildFixtures(): Record<string, Json> {
  return {
    hasard: rngFixture(),
    cartes: cardsFixture(),
    donnees: dataFixture(),
    plans: mapsFixture(),
    voyages: runsFixture(),
    combats: combatsFixture(),
    sauvegarde: saveFixture(),
  };
}

/** Sérialisation stable des fixtures (une ligne par fichier, déterministe). */
export function serialize(data: Json): string {
  return `${JSON.stringify(data)}\n`;
}
