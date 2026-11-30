package dev.kevin.kevarcane.domain.data

import dev.kevin.kevarcane.domain.model.CardDef
import dev.kevin.kevarcane.domain.model.CardType
import dev.kevin.kevarcane.domain.model.CardType.ATTAQUE
import dev.kevin.kevarcane.domain.model.CardType.POUVOIR
import dev.kevin.kevarcane.domain.model.CardType.SORT
import dev.kevin.kevarcane.domain.model.Effect
import dev.kevin.kevarcane.domain.model.PowerId
import dev.kevin.kevarcane.domain.model.Prism
import dev.kevin.kevarcane.domain.model.Prism.BRAISE
import dev.kevin.kevarcane.domain.model.Prism.ECLAT
import dev.kevin.kevarcane.domain.model.Prism.MAREE
import dev.kevin.kevarcane.domain.model.Prism.SEVE
import dev.kevin.kevarcane.domain.model.Rarity
import dev.kevin.kevarcane.domain.model.Rarity.BASE
import dev.kevin.kevarcane.domain.model.Rarity.COMMUNE
import dev.kevin.kevarcane.domain.model.Rarity.LEGENDAIRE
import dev.kevin.kevarcane.domain.model.Rarity.RARE
import dev.kevin.kevarcane.domain.model.StatusKey
import dev.kevin.kevarcane.domain.model.Upgrade

// Petites fabriques d'effets, au plus près de l'écriture du jeu web.
private fun dmg(
    n: Int,
    perChain: Int = 0,
    hits: Int = 1,
    all: Boolean = false,
) = Effect.Dmg(n, perChain, hits, all)

private fun block(
    n: Int,
    perChain: Int = 0,
) = Effect.Block(n, perChain)

private fun draw(n: Int) = Effect.Draw(n)

private fun burn(
    n: Int,
    all: Boolean = false,
) = Effect.Debuff(StatusKey.BURN, n, all)

private fun frost(
    n: Int,
    all: Boolean = false,
) = Effect.Debuff(StatusKey.FROST, n, all)

private fun fragile(
    n: Int,
    all: Boolean = false,
) = Effect.Debuff(StatusKey.FRAGILE, n, all)

private fun power(
    id: PowerId,
    n: Int,
) = Effect.Power(id, n)

@Suppress("LongParameterList")
private fun card(
    id: String,
    name: String,
    prism: Prism?,
    type: CardType,
    cost: Int,
    rarity: Rarity,
    effects: List<Effect>,
    up: Upgrade,
    exhaust: Boolean = false,
    art: String = "c_$id",
) = CardDef(id, name, prism, type, cost, rarity, effects, up, exhaust = exhaust, art = art)

private fun up(vararg effects: Effect) = Upgrade(effects = effects.toList())

/** Les 40 cartes de l'Arcaniste et les fardeaux (ordre du jeu web : il compte pour les tirages). */
object Cards {
    val ALL: List<CardDef> =
        listOf(
            // ───────── BRAISE ─────────
            card("etincelle", "Étincelle", BRAISE, ATTAQUE, 1, BASE, listOf(dmg(6)), up(dmg(9))),
            card("trait_braise", "Trait de braise", BRAISE, ATTAQUE, 1, COMMUNE, listOf(dmg(4, perChain = 2)), up(dmg(5, perChain = 3))),
            card("souffle", "Souffle ardent", BRAISE, ATTAQUE, 2, COMMUNE, listOf(dmg(8, all = true)), up(dmg(11, all = true))),
            card("brasier", "Brasier", BRAISE, ATTAQUE, 1, COMMUNE, listOf(dmg(5), burn(3)), up(dmg(6), burn(5))),
            card(
                "lame_rouge",
                "Lame rougeoyante",
                BRAISE,
                ATTAQUE,
                0,
                COMMUNE,
                listOf(dmg(3), Effect.IfChain(2, listOf(dmg(3)))),
                up(dmg(4), Effect.IfChain(2, listOf(dmg(5)))),
            ),
            card("cendres", "Pluie de cendres", BRAISE, SORT, 1, COMMUNE, listOf(burn(4, all = true)), up(burn(6, all = true))),
            card("detonation", "Détonation", BRAISE, ATTAQUE, 1, RARE, listOf(Effect.Detonate(2)), up(Effect.Detonate(3))),
            card("feu_interieur", "Feu intérieur", BRAISE, POUVOIR, 1, RARE, listOf(Effect.Strength(2)), up(Effect.Strength(3))),
            card(
                "fournaise",
                "Fournaise",
                BRAISE,
                POUVOIR,
                2,
                RARE,
                listOf(power(PowerId.FOURNAISE, 2)),
                up(power(PowerId.FOURNAISE, 3)),
            ),
            card(
                "volcan",
                "Colère du volcan",
                BRAISE,
                ATTAQUE,
                3,
                LEGENDAIRE,
                listOf(dmg(24), burn(4)),
                up(dmg(32), burn(6)),
                exhaust = true,
            ),
            // ───────── MARÉE ─────────
            card("garde_ecume", "Garde d'écume", MAREE, SORT, 1, BASE, listOf(block(5)), up(block(8))),
            card("vague", "Vague", MAREE, SORT, 1, COMMUNE, listOf(block(4), draw(1)), up(block(6), draw(1))),
            card("ressac", "Ressac", MAREE, SORT, 1, COMMUNE, listOf(block(3, perChain = 3)), up(block(5, perChain = 3))),
            card("givre", "Morsure du givre", MAREE, ATTAQUE, 1, COMMUNE, listOf(dmg(5), frost(2)), up(dmg(7), frost(3))),
            card("maree_haute", "Marée haute", MAREE, SORT, 2, COMMUNE, listOf(block(12)), up(block(16))),
            card("courant", "Courant", MAREE, SORT, 1, COMMUNE, listOf(draw(2)), Upgrade(cost = 0)),
            card("pluie_cristal", "Pluie de cristal", MAREE, SORT, 0, COMMUNE, listOf(draw(2)), up(draw(3)), exhaust = true),
            card(
                "tempete",
                "Tempête glacée",
                MAREE,
                ATTAQUE,
                2,
                RARE,
                listOf(dmg(5, all = true), frost(1, all = true)),
                up(dmg(8, all = true), frost(2, all = true)),
            ),
            card(
                "miroir_eau",
                "Miroir d'eau",
                MAREE,
                SORT,
                1,
                RARE,
                listOf(block(3, perChain = 4), draw(1)),
                up(block(5, perChain = 5), draw(1)),
            ),
            card(
                "abysses",
                "Abysses",
                MAREE,
                POUVOIR,
                2,
                LEGENDAIRE,
                listOf(power(PowerId.ABYSSES, 4)),
                up(power(PowerId.ABYSSES, 6)),
            ),
            // ───────── SÈVE ─────────
            card("fouet_ronce", "Fouet de ronce", SEVE, ATTAQUE, 1, BASE, listOf(dmg(7)), up(dmg(10))),
            card("ecorce", "Écorce", SEVE, SORT, 1, BASE, listOf(block(6), Effect.Thorns(1)), up(block(8), Effect.Thorns(2))),
            card(
                "bourgeon",
                "Bourgeon",
                SEVE,
                SORT,
                1,
                COMMUNE,
                listOf(Effect.Heal(3), draw(1)),
                up(Effect.Heal(5), draw(1)),
                exhaust = true,
            ),
            card("racines", "Étreinte des racines", SEVE, ATTAQUE, 2, COMMUNE, listOf(dmg(9), fragile(2)), up(dmg(12), fragile(3))),
            card("pollen", "Pollen", SEVE, SORT, 0, COMMUNE, listOf(fragile(1, all = true)), up(fragile(2, all = true))),
            card("spore", "Spores", SEVE, SORT, 1, COMMUNE, listOf(fragile(2), draw(1)), up(fragile(3), draw(2))),
            card("seve_vive", "Sève vive", SEVE, POUVOIR, 1, COMMUNE, listOf(Effect.Thorns(3)), up(Effect.Thorns(5))),
            card("croissance", "Croissance", SEVE, POUVOIR, 2, RARE, listOf(power(PowerId.CROISSANCE, 1)), Upgrade(cost = 1)),
            card(
                "coeur_chene",
                "Cœur de chêne",
                SEVE,
                SORT,
                2,
                RARE,
                listOf(block(15), Effect.Thorns(2)),
                up(block(20), Effect.Thorns(3)),
            ),
            card(
                "floraison",
                "Floraison sauvage",
                SEVE,
                SORT,
                2,
                LEGENDAIRE,
                listOf(Effect.Heal(8), block(8)),
                up(Effect.Heal(12), block(12)),
                exhaust = true,
            ),
            // ───────── ÉCLAT ─────────
            card("facette", "Facette", ECLAT, SORT, 0, BASE, listOf(draw(1)), up(Effect.Chain(1), draw(1))),
            card("lentille", "Lentille", ECLAT, SORT, 1, COMMUNE, listOf(Effect.Echo), Upgrade(cost = 0)),
            card("surcharge", "Surcharge", ECLAT, SORT, 0, COMMUNE, listOf(Effect.Energy(2)), up(Effect.Energy(3)), exhaust = true),
            card("rayon_or", "Rayon d'or", ECLAT, ATTAQUE, 1, COMMUNE, listOf(dmg(3, perChain = 3)), up(dmg(5, perChain = 4))),
            card("kaleidoscope", "Kaléidoscope", ECLAT, SORT, 1, COMMUNE, listOf(draw(3)), Upgrade(cost = 0), exhaust = true),
            card(
                "diffraction",
                "Diffraction",
                ECLAT,
                ATTAQUE,
                2,
                RARE,
                listOf(dmg(4, hits = 2, all = true)),
                up(dmg(6, hits = 2, all = true)),
            ),
            card(
                "cristallisation",
                "Cristallisation",
                ECLAT,
                POUVOIR,
                2,
                RARE,
                listOf(power(PowerId.CRISTALLISATION, 1)),
                Upgrade(cost = 1),
            ),
            card("arc_en_ciel", "Arc-en-ciel", ECLAT, ATTAQUE, 2, RARE, listOf(Effect.Rainbow(6)), up(Effect.Rainbow(9))),
            card("aube", "Aube", ECLAT, POUVOIR, 3, LEGENDAIRE, listOf(power(PowerId.AUBE, 1)), Upgrade(cost = 2)),
            card(
                "eclipse",
                "Éclipse",
                ECLAT,
                ATTAQUE,
                2,
                LEGENDAIRE,
                listOf(dmg(10, perChain = 5)),
                up(dmg(14, perChain = 6)),
                exhaust = true,
            ),
            // ───────── FARDEAUX ─────────
            CardDef(
                "felure",
                "Fêlure",
                null,
                CardType.FARDEAU,
                0,
                Rarity.FARDEAU,
                emptyList(),
                Upgrade(),
                unplayable = true,
                art = "felure",
            ),
            CardDef(
                "cendre_froide",
                "Cendre froide",
                null,
                CardType.FARDEAU,
                0,
                Rarity.FARDEAU,
                emptyList(),
                Upgrade(),
                unplayable = true,
                art = "cendre",
            ),
        )

    private val byId: Map<String, CardDef> = ALL.associateBy { it.id }

    fun def(id: String): CardDef = byId[id] ?: throw IllegalArgumentException("Carte inconnue : $id")

    fun exists(id: String): Boolean = id in byId

    val STARTER_DECK: List<String> =
        listOf(
            "etincelle",
            "etincelle",
            "etincelle",
            "etincelle",
            "garde_ecume",
            "garde_ecume",
            "garde_ecume",
            "garde_ecume",
            "fouet_ronce",
            "ecorce",
            "facette",
        )

    /** Cartes qui peuvent apparaître en récompense ou chez le marchand. */
    val REWARD_POOL: List<CardDef> = ALL.filter { it.rarity == COMMUNE || it.rarity == RARE || it.rarity == LEGENDAIRE }
}
