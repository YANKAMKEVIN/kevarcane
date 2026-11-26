import type { RngState } from "./rng";

export type Prism = "braise" | "maree" | "seve" | "eclat";
export const PRISMS: readonly Prism[] = ["braise", "maree", "seve", "eclat"];
export type CardType = "attaque" | "sort" | "pouvoir" | "fardeau";
export type Rarity = "base" | "commune" | "rare" | "legendaire" | "fardeau";

export type PowerId = "fournaise" | "abysses" | "croissance" | "cristallisation" | "aube";

/** Effets d'une carte du joueur. `perChain` ajoute n × Résonance courante. */
export type Effect =
  | { k: "dmg"; n: number; perChain?: number; hits?: number; all?: boolean }
  | { k: "block"; n: number; perChain?: number }
  | { k: "draw"; n: number }
  | { k: "energy"; n: number }
  | { k: "burn"; n: number; all?: boolean }
  | { k: "frost"; n: number; all?: boolean }
  | { k: "fragile"; n: number; all?: boolean }
  | { k: "heal"; n: number }
  | { k: "strength"; n: number }
  | { k: "thorns"; n: number }
  | { k: "chain"; n: number }
  | { k: "echo" }
  | { k: "detonate"; mult: number }
  | { k: "rainbow"; n: number }
  | { k: "ifChain"; min: number; then: Effect[] }
  | { k: "power"; id: PowerId; n: number };

export interface CardDef {
  id: string;
  name: string;
  prism: Prism | null;
  type: CardType;
  cost: number;
  rarity: Rarity;
  effects: Effect[];
  /** Version améliorée (+). */
  up: { cost?: number; effects?: Effect[]; exhaust?: boolean };
  /** Consumée : retirée du combat une fois jouée. */
  exhaust?: boolean;
  /** Fardeau injouable. */
  unplayable?: boolean;
  art: string;
}

export interface CardInst {
  uid: number;
  id: string;
  up: boolean;
}

export interface Statuses {
  burn: number;
  frost: number;
  fragile: number;
  strength: number;
  thorns: number;
}

export type Intent = "attaque" | "defense" | "buff" | "malus" | "attaque_malus" | "invocation" | "inconnu";

export type EnemyEffect =
  | { k: "atk"; n: number; hits?: number }
  | { k: "block"; n: number }
  | { k: "blockAll"; n: number }
  | { k: "str"; n: number }
  | { k: "heal"; n: number }
  | { k: "burn"; n: number }
  | { k: "frost"; n: number }
  | { k: "fragile"; n: number }
  | { k: "addCard"; id: string; n: number }
  | { k: "summon"; id: string }
  | { k: "thorns"; n: number };

export interface EnemyMove {
  id: string;
  name: string;
  intent: Intent;
  effects: EnemyEffect[];
}

export type EnemyAi =
  | { type: "cycle"; order: string[] }
  | { type: "random"; weights: [string, number][]; noRepeat?: boolean };

export interface EnemyDef {
  id: string;
  name: string;
  tier: "normal" | "elite" | "boss";
  act: 1 | 2 | 3;
  hp: [number, number];
  moves: EnemyMove[];
  ai: EnemyAi;
  /** Phase 2 sous un seuil de PV (fraction). */
  phase2?: { below: number; ai: EnemyAi; line: string };
  /** Premier coup imposé. */
  opener?: string;
  art: string;
  lore: string;
}

export interface EnemyState {
  uid: number;
  id: string;
  hp: number;
  maxHp: number;
  block: number;
  st: Statuses;
  moveId: string;
  lastMove: string | null;
  turn: number;
  phase: 1 | 2;
  dead: boolean;
}

export interface PlayerCombat {
  hp: number;
  maxHp: number;
  block: number;
  energy: number;
  maxEnergy: number;
  st: Statuses;
  powers: Partial<Record<PowerId, number>>;
}

export type FusionId = "vapeur" | "incendie" | "floraison";

export interface CombatState {
  kind: "normal" | "elite" | "boss";
  enemies: EnemyState[];
  player: PlayerCombat;
  draw: CardInst[];
  hand: CardInst[];
  discard: CardInst[];
  exhausted: CardInst[];
  turn: number;
  chain: { prism: Prism | null; n: number };
  prismsThisTurn: Prism[];
  fusionsThisCombat: number;
  echo: boolean;
  attacksThisTurn: number;
  nextEnemyUid: number;
  outcome: "win" | "lose" | null;
}

/** Événements émis par le moteur, consommés par l'interface pour animer. */
export type GameEvent =
  | { e: "play"; uid: number; cardId: string; prism: Prism | null }
  | { e: "damage"; target: "player" | number; amount: number; blocked: number }
  | { e: "block"; target: "player" | number; amount: number }
  | { e: "heal"; target: "player" | number; amount: number }
  | { e: "status"; target: "player" | number; status: keyof Statuses; amount: number }
  | { e: "chain"; prism: Prism | null; n: number }
  | { e: "fusion"; id: FusionId; power: number }
  | { e: "death"; target: number }
  | { e: "enemyMove"; uid: number; moveId: string }
  | { e: "draw"; n: number }
  | { e: "shuffle" }
  | { e: "power"; id: PowerId; n: number }
  | { e: "turn"; who: "player" | "enemy"; turn: number }
  | { e: "summon"; uid: number }
  | { e: "relic"; id: string }
  | { e: "revive" }
  | { e: "phase2"; uid: number; line: string }
  | { e: "outcome"; result: "win" | "lose" };

export type NodeType = "combat" | "elite" | "feu" | "marchand" | "evenement" | "tresor" | "boss";

export interface MapNode {
  id: number;
  row: number;
  col: number;
  type: NodeType;
  next: number[];
}

export interface MapState {
  nodes: MapNode[];
  rows: number;
  cols: number;
}

export interface RelicDef {
  id: string;
  name: string;
  text: string;
  rarity: "depart" | "commune" | "rare" | "boss";
  art: string;
}

export interface ShopState {
  cards: { card: CardInst; price: number; sold: boolean }[];
  relics: { id: string; price: number; sold: boolean }[];
  removePrice: number;
  removeUsed: boolean;
}

export interface RewardState {
  gold: number;
  goldTaken: boolean;
  cards: CardInst[] | null;
  relic: string | null;
  relicChoices: string[] | null;
}

export type RunEffect =
  | { k: "gold"; n: number }
  | { k: "hp"; n: number }
  | { k: "maxHp"; n: number }
  | { k: "card"; id: string }
  | { k: "randomCard"; rarity: Rarity }
  | { k: "curse"; id: string }
  | { k: "upgradeRandom"; n: number }
  | { k: "removeBase"; n: number }
  | { k: "relic" }
  | { k: "fight"; kind: "normal" | "elite" };

export interface EventChoice {
  label: string;
  detail: string;
  effects: RunEffect[];
  /** Condition de disponibilité. */
  needGold?: number;
}

export interface EventDef {
  id: string;
  title: string;
  text: string;
  choices: EventChoice[];
  art: string;
}

export type Screen =
  | "map"
  | "combat"
  | "reward"
  | "shop"
  | "feu"
  | "evenement"
  | "tresor"
  | "acte"
  | "victoire"
  | "defaite";

export interface RunStats {
  floors: number;
  kills: number;
  fusions: number;
  maxChain: number;
  damageDealt: number;
  goldEarned: number;
  turns: number;
}

export interface RunState {
  seed: number;
  rng: RngState;
  act: 1 | 2 | 3;
  map: MapState;
  pos: number | null;
  visited: number[];
  hp: number;
  maxHp: number;
  gold: number;
  deck: CardInst[];
  relics: string[];
  screen: Screen;
  combat: CombatState | null;
  reward: RewardState | null;
  shop: ShopState | null;
  event: { id: string; resolved: string | null } | null;
  treasure: { relic: string; taken: boolean } | null;
  nextUid: number;
  flags: { plumeUsed: boolean; seenEvents: string[] };
  stats: RunStats;
}

export type Action =
  | { t: "node"; id: number }
  | { t: "play"; uid: number; target?: number }
  | { t: "endTurn" }
  | { t: "takeGold" }
  | { t: "takeCard"; index: number }
  | { t: "skipCards" }
  | { t: "takeRelic"; index?: number }
  | { t: "leave" }
  | { t: "restHeal" }
  | { t: "restUpgrade"; uid: number }
  | { t: "buyCard"; index: number }
  | { t: "buyRelic"; index: number }
  | { t: "removeCard"; uid: number }
  | { t: "eventChoice"; index: number }
  | { t: "nextAct" };
