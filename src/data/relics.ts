import type { RelicDef } from "../engine/types";

export const RELICS: readonly RelicDef[] = [
  { id: "lanterne", name: "Lanterne prismatique", rarity: "depart", art: "t_lanterne", text: "Vos Fusions infligent 4 dégâts supplémentaires à tous les ennemis." },
  { id: "sablier", name: "Sablier nacré", rarity: "commune", art: "t_sablier", text: "+1 énergie au premier tour de chaque combat." },
  { id: "coquillage", name: "Coquillage chantant", rarity: "commune", art: "t_coquillage", text: "Commencez chaque combat avec 8 de bouclier." },
  { id: "braise", name: "Braise éternelle", rarity: "commune", art: "t_braise", text: "Au début du combat, inflige 2 Brûlure à tous les ennemis." },
  { id: "gland", name: "Gland de cristal", rarity: "commune", art: "t_gland", text: "+10 PV max." },
  { id: "bourse", name: "Bourse de velours", rarity: "commune", art: "t_bourse", text: "Tout coûte 20 % de moins chez les marchands." },
  { id: "dague", name: "Dague de verre", rarity: "commune", art: "t_dague", text: "Votre première attaque de chaque tour inflige +4 dégâts." },
  { id: "tisane", name: "Tisane lumineuse", rarity: "commune", art: "t_tisane", text: "Se reposer au feu de camp soigne 12 PV de plus." },
  { id: "graine", name: "Graine dorée", rarity: "commune", art: "t_graine", text: "Récupérez 5 PV après chaque combat gagné." },
  { id: "carte_ciel", name: "Carte du ciel", rarity: "commune", art: "t_carte_ciel", text: "Les élites rapportent 25 pièces de plus." },
  { id: "plume", name: "Plume de phénix", rarity: "rare", art: "t_plume", text: "Une fois par voyage, revenez à la vie avec 40 % de vos PV." },
  { id: "oeil", name: "Œil de verre", rarity: "rare", art: "t_oeil", text: "Les Fusions se déclenchent dès une Résonance de 2." },
  { id: "sceau", name: "Sceau solaire", rarity: "rare", art: "t_sceau", text: "Les cartes Éclat ajoutent +1 Résonance supplémentaire." },
  { id: "miroir", name: "Miroir de poche", rarity: "rare", art: "t_miroir", text: "Après chaque Fusion, piochez 1 carte." },
  { id: "couronne", name: "Couronne de prismes", rarity: "boss", art: "t_couronne", text: "+1 énergie à chaque tour." },
];

const BY_ID = new Map(RELICS.map((r) => [r.id, r]));
export function relicDef(id: string): RelicDef {
  const d = BY_ID.get(id);
  if (!d) throw new Error(`Talisman inconnu : ${id}`);
  return d;
}
