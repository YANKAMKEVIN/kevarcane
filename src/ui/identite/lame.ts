import { h, type Attrs } from "../dom";
import { vitrailArcane, type Motif } from "./vitrail";

/**
 * Les boutons du jeu sont des lames de tarot : un carton ivoire, un numéro romain dans une
 * pièce de verre, le nom de la lame. Le numéro est décoratif (aria-hidden) et placé après le
 * nom dans le document : le texte du bouton commence toujours par son nom.
 */
const numero = (arcane: string | HTMLElement) => h("span", { class: "lame-num", "aria-hidden": "true" }, arcane);

/** Lame couchée : le bouton courant (numéro à gauche, nom à droite). */
export function lame(arcane: string | HTMLElement, nom: string | (HTMLElement | string)[], attrs: Attrs = {}): HTMLButtonElement {
  const { class: classe, ...reste } = attrs;
  return h("button", { class: `btn lame${classe ? ` ${String(classe)}` : ""}`, ...reste },
    h("span", { class: "lame-nom" }, ...(Array.isArray(nom) ? nom : [nom])), numero(arcane));
}

export interface LameDebout {
  arcane: string;
  nom: string;
  /** Petite ligne sous le nom (état du voyage, effet). */
  sous?: string;
  motif: Motif;
  attrs?: Attrs;
}

/** Lame debout : une vraie carte, face (numéro, vitrail, nom) et dos, qui peut se retourner. */
export function lameDebout({ arcane, nom, sous, motif, attrs = {} }: LameDebout): HTMLButtonElement {
  const { class: classe, ...reste } = attrs;
  const vitrail = h("span", { class: "lame-vitrail", "aria-hidden": "true" });
  vitrail.innerHTML = vitrailArcane(motif);
  return h("button", { class: `lame-debout${classe ? ` ${String(classe)}` : ""}`, "aria-label": sous ? `${nom}. ${sous}` : nom, ...reste },
    h("span", { class: "lame-corps" },
      h("span", { class: "lame-face" }, h("span", { class: "lame-nom" }, nom), sous ? h("span", { class: "lame-sous" }, sous) : null, numero(arcane), vitrail),
      h("span", { class: "lame-dos", "aria-hidden": "true" })));
}

/** Vrai si le mouvement est réduit (réglage du jeu ou du système). */
export function mouvementReduit(): boolean {
  return document.documentElement.classList.contains("reduced") || !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/** Durée du retournement d'une lame, en millisecondes de base (multipliée par l'échelle des animations). */
export const DUREE_RETOURNEMENT = 260;

/**
 * Retourne la lame sur son dos, puis lance l'action. Immédiat si le mouvement est réduit ou
 * si les animations sont coupées ; un second appui pendant le retournement est ignoré.
 */
export function retournerPuis(carte: HTMLElement, echelle: number, action: () => void): void {
  const duree = mouvementReduit() ? 0 : DUREE_RETOURNEMENT * echelle;
  if (duree <= 0) return action();
  if (carte.classList.contains("retournee")) return;
  carte.classList.add("retournee");
  window.setTimeout(() => {
    carte.classList.remove("retournee");
    action();
  }, duree);
}
