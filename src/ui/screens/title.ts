import type { App } from "../app";
import { ACT_NAME } from "../app";
import { audio } from "../audio";
import { h } from "../dom";
import { openMenu } from "../hud";
import { lame, lameDebout, retournerPuis } from "../identite/lame";
import { vitrailImposte } from "../identite/vitrail";
import { VERSION } from "../../native/version";

/** Le verbe du jeu : on ne « joue » pas, on tire une lame. */
export const VERBE = "Tirer une lame";
export const VERBE_REPRENDRE = "Retourner la lame";

/**
 * Écran titre : un tirage de tarot posé sur la peinture. La lame majeure (sous le pouce, à 75 %
 * de la hauteur) lance ou reprend le voyage ; les lames mineures l'entourent. Chaque lame se
 * retourne quand on la choisit.
 */
export function renderTitle(app: App): HTMLElement {
  const p = app.save.profile;
  const run = app.run;
  const canContinue = !!run && run.screen !== "victoire" && run.screen !== "defaite";
  /** La lame se retourne, puis l'action part. */
  const go = (f: () => void) => (e: Event) => {
    audio.unlock();
    audio.play("card");
    retournerPuis(e.currentTarget as HTMLElement, app.animScale, f);
  };
  const newRun = go(() => {
    if (!canContinue) return app.newGame();
    const ok = h("div", { class: "confirm" },
      h("p", {}, "Un voyage est en cours. Le remplacer ?"),
      h("div", { class: "row" },
        lame("XIII", "Nouveau voyage", { class: "danger", onclick: () => app.newGame() }),
        lame("XII", "Annuler", { onclick: () => m.remove() })));
    const m = app.modal("Nouveau voyage", ok);
  });
  const majeure = canContinue
    ? lameDebout({ arcane: "VII", nom: VERBE_REPRENDRE, sous: `Acte ${run.act} · ${ACT_NAME[run.act] ?? ""}`, motif: "route",
      attrs: { class: "majeure", "data-test": "continue", onclick: go(() => app.continueGame()) } })
    : lameDebout({ arcane: "I", nom: VERBE, sous: p.runs === 0 ? "Premier voyage" : "Nouveau voyage", motif: "prisme",
      attrs: { class: "majeure", "data-test": "new-run", onclick: newRun } });
  const regles = lameDebout({ arcane: "II", nom: "Comment jouer", motif: "livre", attrs: { onclick: go(() => howTo(app)) } });
  const reglages = lameDebout({ arcane: "XIV", nom: "Réglages", motif: "balance", attrs: { onclick: go(() => openMenu(app)) } });
  const nouvelle = canContinue
    ? lameDebout({ arcane: "I", nom: VERBE, sous: "Nouveau voyage", motif: "prisme", attrs: { "data-test": "new-run", onclick: newRun } })
    : null;
  const imposte = h("div", { class: "imposte", "aria-hidden": "true" });
  imposte.innerHTML = vitrailImposte();
  return h(
    "section",
    { class: "screen title-screen" },
    imposte,
    // la lumière traverse le vitrail : trois rais colorés tombent sur la peinture
    h("div", { class: "rais", "aria-hidden": "true" }, h("i", { class: "rai r1" }), h("i", { class: "rai r2" }), h("i", { class: "rai r3" })),
    h("header", { class: "plaque-titre" },
      h("h1", { class: "titre-jeu" }, "Le Grimoire"),
      h("p", { class: "tagline" }, "Rallume le Phare-Monde. Fais résonner les Prismes."),
      h("p", { class: "title-stats" },
        h("span", {}, `Voyages : ${p.runs}`), h("span", {}, `Victoires : ${p.wins}`), h("span", {}, `Meilleur score : ${p.bestScore}`))),
    h("nav", { class: "tirage", "aria-label": "Tirage" },
      majeure,
      h("div", { class: "tirage-cote gauche" }, nouvelle ?? regles),
      h("div", { class: "tirage-cote droite" }, nouvelle ? regles : null, reglages)),
    h("div", { class: "version" }, `v${VERSION}`),
  );
}

export function howTo(app: App) {
  const sec = (t: string, ...ps: string[]) => h("div", { class: "howto-sec" }, h("h3", {}, t), ...ps.map((p) => h("p", {}, p)));
  app.modal("Comment jouer", h("div", { class: "howto" },
    sec("Le voyage", "Traverse trois contrées sur la carte. Chaque étape est un combat, un marchand, un feu de camp, un événement ou un trésor. Au sommet t'attend le gardien de la contrée."),
    sec("Les combats", "Tu as 3 énergies par tour. Joue tes cartes en les faisant glisser vers le haut (ou touche une carte puis sa cible). Les intentions au-dessus des ennemis annoncent leur prochain coup."),
    sec("La Résonance", "Enchaîne des cartes du même Prisme pour faire monter la Résonance. Beaucoup de cartes deviennent plus fortes avec elle. Les cartes Éclat (or) ajoutent de la Résonance sans briser la chaîne."),
    sec("Les Fusions", "Quand ta Résonance atteint 3, change de Prisme pour déclencher une Fusion :", "🔥+💧 Vapeur : dégâts à tous les ennemis.", "🔥+🌿 Incendie : Brûlure massive.", "💧+🌿 Floraison : soin et Bouclier."),
    sec("Au clavier", "Tab et Entrée partout. En combat : les chiffres 1 à 9 jouent la carte correspondante (avec plusieurs ennemis, Tab choisit la cible puis Entrée), E finit le tour, Échap annule ou ferme une fenêtre."),
    sec("Les statuts", "Brûlure : perd des PV au début de son tour. Givre : inflige 25 % de dégâts en moins. Fragilité : subit 50 % de dégâts en plus. Épines : renvoie des dégâts aux attaquants."),
  ));
}
