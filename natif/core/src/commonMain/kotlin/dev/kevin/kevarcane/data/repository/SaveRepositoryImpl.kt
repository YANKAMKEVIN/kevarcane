package dev.kevin.kevarcane.data.repository

import dev.kevin.kevarcane.data.save.KevarcaneSaveFormat
import dev.kevin.kevarcane.domain.model.NativePrefs
import dev.kevin.kevarcane.domain.model.SaveData
import dev.kevin.kevarcane.domain.repository.SaveRepository
import dev.kevin.kit.save.Envelope
import dev.kevin.kit.save.KeyValueStore
import dev.kevin.kit.save.Lenient
import dev.kevin.kit.save.SaveSource
import dev.kevin.kit.save.VersionedSave
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive

/**
 * Sauvegarde sur le stockage de la plateforme, au format du jeu web : clé `kevarcane.save`, copie de secours
 * `kevarcane.save.bak`, enveloppe `{v, savedAt, sum, data}`. Une sauvegarde du web se relit telle quelle.
 */
class SaveRepositoryImpl(
    private val store: KeyValueStore,
    now: () -> Long,
) : SaveRepository {
    private val versioned = VersionedSave(store, KevarcaneSaveFormat, KevarcaneSaveFormat.KEY, Envelope.Stamped(now))
    private val loaded = versioned.load()
    private val state = MutableStateFlow(loaded.data)
    private val prefsState = MutableStateFlow(readPrefs())

    override val save: StateFlow<SaveData> = state.asStateFlow()

    override val prefs: StateFlow<NativePrefs> = prefsState.asStateFlow()

    override val restoredFromBackup: Boolean = loaded.source == SaveSource.BACKUP

    override fun write(data: SaveData): Boolean {
        state.value = data
        return runCatching { versioned.write(data) }.getOrDefault(false)
    }

    override fun updatePrefs(transform: (NativePrefs) -> NativePrefs) {
        val next = transform(prefsState.value)
        prefsState.value = next
        store.write(PREFS_KEY, JsonObject(mapOf("haptics" to JsonPrimitive(next.haptics))).toString())
    }

    private fun readPrefs(): NativePrefs {
        val text = runCatching { store.read(PREFS_KEY) }.getOrNull() ?: return NativePrefs()
        return try {
            val o = Json.parseToJsonElement(text) as? JsonObject ?: return NativePrefs()
            NativePrefs(haptics = Lenient.bool(o["haptics"], true))
        } catch (_: SerializationException) {
            NativePrefs()
        }
    }

    companion object {
        const val PREFS_KEY = "kevarcane.natif"
    }
}
