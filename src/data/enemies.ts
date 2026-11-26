import type { EnemyDef } from "../engine/types";

export const ENEMIES: readonly EnemyDef[] = [
  // ═════ ACTE 1 — Dunes d'Opale ═════
  { id: "scarabee", name: "Scarabée d'opale", tier: "normal", act: 1, hp: [36, 40], art: "scarabee_opale",
    lore: "Sa carapace renvoie la lune en mille couleurs.",
    moves: [
      { id: "pince", name: "Pince nacrée", intent: "attaque", effects: [{ k: "atk", n: 9 }] },
      { id: "carapace", name: "Carapace", intent: "defense", effects: [{ k: "block", n: 9 }, { k: "atk", n: 4 }] },
    ],
    ai: { type: "cycle", order: ["pince", "carapace"] } },
  { id: "nomade", name: "Nomade des sables", tier: "normal", act: 1, hp: [20, 24], art: "nomade_sable",
    lore: "Une silhouette de sable qui ne laisse aucune trace.",
    moves: [
      { id: "taillade", name: "Taillade", intent: "attaque", effects: [{ k: "atk", n: 4, hits: 2 }] },
      { id: "sable", name: "Sable aux yeux", intent: "attaque_malus", effects: [{ k: "atk", n: 4 }, { k: "frost", n: 1 }] },
    ],
    ai: { type: "random", weights: [["taillade", 60], ["sable", 40]], noRepeat: true } },
  { id: "golem", name: "Golem des dunes", tier: "normal", act: 1, hp: [46, 50], art: "golem_dune",
    lore: "Il dort mille ans, puis frappe une seule fois.",
    moves: [
      { id: "fortifier", name: "Se fortifier", intent: "buff", effects: [{ k: "block", n: 10 }, { k: "str", n: 2 }] },
      { id: "ecrasement", name: "Écrasement", intent: "attaque", effects: [{ k: "atk", n: 12 }] },
    ],
    opener: "fortifier",
    ai: { type: "cycle", order: ["ecrasement", "ecrasement", "fortifier"] } },
  { id: "vautour", name: "Vautour de braise", tier: "normal", act: 1, hp: [26, 30], art: "vautour_braise",
    lore: "Là où il plane, le sable se change en verre.",
    moves: [
      { id: "serres", name: "Serres", intent: "attaque", effects: [{ k: "atk", n: 7 }] },
      { id: "pique", name: "Piqué", intent: "attaque", effects: [{ k: "atk", n: 3, hits: 3 }] },
      { id: "braises", name: "Pluie de braises", intent: "malus", effects: [{ k: "burn", n: 3 }] },
    ],
    ai: { type: "random", weights: [["serres", 40], ["pique", 35], ["braises", 25]], noRepeat: true } },
  { id: "sentinelle", name: "Sentinelle d'obélisque", tier: "elite", act: 1, hp: [80, 84], art: "sentinelle",
    lore: "Elle garde la route du Phare depuis avant les étoiles.",
    moves: [
      { id: "regard", name: "Regard de cristal", intent: "attaque_malus", effects: [{ k: "atk", n: 7 }, { k: "fragile", n: 1 }] },
      { id: "rayon", name: "Rayon runique", intent: "attaque", effects: [{ k: "atk", n: 15 }] },
      { id: "runes", name: "Runes d'éveil", intent: "buff", effects: [{ k: "block", n: 14 }, { k: "str", n: 2 }] },
    ],
    ai: { type: "cycle", order: ["regard", "rayon", "runes"] } },
  { id: "reine_mirage", name: "La Reine Mirage", tier: "boss", act: 1, hp: [170, 170], art: "reine_mirage",
    lore: "Souveraine de chaleur et de reflets. Elle n'existe peut-être pas.",
    moves: [
      { id: "voile", name: "Voile de soie", intent: "attaque", effects: [{ k: "atk", n: 6, hits: 2 }] },
      { id: "chaleur", name: "Chaleur écrasante", intent: "malus", effects: [{ k: "burn", n: 4 }, { k: "block", n: 10 }] },
      { id: "mirage", name: "Mirage", intent: "invocation", effects: [{ k: "summon", id: "nomade" }] },
      { id: "solaire", name: "Éclat solaire", intent: "attaque", effects: [{ k: "atk", n: 19 }] },
    ],
    ai: { type: "cycle", order: ["voile", "chaleur", "solaire", "mirage"] },
    phase2: { below: 0.5, line: "« Tu vois enfin mon vrai visage… »",
      ai: { type: "cycle", order: ["solaire", "voile", "chaleur"] } } },

  // ═════ ACTE 2 — Sylve de Verre ═════
  { id: "cerf", name: "Cerf de verre", tier: "normal", act: 2, hp: [49, 53], art: "cerf_verre",
    lore: "Ses bois tintent comme des carillons avant la charge.",
    moves: [
      { id: "charge", name: "Charge", intent: "attaque", effects: [{ k: "atk", n: 15 }] },
      { id: "bramer", name: "Bramer", intent: "buff", effects: [{ k: "str", n: 3 }] },
      { id: "bois", name: "Bois de vitrail", intent: "attaque", effects: [{ k: "atk", n: 8 }, { k: "block", n: 8 }] },
    ],
    ai: { type: "random", weights: [["charge", 40], ["bramer", 20], ["bois", 40]], noRepeat: true } },
  { id: "essaim", name: "Essaim d'éclats", tier: "normal", act: 2, hp: [30, 33], art: "essaim_eclats",
    lore: "Mille ailes de verre, une seule faim.",
    moves: [
      { id: "nuee", name: "Nuée coupante", intent: "attaque", effects: [{ k: "atk", n: 2, hits: 5 }] },
      { id: "dispersion", name: "Dispersion", intent: "defense", effects: [{ k: "block", n: 10 }] },
    ],
    ai: { type: "random", weights: [["nuee", 70], ["dispersion", 30]], noRepeat: true } },
  { id: "spectre", name: "Spectre sylvestre", tier: "normal", act: 2, hp: [40, 44], art: "spectre_sylve",
    lore: "Il collectionne les lumières perdues.",
    moves: [
      { id: "lamentation", name: "Lamentation", intent: "malus", effects: [{ k: "frost", n: 2 }, { k: "fragile", n: 2 }] },
      { id: "griffe", name: "Griffe de racine", intent: "attaque", effects: [{ k: "atk", n: 13 }] },
      { id: "lucioles", name: "Lucioles volées", intent: "attaque_malus", effects: [{ k: "atk", n: 7 }, { k: "addCard", id: "felure", n: 1 }] },
    ],
    ai: { type: "cycle", order: ["lamentation", "griffe", "lucioles", "griffe"] } },
  { id: "jardinier", name: "Jardinier automate", tier: "normal", act: 2, hp: [55, 58], art: "jardinier",
    lore: "Il taille tout ce qui dépasse. Surtout les voyageurs.",
    moves: [
      { id: "taille", name: "Taille sévère", intent: "attaque", effects: [{ k: "atk", n: 9, hits: 2 }] },
      { id: "arroser", name: "Arrosage", intent: "defense", effects: [{ k: "heal", n: 10 }, { k: "blockAll", n: 8 }] },
    ],
    ai: { type: "cycle", order: ["taille", "arroser", "taille"] } },
  { id: "chimere", name: "Chimère de cristal", tier: "elite", act: 2, hp: [123, 128], art: "chimere",
    lore: "Trois bêtes, un seul cœur de quartz.",
    moves: [
      { id: "rugissement", name: "Rugissement", intent: "buff", effects: [{ k: "str", n: 3 }, { k: "fragile", n: 2 }] },
      { id: "morsure", name: "Morsure de quartz", intent: "attaque", effects: [{ k: "atk", n: 20 }] },
      { id: "ailes", name: "Ailes tranchantes", intent: "attaque", effects: [{ k: "atk", n: 6, hits: 3 }] },
    ],
    ai: { type: "cycle", order: ["rugissement", "morsure", "ailes"] } },
  { id: "arbre_prisme", name: "L'Arbre-Prisme", tier: "boss", act: 2, hp: [264, 264], art: "arbre_prisme",
    lore: "Le plus vieil être de la Sylve. Il a bu la lumière du Phare.",
    moves: [
      { id: "ronces", name: "Ronces de verre", intent: "attaque", effects: [{ k: "atk", n: 8, hits: 3 }] },
      { id: "seve", name: "Sève ancienne", intent: "defense", effects: [{ k: "heal", n: 18 }, { k: "block", n: 18 }] },
      { id: "prismes", name: "Pluie de prismes", intent: "attaque_malus", effects: [{ k: "atk", n: 16 }, { k: "burn", n: 3 }] },
      { id: "graines", name: "Graines d'éclats", intent: "invocation", effects: [{ k: "summon", id: "essaim" }] },
    ],
    ai: { type: "cycle", order: ["ronces", "prismes", "seve", "graines"] },
    phase2: { below: 0.5, line: "Les racines se tordent. La forêt entière s'éveille.",
      ai: { type: "cycle", order: ["prismes", "ronces", "ronces", "seve"] } } },

  // ═════ ACTE 3 — Citadelle d'Éclipse ═════
  { id: "chevalier", name: "Chevalier d'éclipse", tier: "normal", act: 3, hp: [67, 70], art: "chevalier_eclipse",
    lore: "Il a juré de garder la nuit éternelle.",
    moves: [
      { id: "taille", name: "Taille noire", intent: "attaque", effects: [{ k: "atk", n: 18 }] },
      { id: "garde", name: "Garde d'obsidienne", intent: "buff", effects: [{ k: "block", n: 16 }, { k: "str", n: 2 }] },
      { id: "fente", name: "Fente", intent: "attaque_malus", effects: [{ k: "atk", n: 10 }, { k: "fragile", n: 2 }] },
    ],
    ai: { type: "cycle", order: ["fente", "taille", "garde"] } },
  { id: "oeil", name: "Œil du vide", tier: "normal", act: 3, hp: [51, 55], art: "oeil_vide",
    lore: "Il ne cligne jamais.",
    moves: [
      { id: "regard", name: "Regard du vide", intent: "malus", effects: [{ k: "frost", n: 2 }, { k: "fragile", n: 2 }] },
      { id: "rayon", name: "Rayon d'encre", intent: "attaque", effects: [{ k: "atk", n: 19 }] },
      { id: "vide", name: "Appel du vide", intent: "malus", effects: [{ k: "addCard", id: "felure", n: 2 }] },
    ],
    ai: { type: "random", weights: [["regard", 30], ["rayon", 50], ["vide", 20]], noRepeat: true } },
  { id: "horloger", name: "Horloger d'ombre", tier: "normal", act: 3, hp: [49, 53], art: "horloger",
    lore: "Chaque seconde qu'il vole devient une lame.",
    moves: [
      { id: "aiguilles", name: "Aiguilles", intent: "attaque", effects: [{ k: "atk", n: 4, hits: 4 }] },
      { id: "remontoir", name: "Remontoir", intent: "buff", effects: [{ k: "str", n: 3 }, { k: "block", n: 10 }] },
    ],
    ai: { type: "cycle", order: ["aiguilles", "remontoir", "aiguilles"] } },
  { id: "mime", name: "Mime-miroir", tier: "normal", act: 3, hp: [56, 60], art: "mime_miroir",
    lore: "Il rit de tes coups avec ton propre visage.",
    moves: [
      { id: "reflet", name: "Reflet", intent: "defense", effects: [{ k: "thorns", n: 3 }, { k: "block", n: 12 }] },
      { id: "pantomime", name: "Pantomime", intent: "attaque", effects: [{ k: "atk", n: 14 }] },
      { id: "rire", name: "Rire brisé", intent: "attaque_malus", effects: [{ k: "atk", n: 8 }, { k: "fragile", n: 2 }] },
    ],
    ai: { type: "cycle", order: ["reflet", "pantomime", "rire"] } },
  { id: "hydre", name: "Hydre de nuit", tier: "elite", act: 3, hp: [164, 169], art: "hydre_nuit",
    lore: "Chaque tête rêve d'un ciel sans soleil.",
    moves: [
      { id: "morsures", name: "Triple morsure", intent: "attaque", effects: [{ k: "atk", n: 8, hits: 3 }] },
      { id: "regenere", name: "Régénération", intent: "buff", effects: [{ k: "heal", n: 22 }, { k: "str", n: 2 }] },
      { id: "souffle", name: "Souffle stellaire", intent: "attaque_malus", effects: [{ k: "atk", n: 15 }, { k: "burn", n: 4 }] },
    ],
    ai: { type: "cycle", order: ["morsures", "souffle", "regenere"] } },
  { id: "souverain", name: "Le Souverain d'Éclipse", tier: "boss", act: 3, hp: [370, 370], art: "souverain_eclipse",
    lore: "Il a éteint le Phare-Monde pour régner sur une nuit sans fin.",
    moves: [
      { id: "eteindre", name: "Éteindre", intent: "malus", effects: [{ k: "frost", n: 2 }, { k: "fragile", n: 2 }, { k: "addCard", id: "felure", n: 1 }] },
      { id: "nuit", name: "Nuit sans fin", intent: "attaque", effects: [{ k: "atk", n: 7, hits: 4 }] },
      { id: "couronne", name: "Couronne noire", intent: "buff", effects: [{ k: "str", n: 3 }, { k: "block", n: 24 }] },
      { id: "eclipse", name: "Grande Éclipse", intent: "attaque", effects: [{ k: "atk", n: 30 }] },
    ],
    ai: { type: "cycle", order: ["eteindre", "nuit", "couronne", "eclipse"] },
    phase2: { below: 0.5, line: "« Alors brûle avec ta lumière ! »",
      ai: { type: "cycle", order: ["nuit", "eclipse", "couronne"] } } },
];

const BY_ID = new Map(ENEMIES.map((e) => [e.id, e]));
export function enemyDef(id: string): EnemyDef {
  const d = BY_ID.get(id);
  if (!d) throw new Error(`Ennemi inconnu : ${id}`);
  return d;
}

/** Rencontres par acte. */
export const ENCOUNTERS: Record<1 | 2 | 3, { easy: string[][]; normal: string[][]; elite: string[][]; boss: string[] }> = {
  1: {
    easy: [["scarabee"], ["nomade", "nomade"], ["vautour"]],
    normal: [["golem"], ["vautour", "nomade"], ["scarabee", "nomade"], ["vautour", "vautour"]],
    elite: [["sentinelle"]],
    boss: ["reine_mirage"],
  },
  2: {
    easy: [["cerf"], ["essaim", "essaim"], ["spectre"]],
    normal: [["jardinier", "essaim"], ["cerf", "essaim"], ["spectre", "essaim"], ["jardinier", "spectre"], ["cerf", "spectre"]],
    elite: [["chimere"]],
    boss: ["arbre_prisme"],
  },
  3: {
    easy: [["chevalier"], ["oeil"], ["horloger", "oeil"]],
    normal: [["chevalier", "oeil"], ["mime", "horloger"], ["horloger", "horloger"], ["mime", "oeil"], ["chevalier", "mime"]],
    elite: [["hydre"]],
    boss: ["souverain"],
  },
};
