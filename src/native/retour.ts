/**
 * Bouton retour d'Android, sans dépendance au navigateur (testé tel quel). Il ferme la fenêtre
 * ouverte (comme Échap ou sa croix) ; en plein voyage il ouvre le menu (réglages, écran titre)
 * au lieu de fermer l'appli ; il ne quitte l'appli que depuis l'écran titre.
 */
export type ActionRetour = "quitter" | "fermer" | "menu" | "rien";

export interface EtatRetour {
  /** Écran titre affiché. */
  titre: boolean;
  /** Une fenêtre (menu, deck, relique, règles…) est ouverte. */
  fenetre: boolean;
  /** Une animation de combat est en cours (le jeu ignore alors les actions). */
  occupe: boolean;
}

export function actionRetour(e: EtatRetour): ActionRetour {
  if (e.fenetre) return "fermer";
  if (e.titre) return "quitter";
  return e.occupe ? "rien" : "menu";
}
