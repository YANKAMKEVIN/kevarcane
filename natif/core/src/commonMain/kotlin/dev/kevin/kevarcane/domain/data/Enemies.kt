package dev.kevin.kevarcane.domain.data

import dev.kevin.kevarcane.domain.model.Encounters
import dev.kevin.kevarcane.domain.model.EnemyAi
import dev.kevin.kevarcane.domain.model.EnemyDef
import dev.kevin.kevarcane.domain.model.EnemyEffect
import dev.kevin.kevarcane.domain.model.EnemyMove
import dev.kevin.kevarcane.domain.model.Intent
import dev.kevin.kevarcane.domain.model.Intent.ATTAQUE
import dev.kevin.kevarcane.domain.model.Intent.ATTAQUE_MALUS
import dev.kevin.kevarcane.domain.model.Intent.BUFF
import dev.kevin.kevarcane.domain.model.Intent.DEFENSE
import dev.kevin.kevarcane.domain.model.Intent.INVOCATION
import dev.kevin.kevarcane.domain.model.Intent.MALUS
import dev.kevin.kevarcane.domain.model.Phase2
import dev.kevin.kevarcane.domain.model.StatusKey
import dev.kevin.kevarcane.domain.model.Tier

private fun mv(
    id: String,
    name: String,
    intent: Intent,
    vararg fx: EnemyEffect,
) = EnemyMove(id, name, intent, fx.toList())

private fun atk(
    n: Int,
    hits: Int = 1,
) = EnemyEffect.Atk(n, hits)

private fun block(n: Int) = EnemyEffect.Block(n)

private fun str(n: Int) = EnemyEffect.Str(n)

private fun heal(n: Int) = EnemyEffect.Heal(n)

private fun burn(n: Int) = EnemyEffect.Debuff(StatusKey.BURN, n)

private fun frost(n: Int) = EnemyEffect.Debuff(StatusKey.FROST, n)

private fun fragile(n: Int) = EnemyEffect.Debuff(StatusKey.FRAGILE, n)

private fun cycle(vararg order: String) = EnemyAi.Cycle(order.toList())

private fun random(vararg w: Pair<String, Int>) = EnemyAi.Random(w.toList(), noRepeat = true)

/** Le bestiaire des trois actes (ordre et valeurs du jeu web). */
object Enemies {
    val ALL: List<EnemyDef> = act1() + act2() + act3()

    @Suppress("LongMethod") // table de données recopiée du jeu web
    private fun act1() =
        listOf(
            EnemyDef(
                "scarabee",
                "Scarabée d'opale",
                Tier.NORMAL,
                1,
                36..40,
                listOf(mv("pince", "Pince nacrée", ATTAQUE, atk(9)), mv("carapace", "Carapace", DEFENSE, block(9), atk(4))),
                cycle("pince", "carapace"),
                art = "scarabee_opale",
                lore = "Sa carapace renvoie la lune en mille couleurs.",
            ),
            EnemyDef(
                "nomade",
                "Nomade des sables",
                Tier.NORMAL,
                1,
                20..24,
                listOf(mv("taillade", "Taillade", ATTAQUE, atk(4, 2)), mv("sable", "Sable aux yeux", ATTAQUE_MALUS, atk(4), frost(1))),
                random("taillade" to 60, "sable" to 40),
                art = "nomade_sable",
                lore = "Une silhouette de sable qui ne laisse aucune trace.",
            ),
            EnemyDef(
                "golem",
                "Golem des dunes",
                Tier.NORMAL,
                1,
                46..50,
                listOf(mv("fortifier", "Se fortifier", BUFF, block(10), str(2)), mv("ecrasement", "Écrasement", ATTAQUE, atk(12))),
                cycle("ecrasement", "ecrasement", "fortifier"),
                opener = "fortifier",
                art = "golem_dune",
                lore = "Il dort mille ans, puis frappe une seule fois.",
            ),
            EnemyDef(
                "vautour",
                "Vautour de braise",
                Tier.NORMAL,
                1,
                26..30,
                listOf(
                    mv("serres", "Serres", ATTAQUE, atk(7)),
                    mv("pique", "Piqué", ATTAQUE, atk(3, 3)),
                    mv("braises", "Pluie de braises", MALUS, burn(3)),
                ),
                random("serres" to 40, "pique" to 35, "braises" to 25),
                art = "vautour_braise",
                lore = "Là où il plane, le sable se change en verre.",
            ),
            EnemyDef(
                "sentinelle",
                "Sentinelle d'obélisque",
                Tier.ELITE,
                1,
                80..84,
                listOf(
                    mv("regard", "Regard de cristal", ATTAQUE_MALUS, atk(7), fragile(1)),
                    mv("rayon", "Rayon runique", ATTAQUE, atk(15)),
                    mv("runes", "Runes d'éveil", BUFF, block(14), str(2)),
                ),
                cycle("regard", "rayon", "runes"),
                art = "sentinelle",
                lore = "Elle garde la route du Phare depuis avant les étoiles.",
            ),
            EnemyDef(
                "reine_mirage",
                "La Reine Mirage",
                Tier.BOSS,
                1,
                170..170,
                listOf(
                    mv("voile", "Voile de soie", ATTAQUE, atk(6, 2)),
                    mv("chaleur", "Chaleur écrasante", MALUS, burn(4), block(10)),
                    mv("mirage", "Mirage", INVOCATION, EnemyEffect.Summon("nomade")),
                    mv("solaire", "Éclat solaire", ATTAQUE, atk(19)),
                ),
                cycle("voile", "chaleur", "solaire", "mirage"),
                phase2 = Phase2(0.5, cycle("solaire", "voile", "chaleur"), "« Tu vois enfin mon vrai visage… »"),
                art = "reine_mirage",
                lore = "Souveraine de chaleur et de reflets. Elle n'existe peut-être pas.",
            ),
        )

    @Suppress("LongMethod") // table de données recopiée du jeu web
    private fun act2() =
        listOf(
            EnemyDef(
                "cerf",
                "Cerf de verre",
                Tier.NORMAL,
                2,
                49..53,
                listOf(
                    mv("charge", "Charge", ATTAQUE, atk(15)),
                    mv("bramer", "Bramer", BUFF, str(3)),
                    mv("bois", "Bois de vitrail", ATTAQUE, atk(8), block(8)),
                ),
                random("charge" to 40, "bramer" to 20, "bois" to 40),
                art = "cerf_verre",
                lore = "Ses bois tintent comme des carillons avant la charge.",
            ),
            EnemyDef(
                "essaim",
                "Essaim d'éclats",
                Tier.NORMAL,
                2,
                30..33,
                listOf(mv("nuee", "Nuée coupante", ATTAQUE, atk(2, 5)), mv("dispersion", "Dispersion", DEFENSE, block(10))),
                random("nuee" to 70, "dispersion" to 30),
                art = "essaim_eclats",
                lore = "Mille ailes de verre, une seule faim.",
            ),
            EnemyDef(
                "spectre",
                "Spectre sylvestre",
                Tier.NORMAL,
                2,
                40..44,
                listOf(
                    mv("lamentation", "Lamentation", MALUS, frost(2), fragile(2)),
                    mv("griffe", "Griffe de racine", ATTAQUE, atk(13)),
                    mv("lucioles", "Lucioles volées", ATTAQUE_MALUS, atk(7), EnemyEffect.AddCard("felure", 1)),
                ),
                cycle("lamentation", "griffe", "lucioles", "griffe"),
                art = "spectre_sylve",
                lore = "Il collectionne les lumières perdues.",
            ),
            EnemyDef(
                "jardinier",
                "Jardinier automate",
                Tier.NORMAL,
                2,
                55..58,
                listOf(
                    mv("taille", "Taille sévère", ATTAQUE, atk(9, 2)),
                    mv("arroser", "Arrosage", DEFENSE, heal(10), EnemyEffect.BlockAll(8)),
                ),
                cycle("taille", "arroser", "taille"),
                art = "jardinier",
                lore = "Il taille tout ce qui dépasse. Surtout les voyageurs.",
            ),
            EnemyDef(
                "chimere",
                "Chimère de cristal",
                Tier.ELITE,
                2,
                123..128,
                listOf(
                    mv("rugissement", "Rugissement", BUFF, str(3), fragile(2)),
                    mv("morsure", "Morsure de quartz", ATTAQUE, atk(20)),
                    mv("ailes", "Ailes tranchantes", ATTAQUE, atk(6, 3)),
                ),
                cycle("rugissement", "morsure", "ailes"),
                art = "chimere",
                lore = "Trois bêtes, un seul cœur de quartz.",
            ),
            EnemyDef(
                "arbre_prisme",
                "L'Arbre-Prisme",
                Tier.BOSS,
                2,
                264..264,
                listOf(
                    mv("ronces", "Ronces de verre", ATTAQUE, atk(8, 3)),
                    mv("seve", "Sève ancienne", DEFENSE, heal(18), block(18)),
                    mv("prismes", "Pluie de prismes", ATTAQUE_MALUS, atk(16), burn(3)),
                    mv("graines", "Graines d'éclats", INVOCATION, EnemyEffect.Summon("essaim")),
                ),
                cycle("ronces", "prismes", "seve", "graines"),
                phase2 = Phase2(0.5, cycle("prismes", "ronces", "ronces", "seve"), "Les racines se tordent. La forêt entière s'éveille."),
                art = "arbre_prisme",
                lore = "Le plus vieil être de la Sylve. Il a bu la lumière du Phare.",
            ),
        )

    @Suppress("LongMethod") // table de données recopiée du jeu web
    private fun act3() =
        listOf(
            EnemyDef(
                "chevalier",
                "Chevalier d'éclipse",
                Tier.NORMAL,
                3,
                67..70,
                listOf(
                    mv("taille", "Taille noire", ATTAQUE, atk(18)),
                    mv("garde", "Garde d'obsidienne", BUFF, block(16), str(2)),
                    mv("fente", "Fente", ATTAQUE_MALUS, atk(10), fragile(2)),
                ),
                cycle("fente", "taille", "garde"),
                art = "chevalier_eclipse",
                lore = "Il a juré de garder la nuit éternelle.",
            ),
            EnemyDef(
                "oeil",
                "Œil du vide",
                Tier.NORMAL,
                3,
                51..55,
                listOf(
                    mv("regard", "Regard du vide", MALUS, frost(2), fragile(2)),
                    mv("rayon", "Rayon d'encre", ATTAQUE, atk(19)),
                    mv("vide", "Appel du vide", MALUS, EnemyEffect.AddCard("felure", 2)),
                ),
                random("regard" to 30, "rayon" to 50, "vide" to 20),
                art = "oeil_vide",
                lore = "Il ne cligne jamais.",
            ),
            EnemyDef(
                "horloger",
                "Horloger d'ombre",
                Tier.NORMAL,
                3,
                49..53,
                listOf(mv("aiguilles", "Aiguilles", ATTAQUE, atk(4, 4)), mv("remontoir", "Remontoir", BUFF, str(3), block(10))),
                cycle("aiguilles", "remontoir", "aiguilles"),
                art = "horloger",
                lore = "Chaque seconde qu'il vole devient une lame.",
            ),
            EnemyDef(
                "mime",
                "Mime-miroir",
                Tier.NORMAL,
                3,
                56..60,
                listOf(
                    mv("reflet", "Reflet", DEFENSE, EnemyEffect.Thorns(3), block(12)),
                    mv("pantomime", "Pantomime", ATTAQUE, atk(14)),
                    mv("rire", "Rire brisé", ATTAQUE_MALUS, atk(8), fragile(2)),
                ),
                cycle("reflet", "pantomime", "rire"),
                art = "mime_miroir",
                lore = "Il rit de tes coups avec ton propre visage.",
            ),
            EnemyDef(
                "hydre",
                "Hydre de nuit",
                Tier.ELITE,
                3,
                164..169,
                listOf(
                    mv("morsures", "Triple morsure", ATTAQUE, atk(8, 3)),
                    mv("regenere", "Régénération", BUFF, heal(22), str(2)),
                    mv("souffle", "Souffle stellaire", ATTAQUE_MALUS, atk(15), burn(4)),
                ),
                cycle("morsures", "souffle", "regenere"),
                art = "hydre_nuit",
                lore = "Chaque tête rêve d'un ciel sans soleil.",
            ),
            EnemyDef(
                "souverain",
                "Le Souverain d'Éclipse",
                Tier.BOSS,
                3,
                370..370,
                listOf(
                    mv("eteindre", "Éteindre", MALUS, frost(2), fragile(2), EnemyEffect.AddCard("felure", 1)),
                    mv("nuit", "Nuit sans fin", ATTAQUE, atk(7, 4)),
                    mv("couronne", "Couronne noire", BUFF, str(3), block(24)),
                    mv("eclipse", "Grande Éclipse", ATTAQUE, atk(30)),
                ),
                cycle("eteindre", "nuit", "couronne", "eclipse"),
                phase2 = Phase2(0.5, cycle("nuit", "eclipse", "couronne"), "« Alors brûle avec ta lumière ! »"),
                art = "souverain_eclipse",
                lore = "Il a éteint le Phare-Monde pour régner sur une nuit sans fin.",
            ),
        )

    private val byId: Map<String, EnemyDef> = ALL.associateBy { it.id }

    fun def(id: String): EnemyDef = byId[id] ?: throw IllegalArgumentException("Ennemi inconnu : $id")

    fun exists(id: String): Boolean = id in byId

    /** Rencontres par acte. */
    val ENCOUNTERS: Map<Int, Encounters> =
        mapOf(
            1 to
                Encounters(
                    easy = listOf(listOf("scarabee"), listOf("nomade", "nomade"), listOf("vautour")),
                    normal =
                        listOf(
                            listOf("golem"),
                            listOf("vautour", "nomade"),
                            listOf("scarabee", "nomade"),
                            listOf("vautour", "vautour"),
                        ),
                    elite = listOf(listOf("sentinelle")),
                    boss = listOf("reine_mirage"),
                ),
            2 to
                Encounters(
                    easy = listOf(listOf("cerf"), listOf("essaim", "essaim"), listOf("spectre")),
                    normal =
                        listOf(
                            listOf("jardinier", "essaim"),
                            listOf("cerf", "essaim"),
                            listOf("spectre", "essaim"),
                            listOf("jardinier", "spectre"),
                            listOf("cerf", "spectre"),
                        ),
                    elite = listOf(listOf("chimere")),
                    boss = listOf("arbre_prisme"),
                ),
            3 to
                Encounters(
                    easy = listOf(listOf("chevalier"), listOf("oeil"), listOf("horloger", "oeil")),
                    normal =
                        listOf(
                            listOf("chevalier", "oeil"),
                            listOf("mime", "horloger"),
                            listOf("horloger", "horloger"),
                            listOf("mime", "oeil"),
                            listOf("chevalier", "mime"),
                        ),
                    elite = listOf(listOf("hydre")),
                    boss = listOf("souverain"),
                ),
        )

    fun encounters(act: Int): Encounters = ENCOUNTERS.getValue(act)
}
