package dev.kevin.kevarcane.data.save

import dev.kevin.kevarcane.domain.model.RunState
import dev.kevin.kevarcane.domain.model.SaveData
import dev.kevin.kit.save.SaveFormat
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive

/**
 * Format de la sauvegarde, identique au jeu web (`src/save/save.ts`) : version 2, migration depuis la v1,
 * validation stricte, JSON produit octet pour octet comme `JSON.stringify`.
 */
object KevarcaneSaveFormat : SaveFormat<SaveData> {
    const val KEY = "kevarcane.save"

    /** Sérialisation des états du jeu : toutes les clés, `null` explicites, champs inconnus ignorés. */
    val JSON =
        Json {
            encodeDefaults = true
            explicitNulls = true
            ignoreUnknownKeys = true
        }

    override val version: Int = 2

    override val migrations: Map<Int, (JsonObject) -> JsonObject> =
        mapOf(
            // v1 : pas de réglage « reducedMotion » ni de flags.seenEvents dans le voyage.
            1 to { d ->
                val settings = JsonObject((d["settings"] as? JsonObject).orEmpty() + ("reducedMotion" to JsonPrimitive(false)))
                val run = d["run"] as? JsonObject
                val migratedRun =
                    run?.let {
                        val flags = (it["flags"] as? JsonObject).orEmpty()
                        val newFlags =
                            JsonObject(mapOf("plumeUsed" to JsonPrimitive(false), "seenEvents" to JsonArray(emptyList())) + flags)
                        JsonObject(it + ("flags" to newFlags))
                    }
                JsonObject(d + ("settings" to settings) + ("run" to (migratedRun ?: d["run"] ?: JsonNull)))
            },
        )

    override fun default(): SaveData = SaveData()

    override fun sanitize(raw: JsonObject): SaveData {
        require(SaveValidator.validate(raw)) { "Sauvegarde invalide" }
        return JSON.decodeFromJsonElement(SaveData.serializer(), raw)
    }

    override fun encode(data: SaveData): String = JSON.encodeToString(SaveData.serializer(), data)

    fun encodeRun(run: RunState): String = JSON.encodeToString(RunState.serializer(), run)

    fun decodeRun(text: String): RunState = JSON.decodeFromString(RunState.serializer(), text)

    /** Copie profonde d'un voyage (instantané avant une action, pour l'animer). */
    fun copy(run: RunState): RunState = decodeRun(encodeRun(run))
}
