/**
 * Manette, logique pure (sans DOM) : traduit l'état des boutons et du stick
 * en commandes de menu, et choisit la cible suivante à l'écran.
 *
 * Disposition standard (API Gamepad, « standard mapping ») :
 * A = 0 valider, B = 1 retour, X = 2 fin du tour, Start = 9 menu,
 * croix = 12 à 15, stick gauche = axes 0 et 1.
 */

export type Direction = "haut" | "bas" | "gauche" | "droite";
export type Commande = { t: "aller"; dir: Direction } | { t: "valider" } | { t: "retour" } | { t: "finTour" } | { t: "menu" };

/** Ce que l'on lit d'une manette (sous-ensemble de l'objet Gamepad du navigateur). */
export interface PadLu {
  readonly buttons: readonly { readonly pressed: boolean }[];
  readonly axes: readonly number[];
}

export const SEUIL_STICK = 0.5;
/** Une direction maintenue se répète après ce délai, puis à ce rythme (ms). */
export const DELAI_REPETITION = 400;
export const RYTHME_REPETITION = 140;

const BOUTONS: readonly [number, Commande][] = [
  [0, { t: "valider" }],
  [1, { t: "retour" }],
  [2, { t: "finTour" }],
  [9, { t: "menu" }],
];
const CROIX: readonly [number, Direction][] = [[12, "haut"], [13, "bas"], [14, "gauche"], [15, "droite"]];

/** Mémoire d'une manette entre deux lectures (une seule allocation, réutilisée). */
export class EtatManette {
  /** Boutons tenus à la lecture précédente. */
  readonly tenus = new Set<number>();
  dir: Direction | null = null;
  /** Instant de la prochaine répétition de la direction tenue. */
  prochaine = 0;
  /** Tant que vrai, les boutons déjà enfoncés sont ignorés jusqu'à leur relâchement. */
  absorber = true;
}

function directionTenue(pad: PadLu): Direction | null {
  for (const [i, d] of CROIX) if (pad.buttons[i]?.pressed) return d;
  const x = pad.axes[0] ?? 0;
  const y = pad.axes[1] ?? 0;
  if (Math.max(Math.abs(x), Math.abs(y)) < SEUIL_STICK) return null;
  if (Math.abs(x) > Math.abs(y)) return x > 0 ? "droite" : "gauche";
  return y > 0 ? "bas" : "haut";
}

/**
 * Lit une manette et renvoie les commandes nouvelles : un bouton agit à l'appui
 * (pas en continu), une direction tenue se répète. À la première lecture, tout
 * ce qui est déjà enfoncé est ignoré jusqu'au relâchement.
 */
export function lireManette(etat: EtatManette, pad: PadLu, maintenant: number, out: Commande[] = []): Commande[] {
  out.length = 0;
  const premier = etat.absorber;
  etat.absorber = false;
  if (premier) etat.dir = null;
  for (const [i, cmd] of BOUTONS) {
    const appui = !!pad.buttons[i]?.pressed;
    if (appui && !etat.tenus.has(i) && !premier) out.push(cmd);
    if (appui) etat.tenus.add(i);
    else etat.tenus.delete(i);
  }
  const dir = directionTenue(pad);
  if (dir === null) {
    etat.dir = null;
  } else if (dir !== etat.dir) {
    etat.dir = dir;
    // déjà tenue au branchement : ignorée jusqu'au relâchement
    etat.prochaine = premier ? Infinity : maintenant + DELAI_REPETITION;
    if (!premier) out.push({ t: "aller", dir });
  } else if (maintenant >= etat.prochaine) {
    etat.prochaine = maintenant + RYTHME_REPETITION;
    out.push({ t: "aller", dir });
  }
  return out;
}

export interface Boite {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/**
 * Navigation spatiale : parmi les cibles, la plus proche dans la direction donnée
 * (le décalage de côté compte double). Renvoie l'indice, ou -1 s'il n'y en a pas.
 * Exemple : depuis la croix d'une fenêtre, « bas » va au curseur placé dessous,
 * même s'il est plus large et décalé, plutôt qu'à une case alignée plus loin.
 */
export function voisine(depuis: Boite, cibles: readonly Boite[], dir: Direction): number {
  const cx = depuis.x + depuis.w / 2;
  const cy = depuis.y + depuis.h / 2;
  let meilleur = -1;
  let score = Infinity;
  cibles.forEach((b, i) => {
    const dx = b.x + b.w / 2 - cx;
    const dy = b.y + b.h / 2 - cy;
    const avance = dir === "droite" ? dx : dir === "gauche" ? -dx : dir === "bas" ? dy : -dy;
    // décalage de côté : écart entre les bords (nul si les deux se chevauchent sur cet axe)
    const cote = dir === "droite" || dir === "gauche" ? ecart(depuis.y, depuis.h, b.y, b.h) : ecart(depuis.x, depuis.w, b.x, b.w);
    if (avance <= 1) return;
    const s = avance + 2 * cote;
    if (s < score) {
      score = s;
      meilleur = i;
    }
  });
  return meilleur;
}

function ecart(a: number, la: number, b: number, lb: number): number {
  return Math.max(0, b - (a + la), a - (b + lb));
}
