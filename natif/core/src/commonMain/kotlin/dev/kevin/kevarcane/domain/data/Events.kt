package dev.kevin.kevarcane.domain.data

import dev.kevin.kevarcane.domain.model.CombatKind
import dev.kevin.kevarcane.domain.model.EventChoice
import dev.kevin.kevarcane.domain.model.EventDef
import dev.kevin.kevarcane.domain.model.Rarity
import dev.kevin.kevarcane.domain.model.RunEffect.Curse
import dev.kevin.kevarcane.domain.model.RunEffect.Fight
import dev.kevin.kevarcane.domain.model.RunEffect.Gold
import dev.kevin.kevarcane.domain.model.RunEffect.Hp
import dev.kevin.kevarcane.domain.model.RunEffect.MaxHp
import dev.kevin.kevarcane.domain.model.RunEffect.RandomCard
import dev.kevin.kevarcane.domain.model.RunEffect.Relic
import dev.kevin.kevarcane.domain.model.RunEffect.RemoveBase
import dev.kevin.kevarcane.domain.model.RunEffect.UpgradeRandom

/** Les événements « Mystère » de la carte (ordre du jeu web). */
object Events {
    val ALL: List<EventDef> =
        listOf(
            EventDef(
                "oasis",
                "L'oasis aux miroirs",
                "Une source parfaitement immobile reflète un ciel qui n'est pas le tien. Dans l'eau, ton reflet te tend une carte.",
                listOf(
                    EventChoice("Boire à la source", "Soigne 20 PV.", listOf(Hp(20))),
                    EventChoice(
                        "Prendre la carte du reflet",
                        "Obtiens une carte rare. Perds 6 PV.",
                        listOf(RandomCard(Rarity.RARE), Hp(-6)),
                    ),
                ),
                "fond_dunes",
            ),
            EventDef(
                "caravane",
                "La caravane renversée",
                "Une caravane gît sur le flanc. Des coffres éventrés, des traces de griffes… " +
                    "et quelque chose qui respire encore sous la bâche.",
                listOf(
                    EventChoice("Fouiller les coffres", "Gagne 60 pièces. Un combat t'attend.", listOf(Gold(60), Fight(CombatKind.NORMAL))),
                    EventChoice("Passer ton chemin", "Rien ne se passe.", emptyList()),
                ),
                "fond_dunes",
            ),
            EventDef(
                "verrier",
                "Le vieux verrier",
                "Un artisan aux mains de cristal propose de retravailler tes sorts. « Le verre se souvient de chaque flamme », dit-il.",
                listOf(
                    EventChoice(
                        "Retravailler deux cartes",
                        "Améliore 2 cartes au hasard. Coûte 40 pièces.",
                        listOf(Gold(-40), UpgradeRandom(2)),
                        needGold = 40,
                    ),
                    EventChoice("Lui offrir une carte simple", "Retire 1 carte de base de ton deck.", listOf(RemoveBase(1))),
                    EventChoice("Partir", "Rien ne se passe.", emptyList()),
                ),
                "fond_marchand",
            ),
            EventDef(
                "autel",
                "L'autel fêlé",
                "Sur un autel de quartz, un prisme pulse faiblement. Il pourrait te rendre plus fort… ou te fissurer.",
                listOf(
                    EventChoice("Saisir le prisme", "Obtiens un talisman. Ajoute une Fêlure à ton deck.", listOf(Relic, Curse("felure"))),
                    EventChoice("Prier", "+6 PV max.", listOf(MaxHp(6))),
                ),
                "fond_sylve",
            ),
            EventDef(
                "lucioles",
                "Le bal des lucioles",
                "Des lucioles tournoient en spirale et murmurent des formules anciennes.",
                listOf(
                    EventChoice("Danser avec elles", "Améliore 1 carte au hasard. Soigne 8 PV.", listOf(UpgradeRandom(1), Hp(8))),
                    EventChoice("En capturer une", "Obtiens une carte commune et 25 pièces.", listOf(RandomCard(Rarity.COMMUNE), Gold(25))),
                ),
                "fond_sylve",
            ),
            EventDef(
                "duelliste",
                "Le duelliste masqué",
                "Un escrimeur au masque de porcelaine barre le pont. « Un duel, ou ta bourse. »",
                listOf(
                    EventChoice("Accepter le duel", "Combat d'élite. Récompense d'élite.", listOf(Fight(CombatKind.ELITE))),
                    EventChoice("Payer 50 pièces", "Passe sans combattre.", listOf(Gold(-50)), needGold = 50),
                    EventChoice("Forcer le passage", "Perds 12 PV.", listOf(Hp(-12))),
                ),
                "fond_citadelle",
            ),
            EventDef(
                "bibliotheque",
                "La bibliothèque engloutie",
                "Des grimoires flottent dans l'air comme des méduses. L'un d'eux s'ouvre devant toi.",
                listOf(
                    EventChoice(
                        "Lire le grimoire",
                        "Obtiens une carte légendaire. Perds 10 PV max.",
                        listOf(RandomCard(Rarity.LEGENDAIRE), MaxHp(-10)),
                    ),
                    EventChoice("Déchirer une page", "Retire 2 cartes de base.", listOf(RemoveBase(2))),
                ),
                "fond_citadelle",
            ),
            EventDef(
                "forge",
                "La forge d'étoiles",
                "Une enclume reçoit des étoiles filantes. La chaleur est insoutenable.",
                listOf(
                    EventChoice("Forger", "Améliore 3 cartes au hasard. Perds 15 PV.", listOf(UpgradeRandom(3), Hp(-15))),
                    EventChoice("Récupérer des éclats", "Gagne 45 pièces.", listOf(Gold(45))),
                ),
                "fond_feu",
            ),
        )

    private val byId = ALL.associateBy { it.id }

    fun def(id: String): EventDef = byId[id] ?: throw IllegalArgumentException("Événement inconnu : $id")

    fun exists(id: String): Boolean = id in byId
}
