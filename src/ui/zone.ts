/** Marges que l'écran réserve (encoche, îlot, coins arrondis, barre d'accueil), en pixels CSS. */
export interface Marges {
  haut: number;
  droite: number;
  bas: number;
  gauche: number;
}

/** Zone sûre : taille et centre de la fenêtre moins les marges ; jamais moins d'un pixel (rotation en cours). */
export function zoneSure(largeur: number, hauteur: number, m: Marges): { largeur: number; hauteur: number; cx: number; cy: number } {
  const l = Math.max(1, largeur - m.gauche - m.droite);
  const h = Math.max(1, hauteur - m.haut - m.bas);
  return { largeur: l, hauteur: h, cx: m.gauche + l / 2, cy: m.haut + h / 2 };
}

/** Marges lues sur `el`, qui porte env(safe-area-inset-*) en padding (.zone-sure). */
export function margesDe(el: HTMLElement): Marges {
  const s = getComputedStyle(el);
  const px = (v: string) => Number.parseFloat(v) || 0;
  return { haut: px(s.paddingTop), droite: px(s.paddingRight), bas: px(s.paddingBottom), gauche: px(s.paddingLeft) };
}
