package dev.kevin.kevarcane.data

import dev.kevin.kevarcane.data.repository.SaveRepositoryImpl
import dev.kevin.kevarcane.data.save.KevarcaneSaveFormat
import dev.kevin.kevarcane.data.save.SaveValidator
import dev.kevin.kevarcane.domain.engine.Legal
import dev.kevin.kevarcane.domain.engine.RunEngine
import dev.kevin.kevarcane.domain.model.SaveData
import dev.kevin.kit.save.KeyValueStore
import dev.kevin.kit.save.MemoryStore
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonObject
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class SaveRepositoryTest {
    private class BrokenStore : KeyValueStore {
        override fun read(key: String): String = error("stockage indisponible")

        override fun write(
            key: String,
            value: String,
        ): Boolean = error("stockage plein")

        override fun remove(key: String) = Unit
    }

    @Test
    fun `une sauvegarde abimee est remplacee par la copie de secours`() {
        val store = MemoryStore()
        val repo = SaveRepositoryImpl(store, now = { 1L })
        repo.write(SaveData(run = RunEngine.newRun(4)))
        repo.write(SaveData(run = RunEngine.newRun(5)))
        store.write(KevarcaneSaveFormat.KEY, "{abîmé")
        val again = SaveRepositoryImpl(store, now = { 1L })
        assertTrue(again.restoredFromBackup)
        assertEquals(
            4,
            again.save.value.run
                ?.seed,
        )
    }

    @Test
    fun `un stockage en panne ne fait jamais planter le jeu`() {
        val repo = SaveRepositoryImpl(BrokenStore(), now = { 1L })
        assertEquals(SaveData(), repo.save.value)
        assertFalse(repo.write(SaveData(run = RunEngine.newRun(1))))
        assertEquals(
            1,
            repo.save.value.run
                ?.seed,
        )
    }

    @Test
    fun `des preferences illisibles reprennent les valeurs par defaut`() {
        val store = MemoryStore()
        store.write(SaveRepositoryImpl.PREFS_KEY, "pas du json")
        assertTrue(SaveRepositoryImpl(store, now = { 1L }).prefs.value.haptics)
        store.write(SaveRepositoryImpl.PREFS_KEY, "[1]")
        assertTrue(SaveRepositoryImpl(store, now = { 1L }).prefs.value.haptics)
        store.write(SaveRepositoryImpl.PREFS_KEY, """{"haptics":false}""")
        assertFalse(SaveRepositoryImpl(store, now = { 1L }).prefs.value.haptics)
    }
}

/** Chaque écran du voyage exige l'état qui le fait vivre ; une donnée incohérente est refusée. */
class SaveValidatorTest {
    private fun saveWith(run: JsonElement): JsonObject {
        val base = Json.parseToJsonElement(KevarcaneSaveFormat.encode(SaveData())).jsonObject
        return JsonObject(base + ("run" to run))
    }

    private fun runJson(seed: Long = 3): JsonObject =
        Json
            .parseToJsonElement(
                KevarcaneSaveFormat.encodeRun(RunEngine.newRun(seed)),
            ).jsonObject

    private fun JsonObject.with(vararg pairs: Pair<String, JsonElement>) = JsonObject(this + pairs)

    @Test
    fun `un voyage a chaque etape est valide`() {
        val run = RunEngine.newRun(11)
        repeat(120) {
            if (run.isOver) return@repeat
            assertTrue(
                SaveValidator.validate(Json.parseToJsonElement(KevarcaneSaveFormat.encode(SaveData(run = run)))),
                "écran ${run.screen}",
            )
            RunEngine.dispatch(run, Legal.actions(run).last())
        }
    }

    @Test
    fun `ecrans sans leur etat refuses`() {
        val r = runJson()
        for (screen in listOf("combat", "reward", "shop", "evenement", "tresor")) {
            assertFalse(SaveValidator.validate(saveWith(r.with("screen" to JsonPrimitive(screen)))), screen)
        }
        assertFalse(SaveValidator.validate(saveWith(r.with("screen" to JsonPrimitive("ailleurs")))))
        assertTrue(SaveValidator.validate(saveWith(r.with("screen" to JsonPrimitive("acte")))))
    }

    @Test
    fun `etats d'ecran incoherents refuses`() {
        val r = runJson()
        val bad =
            listOf(
                r.with("screen" to JsonPrimitive("evenement"), "event" to JsonObject(mapOf("id" to JsonPrimitive("inconnu")))),
                r.with("screen" to JsonPrimitive("tresor"), "treasure" to JsonObject(mapOf("relic" to JsonPrimitive(3)))),
                r.with(
                    "screen" to JsonPrimitive("shop"),
                    "shop" to
                        JsonObject(mapOf("cards" to JsonArrayOf(), "relics" to JsonArrayOf(JsonObject(mapOf("id" to JsonPrimitive("x")))))),
                ),
                r.with("screen" to JsonPrimitive("reward"), "reward" to JsonObject(mapOf("gold" to JsonPrimitive("3")))),
                r.with("relics" to JsonArrayOf(JsonPrimitive(1))),
                r.with("rng" to JsonObject(emptyMap())),
                r.with("map" to JsonObject(mapOf("nodes" to JsonArrayOf()))),
                r.with("visited" to JsonNull),
            )
        bad.forEachIndexed { k, run -> assertFalse(SaveValidator.validate(saveWith(run)), "cas $k") }
    }

    @Test
    fun `profil et reglages obligatoires`() {
        val ok = saveWith(JsonNull)
        assertTrue(SaveValidator.validate(ok))
        assertFalse(SaveValidator.validate(JsonPrimitive(1)))
        assertFalse(SaveValidator.validate(JsonObject(ok - "profile")))
        assertFalse(SaveValidator.validate(JsonObject(ok - "settings")))
        val p = ok["profile"]!!.jsonObject
        assertFalse(SaveValidator.validate(ok.with("profile" to JsonObject(p + ("seenCards" to JsonNull)))))
    }

    @Suppress("FunctionName", "TestFunctionName")
    private fun JsonArrayOf(vararg e: JsonElement) = kotlinx.serialization.json.JsonArray(e.toList())
}
