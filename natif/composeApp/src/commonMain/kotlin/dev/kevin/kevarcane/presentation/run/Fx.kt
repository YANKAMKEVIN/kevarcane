package dev.kevin.kevarcane.presentation.run

import dev.kevin.kevarcane.domain.model.CombatKind
import dev.kevin.kevarcane.domain.model.FusionId
import dev.kevin.kevarcane.domain.model.Prism
import dev.kevin.kevarcane.domain.model.StatusKey

/** Nombre flottant au-dessus d'une unité. */
sealed interface FloatText {
    data class Damage(
        val n: Int,
        val big: Boolean,
    ) : FloatText

    data class Gain(
        val n: Int,
    ) : FloatText

    data object Blocked : FloatText

    data class Heal(
        val n: Int,
    ) : FloatText

    data class Status(
        val key: StatusKey,
        val n: Int,
    ) : FloatText

    data class Move(
        val name: String,
    ) : FloatText
}

/** Bandeau du combat. */
sealed interface Banner {
    data class Start(
        val kind: CombatKind,
        /** Nom du gardien, pour un combat de boss. */
        val boss: String?,
    ) : Banner

    data object EnemyTurn : Banner

    data object PlayerTurn : Banner

    data class Phase(
        val line: String,
    ) : Banner

    data object Revive : Banner

    data object Win : Banner

    data object Lose : Banner
}

enum class ShakeLevel { S, M, L }

/** Couleur d'une gerbe de particules. */
sealed interface Sparks {
    data class OfPrism(
        val prism: Prism?,
    ) : Sparks

    data object PlayerHit : Sparks

    data object EnemyHit : Sparks

    data object Death : Sparks
}

/** Effets passagers du combat, joués par l'interface (jamais d'effet sur l'état du jeu). */
sealed interface Fx {
    data class FloatUp(
        val target: Int,
        val text: FloatText,
    ) : Fx

    data class ShowBanner(
        val banner: Banner,
        val ms: Int,
    ) : Fx

    data class Shake(
        val level: ShakeLevel,
    ) : Fx

    data class Fusion(
        val id: FusionId,
        val power: Int,
    ) : Fx

    /** Gerbe sur une unité ([target]) ou au centre de la scène (null). */
    data class Burst(
        val target: Int?,
        val sparks: Sparks,
        val count: Int,
    ) : Fx

    data class Lunge(
        val uid: Int,
    ) : Fx

    data class Hit(
        val target: Int,
    ) : Fx

    data class Dying(
        val uid: Int,
    ) : Fx

    data class Summoned(
        val uid: Int,
    ) : Fx

    data class RelicProc(
        val id: String,
    ) : Fx

    data class CardPlayed(
        val uid: Int,
        val prism: Prism?,
    ) : Fx

    /** Carte refusée (énergie insuffisante, injouable) : elle tremble. */
    data class Nope(
        val uid: Int,
    ) : Fx

    /** Fin du tour : la main part à la défausse. */
    data object Discard : Fx
}
