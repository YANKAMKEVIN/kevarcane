package dev.kevin.kevarcane.presentation.run

import dev.kevin.kevarcane.domain.model.CardType
import dev.kevin.kevarcane.domain.model.CombatKind
import dev.kevin.kevarcane.domain.model.FusionId
import dev.kevin.kevarcane.domain.model.Intent
import dev.kevin.kevarcane.domain.model.NodeType
import dev.kevin.kevarcane.domain.model.PowerId
import dev.kevin.kevarcane.domain.model.Prism
import dev.kevin.kevarcane.domain.model.Rarity
import dev.kevin.kevarcane.domain.model.RunStats
import dev.kevin.kevarcane.domain.model.StatusKey
import dev.kevin.kevarcane.domain.model.Tier

/*
 * Modèles d'affichage du voyage : immuables, construits à partir de l'état du moteur par RunPresenter.
 * L'interface Compose ne lit jamais l'état mutable du moteur directement.
 */

/** Clé d'une unité du combat : l'uid d'un ennemi, ou [PLAYER] pour l'Arcaniste. */
const val PLAYER = -1

/** Lueur d'une carte en main : elle prolongerait la Résonance, ou déclencherait une Fusion. */
sealed interface CardGlow {
    data object None : CardGlow

    data object Chain : CardGlow

    data class Fuse(
        val id: FusionId,
    ) : CardGlow
}

data class CardModel(
    val uid: Int,
    val id: String,
    /** Nom affiché (avec « + » si la carte est améliorée). */
    val name: String,
    /** Coût effectif ; null pour une carte injouable (Fardeau). */
    val cost: Int?,
    val prism: Prism?,
    val type: CardType,
    val rarity: Rarity,
    val upgraded: Boolean,
    val text: String,
    val art: String,
    val playable: Boolean = true,
    val glow: CardGlow = CardGlow.None,
    val needsTarget: Boolean = false,
)

data class HudModel(
    val hp: Int,
    val maxHp: Int,
    val gold: Int,
    val act: Int,
    val deckSize: Int,
    val relics: List<String>,
)

/** Un statut (Brûlure, Givre…) ou un pouvoir actif, en pastille. */
data class StatusChip(
    val status: StatusKey?,
    val power: PowerId?,
    val value: Int,
)

data class UnitModel(
    val key: Int,
    val name: String,
    val art: String,
    val hp: Int,
    val maxHp: Int,
    val block: Int,
    val chips: List<StatusChip>,
    val dead: Boolean = false,
)

data class EnemyModel(
    val unit: UnitModel,
    val id: String,
    val tier: Tier,
    val intent: Intent,
    val moveName: String,
    /** Dégâts annoncés par coup et nombre de coups, si le coup attaque. */
    val damage: Int?,
    val hits: Int,
    val phase2: Boolean,
)

/** Ce que la jauge de Résonance suggère au joueur. */
sealed interface ResonanceHint {
    data object Start : ResonanceHint

    data class Remaining(
        val n: Int,
    ) : ResonanceHint

    /** Seuil atteint : chaque autre Prisme déclencherait cette Fusion. */
    data class Ready(
        val options: List<Pair<Prism, FusionId>>,
    ) : ResonanceHint
}

data class ResonanceModel(
    val n: Int,
    /** Prisme de la chaîne (null : aucune, ou seulement de l'Éclat). */
    val prism: Prism?,
    val threshold: Int,
    val segments: Int,
    val hint: ResonanceHint,
)

data class CombatModel(
    val kind: CombatKind,
    val enemies: List<EnemyModel>,
    val hero: UnitModel,
    val hand: List<CardModel>,
    val energy: Int,
    val maxEnergy: Int,
    val draw: Int,
    val discard: Int,
    val resonance: ResonanceModel,
    val selected: Int?,
    val tutorial: Boolean,
)

data class MapNodeModel(
    val id: Int,
    val row: Int,
    val col: Int,
    val type: NodeType,
    val next: List<Int>,
    val reachable: Boolean,
    val visited: Boolean,
    val here: Boolean,
)

data class MapModel(
    val nodes: List<MapNodeModel>,
    val rows: Int,
    val cols: Int,
    val pos: Int?,
)

data class RewardModel(
    val gold: Int,
    val goldTaken: Boolean,
    val relic: String?,
    val relicChoices: List<String>?,
    val cards: List<CardModel>?,
)

data class ShopCardModel(
    val card: CardModel,
    val price: Int,
    val sold: Boolean,
    val affordable: Boolean,
)

data class ShopRelicModel(
    val id: String,
    val price: Int,
    val sold: Boolean,
    val affordable: Boolean,
)

data class ShopModel(
    val cards: List<ShopCardModel>,
    val relics: List<ShopRelicModel>,
    val removePrice: Int,
    val removeUsed: Boolean,
    val canRemove: Boolean,
)

data class RestModel(
    val heal: Int,
    val canUpgrade: Boolean,
)

data class EventChoiceModel(
    val label: String,
    val detail: String,
    val enabled: Boolean,
)

data class EventModel(
    val title: String,
    val text: String,
    val art: String,
    val choices: List<EventChoiceModel>,
    val resolved: String?,
)

data class TreasureModel(
    val relic: String,
    val taken: Boolean,
)

data class RunEndModel(
    val win: Boolean,
    val act: Int,
    val score: Int,
    val stats: RunStats,
    val deck: List<String>,
)

/** L'écran du voyage en cours, selon `run.screen`. */
sealed interface ScreenModel {
    data class Map(
        val map: MapModel,
    ) : ScreenModel

    data class Combat(
        val combat: CombatModel,
    ) : ScreenModel

    data class Reward(
        val reward: RewardModel,
    ) : ScreenModel

    data class Shop(
        val shop: ShopModel,
    ) : ScreenModel

    data class Rest(
        val rest: RestModel,
    ) : ScreenModel

    data class Event(
        val event: EventModel,
    ) : ScreenModel

    data class Treasure(
        val treasure: TreasureModel,
    ) : ScreenModel

    data class ActEnd(
        val act: Int,
    ) : ScreenModel

    data class End(
        val end: RunEndModel,
    ) : ScreenModel
}

/** Pourquoi une liste de cartes est ouverte. */
enum class DeckPurpose { VIEW, REMOVE, UPGRADE, DRAW_PILE, DISCARD_PILE }

/** Fenêtre ouverte par-dessus le voyage. */
sealed interface SheetModel {
    data class Deck(
        val purpose: DeckPurpose,
        val cards: List<CardModel>,
        /** Total affiché dans le titre (taille du deck ou de la pile). */
        val count: Int,
    ) : SheetModel

    data class Relic(
        val id: String,
    ) : SheetModel

    data object Menu : SheetModel
}

/** Message bref en bas de l'écran. */
enum class ToastKind { NO_ENERGY, UNPLAYABLE, RESTORED }

data class RunUiState(
    val screen: ScreenModel,
    val hud: HudModel,
    val busy: Boolean = false,
    val sheet: SheetModel? = null,
    val toast: ToastKind? = null,
    /** Change à chaque message, pour en relancer l'affichage même s'il se répète. */
    val toastId: Int = 0,
    val reducedMotion: Boolean = false,
    val canAbandon: Boolean = true,
)
