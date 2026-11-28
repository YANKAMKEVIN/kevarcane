import { FUSION_INFO, fusionOf, fusionThreshold } from "../../engine/combat";
import type { Intent, Prism, RunState, Statuses } from "../../engine/types";
import { h } from "../dom";
import { ICON } from "../icons";

/** Petits éléments d'affichage du combat (barres de PV, statuts, Résonance). */

export const INTENT_ICON: Record<Intent, string> = {
  attaque: ICON.sword, defense: ICON.shield, buff: ICON.up, malus: ICON.skull,
  attaque_malus: ICON.sword, invocation: ICON.plus, inconnu: ICON.eye,
};
export const STATUS_META: Record<keyof Statuses, { icon: string; label: string; cls: string }> = {
  burn: { icon: ICON.flame, label: "Brûlure", cls: "st-burn" },
  frost: { icon: ICON.snow, label: "Givre", cls: "st-frost" },
  fragile: { icon: ICON.crack, label: "Fragilité", cls: "st-fragile" },
  strength: { icon: ICON.fist, label: "Force", cls: "st-str" },
  thorns: { icon: ICON.thorn, label: "Épines", cls: "st-thorns" },
};
export const PRISM_NAME: Record<Prism, string> = { braise: "Braise", maree: "Marée", seve: "Sève", eclat: "Éclat" };
export const POWER_LABEL: Record<string, string> = { fournaise: "Fournaise", abysses: "Abysses", croissance: "Croissance", cristallisation: "Cristallisation", aube: "Aube" };

export interface DisplayUnit { hp: number; maxHp: number; block: number; st: Statuses; dead: boolean }

export function blockBadge(block: number): HTMLElement {
  const i = h("i", {});
  i.innerHTML = ICON.shield;
  return h("span", { class: "block-badge" }, i, h("b", {}, String(block)));
}

export function hpBar(hp: number, max: number, block: number): HTMLElement {
  return h("div", { class: `hpbar${block > 0 ? " has-block" : ""}` },
    h("div", { class: "hp-lag", style: `width:${(100 * Math.max(0, hp)) / max}%` }),
    h("div", { class: "hp-fill", style: `width:${(100 * Math.max(0, hp)) / max}%` }),
    h("span", { class: "hp-text" }, `${Math.max(0, hp)}/${max}`),
    blockBadge(block));
}

export function statusRow(st: Statuses, powers?: Record<string, number | undefined>): HTMLElement {
  const row = h("div", { class: "status-row" });
  for (const k of Object.keys(STATUS_META) as (keyof Statuses)[]) {
    if (st[k] <= 0) continue;
    const meta = STATUS_META[k];
    const b = h("span", { class: `status ${meta.cls}`, title: meta.label }, h("i", {}), h("b", {}, String(st[k])));
    (b.firstChild as HTMLElement).innerHTML = meta.icon;
    row.append(b);
  }
  if (powers)
    for (const [k, v] of Object.entries(powers)) {
      if (!v) continue;
      row.append(h("span", { class: "status st-power", title: POWER_LABEL[k] ?? k }, h("i", {}, "✦"), h("b", {}, POWER_LABEL[k] ? `${POWER_LABEL[k]} ${v}` : String(v))));
    }
  return row;
}

/** Jauge de Résonance : compteur, segments jusqu'au seuil de Fusion, indice. */
export function resonanceMeter(run: RunState): HTMLElement[] {
  const ch = run.combat!.chain;
  const thr = fusionThreshold(run);
  const segs = Math.max(thr, Math.min(10, ch.n + 1));
  const prism = ch.prism ?? (ch.n > 0 ? "eclat" : "neutre");
  const bar = h("div", { class: `res-bar p-${prism}` });
  for (let i = 0; i < segs; i++) bar.append(h("span", { class: `seg${i < ch.n ? " on" : ""}${i === thr - 1 ? " thr" : ""}` }));
  let hint = "Enchaîne un même Prisme pour faire monter la Résonance";
  if (ch.prism && ch.n >= thr) {
    const others = (["braise", "maree", "seve"] as Prism[]).filter((p) => p !== ch.prism);
    hint = others.map((o) => `${PRISM_NAME[o]} → ${FUSION_INFO[fusionOf(ch.prism!, o)!].name}`).join("  ·  ");
  } else if (ch.n > 0) hint = `Encore ${Math.max(0, thr - ch.n)} pour une Fusion`;
  return [
    h("div", { class: "res-head" },
      h("span", { class: "res-label" }, "Résonance"),
      h("span", { class: `res-count p-${prism}` }, `${ch.n}`),
      ch.prism ? h("span", { class: `res-prism p-${ch.prism}` }, PRISM_NAME[ch.prism]) : null),
    bar,
    h("div", { class: `res-hint${ch.prism && ch.n >= thr ? " ready" : ""}` }, hint),
  ];
}
