import { cardDef } from "../data/cards";
import { cardText, effCost } from "../engine/cards";
import type { CardInst } from "../engine/types";
import { artUrl } from "./assets";
import { h } from "./dom";

const PRISM_LABEL: Record<string, string> = { braise: "Braise", maree: "Marée", seve: "Sève", eclat: "Éclat" };
const TYPE_LABEL: Record<string, string> = { attaque: "Attaque", sort: "Sort", pouvoir: "Pouvoir", fardeau: "Fardeau" };

/** Met en valeur les mots-clés dans le texte d'une carte. */
function richText(t: string): (Node | string)[] {
  const kw = /(Brûlure|Givre|Fragilité|Bouclier|Résonance|Force|Épines|Consumée|Fusions?|énergie|\d+)/g;
  const out: (Node | string)[] = [];
  let last = 0;
  for (const m of t.matchAll(kw)) {
    const i = m.index ?? 0;
    if (i > last) out.push(t.slice(last, i));
    out.push(h("b", { class: /\d/.test(m[0]) ? "num" : "kw" }, m[0]));
    last = i + m[0].length;
  }
  if (last < t.length) out.push(t.slice(last));
  return out;
}

export function cardEl(c: CardInst, opts: { cost?: number; playable?: boolean; small?: boolean } = {}): HTMLElement {
  const d = cardDef(c.id);
  const prism = d.prism ?? "neutre";
  const url = artUrl(d.art);
  const cost = opts.cost ?? effCost(c);
  const el = h(
    "div",
    {
      class: `card p-${prism} r-${d.rarity} t-${d.type}${c.up ? " up" : ""}${opts.playable === false ? " off" : ""}${opts.small ? " small" : ""}`,
      "data-uid": c.uid,
      "data-id": c.id,
      role: "button",
      "aria-label": `${d.name}${c.up ? " améliorée" : ""}, coût ${cost}. ${cardText(c)}`,
    },
    h("div", { class: "card-glow" }),
    h(
      "div",
      { class: "card-frame" },
      h("div", { class: "card-art", style: url ? `background-image:url(${url})` : "" }, url ? null : h("div", { class: "art-fallback" })),
      h("div", { class: "card-name" }, d.name + (c.up ? "+" : "")),
      h("div", { class: "card-type" }, `${TYPE_LABEL[d.type] ?? ""}${d.prism ? " · " + PRISM_LABEL[d.prism] : ""}${d.prism === "eclat" ? " ✦+1" : ""}`),
      h("div", { class: "card-text" }, h("span", {}, ...richText(cardText(c)))),
      h("div", { class: "card-gem" }),
    ),
    d.unplayable ? null : h("div", { class: "card-cost" }, h("span", {}, String(cost))),
  );
  return el;
}
