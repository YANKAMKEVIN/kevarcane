import { STRONG, type SearchOptions } from "./search";

/**
 * Niveaux du bot, pour situer la difficulté ressentie par différents joueurs.
 * Seul le combat change : chemin, récompenses, feu et marchand suivent
 * toujours `strategy.ts`. Les chiffres de chaque niveau sont dans
 * docs/EQUILIBRAGE.md (`npm run niveaux`).
 */
export const BOT_LEVELS = {
  /** Calcule toutes les suites de cartes du tour et anticipe le tour ennemi. */
  fort: STRONG,
  /** Envisage des suites de deux cartes au plus, avec une attention limitée. */
  applique: { budget: 40, depth: 2, lookahead: true },
  /** Joue carte par carte la meilleure sur le moment, en regardant les intentions ennemies. */
  intuitif: { budget: 12, depth: 1, lookahead: true },
  /** Joue carte par carte sans regarder les intentions ennemies (ne pare presque jamais). */
  distrait: { budget: 12, depth: 1, lookahead: false },
} satisfies Record<string, SearchOptions>;

export type BotLevel = keyof typeof BOT_LEVELS;
export const LEVEL_NAMES = Object.keys(BOT_LEVELS) as BotLevel[];
