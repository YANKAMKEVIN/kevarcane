import { int, next, weighted } from "./rng";
import type { RngState } from "./rng";
import type { MapNode, MapState, NodeType } from "./types";

export const MAP_ROWS = 15;
export const MAP_COLS = 7;
const PATHS = 6;
export const TREASURE_ROW = 7;

/**
 * Génère la carte d'un acte : DAG de 15 étages, 6 chemins qui montent
 * sans se croiser, un boss au sommet.
 */
export function generateMap(rng: RngState): MapState {
  const grid = new Map<string, MapNode>();
  let nextId = 0;
  const key = (r: number, c: number) => `${r}:${c}`;
  const get = (r: number, c: number): MapNode => {
    const k = key(r, c);
    let n = grid.get(k);
    if (!n) {
      n = { id: nextId++, row: r, col: c, type: "combat", next: [] };
      grid.set(k, n);
    }
    return n;
  };
  // edges[r] = liste de [colDepart, colArrivee] pour éviter les croisements
  const edges: [number, number][][] = Array.from({ length: MAP_ROWS }, () => []);
  const starts: number[] = [];
  for (let p = 0; p < PATHS; p++) {
    let col = int(rng, 0, MAP_COLS - 1);
    if (p < 2) {
      // garantit au moins deux départs distincts
      while (starts.includes(col)) col = int(rng, 0, MAP_COLS - 1);
    }
    starts.push(col);
    for (let r = 0; r < MAP_ROWS - 2; r++) {
      const from = get(r, col);
      const opts = [col - 1, col, col + 1].filter((c) => c >= 0 && c < MAP_COLS);
      const valid = opts.filter((to) => !edges[r]!.some(([a, b]) => (a < col && b > to) || (a > col && b < to)));
      const choices = valid.length ? valid : [col];
      const to = choices[Math.floor(next(rng) * choices.length)] as number;
      const dest = get(r + 1, to);
      if (!from.next.includes(dest.id)) from.next.push(dest.id);
      edges[r]!.push([col, to]);
      col = to;
    }
  }
  // boss
  const boss = get(MAP_ROWS - 1, Math.floor(MAP_COLS / 2));
  boss.type = "boss";
  for (const n of grid.values()) if (n.row === MAP_ROWS - 2) n.next = [boss.id];

  const nodes = [...grid.values()].sort((a, b) => a.id - b.id);
  assignTypes(rng, nodes);
  return { nodes, rows: MAP_ROWS, cols: MAP_COLS };
}

function assignTypes(rng: RngState, nodes: MapNode[]) {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const parents = new Map<number, MapNode[]>();
  for (const n of nodes) for (const id of n.next) parents.set(id, [...(parents.get(id) ?? []), n]);
  const ordered = [...nodes].sort((a, b) => a.row - b.row || a.col - b.col);
  for (const n of ordered) {
    if (n.type === "boss") continue;
    if (n.row === 0) n.type = "combat";
    else if (n.row === TREASURE_ROW) n.type = "tresor";
    else if (n.row === MAP_ROWS - 2) n.type = "feu";
    else {
      const ps = parents.get(n.id) ?? [];
      const parentTypes = new Set(ps.map((p) => p.type));
      const opts: [NodeType, number][] = [
        ["combat", 46],
        ["evenement", 22],
        ["elite", n.row >= 4 ? 13 : 0],
        ["feu", n.row >= 5 && n.row !== MAP_ROWS - 3 ? 11 : 0],
        ["marchand", n.row >= 3 ? 8 : 0],
      ];
      // pas deux élites / feux / marchands d'affilée
      const filtered = opts.filter(([t, w]) => w > 0 && !(t !== "combat" && t !== "evenement" && parentTypes.has(t)));
      n.type = weighted(rng, filtered);
    }
  }
  void byId;
}

export function startNodes(map: MapState): MapNode[] {
  return map.nodes.filter((n) => n.row === 0);
}

export function nodeById(map: MapState, id: number): MapNode {
  const n = map.nodes.find((x) => x.id === id);
  if (!n) throw new Error(`Nœud ${id} introuvable`);
  return n;
}

export function reachable(map: MapState, pos: number | null): MapNode[] {
  if (pos === null) return startNodes(map);
  return nodeById(map, pos).next.map((id) => nodeById(map, id));
}
