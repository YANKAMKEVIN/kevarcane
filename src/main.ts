import "./ui/styles.css";
import { App } from "./ui/app";
import { loadManifest, preload } from "./ui/assets";
import { MemoryKV, type KV } from "./save/save";

function storage(): KV {
  try {
    const k = "__kev_test";
    localStorage.setItem(k, "1");
    localStorage.removeItem(k);
    return localStorage;
  } catch {
    return new MemoryKV();
  }
}

const CRITICAL = ["fond_titre", "logo", "fond_carte", "heroine", "fond_dunes"];

async function boot() {
  const root = document.getElementById("app")!;
  await loadManifest();
  await Promise.race([preload(CRITICAL), new Promise((r) => setTimeout(r, 4000))]);
  root.innerHTML = "";
  const app = new App(root, storage());
  const q = new URLSearchParams(location.search);
  if (q.has("anim")) app.animScale = Number(q.get("anim")) || 0;
  if (q.has("seed")) app.fixedSeed = Number(q.get("seed")) >>> 0;
  app.render();
  // Mode démo / tests : le bot joue tout seul (chargé à la demande, hors du paquet principal).
  if (q.has("bot")) {
    const { botChoose } = await import("./bot/bot");
    (window as unknown as { __bot: unknown }).__bot = { botChoose };
  }
}

void boot();
