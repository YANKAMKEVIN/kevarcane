import { CARDS } from "../data/cards";
import { ENEMIES } from "../data/enemies";
import { EVENTS } from "../data/events";
import { RELICS } from "../data/relics";
import type { SaveData } from "./save";

/**
 * Validation structurelle d'une sauvegarde déjà migrée. Une donnée qui
 * passe ici peut être rendue au jeu sans risque de plantage : identifiants
 * de cartes / talismans / ennemis connus, écran cohérent avec son état.
 */

type Obj = Record<string, unknown>;

const CARD_IDS = new Set(CARDS.map((c) => c.id));
const RELIC_IDS = new Set(RELICS.map((r) => r.id));
const ENEMY_MOVES = new Map(ENEMIES.map((e) => [e.id, new Set(e.moves.map((m) => m.id))]));
const EVENT_IDS = new Set(EVENTS.map((e) => e.id));
const SCREENS = new Set(["map", "combat", "reward", "shop", "feu", "evenement", "tresor", "acte", "victoire", "defaite"]);

export function isObj(x: unknown): x is Obj {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}

const num = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);

function isCard(x: unknown): boolean {
  return isObj(x) && num(x.uid) && typeof x.id === "string" && CARD_IDS.has(x.id) && typeof x.up === "boolean";
}

const cards = (x: unknown): boolean => Array.isArray(x) && x.every(isCard);

const STATUS_KEYS = ["burn", "frost", "fragile", "strength", "thorns"];
const statuses = (x: unknown): boolean => isObj(x) && STATUS_KEYS.every((k) => num(x[k]));

function isEnemy(x: unknown): boolean {
  if (!isObj(x) || !num(x.uid) || typeof x.id !== "string" || !num(x.hp) || !num(x.maxHp) || !num(x.block) || !num(x.turn)) return false;
  const moves = ENEMY_MOVES.get(x.id);
  return !!moves && typeof x.moveId === "string" && moves.has(x.moveId) && statuses(x.st) && typeof x.dead === "boolean" && (x.phase === 1 || x.phase === 2);
}

function validCombat(c: unknown): boolean {
  if (!isObj(c) || !isObj(c.player) || !Array.isArray(c.enemies) || !c.enemies.every(isEnemy)) return false;
  const p = c.player;
  return (
    num(p.hp) && num(p.maxHp) && num(p.energy) && num(p.maxEnergy) && num(p.block) && statuses(p.st) && isObj(p.powers) &&
    cards(c.draw) && cards(c.hand) && cards(c.discard) && cards(c.exhausted) &&
    isObj(c.chain) && num(c.chain.n) && num(c.turn) && num(c.nextEnemyUid) && Array.isArray(c.prismsThisTurn) &&
    ["normal", "elite", "boss"].includes(String(c.kind))
  );
}

const NODE_TYPES = new Set(["combat", "elite", "feu", "marchand", "evenement", "tresor", "boss"]);

function validMap(m: unknown, pos: unknown): boolean {
  if (!isObj(m) || !Array.isArray(m.nodes) || m.nodes.length === 0) return false;
  const ok = m.nodes.every((n: unknown) => isObj(n) && num(n.id) && num(n.row) && num(n.col) && NODE_TYPES.has(String(n.type)) && Array.isArray(n.next));
  if (!ok) return false;
  const ids = new Set(m.nodes.map((n: Obj) => n.id));
  if (!m.nodes.every((n: Obj) => (n.next as unknown[]).every((id) => ids.has(id)))) return false;
  return pos === null || ids.has(pos);
}

/** Chaque écran exige l'état qui le fait vivre. */
function screenState(r: Obj): boolean {
  switch (r.screen) {
    case "combat":
      return validCombat(r.combat);
    case "reward":
      return isObj(r.reward) && num(r.reward.gold) && (r.reward.cards === null || cards(r.reward.cards));
    case "shop":
      return isObj(r.shop) && Array.isArray(r.shop.cards) && Array.isArray(r.shop.relics) && r.shop.relics.every((x: unknown) => isObj(x) && RELIC_IDS.has(String(x.id)));
    case "evenement":
      return isObj(r.event) && EVENT_IDS.has(String(r.event.id));
    case "tresor":
      return isObj(r.treasure) && typeof r.treasure.relic === "string";
    default:
      return true;
  }
}

function validRun(r: unknown): boolean {
  if (!isObj(r)) return false;
  return (
    num(r.seed) &&
    num(r.hp) &&
    num(r.maxHp) &&
    num(r.gold) &&
    num(r.nextUid) &&
    (r.act === 1 || r.act === 2 || r.act === 3) &&
    cards(r.deck) &&
    Array.isArray(r.relics) &&
    r.relics.every((id) => typeof id === "string" && RELIC_IDS.has(id)) &&
    validMap(r.map, r.pos) &&
    Array.isArray(r.visited) &&
    isObj(r.rng) &&
    num(r.rng.s) &&
    typeof r.screen === "string" &&
    SCREENS.has(r.screen) &&
    isObj(r.flags) &&
    isObj(r.stats) &&
    screenState(r)
  );
}

export function validate(d: unknown): d is SaveData {
  if (!isObj(d) || !isObj(d.profile) || !isObj(d.settings)) return false;
  const p = d.profile;
  if (!num(p.runs) || !num(p.bestScore) || !Array.isArray(p.seenCards)) return false;
  if (p.tutorialDone !== undefined && typeof p.tutorialDone !== "boolean") return false;
  const s = d.settings;
  if (!num(s.music) || !num(s.sfx)) return false;
  return d.run === null || validRun(d.run);
}
