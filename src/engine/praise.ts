import type { RunState } from "./types";

/**
 * Mots de fin de combat et de fin de voyage, sans DOM : des titres qui changent d'une victoire à
 * l'autre, une phrase qui nomme ce que la joueuse a fait (ou ce qui l'a fait tomber), puis ce qui
 * l'attend au prochain voyage, affiché en dernier.
 */
export const WIN_TITLES = [
  "Victoire !",
  "Les Prismes chantent",
  "Coup d'éclat",
  "La lanterne brille",
  "Belle résonance",
  "Ombre dissipée",
  "Lumière gagnée",
  "Le vitrail tient bon",
] as const;

export const RUN_WIN_TITLE = "Le Phare-Monde brille à nouveau";
export const RUN_LOSE_TITLE = "La lanterne s'est éteinte";

/** Titre d'une victoire en combat : il change à chaque étape du voyage. */
export function winTitle(run: Pick<RunState, "seed" | "stats">): string {
  // mélange de Knuth : deux étapes voisines ne tombent presque jamais sur le même titre
  const k = Math.imul(((run.seed >>> 0) + run.stats.floors * 31 + run.stats.kills) >>> 0, 2654435761) >>> 0;
  return WIN_TITLES[(k >>> 13) % WIN_TITLES.length]!;
}

const pl = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

/** Ce qui a fait tomber la joueuse, ou ce qu'elle a accompli. */
export function performanceLine(run: RunState, ctx: { actName: string; foes?: string[]; abandoned?: boolean }): string {
  const s = run.stats;
  if (run.screen === "victoire") {
    return `Trois contrées en ${pl(s.floors, "étape", "étapes")} : ${pl(s.kills, "ennemi vaincu", "ennemis vaincus")}, ${pl(s.fusions, "Fusion", "Fusions")}, Résonance ${s.maxChain} au plus fort.`;
  }
  if (ctx.abandoned) return s.floors > 0 ? `Voyage abandonné à l'étape ${s.floors}, dans ${ctx.actName}.` : `Voyage abandonné avant la première étape, dans ${ctx.actName}.`;
  const foes = ctx.foes?.length ? ctx.foes : null;
  const who = foes ? `face à ${foes.length > 1 ? `${foes.slice(0, -1).join(", ")} et ${foes[foes.length - 1]}` : foes[0]}` : "en plein combat";
  return `Tes PV sont tombés à zéro ${who}, à l'étape ${s.floors} de ${ctx.actName}.`;
}

/** La suite : un record à battre ou la contrée à atteindre. Toujours affichée en dernier. */
export function nextGoal(score: number, prev: { bestScore: number; bestAct: number }, act: number, win: boolean, nextActName?: string): string {
  if (prev.bestScore === 0 && score === 0) return "Ton premier record t'attend au prochain voyage.";
  if (prev.bestScore === 0) return `Premier record : ${score} points. À battre au prochain voyage.`;
  if (score > prev.bestScore) return `Nouveau record : ${score} points (l'ancien : ${prev.bestScore}).`;
  if (!win && act >= prev.bestAct && nextActName) return `Prochain cap : ${nextActName}. Record à battre : ${prev.bestScore} points.`;
  return `Encore ${prev.bestScore - score + 1} points pour battre ton record (${prev.bestScore}).`;
}
