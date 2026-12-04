import { relicDef } from "../data/relics";
import type { App } from "./app";
import { ACT_NAME } from "./app";
import { artUrl } from "./assets";
import { audio } from "./audio";
import { h } from "./dom";
import { lame } from "./identite/lame";

/** Les actes se comptent en chiffres romains, comme les lames. */
export const ROMAIN: Record<number, string> = { 1: "I", 2: "II", 3: "III" };

export function relicIcon(app: App, id: string, extra = ""): HTMLElement {
  const r = relicDef(id);
  const url = artUrl(r.art);
  return h(
    "button",
    { class: `relic ${extra}`, "data-relic": id, title: `${r.name} : ${r.text}`, "aria-label": r.name, onclick: () => app.showRelic(id) },
    h("span", { class: "relic-img", style: url ? `background-image:url(${url})` : "" }, url ? null : r.name.slice(0, 1)),
  );
}

export function hud(app: App, opts: { hp?: number; maxHp?: number } = {}): HTMLElement {
  const run = app.run!;
  const hp = opts.hp ?? run.hp;
  const max = opts.maxHp ?? run.maxHp;
  return h(
    "header",
    { class: "hud" },
    h(
      "div",
      { class: "hud-row" },
      h("div", { class: "hud-stat hp", title: "Points de vie" }, h("i", { class: "ico-heart" }), h("span", { "data-hud": "hp" }, `${hp}/${max}`)),
      h("div", { class: "hud-stat gold", title: "Or" }, h("i", { class: "ico-coin" }), h("span", { "data-hud": "gold" }, String(run.gold))),
      h("div", { class: "hud-act" }, h("small", {}, `Acte ${ROMAIN[run.act] ?? run.act}`), ACT_NAME[run.act]),
      h("button", { class: "hud-btn", "aria-label": "Voir le deck", onclick: () => { audio.play("click"); app.showDeck(); } }, h("i", { class: "ico-deck" }), h("span", {}, String(run.deck.length))),
      h("button", { class: "hud-btn", "aria-label": "Menu", onclick: () => openMenu(app) }, h("i", { class: "ico-menu" })),
    ),
    h("div", { class: "relic-row" }, ...run.relics.map((id) => relicIcon(app, id))),
  );
}

export function openMenu(app: App) {
  audio.play("click");
  const s = app.save.settings;
  const slider = (label: string, val: number, on: (v: number) => void) =>
    h("label", { class: "set-row" }, h("span", {}, label),
      h("input", { type: "range", min: 0, max: 100, value: Math.round(val * 100), oninput: (e: Event) => on(Number((e.target as HTMLInputElement).value) / 100) }));
  const toggle = (label: string, val: boolean, on: (v: boolean) => void) =>
    h("label", { class: "set-row" }, h("span", {}, label),
      h("input", { type: "checkbox", checked: val, onchange: (e: Event) => on((e.target as HTMLInputElement).checked) }));
  const body = h(
    "div",
    { class: "menu" },
    slider("Effets sonores", s.sfx, (v) => { s.sfx = v; audio.setVolumes(s.sfx, s.music); app.persist(); }),
    slider("Musique", s.music, (v) => { s.music = v; audio.setVolumes(s.sfx, s.music); app.persist(); }),
    toggle("Animations rapides", s.fastMode, (v) => { s.fastMode = v; app.persist(); }),
    toggle("Réduire les effets visuels", s.reducedMotion, (v) => {
      s.reducedMotion = v; app.fx.reduced = v; document.documentElement.classList.toggle("reduced", v); app.persist();
    }),
    h("div", { class: "menu-actions" },
      lame("0", "Écran titre", { onclick: () => { m.remove(); app.toTitle(); } }),
      app.run && app.run.screen !== "victoire" && app.run.screen !== "defaite"
        ? lame("XIII", "Abandonner le voyage", { class: "danger", onclick: () => { m.remove(); app.abandon(); } })
        : null),
  );
  const m = app.modal("Menu", body);
}
