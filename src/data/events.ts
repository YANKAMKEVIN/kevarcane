import type { EventDef } from "../engine/types";

export const EVENTS: readonly EventDef[] = [
  { id: "oasis", title: "L'oasis aux miroirs", art: "fond_dunes",
    text: "Une source parfaitement immobile reflète un ciel qui n'est pas le tien. Dans l'eau, ton reflet te tend une carte.",
    choices: [
      { label: "Boire à la source", detail: "Soigne 20 PV.", effects: [{ k: "hp", n: 20 }] },
      { label: "Prendre la carte du reflet", detail: "Obtiens une carte rare. Perds 6 PV.", effects: [{ k: "randomCard", rarity: "rare" }, { k: "hp", n: -6 }] },
    ] },
  { id: "caravane", title: "La caravane renversée", art: "fond_dunes",
    text: "Une caravane gît sur le flanc. Des coffres éventrés, des traces de griffes… et quelque chose qui respire encore sous la bâche.",
    choices: [
      { label: "Fouiller les coffres", detail: "Gagne 60 pièces. Un combat t'attend.", effects: [{ k: "gold", n: 60 }, { k: "fight", kind: "normal" }] },
      { label: "Passer ton chemin", detail: "Rien ne se passe.", effects: [] },
    ] },
  { id: "verrier", title: "Le vieux verrier", art: "fond_marchand",
    text: "Un artisan aux mains de cristal propose de retravailler tes sorts. « Le verre se souvient de chaque flamme », dit-il.",
    choices: [
      { label: "Retravailler deux cartes", detail: "Améliore 2 cartes au hasard. Coûte 40 pièces.", needGold: 40, effects: [{ k: "gold", n: -40 }, { k: "upgradeRandom", n: 2 }] },
      { label: "Lui offrir une carte simple", detail: "Retire 1 carte de base de ton deck.", effects: [{ k: "removeBase", n: 1 }] },
      { label: "Partir", detail: "Rien ne se passe.", effects: [] },
    ] },
  { id: "autel", title: "L'autel fêlé", art: "fond_sylve",
    text: "Sur un autel de quartz, un prisme pulse faiblement. Il pourrait te rendre plus fort… ou te fissurer.",
    choices: [
      { label: "Saisir le prisme", detail: "Obtiens un talisman. Ajoute une Fêlure à ton deck.", effects: [{ k: "relic" }, { k: "curse", id: "felure" }] },
      { label: "Prier", detail: "+6 PV max.", effects: [{ k: "maxHp", n: 6 }] },
    ] },
  { id: "lucioles", title: "Le bal des lucioles", art: "fond_sylve",
    text: "Des lucioles tournoient en spirale et murmurent des formules anciennes.",
    choices: [
      { label: "Danser avec elles", detail: "Améliore 1 carte au hasard. Soigne 8 PV.", effects: [{ k: "upgradeRandom", n: 1 }, { k: "hp", n: 8 }] },
      { label: "En capturer une", detail: "Obtiens une carte commune et 25 pièces.", effects: [{ k: "randomCard", rarity: "commune" }, { k: "gold", n: 25 }] },
    ] },
  { id: "duelliste", title: "Le duelliste masqué", art: "fond_citadelle",
    text: "Un escrimeur au masque de porcelaine barre le pont. « Un duel, ou ta bourse. »",
    choices: [
      { label: "Accepter le duel", detail: "Combat d'élite. Récompense d'élite.", effects: [{ k: "fight", kind: "elite" }] },
      { label: "Payer 50 pièces", detail: "Passe sans combattre.", needGold: 50, effects: [{ k: "gold", n: -50 }] },
      { label: "Forcer le passage", detail: "Perds 12 PV.", effects: [{ k: "hp", n: -12 }] },
    ] },
  { id: "bibliotheque", title: "La bibliothèque engloutie", art: "fond_citadelle",
    text: "Des grimoires flottent dans l'air comme des méduses. L'un d'eux s'ouvre devant toi.",
    choices: [
      { label: "Lire le grimoire", detail: "Obtiens une carte légendaire. Perds 10 PV max.", effects: [{ k: "randomCard", rarity: "legendaire" }, { k: "maxHp", n: -10 }] },
      { label: "Déchirer une page", detail: "Retire 2 cartes de base.", effects: [{ k: "removeBase", n: 2 }] },
    ] },
  { id: "forge", title: "La forge d'étoiles", art: "fond_feu",
    text: "Une enclume reçoit des étoiles filantes. La chaleur est insoutenable.",
    choices: [
      { label: "Forger", detail: "Améliore 3 cartes au hasard. Perds 15 PV.", effects: [{ k: "upgradeRandom", n: 3 }, { k: "hp", n: -15 }] },
      { label: "Récupérer des éclats", detail: "Gagne 45 pièces.", effects: [{ k: "gold", n: 45 }] },
    ] },
];

const BY_ID = new Map(EVENTS.map((e) => [e.id, e]));
export function eventDef(id: string): EventDef {
  const d = BY_ID.get(id);
  if (!d) throw new Error(`Événement inconnu : ${id}`);
  return d;
}
