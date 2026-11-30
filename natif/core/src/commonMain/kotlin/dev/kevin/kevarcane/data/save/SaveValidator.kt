package dev.kevin.kevarcane.data.save

import dev.kevin.kevarcane.domain.data.Cards
import dev.kevin.kevarcane.domain.data.Enemies
import dev.kevin.kevarcane.domain.data.Events
import dev.kevin.kevarcane.domain.data.Relics
import dev.kevin.kit.save.Lenient
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive

/**
 * Validation structurelle d'une sauvegarde déjà migrée, règle pour règle comme `src/save/validate.ts` :
 * une donnée qui passe ici peut être rendue au jeu sans risque de plantage (identifiants connus,
 * écran cohérent avec son état).
 */
object SaveValidator {
    private val SCREENS = setOf("map", "combat", "reward", "shop", "feu", "evenement", "tresor", "acte", "victoire", "defaite")
    private val NODE_TYPES = setOf("combat", "elite", "feu", "marchand", "evenement", "tresor", "boss")
    private val STATUS_KEYS = listOf("burn", "frost", "fragile", "strength", "thorns")
    private val KINDS = setOf("normal", "elite", "boss")
    private val PILES = listOf("draw", "hand", "discard", "exhausted")
    private val PHASES = setOf(1.0, 2.0)
    private val ACTS = setOf(1.0, 2.0, 3.0)

    private fun obj(x: JsonElement?): JsonObject? = x as? JsonObject

    private fun num(x: JsonElement?): Boolean = Lenient.number(x) != null

    private fun str(x: JsonElement?): String? = Lenient.string(x)

    private fun arr(x: JsonElement?): JsonArray? = x as? JsonArray

    private fun isNull(x: JsonElement?): Boolean = x is JsonNull

    private fun bool(x: JsonElement?): Boolean =
        (x as? JsonPrimitive)?.let { !it.isString && (it.content == "true" || it.content == "false") } ?: false

    private fun isCard(x: JsonElement?): Boolean {
        val o = obj(x) ?: return false
        val id = str(o["id"]) ?: return false
        return num(o["uid"]) && Cards.exists(id) && bool(o["up"])
    }

    private fun cards(x: JsonElement?): Boolean = arr(x)?.all { isCard(it) } ?: false

    private fun statuses(x: JsonElement?): Boolean {
        val o = obj(x) ?: return false
        return STATUS_KEYS.all { num(o[it]) }
    }

    /** Toutes ces clés sont des nombres. */
    private fun nums(
        o: JsonObject,
        vararg keys: String,
    ): Boolean = keys.all { num(o[it]) }

    private fun isEnemy(x: JsonElement?): Boolean {
        val o = obj(x) ?: return false
        val id = str(o["id"])?.takeIf { Enemies.exists(it) } ?: return false
        val move = str(o["moveId"])
        val phase = Lenient.number(o["phase"])
        return nums(o, "uid", "hp", "maxHp", "block", "turn") &&
            Enemies.def(id).moves.any { it.id == move } &&
            statuses(o["st"]) &&
            bool(o["dead"]) &&
            phase in PHASES
    }

    private fun validPlayer(p: JsonObject?): Boolean =
        p != null && nums(p, "hp", "maxHp", "energy", "maxEnergy", "block") && statuses(p["st"]) && obj(p["powers"]) != null

    private fun validCombat(x: JsonElement?): Boolean {
        val c = obj(x) ?: return false
        val enemies = arr(c["enemies"]) ?: return false
        val chain = obj(c["chain"]) ?: return false
        return enemies.all { isEnemy(it) } &&
            validPlayer(obj(c["player"])) &&
            PILES.all { cards(c[it]) } &&
            num(chain["n"]) &&
            nums(c, "turn", "nextEnemyUid") &&
            arr(c["prismsThisTurn"]) != null &&
            jsString(c["kind"]) in KINDS
    }

    /** `String(x)` de JavaScript, pour les comparaisons à une liste de valeurs. */
    private fun jsString(x: JsonElement?): String =
        when (x) {
            null -> "undefined"
            is JsonPrimitive -> x.content
            else -> "[object]"
        }

    private fun validMap(
        m: JsonElement?,
        pos: JsonElement?,
    ): Boolean {
        val nodes = arr(obj(m)?.get("nodes"))?.takeIf { it.isNotEmpty() } ?: return false
        val ok =
            nodes.all { n ->
                val o = obj(n) ?: return@all false
                nums(o, "id", "row", "col") && jsString(o["type"]) in NODE_TYPES && arr(o["next"]) != null
            }
        if (!ok) return false
        val ids = nodes.mapNotNull { Lenient.number(obj(it)?.get("id")) }.toSet()
        if (!nodes.all { n -> arr(obj(n)?.get("next"))!!.all { Lenient.number(it) in ids } }) return false
        return isNull(pos) || Lenient.number(pos) in ids
    }

    /** Chaque écran exige l'état qui le fait vivre. */
    private fun validReward(x: JsonElement?): Boolean {
        val rw = obj(x) ?: return false
        return num(rw["gold"]) && (isNull(rw["cards"]) || cards(rw["cards"]))
    }

    private fun validShop(x: JsonElement?): Boolean {
        val s = obj(x) ?: return false
        val relics = arr(s["relics"]) ?: return false
        return arr(s["cards"]) != null && relics.all { r -> obj(r)?.let { Relics.exists(jsString(it["id"])) } ?: false }
    }

    private fun screenState(r: JsonObject): Boolean =
        when (str(r["screen"])) {
            "combat" -> validCombat(r["combat"])
            "reward" -> validReward(r["reward"])
            "shop" -> validShop(r["shop"])
            "evenement" -> obj(r["event"])?.let { Events.exists(jsString(it["id"])) } ?: false
            "tresor" -> obj(r["treasure"])?.let { str(it["relic"]) != null } ?: false
            else -> true
        }

    private fun validRun(x: JsonElement?): Boolean {
        val r = obj(x) ?: return false
        val relics = arr(r["relics"]) ?: return false
        return nums(r, "seed", "hp", "maxHp", "gold", "nextUid") &&
            Lenient.number(r["act"]) in ACTS &&
            cards(r["deck"]) &&
            relics.all { id -> str(id)?.let { Relics.exists(it) } ?: false } &&
            validMap(r["map"], r["pos"]) &&
            arr(r["visited"]) != null &&
            num(obj(r["rng"])?.get("s")) &&
            str(r["screen"]) in SCREENS &&
            listOf("flags", "stats").all { obj(r[it]) != null } &&
            screenState(r)
    }

    fun validate(d: JsonElement?): Boolean {
        val o = obj(d) ?: return false
        val p = obj(o["profile"]) ?: return false
        val s = obj(o["settings"]) ?: return false
        return nums(p, "runs", "bestScore") &&
            arr(p["seenCards"]) != null &&
            nums(s, "music", "sfx") &&
            (isNull(o["run"]) || validRun(o["run"]))
    }
}
