/**
 * Vitraux dessinés en SVG : des pièces de verre coloré serties de plomb (traits sombres).
 * Aucune image : tout est tracé ici, net à toutes les échelles et sans requête.
 */
const PLOMB = "#150b26";
const VERRE = { violet: "#3b1e6d", prune: "#4d2a8c", lilas: "#7a4fd0", rose: "#e24c9b", turquoise: "#2fb7b0", or: "#f1d27a", nuit: "#24104a", ivoire: "#f3eadb" } as const;
type Teinte = keyof typeof VERRE;

export type Motif = "prisme" | "route" | "livre" | "balance" | "etoile" | "lanterne";

const piece = (points: string, teinte: Teinte, opacite = 1) =>
  `<polygon points="${points}" fill="${VERRE[teinte]}"${opacite < 1 ? ` fill-opacity="${opacite}"` : ""}/>`;

/** Fond commun des arcanes : douze quartiers de verre qui rayonnent depuis le centre. */
function rayons(cx: number, cy: number): string {
  const tons: Teinte[] = ["violet", "prune", "violet", "lilas"];
  let out = "";
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6 + Math.PI / 12, b = a + Math.PI / 6;
    const p = (t: number) => `${(cx + Math.cos(t) * 400).toFixed(1)},${(cy + Math.sin(t) * 400).toFixed(1)}`;
    out += piece(`${cx},${cy} ${p(a)} ${p(b)}`, tons[i % tons.length]!);
  }
  return out;
}

/** Pièces du motif central, dans un repère 200 × 240 (centre 100, 120). */
const MOTIFS: Record<Motif, [string, Teinte][]> = {
  // le Prisme : un losange à quatre facettes
  prisme: [["100,38 100,120 52,120", "rose"], ["100,38 148,120 100,120", "or"], ["52,120 100,120 100,202", "turquoise"], ["100,120 148,120 100,202", "lilas"]],
  // la route reprise : un chevron qui monte vers une étoile
  route: [["100,60 150,128 100,108 50,128", "turquoise"], ["100,118 150,186 100,166 50,186", "rose"], ["100,24 110,44 100,56 90,44", "or"]],
  // le livret des règles : deux pages ouvertes
  livre: [["100,78 42,62 42,170 100,186", "ivoire"], ["100,78 158,62 158,170 100,186", "turquoise"], ["100,40 112,58 100,70 88,58", "or"]],
  // les réglages : deux plateaux qu'on équilibre
  balance: [["96,52 104,52 104,190 96,190", "or"], ["40,84 160,84 160,94 40,94", "or"], ["34,104 86,104 60,150", "rose"], ["114,104 166,104 140,150", "turquoise"]],
  // se reposer : l'étoile à huit branches
  etoile: [["100,30 116,104 100,120 84,104", "or"], ["190,120 116,136 100,120 116,104", "turquoise"], ["100,210 84,136 100,120 116,136", "or"], ["10,120 84,104 100,120 84,136", "turquoise"],
    ["152,68 116,104 100,120", "rose"], ["152,172 116,136 100,120", "rose"], ["48,172 84,136 100,120", "rose"], ["48,68 84,104 100,120", "rose"]],
  // méditer : la lanterne de l'ermite
  lanterne: [["100,34 124,66 76,66", "or"], ["70,72 130,72 142,170 58,170", "turquoise"], ["100,92 118,132 100,156 82,132", "or"], ["62,176 138,176 128,196 72,196", "rose"]],
};

/** Vitrail d'une lame de tarot : quartiers rayonnants, motif central, plomb entre les pièces. */
export function vitrailArcane(motif: Motif): string {
  const pieces = MOTIFS[motif].map(([pts, t]) => piece(pts, t)).join("");
  return `<svg viewBox="0 0 200 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
<g stroke="${PLOMB}" stroke-width="4" stroke-linejoin="round">${rayons(100, 120)}${pieces}</g>
<circle cx="100" cy="120" r="96" fill="none" stroke="${PLOMB}" stroke-width="4"/></svg>`;
}

/** Imposte du titre : une frise de losanges de verre, assez large pour la scène en paysage. */
export function vitrailImposte(largeur = 1280, hauteur = 96, pas = 60): string {
  const haut: Teinte[] = ["violet", "lilas", "nuit", "violet"];
  const losanges: Teinte[] = ["rose", "turquoise", "lilas", "turquoise", "rose", "or"];
  let out = "";
  const n = Math.ceil(largeur / pas) + 1;
  for (let i = 0; i < n; i++) {
    const x = i * pas, m = x + pas / 2, mh = hauteur / 2;
    // triangles du haut et du bas, entre deux losanges
    out += piece(`${x - pas / 2},0 ${m},0 ${x},${mh}`, haut[i % haut.length]!);
    out += piece(`${x - pas / 2},${hauteur} ${m},${hauteur} ${x},${mh}`, haut[(i + 2) % haut.length]!);
    out += piece(`${m},0 ${x + pas},${mh} ${m},${hauteur} ${x},${mh}`, losanges[i % losanges.length]!);
  }
  return `<svg viewBox="0 0 ${largeur} ${hauteur}" width="${largeur}" height="${hauteur}" aria-hidden="true" focusable="false">
<g stroke="${PLOMB}" stroke-width="5" stroke-linejoin="round">${out}</g>
<rect x="0" y="${hauteur - 5}" width="${largeur}" height="5" fill="${PLOMB}"/></svg>`;
}
