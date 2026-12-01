import type { App } from "../app";
import { artUrl } from "../assets";
import { audio } from "../audio";
import { h } from "../dom";
import { openMenu } from "../hud";
import { VERSION } from "../../native/version";

export function renderTitle(app: App): HTMLElement {
  const p = app.save.profile;
  const canContinue = !!app.run && app.run.screen !== "victoire" && app.run.screen !== "defaite";
  const logo = artUrl("logo");
  const go = (f: () => void) => () => { audio.unlock(); audio.play("click"); f(); };
  const newRun = go(() => {
    if (!canContinue) return app.newGame();
    const ok = h("div", { class: "confirm" },
      h("p", {}, "Un voyage est en cours. Le remplacer ?"),
      h("div", { class: "row" },
        h("button", { class: "btn danger", onclick: () => app.newGame() }, "Nouveau voyage"),
        h("button", { class: "btn", onclick: () => m.remove() }, "Annuler")));
    const m = app.modal("Nouveau voyage", ok);
  });
  // Un seul gros bouton doré sous le pouce (75 % de la hauteur) ; le reste en boutons discrets.
  const main = canContinue
    ? h("button", { class: "btn hero primary", "data-test": "continue", onclick: go(() => app.continueGame()) }, "Continuer le voyage")
    : h("button", { class: "btn hero primary", "data-test": "new-run", onclick: newRun }, p.runs === 0 ? "Jouer" : "Nouveau voyage");
  return h(
    "section",
    { class: "screen title-screen" },
    h("div", { class: "title-logo" },
      logo ? h("img", { src: logo, alt: "Kevarcane" }) : h("h1", { class: "logo-text" }, "KEVARCANE"),
      h("p", { class: "tagline" }, "Rallume le Phare-Monde. Fais résonner les Prismes.")),
    h("div", { class: "title-cta" }, main),
    h("div", { class: "title-more" },
      canContinue ? h("button", { class: "btn ghost", "data-test": "new-run", onclick: newRun }, "Nouveau voyage") : null,
      h("button", { class: "btn ghost", onclick: () => howTo(app) }, "Comment jouer"),
      h("button", { class: "btn ghost", onclick: () => openMenu(app) }, "Réglages")),
    h("div", { class: "title-stats" },
      h("span", {}, `Voyages : ${p.runs}`), h("span", {}, `Victoires : ${p.wins}`), h("span", {}, `Meilleur score : ${p.bestScore}`)),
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
