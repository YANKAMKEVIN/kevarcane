import { reachable } from "../../engine/map";
import type { NodeType } from "../../engine/types";
import type { App } from "../app";
import { artUrl } from "../assets";
import { audio } from "../audio";
import { h } from "../dom";
import { guideMap } from "../guide";
import { hud } from "../hud";

const ROW_H = 132;
const PAD_TOP = 140;
const PAD_BOTTOM = 160;
/** Paysage : une étape tous les 180 px de gauche à droite, une voie tous les 90 px de haut en bas. */
const ROW_W = 180;
const LANE_H = 90;
const PAD_LEFT = 110;
const PAD_RIGHT = 230;
const LANE_TOP = 44;
const NODE_LABEL: Record<NodeType, string> = {
  combat: "Combat", elite: "Élite", feu: "Feu de camp", marchand: "Marchand", evenement: "Mystère", tresor: "Trésor", boss: "Gardien",
};
const GLYPH: Record<NodeType, string> = { combat: "⚔", elite: "☠", feu: "✦", marchand: "◈", evenement: "?", tresor: "❖", boss: "☀" };

export function renderMap(app: App): HTMLElement {
  const run = app.run!;
  const map = run.map;
  const land = app.paysage;
  const height = land ? LANE_TOP * 2 + (map.cols - 1) * LANE_H : PAD_TOP + PAD_BOTTOM + (map.rows - 1) * ROW_H;
  const width = land ? PAD_LEFT + PAD_RIGHT + (map.rows - 1) * ROW_W : 720;
  const colW = 600 / (map.cols - 1);
  // léger décalage pseudo-aléatoire stable pour un rendu organique
  const jitter = (id: number, k: number) => (((id * 9301 + k * 49297) % 233280) / 233280 - 0.5) * 34;
  const pos = (id: number) => {
    const n = map.nodes[id] ?? map.nodes.find((x) => x.id === id)!;
    if (land) {
      // le voyage avance vers la droite ; le Gardien attend au bout, au milieu des voies
      // une voie sur deux décalée : deux voisines ne sont jamais l'une sur l'autre
      const x = PAD_LEFT + n.row * ROW_W + (n.type === "boss" ? 40 : (n.col % 2 ? 26 : -26) + jitter(n.id, 2) * 0.3);
      const y = n.type === "boss" ? height / 2 : LANE_TOP + n.col * LANE_H + jitter(n.id, 1) * 0.04;
      return { x, y };
    }
    // décalage horizontal léger : deux salles voisines restent à plus de 88 px l'une de l'autre (cibles tactiles)
    const x = n.type === "boss" ? 360 : 60 + n.col * colW + jitter(n.id, 1) * 0.15;
    const y = height - PAD_BOTTOM - n.row * ROW_H + (n.type === "boss" ? -20 : jitter(n.id, 2) * 0.6);
    return { x, y };
  };
  const reach = new Set(reachable(map, run.pos).map((n) => n.id));
  const visited = new Set(run.visited);

  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("width", String(width));
  svg.setAttribute("height", String(height));
  svg.setAttribute("class", "map-paths");
  for (const n of map.nodes) {
    for (const to of n.next) {
      const a = pos(n.id), b = pos(to);
      const line = document.createElementNS(svgNS, "path");
      const bend = jitter(n.id + to, 3) * 0.5;
      const mx = (a.x + b.x) / 2 + (land ? 0 : bend);
      const my = (a.y + b.y) / 2 + (land ? bend : 0);
      line.setAttribute("d", `M${a.x},${a.y} Q${mx},${my} ${b.x},${b.y}`);
      const walked = visited.has(n.id) && visited.has(to);
      const open = (run.pos === n.id && reach.has(to));
      line.setAttribute("class", walked ? "walked" : open ? "open" : "");
      svg.append(line);
    }
  }

  const nodes = map.nodes.map((n) => {
    const p = pos(n.id);
    const url = artUrl(`n_${n.type}`);
    const isReach = reach.has(n.id);
    const el = h(
      "button",
      {
        class: `map-node t-${n.type}${isReach ? " reach" : ""}${visited.has(n.id) ? " done" : ""}${run.pos === n.id ? " here" : ""}`,
        style: `left:${p.x}px;top:${p.y}px`,
        "data-node": n.id,
        "aria-label": NODE_LABEL[n.type],
        disabled: !isReach,
        onclick: () => {
          audio.play("click");
          void app.act({ t: "node", id: n.id });
        },
      },
      url ? h("span", { class: "node-img", style: `background-image:url(${url})` }) : h("span", { class: "node-glyph" }, GLYPH[n.type]),
      isReach ? h("span", { class: "node-label" }, NODE_LABEL[n.type]) : null,
    );
    return el;
  });

  const scroller = h("div", { class: "map-scroll" }, h("div", { class: "map-canvas", style: `height:${height}px;width:${width}px` }, svg, ...nodes));
  // centre sur la position courante
  requestAnimationFrame(() => {
    if (land) {
      const cur = run.pos !== null ? pos(run.pos).x : 0;
      scroller.scrollLeft = Math.max(0, cur - 300);
      return;
    }
    const cur = run.pos !== null ? pos(run.pos).y : height;
    scroller.scrollTop = Math.max(0, cur - 900);
  });

  const screen = h(
    "section",
    { class: "screen map-screen" },
    hud(app),
    scroller,
    h("div", { class: "map-legend" },
      ...(["combat", "elite", "evenement", "marchand", "feu", "tresor"] as NodeType[]).map((t) =>
        h("span", {}, h("i", { class: `lg t-${t}` }, GLYPH[t]), NODE_LABEL[t]))),
  );
  guideMap(app, screen);
  return screen;
}
