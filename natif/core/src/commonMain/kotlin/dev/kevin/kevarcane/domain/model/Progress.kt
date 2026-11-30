package dev.kevin.kevarcane.domain.model

import kotlinx.serialization.KSerializer
import kotlinx.serialization.Serializable
import kotlinx.serialization.descriptors.PrimitiveKind
import kotlinx.serialization.descriptors.PrimitiveSerialDescriptor
import kotlinx.serialization.encoding.Decoder
import kotlinx.serialization.encoding.Encoder
import kotlin.math.abs
import kotlin.math.floor

/** Nombre écrit comme en JavaScript : `1` et non `1.0` pour un entier. */
object JsNumberSerializer : KSerializer<Double> {
    override val descriptor = PrimitiveSerialDescriptor("JsNumber", PrimitiveKind.DOUBLE)

    override fun serialize(
        encoder: Encoder,
        value: Double,
    ) {
        if (value == floor(value) && abs(value) < MAX_SAFE) encoder.encodeLong(value.toLong()) else encoder.encodeDouble(value)
    }

    override fun deserialize(decoder: Decoder): Double = decoder.decodeDouble()

    private const val MAX_SAFE = 9.007199254740991E15
}

/** Réglages du joueur (mêmes clés que le jeu web). */
@Serializable
data class Settings(
    @Serializable(with = JsNumberSerializer::class) val music: Double = 0.5,
    @Serializable(with = JsNumberSerializer::class) val sfx: Double = 0.8,
    val fastMode: Boolean = false,
    val reducedMotion: Boolean = false,
)

/** Bilan du joueur, tous voyages confondus. */
@Serializable
data class Profile(
    val runs: Int = 0,
    val wins: Int = 0,
    val bestScore: Int = 0,
    val bestAct: Int = 1,
    val totalFusions: Int = 0,
    val seenCards: List<String> = emptyList(),
)

/** Tout ce qui est sauvegardé : voyage en cours, bilan, réglages. */
@Serializable
data class SaveData(
    val run: RunState? = null,
    val profile: Profile = Profile(),
    val settings: Settings = Settings(),
)

/** Préférences propres aux applis natives (hors sauvegarde partagée avec le web). */
data class NativePrefs(
    val haptics: Boolean = true,
)
