package dev.kevin.kevarcane.conformance

import dev.kevin.kevarcane.domain.data.Cards
import dev.kevin.kevarcane.domain.data.Enemies
import dev.kevin.kevarcane.domain.data.Events
import dev.kevin.kevarcane.domain.data.Relics
import dev.kevin.kevarcane.domain.engine.CardRules
import dev.kevin.kevarcane.domain.engine.MapGen
import dev.kevin.kevarcane.domain.engine.Rng
import dev.kevin.kevarcane.domain.model.CardInst
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonPrimitive
import kotlin.test.Test
import kotlin.test.assertEquals

/** Hasard, textes des cartes, tables de données et cartes du voyage identiques au jeu web. */
class DataConformanceTest {
    @Test
    fun `hasard mulberry32 et tirages derives`() {
        for (f in Fixtures.load("hasard").arr) {
            val r = Rng.create(f["seed"].l)
            assertEquals(f["raw"].arr.map { it.d }, List(12) { Rng.next(r) })
            assertEquals(f["ints"].arr.map { it.i }, List(12) { Rng.int(r, -6, 8) })
            assertEquals(f["picks"].arr.map { it.s }, List(8) { Rng.pick(r, listOf("a", "b", "c", "d", "e")) })
            assertEquals(f["shuffled"].arr.map { it.i }, Rng.shuffle(r, (1..10).toMutableList()))
            assertEquals(f["weighted"].arr.map { it.s }, List(12) { Rng.weighted(r, listOf("x" to 46, "y" to 22, "z" to 13)) })
            assertEquals(f["end"].l, r.s)
        }
    }

    @Test
    fun `chaque carte - cout, texte, cible, consumee`() {
        val f = Fixtures.load("cartes").arr
        assertEquals(Cards.ALL.size * 2, f.size)
        for (x in f) {
            val c = CardInst(1, x["id"].s, x["up"].b)
            val where = "${c.id}${if (c.up) "+" else ""}"
            assertEquals(x["cost"].i, CardRules.cost(c), where)
            assertEquals(x["text"].s, CardRules.text(c), where)
            assertEquals(x["target"].b, CardRules.needsTarget(c), where)
            assertEquals(x["exhaust"].b, CardRules.exhaust(c), where)
            assertEquals(x["upgradable"].b, CardRules.canUpgrade(c), where)
        }
    }

    @Test
    fun `tables de cartes, ennemis, evenements, talismans et rencontres`() {
        val f = Fixtures.load("donnees")
        assertEquals(f["cards"], JsonArray(Cards.ALL.map(DefsJson::card)))
        assertEquals(f["enemies"], JsonArray(Enemies.ALL.map(DefsJson::enemy)))
        assertEquals(f["events"], JsonArray(Events.ALL.map(DefsJson::event)))
        assertEquals(f["relics"], JsonArray(Relics.ALL.map(DefsJson::relic)))
        assertEquals(f["encounters"], DefsJson.encounters())
    }

    @Test
    fun `cartes du voyage pour quarante graines`() {
        for (f in Fixtures.load("plans").arr) {
            val r = Rng.create(f["seed"].l)
            val map = MapGen.generate(r)
            val nodes =
                JsonArray(
                    map.nodes.map { n ->
                        JsonArray(
                            listOf(
                                JsonPrimitive(n.id),
                                JsonPrimitive(n.row),
                                JsonPrimitive(n.col),
                                JsonPrimitive(n.type.wire),
                                JsonArray(n.next.map(::JsonPrimitive)),
                            ),
                        )
                    },
                )
            assertEquals(f["nodes"], nodes, "graine ${f["seed"]}")
            assertEquals(f["end"].l, r.s)
        }
    }
}
