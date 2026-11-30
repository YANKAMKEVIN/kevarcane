package dev.kevin.kevarcane.conformance

import dev.kevin.kevarcane.domain.data.Enemies
import dev.kevin.kevarcane.domain.model.CardDef
import dev.kevin.kevarcane.domain.model.Effect
import dev.kevin.kevarcane.domain.model.EnemyAi
import dev.kevin.kevarcane.domain.model.EnemyDef
import dev.kevin.kevarcane.domain.model.EnemyEffect
import dev.kevin.kevarcane.domain.model.EventDef
import dev.kevin.kevarcane.domain.model.RelicDef
import dev.kevin.kevarcane.domain.model.RunEffect
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonObjectBuilder
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

/** Les tables de données natives, écrites comme les objets TypeScript (pour les comparer aux fixtures). */
object DefsJson {
    private fun JsonObjectBuilder.k(name: String) = put("k", name)

    @Suppress("CyclomaticComplexMethod")
    fun effect(e: Effect): JsonObject =
        buildJsonObject {
            when (e) {
                is Effect.Dmg -> {
                    k("dmg")
                    put("n", e.n)
                    if (e.perChain != 0) put("perChain", e.perChain)
                    if (e.hits != 1) put("hits", e.hits)
                    if (e.all) put("all", true)
                }
                is Effect.Block -> {
                    k("block")
                    put("n", e.n)
                    if (e.perChain != 0) put("perChain", e.perChain)
                }
                is Effect.Draw -> {
                    k("draw")
                    put("n", e.n)
                }
                is Effect.Energy -> {
                    k("energy")
                    put("n", e.n)
                }
                is Effect.Debuff -> {
                    k(e.status.wire)
                    put("n", e.n)
                    if (e.all) put("all", true)
                }
                is Effect.Heal -> {
                    k("heal")
                    put("n", e.n)
                }
                is Effect.Strength -> {
                    k("strength")
                    put("n", e.n)
                }
                is Effect.Thorns -> {
                    k("thorns")
                    put("n", e.n)
                }
                is Effect.Chain -> {
                    k("chain")
                    put("n", e.n)
                }
                Effect.Echo -> k("echo")
                is Effect.Detonate -> {
                    k("detonate")
                    put("mult", e.mult)
                }
                is Effect.Rainbow -> {
                    k("rainbow")
                    put("n", e.n)
                }
                is Effect.IfChain -> {
                    k("ifChain")
                    put("min", e.min)
                    put("then", JsonArray(e.then.map(::effect)))
                }
                is Effect.Power -> {
                    k("power")
                    put("id", e.id.wire)
                    put("n", e.n)
                }
            }
        }

    fun card(d: CardDef): JsonObject =
        buildJsonObject {
            put("id", d.id)
            put("name", d.name)
            put("prism", d.prism?.wire?.let(::JsonPrimitive) ?: JsonNull)
            put("type", d.type.wire)
            put("cost", d.cost)
            put("rarity", d.rarity.wire)
            put("art", d.art)
            if (d.unplayable) put("unplayable", true)
            put("effects", JsonArray(d.effects.map(::effect)))
            if (d.exhaust) put("exhaust", true)
            put(
                "up",
                buildJsonObject {
                    d.up.cost?.let { put("cost", it) }
                    d.up.effects?.let { put("effects", JsonArray(it.map(::effect))) }
                    d.up.exhaust?.let { put("exhaust", it) }
                },
            )
        }

    @Suppress("CyclomaticComplexMethod")
    private fun enemyEffect(e: EnemyEffect): JsonObject =
        buildJsonObject {
            when (e) {
                is EnemyEffect.Atk -> {
                    k("atk")
                    put("n", e.n)
                    if (e.hits != 1) put("hits", e.hits)
                }
                is EnemyEffect.Block -> {
                    k("block")
                    put("n", e.n)
                }
                is EnemyEffect.BlockAll -> {
                    k("blockAll")
                    put("n", e.n)
                }
                is EnemyEffect.Str -> {
                    k("str")
                    put("n", e.n)
                }
                is EnemyEffect.Heal -> {
                    k("heal")
                    put("n", e.n)
                }
                is EnemyEffect.Debuff -> {
                    k(e.status.wire)
                    put("n", e.n)
                }
                is EnemyEffect.AddCard -> {
                    k("addCard")
                    put("id", e.id)
                    put("n", e.n)
                }
                is EnemyEffect.Summon -> {
                    k("summon")
                    put("id", e.id)
                }
                is EnemyEffect.Thorns -> {
                    k("thorns")
                    put("n", e.n)
                }
            }
        }

    private fun ai(a: EnemyAi): JsonObject =
        buildJsonObject {
            when (a) {
                is EnemyAi.Cycle -> {
                    put("type", "cycle")
                    put("order", JsonArray(a.order.map(::JsonPrimitive)))
                }
                is EnemyAi.Random -> {
                    put("type", "random")
                    put("weights", JsonArray(a.weights.map { (m, w) -> JsonArray(listOf(JsonPrimitive(m), JsonPrimitive(w))) }))
                    if (a.noRepeat) put("noRepeat", true)
                }
            }
        }

    fun enemy(d: EnemyDef): JsonObject =
        buildJsonObject {
            put("id", d.id)
            put("name", d.name)
            put("tier", d.tier.wire)
            put("act", d.act)
            put("hp", JsonArray(listOf(JsonPrimitive(d.hp.first), JsonPrimitive(d.hp.last))))
            put("art", d.art)
            put("lore", d.lore)
            put(
                "moves",
                JsonArray(
                    d.moves.map { m ->
                        buildJsonObject {
                            put("id", m.id)
                            put("name", m.name)
                            put("intent", m.intent.wire)
                            put("effects", JsonArray(m.effects.map(::enemyEffect)))
                        }
                    },
                ),
            )
            d.opener?.let { put("opener", it) }
            put("ai", ai(d.ai))
            d.phase2?.let { p ->
                put(
                    "phase2",
                    buildJsonObject {
                        put("below", p.below)
                        put("line", p.line)
                        put("ai", ai(p.ai))
                    },
                )
            }
        }

    @Suppress("CyclomaticComplexMethod")
    private fun runEffect(e: RunEffect): JsonObject =
        buildJsonObject {
            when (e) {
                is RunEffect.Gold -> {
                    k("gold")
                    put("n", e.n)
                }
                is RunEffect.Hp -> {
                    k("hp")
                    put("n", e.n)
                }
                is RunEffect.MaxHp -> {
                    k("maxHp")
                    put("n", e.n)
                }
                is RunEffect.Card -> {
                    k("card")
                    put("id", e.id)
                }
                is RunEffect.RandomCard -> {
                    k("randomCard")
                    put("rarity", e.rarity.wire)
                }
                is RunEffect.Curse -> {
                    k("curse")
                    put("id", e.id)
                }
                is RunEffect.UpgradeRandom -> {
                    k("upgradeRandom")
                    put("n", e.n)
                }
                is RunEffect.RemoveBase -> {
                    k("removeBase")
                    put("n", e.n)
                }
                RunEffect.Relic -> k("relic")
                is RunEffect.Fight -> {
                    k("fight")
                    put("kind", e.kind.wire)
                }
            }
        }

    fun event(d: EventDef): JsonObject =
        buildJsonObject {
            put("id", d.id)
            put("title", d.title)
            put("art", d.art)
            put("text", d.text)
            put(
                "choices",
                JsonArray(
                    d.choices.map { c ->
                        buildJsonObject {
                            put("label", c.label)
                            put("detail", c.detail)
                            c.needGold?.let { put("needGold", it) }
                            put("effects", JsonArray(c.effects.map(::runEffect)))
                        }
                    },
                ),
            )
        }

    fun relic(d: RelicDef): JsonObject =
        buildJsonObject {
            put("id", d.id)
            put("name", d.name)
            put("rarity", d.rarity.wire)
            put("art", d.art)
            put("text", d.text)
        }

    private fun groups(g: List<List<String>>) = JsonArray(g.map { JsonArray(it.map(::JsonPrimitive)) })

    fun encounters(): JsonObject =
        buildJsonObject {
            for ((act, e) in Enemies.ENCOUNTERS) {
                put(
                    act.toString(),
                    buildJsonObject {
                        put("easy", groups(e.easy))
                        put("normal", groups(e.normal))
                        put("elite", groups(e.elite))
                        put("boss", JsonArray(e.boss.map(::JsonPrimitive)))
                    },
                )
            }
        }
}
