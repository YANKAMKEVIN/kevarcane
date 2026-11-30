package dev.kevin.kevarcane.domain.data

import dev.kevin.kevarcane.domain.model.RelicDef
import dev.kevin.kevarcane.domain.model.RelicRarity

/** Les talismans (ordre du jeu web : il compte pour les tirages). */
object Relics {
    val ALL: List<RelicDef> =
        listOf(
            RelicDef(
                "lanterne",
                "Lanterne prismatique",
                "Vos Fusions infligent 4 dégâts supplémentaires à tous les ennemis.",
                RelicRarity.DEPART,
                "t_lanterne",
            ),
            RelicDef("sablier", "Sablier nacré", "+1 énergie au premier tour de chaque combat.", RelicRarity.COMMUNE, "t_sablier"),
            RelicDef(
                "coquillage",
                "Coquillage chantant",
                "Commencez chaque combat avec 8 de bouclier.",
                RelicRarity.COMMUNE,
                "t_coquillage",
            ),
            RelicDef(
                "braise",
                "Braise éternelle",
                "Au début du combat, inflige 2 Brûlure à tous les ennemis.",
                RelicRarity.COMMUNE,
                "t_braise",
            ),
            RelicDef("gland", "Gland de cristal", "+10 PV max.", RelicRarity.COMMUNE, "t_gland"),
            RelicDef("bourse", "Bourse de velours", "Tout coûte 20 % de moins chez les marchands.", RelicRarity.COMMUNE, "t_bourse"),
            RelicDef("dague", "Dague de verre", "Votre première attaque de chaque tour inflige +4 dégâts.", RelicRarity.COMMUNE, "t_dague"),
            RelicDef("tisane", "Tisane lumineuse", "Se reposer au feu de camp soigne 12 PV de plus.", RelicRarity.COMMUNE, "t_tisane"),
            RelicDef("graine", "Graine dorée", "Récupérez 5 PV après chaque combat gagné.", RelicRarity.COMMUNE, "t_graine"),
            RelicDef("carte_ciel", "Carte du ciel", "Les élites rapportent 25 pièces de plus.", RelicRarity.COMMUNE, "t_carte_ciel"),
            RelicDef("plume", "Plume de phénix", "Une fois par voyage, revenez à la vie avec 40 % de vos PV.", RelicRarity.RARE, "t_plume"),
            RelicDef("oeil", "Œil de verre", "Les Fusions se déclenchent dès une Résonance de 2.", RelicRarity.RARE, "t_oeil"),
            RelicDef("sceau", "Sceau solaire", "Les cartes Éclat ajoutent +1 Résonance supplémentaire.", RelicRarity.RARE, "t_sceau"),
            RelicDef("miroir", "Miroir de poche", "Après chaque Fusion, piochez 1 carte.", RelicRarity.RARE, "t_miroir"),
            RelicDef("couronne", "Couronne de prismes", "+1 énergie à chaque tour.", RelicRarity.BOSS, "t_couronne"),
        )

    private val byId = ALL.associateBy { it.id }

    fun def(id: String): RelicDef = byId[id] ?: throw IllegalArgumentException("Talisman inconnu : $id")

    fun exists(id: String): Boolean = id in byId
}
