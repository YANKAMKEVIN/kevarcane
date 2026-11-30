package dev.kevin.kit.save

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

/** Contenu d'une enveloppe ouverte : le JSON des données (vérifié) et sa version si l'enveloppe la porte. */
data class Opened(
    val data: String,
    val version: Int?,
)

/**
 * Forme de l'enveloppe autour des données, identique à celle du jeu web correspondant.
 * Une enveloppe illisible, une somme fausse ou une version invalide donnent `null`.
 */
interface Envelope {
    fun open(text: String): Opened?

    fun seal(
        data: String,
        version: Int,
    ): String

    /** `{"sum","data"}` : la version est dans les données (KevAwalé). */
    object SumData : Envelope {
        override fun open(text: String): Opened? {
            val env = Json.parseToJsonElement(text) as? JsonObject ?: return null
            val data = Lenient.string(env["data"]) ?: return null
            if (fnv1a(data) != (env["sum"] as? JsonPrimitive)?.content) return null
            return Opened(data, null)
        }

        override fun seal(
            data: String,
            version: Int,
        ): String =
            buildJsonObject {
                put("sum", fnv1a(data))
                put("data", data)
            }.toString()
    }

    /**
     * `{"v","savedAt","sum","data"}` : la version et l'heure d'écriture sont sur l'enveloppe (Kevarcane).
     * La version doit être un entier ≥ 1 (au sens de `Number.isInteger`).
     */
    class Stamped(
        private val now: () -> Long,
    ) : Envelope {
        override fun open(text: String): Opened? {
            val env = Json.parseToJsonElement(text) as? JsonObject ?: return null
            val v = Lenient.integer(env["v"])?.takeIf { it >= 1 && it <= Int.MAX_VALUE } ?: return null
            val data = Lenient.string(env["data"]) ?: return null
            if (fnv1a(data) != Lenient.string(env["sum"])) return null
            return Opened(data, v.toInt())
        }

        override fun seal(
            data: String,
            version: Int,
        ): String =
            buildJsonObject {
                put("v", version)
                put("savedAt", now())
                put("sum", fnv1a(data))
                put("data", data)
            }.toString()
    }
}
