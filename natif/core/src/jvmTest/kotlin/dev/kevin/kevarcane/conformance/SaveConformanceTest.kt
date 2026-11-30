package dev.kevin.kevarcane.conformance

import dev.kevin.kevarcane.data.repository.SaveRepositoryImpl
import dev.kevin.kevarcane.data.save.KevarcaneSaveFormat
import dev.kevin.kevarcane.domain.model.SaveData
import dev.kevin.kit.save.MemoryStore
import kotlinx.serialization.json.Json
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse

/** La sauvegarde native s'écrit et se relit exactement comme celle du jeu web (`src/save/save.ts`). */
class SaveConformanceTest {
    private val fixture = Fixtures.load("sauvegarde")
    private val now = fixture["now"].l

    @Test
    fun `ecriture octet pour octet identique au web`() {
        for (w in fixture["written"].arr) {
            val data = KevarcaneSaveFormat.JSON.decodeFromJsonElement(SaveData.serializer(), w["data"])
            val store = MemoryStore()
            val repo = SaveRepositoryImpl(store, now = { now })
            repo.write(data)
            assertEquals(w["raw"].s, store.read(KevarcaneSaveFormat.KEY))
        }
    }

    @Test
    fun `lecture, migration et refus identiques au web`() {
        for (c in fixture["decoded"].arr) {
            val name = c["name"].s
            val store = MemoryStore()
            if (!c.obj["raw"].isNull) store.write(KevarcaneSaveFormat.KEY, c["raw"].s)
            val repo = SaveRepositoryImpl(store, now = { now })
            val got = Json.parseToJsonElement(KevarcaneSaveFormat.encode(repo.save.value))
            if (c["ok"].b) {
                assertEquals(c["data"], got, name)
            } else {
                assertEquals(Json.parseToJsonElement(KevarcaneSaveFormat.encode(SaveData())), got, name)
            }
            assertFalse(repo.restoredFromBackup, name)
        }
    }
}
