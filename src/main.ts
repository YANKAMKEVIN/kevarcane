// Polices embarquées (latin ; latin étendu aussi pour le lettrage du titre) : jeu jouable hors ligne, rendu identique partout.
import "./ui/identite/polices.css";
import "@fontsource/cormorant-garamond/latin-500.css";
import "@fontsource/cormorant-garamond/latin-500-italic.css";
import "@fontsource/cormorant-garamond/latin-700.css";
import "@fontsource/nunito-sans/latin-600.css";
import "@fontsource/nunito-sans/latin-800.css";
import "@fontsource/nunito-sans/latin-900.css";
import "./ui/styles.css";
import "./ui/identite/jetons.css";
import "./ui/identite/lame.css";
import "./ui/identite/cadres.css";
import "./ui/identite/hud.css";
import "./ui/identite/titre.css";
import "./ui/paysage.css";
import { App } from "./ui/app";
import { loadManifest, preload } from "./ui/assets";
import { pickStorage } from "./save/save";
import { audio } from "./ui/audio";
import { openMenu } from "./ui/hud";
import { initNatif } from "./native/natif";

const CRITICAL = ["fond_titre", "fond_carte", "heroine", "fond_dunes"];

async function boot() {
  const root = document.getElementById("app")!;
  await loadManifest();
  await Promise.race([preload(CRITICAL), new Promise((r) => setTimeout(r, 4000))]);
  root.innerHTML = "";
  const store = pickStorage(() => window.localStorage);
  const app = new App(root, store.kv);
  const q = new URLSearchParams(location.search);
  if (q.has("anim")) app.animScale = Number(q.get("anim")) || 0;
  if (q.has("seed")) app.fixedSeed = Number(q.get("seed")) >>> 0;
  app.render();
  // Appli Android : bouton retour (voir src/native/retour.ts) et passage en arrière-plan.
  const fenetre = () => [...app.overlay.querySelectorAll<HTMLElement>(".modal")].pop() ?? null;
  initNatif({
    etatRetour: () => ({ titre: app.onTitle || !app.run, fenetre: !!fenetre(), occupe: app.busy }),
    retour: (a) => {
      if (a === "fermer") fenetre()?.querySelector<HTMLElement>(".btn-x")?.click();
      else if (a === "menu") openMenu(app);
    },
    // Chaque action est déjà enregistrée ; la WebView ne prévient pas toujours la page
    // (visibilitychange) : on enregistre et on coupe le son ici aussi.
    veille: (active) => {
      if (active && app.run) app.persist();
      audio.sleep(active);
    },
  });
  if (!store.persistent) app.toast("Sauvegarde indisponible : la partie ne sera pas conservée.");
  // Mode démo / tests : le bot joue tout seul (chargé à la demande, hors du paquet principal).
  if (q.has("bot")) {
    const { botChoose } = await import("./bot/bot");
    (window as unknown as { __bot: unknown }).__bot = { botChoose };
  }
}

void boot();
