import type { CardDef } from "../engine/types";

/** Les 40 cartes de l'Arcaniste + fardeaux. Le texte est généré à partir des effets. */
export const CARDS: readonly CardDef[] = [
  // ───────── BRAISE ─────────
  { id: "etincelle", name: "Étincelle", prism: "braise", type: "attaque", cost: 1, rarity: "base", art: "c_etincelle",
    effects: [{ k: "dmg", n: 6 }], up: { effects: [{ k: "dmg", n: 9 }] } },
  { id: "trait_braise", name: "Trait de braise", prism: "braise", type: "attaque", cost: 1, rarity: "commune", art: "c_trait_braise",
    effects: [{ k: "dmg", n: 4, perChain: 2 }], up: { effects: [{ k: "dmg", n: 5, perChain: 3 }] } },
  { id: "souffle", name: "Souffle ardent", prism: "braise", type: "attaque", cost: 2, rarity: "commune", art: "c_souffle",
    effects: [{ k: "dmg", n: 8, all: true }], up: { effects: [{ k: "dmg", n: 11, all: true }] } },
  { id: "brasier", name: "Brasier", prism: "braise", type: "attaque", cost: 1, rarity: "commune", art: "c_brasier",
    effects: [{ k: "dmg", n: 5 }, { k: "burn", n: 3 }], up: { effects: [{ k: "dmg", n: 6 }, { k: "burn", n: 5 }] } },
  { id: "lame_rouge", name: "Lame rougeoyante", prism: "braise", type: "attaque", cost: 0, rarity: "commune", art: "c_lame_rouge",
    effects: [{ k: "dmg", n: 3 }, { k: "ifChain", min: 2, then: [{ k: "dmg", n: 3 }] }],
    up: { effects: [{ k: "dmg", n: 4 }, { k: "ifChain", min: 2, then: [{ k: "dmg", n: 5 }] }] } },
  { id: "cendres", name: "Pluie de cendres", prism: "braise", type: "sort", cost: 1, rarity: "commune", art: "c_cendres",
    effects: [{ k: "burn", n: 4, all: true }], up: { effects: [{ k: "burn", n: 6, all: true }] } },
  { id: "detonation", name: "Détonation", prism: "braise", type: "attaque", cost: 1, rarity: "rare", art: "c_detonation",
    effects: [{ k: "detonate", mult: 2 }], up: { effects: [{ k: "detonate", mult: 3 }] } },
  { id: "feu_interieur", name: "Feu intérieur", prism: "braise", type: "pouvoir", cost: 1, rarity: "rare", art: "c_feu_interieur",
    effects: [{ k: "strength", n: 2 }], up: { effects: [{ k: "strength", n: 3 }] } },
  { id: "fournaise", name: "Fournaise", prism: "braise", type: "pouvoir", cost: 2, rarity: "rare", art: "c_fournaise",
    effects: [{ k: "power", id: "fournaise", n: 2 }], up: { effects: [{ k: "power", id: "fournaise", n: 3 }] } },
  { id: "volcan", name: "Colère du volcan", prism: "braise", type: "attaque", cost: 3, rarity: "legendaire", art: "c_volcan",
    effects: [{ k: "dmg", n: 24 }, { k: "burn", n: 4 }], exhaust: true, up: { effects: [{ k: "dmg", n: 32 }, { k: "burn", n: 6 }] } },

  // ───────── MARÉE ─────────
  { id: "garde_ecume", name: "Garde d'écume", prism: "maree", type: "sort", cost: 1, rarity: "base", art: "c_garde_ecume",
    effects: [{ k: "block", n: 5 }], up: { effects: [{ k: "block", n: 8 }] } },
  { id: "vague", name: "Vague", prism: "maree", type: "sort", cost: 1, rarity: "commune", art: "c_vague",
    effects: [{ k: "block", n: 4 }, { k: "draw", n: 1 }], up: { effects: [{ k: "block", n: 6 }, { k: "draw", n: 1 }] } },
  { id: "ressac", name: "Ressac", prism: "maree", type: "sort", cost: 1, rarity: "commune", art: "c_ressac",
    effects: [{ k: "block", n: 3, perChain: 3 }], up: { effects: [{ k: "block", n: 5, perChain: 3 }] } },
  { id: "givre", name: "Morsure du givre", prism: "maree", type: "attaque", cost: 1, rarity: "commune", art: "c_givre",
    effects: [{ k: "dmg", n: 5 }, { k: "frost", n: 2 }], up: { effects: [{ k: "dmg", n: 7 }, { k: "frost", n: 3 }] } },
  { id: "maree_haute", name: "Marée haute", prism: "maree", type: "sort", cost: 2, rarity: "commune", art: "c_maree_haute",
    effects: [{ k: "block", n: 12 }], up: { effects: [{ k: "block", n: 16 }] } },
  { id: "courant", name: "Courant", prism: "maree", type: "sort", cost: 1, rarity: "commune", art: "c_courant",
    effects: [{ k: "draw", n: 2 }], up: { cost: 0 } },
  { id: "pluie_cristal", name: "Pluie de cristal", prism: "maree", type: "sort", cost: 0, rarity: "commune", art: "c_pluie_cristal",
    effects: [{ k: "draw", n: 2 }], exhaust: true, up: { effects: [{ k: "draw", n: 3 }] } },
  { id: "tempete", name: "Tempête glacée", prism: "maree", type: "attaque", cost: 2, rarity: "rare", art: "c_tempete",
    effects: [{ k: "dmg", n: 5, all: true }, { k: "frost", n: 1, all: true }], up: { effects: [{ k: "dmg", n: 8, all: true }, { k: "frost", n: 2, all: true }] } },
  { id: "miroir_eau", name: "Miroir d'eau", prism: "maree", type: "sort", cost: 1, rarity: "rare", art: "c_miroir_eau",
    effects: [{ k: "block", n: 3, perChain: 4 }, { k: "draw", n: 1 }], up: { effects: [{ k: "block", n: 5, perChain: 5 }, { k: "draw", n: 1 }] } },
  { id: "abysses", name: "Abysses", prism: "maree", type: "pouvoir", cost: 2, rarity: "legendaire", art: "c_abysses",
    effects: [{ k: "power", id: "abysses", n: 4 }], up: { effects: [{ k: "power", id: "abysses", n: 6 }] } },

  // ───────── SÈVE ─────────
  { id: "fouet_ronce", name: "Fouet de ronce", prism: "seve", type: "attaque", cost: 1, rarity: "base", art: "c_fouet_ronce",
    effects: [{ k: "dmg", n: 7 }], up: { effects: [{ k: "dmg", n: 10 }] } },
  { id: "ecorce", name: "Écorce", prism: "seve", type: "sort", cost: 1, rarity: "base", art: "c_ecorce",
    effects: [{ k: "block", n: 6 }, { k: "thorns", n: 1 }], up: { effects: [{ k: "block", n: 8 }, { k: "thorns", n: 2 }] } },
  { id: "bourgeon", name: "Bourgeon", prism: "seve", type: "sort", cost: 1, rarity: "commune", art: "c_bourgeon",
    effects: [{ k: "heal", n: 3 }, { k: "draw", n: 1 }], exhaust: true, up: { effects: [{ k: "heal", n: 5 }, { k: "draw", n: 1 }] } },
  { id: "racines", name: "Étreinte des racines", prism: "seve", type: "attaque", cost: 2, rarity: "commune", art: "c_racines",
    effects: [{ k: "dmg", n: 9 }, { k: "fragile", n: 2 }], up: { effects: [{ k: "dmg", n: 12 }, { k: "fragile", n: 3 }] } },
  { id: "pollen", name: "Pollen", prism: "seve", type: "sort", cost: 0, rarity: "commune", art: "c_pollen",
    effects: [{ k: "fragile", n: 1, all: true }], up: { effects: [{ k: "fragile", n: 2, all: true }] } },
  { id: "spore", name: "Spores", prism: "seve", type: "sort", cost: 1, rarity: "commune", art: "c_spore",
    effects: [{ k: "fragile", n: 2 }, { k: "draw", n: 1 }], up: { effects: [{ k: "fragile", n: 3 }, { k: "draw", n: 2 }] } },
  { id: "seve_vive", name: "Sève vive", prism: "seve", type: "pouvoir", cost: 1, rarity: "commune", art: "c_seve_vive",
    effects: [{ k: "thorns", n: 3 }], up: { effects: [{ k: "thorns", n: 5 }] } },
  { id: "croissance", name: "Croissance", prism: "seve", type: "pouvoir", cost: 2, rarity: "rare", art: "c_croissance",
    effects: [{ k: "power", id: "croissance", n: 1 }], up: { cost: 1 } },
  { id: "coeur_chene", name: "Cœur de chêne", prism: "seve", type: "sort", cost: 2, rarity: "rare", art: "c_coeur_chene",
    effects: [{ k: "block", n: 15 }, { k: "thorns", n: 2 }], up: { effects: [{ k: "block", n: 20 }, { k: "thorns", n: 3 }] } },
  { id: "floraison", name: "Floraison sauvage", prism: "seve", type: "sort", cost: 2, rarity: "legendaire", art: "c_floraison",
    effects: [{ k: "heal", n: 8 }, { k: "block", n: 8 }], exhaust: true, up: { effects: [{ k: "heal", n: 12 }, { k: "block", n: 12 }] } },

  // ───────── ÉCLAT ─────────
  { id: "facette", name: "Facette", prism: "eclat", type: "sort", cost: 0, rarity: "base", art: "c_facette",
    effects: [{ k: "draw", n: 1 }], up: { effects: [{ k: "chain", n: 1 }, { k: "draw", n: 1 }] } },
  { id: "lentille", name: "Lentille", prism: "eclat", type: "sort", cost: 1, rarity: "commune", art: "c_lentille",
    effects: [{ k: "echo" }], up: { cost: 0 } },
  { id: "surcharge", name: "Surcharge", prism: "eclat", type: "sort", cost: 0, rarity: "commune", art: "c_surcharge",
    effects: [{ k: "energy", n: 2 }], exhaust: true, up: { effects: [{ k: "energy", n: 3 }] } },
  { id: "rayon_or", name: "Rayon d'or", prism: "eclat", type: "attaque", cost: 1, rarity: "commune", art: "c_rayon_or",
    effects: [{ k: "dmg", n: 3, perChain: 3 }], up: { effects: [{ k: "dmg", n: 5, perChain: 4 }] } },
  { id: "kaleidoscope", name: "Kaléidoscope", prism: "eclat", type: "sort", cost: 1, rarity: "commune", art: "c_kaleidoscope",
    effects: [{ k: "draw", n: 3 }], exhaust: true, up: { cost: 0 } },
  { id: "diffraction", name: "Diffraction", prism: "eclat", type: "attaque", cost: 2, rarity: "rare", art: "c_diffraction",
    effects: [{ k: "dmg", n: 4, hits: 2, all: true }], up: { effects: [{ k: "dmg", n: 6, hits: 2, all: true }] } },
  { id: "cristallisation", name: "Cristallisation", prism: "eclat", type: "pouvoir", cost: 2, rarity: "rare", art: "c_cristallisation",
    effects: [{ k: "power", id: "cristallisation", n: 1 }], up: { cost: 1 } },
  { id: "arc_en_ciel", name: "Arc-en-ciel", prism: "eclat", type: "attaque", cost: 2, rarity: "rare", art: "c_arc_en_ciel",
    effects: [{ k: "rainbow", n: 6 }], up: { effects: [{ k: "rainbow", n: 9 }] } },
  { id: "aube", name: "Aube", prism: "eclat", type: "pouvoir", cost: 3, rarity: "legendaire", art: "c_aube",
    effects: [{ k: "power", id: "aube", n: 1 }], up: { cost: 2 } },
  { id: "eclipse", name: "Éclipse", prism: "eclat", type: "attaque", cost: 2, rarity: "legendaire", art: "c_eclipse",
    effects: [{ k: "dmg", n: 10, perChain: 5 }], exhaust: true, up: { effects: [{ k: "dmg", n: 14, perChain: 6 }] } },

  // ───────── FARDEAUX ─────────
  { id: "felure", name: "Fêlure", prism: null, type: "fardeau", cost: 0, rarity: "fardeau", art: "felure", unplayable: true,
    effects: [], up: {} },
  { id: "cendre_froide", name: "Cendre froide", prism: null, type: "fardeau", cost: 0, rarity: "fardeau", art: "cendre", unplayable: true,
    effects: [], up: {} },
];

const BY_ID = new Map(CARDS.map((c) => [c.id, c]));

export function cardDef(id: string): CardDef {
  const d = BY_ID.get(id);
  if (!d) throw new Error(`Carte inconnue : ${id}`);
  return d;
}

export const STARTER_DECK: readonly string[] = [
  "etincelle", "etincelle", "etincelle", "etincelle",
  "garde_ecume", "garde_ecume", "garde_ecume", "garde_ecume",
  "fouet_ronce", "ecorce", "facette",
];

export const REWARD_POOL = CARDS.filter((c) => c.rarity === "commune" || c.rarity === "rare" || c.rarity === "legendaire");
