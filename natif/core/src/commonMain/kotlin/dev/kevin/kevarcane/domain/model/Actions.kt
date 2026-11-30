package dev.kevin.kevarcane.domain.model

/** Actions du joueur sur le voyage (mêmes noms que le jeu web). */
sealed interface Action {
    data class Node(
        val id: Int,
    ) : Action

    data class Play(
        val uid: Int,
        val target: Int? = null,
    ) : Action

    data object EndTurn : Action

    data object TakeGold : Action

    data class TakeCard(
        val index: Int,
    ) : Action

    data object SkipCards : Action

    data class TakeRelic(
        val index: Int? = null,
    ) : Action

    data object Leave : Action

    data object RestHeal : Action

    data class RestUpgrade(
        val uid: Int,
    ) : Action

    data class BuyCard(
        val index: Int,
    ) : Action

    data class BuyRelic(
        val index: Int,
    ) : Action

    data class RemoveCard(
        val uid: Int,
    ) : Action

    data class EventChoice(
        val index: Int,
    ) : Action

    data object NextAct : Action
}

/** Cible d'un événement : le joueur ou un ennemi (par son uid). */
sealed interface Target {
    data object Player : Target

    data class Enemy(
        val uid: Int,
    ) : Target
}

/** Événements émis par le moteur, consommés par l'interface pour animer. */
sealed interface GameEvent {
    data class Play(
        val uid: Int,
        val cardId: String,
        val prism: Prism?,
    ) : GameEvent

    data class Damage(
        val target: Target,
        val amount: Int,
        val blocked: Int,
    ) : GameEvent

    data class Block(
        val target: Target,
        val amount: Int,
    ) : GameEvent

    data class Heal(
        val target: Target,
        val amount: Int,
    ) : GameEvent

    data class Status(
        val target: Target,
        val status: StatusKey,
        val amount: Int,
    ) : GameEvent

    data class ChainChanged(
        val prism: Prism?,
        val n: Int,
    ) : GameEvent

    data class Fusion(
        val id: FusionId,
        val power: Int,
    ) : GameEvent

    data class Death(
        val target: Int,
    ) : GameEvent

    data class EnemyMove(
        val uid: Int,
        val moveId: String,
    ) : GameEvent

    data class Draw(
        val n: Int,
    ) : GameEvent

    data object Shuffle : GameEvent

    data class Power(
        val id: PowerId,
        val n: Int,
    ) : GameEvent

    data class Turn(
        val enemy: Boolean,
        val turn: Int,
    ) : GameEvent

    data class Summon(
        val uid: Int,
    ) : GameEvent

    data class Relic(
        val id: String,
    ) : GameEvent

    data object Revive : GameEvent

    data class Phase2(
        val uid: Int,
        val line: String,
    ) : GameEvent

    data class OutcomeReached(
        val result: Outcome,
    ) : GameEvent
}
