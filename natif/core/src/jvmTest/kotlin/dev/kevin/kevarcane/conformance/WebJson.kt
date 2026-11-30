package dev.kevin.kevarcane.conformance

import dev.kevin.kevarcane.domain.engine.EnemyBrain
import dev.kevin.kevarcane.domain.engine.Legal
import dev.kevin.kevarcane.domain.engine.Resonance
import dev.kevin.kevarcane.domain.model.Action
import dev.kevin.kevarcane.domain.model.GameEvent
import dev.kevin.kevarcane.domain.model.Outcome
import dev.kevin.kevarcane.domain.model.RunState
import dev.kevin.kevarcane.domain.model.Target
import dev.kevin.kit.save.fnv1a
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

/** Écriture JSON des actions, événements et vues, exactement comme les objets du jeu web (même ordre des clés). */
object WebJson {
    fun fp(x: JsonElement): String = fnv1a(x.toString())

    fun fp(text: String): String = fnv1a(text)

    @Suppress("CyclomaticComplexMethod")
    fun action(a: Action): JsonObject =
        buildJsonObject {
            when (a) {
                is Action.Node -> {
                    put("t", "node")
                    put("id", a.id)
                }
                is Action.Play -> {
                    put("t", "play")
                    put("uid", a.uid)
                    a.target?.let { put("target", it) }
                }
                Action.EndTurn -> put("t", "endTurn")
                Action.TakeGold -> put("t", "takeGold")
                is Action.TakeCard -> {
                    put("t", "takeCard")
                    put("index", a.index)
                }
                Action.SkipCards -> put("t", "skipCards")
                is Action.TakeRelic -> {
                    put("t", "takeRelic")
                    a.index?.let { put("index", it) }
                }
                Action.Leave -> put("t", "leave")
                Action.RestHeal -> put("t", "restHeal")
                is Action.RestUpgrade -> {
                    put("t", "restUpgrade")
                    put("uid", a.uid)
                }
                is Action.BuyCard -> {
                    put("t", "buyCard")
                    put("index", a.index)
                }
                is Action.BuyRelic -> {
                    put("t", "buyRelic")
                    put("index", a.index)
                }
                is Action.RemoveCard -> {
                    put("t", "removeCard")
                    put("uid", a.uid)
                }
                is Action.EventChoice -> {
                    put("t", "eventChoice")
                    put("index", a.index)
                }
                Action.NextAct -> put("t", "nextAct")
            }
        }

    @Suppress("CyclomaticComplexMethod")
    fun parseAction(j: JsonElement): Action {
        val o = j.obj
        val n = { k: String -> o[k]?.takeIf { !it.isNull }?.i }
        return when (val t = o["t"]!!.s) {
            "node" -> Action.Node(n("id")!!)
            "play" -> Action.Play(n("uid")!!, n("target"))
            "endTurn" -> Action.EndTurn
            "takeGold" -> Action.TakeGold
            "takeCard" -> Action.TakeCard(n("index")!!)
            "skipCards" -> Action.SkipCards
            "takeRelic" -> Action.TakeRelic(n("index"))
            "leave" -> Action.Leave
            "restHeal" -> Action.RestHeal
            "restUpgrade" -> Action.RestUpgrade(n("uid")!!)
            "buyCard" -> Action.BuyCard(n("index")!!)
            "buyRelic" -> Action.BuyRelic(n("index")!!)
            "removeCard" -> Action.RemoveCard(n("uid")!!)
            "eventChoice" -> Action.EventChoice(n("index")!!)
            "nextAct" -> Action.NextAct
            else -> error("Action inconnue $t")
        }
    }

    private fun target(t: Target): JsonPrimitive =
        when (t) {
            Target.Player -> JsonPrimitive("player")
            is Target.Enemy -> JsonPrimitive(t.uid)
        }

    @Suppress("CyclomaticComplexMethod", "LongMethod")
    fun event(e: GameEvent): JsonObject =
        buildJsonObject {
            when (e) {
                is GameEvent.Play -> {
                    put("e", "play")
                    put("uid", e.uid)
                    put("cardId", e.cardId)
                    put("prism", e.prism?.wire?.let(::JsonPrimitive) ?: JsonNull)
                }
                is GameEvent.Damage -> {
                    put("e", "damage")
                    put("target", target(e.target))
                    put("amount", e.amount)
                    put("blocked", e.blocked)
                }
                is GameEvent.Block -> {
                    put("e", "block")
                    put("target", target(e.target))
                    put("amount", e.amount)
                }
                is GameEvent.Heal -> {
                    put("e", "heal")
                    put("target", target(e.target))
                    put("amount", e.amount)
                }
                is GameEvent.Status -> {
                    put("e", "status")
                    put("target", target(e.target))
                    put("status", e.status.wire)
                    put("amount", e.amount)
                }
                is GameEvent.ChainChanged -> {
                    put("e", "chain")
                    put("prism", e.prism?.wire?.let(::JsonPrimitive) ?: JsonNull)
                    put("n", e.n)
                }
                is GameEvent.Fusion -> {
                    put("e", "fusion")
                    put("id", e.id.wire)
                    put("power", e.power)
                }
                is GameEvent.Death -> {
                    put("e", "death")
                    put("target", e.target)
                }
                is GameEvent.EnemyMove -> {
                    put("e", "enemyMove")
                    put("uid", e.uid)
                    put("moveId", e.moveId)
                }
                is GameEvent.Draw -> {
                    put("e", "draw")
                    put("n", e.n)
                }
                GameEvent.Shuffle -> put("e", "shuffle")
                is GameEvent.Power -> {
                    put("e", "power")
                    put("id", e.id.wire)
                    put("n", e.n)
                }
                is GameEvent.Turn -> {
                    put("e", "turn")
                    put("who", if (e.enemy) "enemy" else "player")
                    put("turn", e.turn)
                }
                is GameEvent.Summon -> {
                    put("e", "summon")
                    put("uid", e.uid)
                }
                is GameEvent.Relic -> {
                    put("e", "relic")
                    put("id", e.id)
                }
                GameEvent.Revive -> put("e", "revive")
                is GameEvent.Phase2 -> {
                    put("e", "phase2")
                    put("uid", e.uid)
                    put("line", e.line)
                }
                is GameEvent.OutcomeReached -> {
                    put("e", "outcome")
                    put("result", if (e.result == Outcome.WIN) "win" else "lose")
                }
            }
        }

    fun events(ev: List<GameEvent>): JsonArray = JsonArray(ev.map(::event))

    /** La vue du joueur après une action : actions légales, intentions, seuil de Fusion, fin, score. */
    fun view(run: RunState): JsonObject {
        val c = run.combat
        val combat =
            if (c == null) {
                JsonNull
            } else {
                buildJsonObject {
                    put(
                        "intents",
                        JsonArray(
                            c.enemies.map { e ->
                                if (e.dead) {
                                    JsonNull
                                } else {
                                    EnemyBrain.intentDamage(run, e)?.let {
                                        buildJsonObject {
                                            put("per", it.per)
                                            put("hits", it.hits)
                                        }
                                    } ?: JsonNull
                                }
                            },
                        ),
                    )
                    put("thr", Resonance.threshold(run))
                }
            }
        return buildJsonObject {
            put("legal", JsonArray(Legal.actions(run).map(::action)))
            put("combat", combat)
            put("over", run.isOver)
            put("score", Legal.score(run))
        }
    }
}
