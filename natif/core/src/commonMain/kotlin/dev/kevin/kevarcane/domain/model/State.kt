package dev.kevin.kevarcane.domain.model

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

/*
 * État du voyage, sérialisable champ pour champ comme l'objet du jeu web (mêmes clés, même ordre) :
 * le JSON produit est identique octet pour octet, ce que vérifient les tests de conformité.
 * Le moteur le modifie sur place, comme la version web.
 */

/** État du hasard reproductible (mulberry32), entier non signé 32 bits comme en JavaScript. */
@Serializable
data class RngState(
    var s: Long,
)

@Serializable
data class CardInst(
    val uid: Int,
    val id: String,
    var up: Boolean,
)

@Serializable
data class Statuses(
    var burn: Int = 0,
    var frost: Int = 0,
    var fragile: Int = 0,
    var strength: Int = 0,
    var thorns: Int = 0,
) {
    operator fun get(k: StatusKey): Int =
        when (k) {
            StatusKey.BURN -> burn
            StatusKey.FROST -> frost
            StatusKey.FRAGILE -> fragile
            StatusKey.STRENGTH -> strength
            StatusKey.THORNS -> thorns
        }

    operator fun set(
        k: StatusKey,
        v: Int,
    ) {
        when (k) {
            StatusKey.BURN -> burn = v
            StatusKey.FROST -> frost = v
            StatusKey.FRAGILE -> fragile = v
            StatusKey.STRENGTH -> strength = v
            StatusKey.THORNS -> thorns = v
        }
    }
}

@Serializable
enum class CombatKind(
    val wire: String,
) {
    @SerialName("normal")
    NORMAL("normal"),

    @SerialName("elite")
    ELITE("elite"),

    @SerialName("boss")
    BOSS("boss"),
}

@Serializable
enum class Outcome {
    @SerialName("win")
    WIN,

    @SerialName("lose")
    LOSE,
}

@Serializable
data class EnemyState(
    val uid: Int,
    val id: String,
    var hp: Int,
    val maxHp: Int,
    var block: Int,
    val st: Statuses,
    var moveId: String,
    var lastMove: String?,
    var turn: Int,
    var phase: Int,
    var dead: Boolean,
)

@Serializable
data class PlayerCombat(
    var hp: Int,
    val maxHp: Int,
    var block: Int,
    var energy: Int,
    val maxEnergy: Int,
    val st: Statuses,
    /** Pouvoirs actifs, dans l'ordre où ils ont été posés (clé : identifiant web du pouvoir). */
    val powers: MutableMap<String, Int> = LinkedHashMap(),
) {
    fun power(id: PowerId): Int = powers[id.wire] ?: 0
}

@Serializable
data class Chain(
    var prism: Prism?,
    var n: Int,
)

@Serializable
data class CombatState(
    val kind: CombatKind,
    val enemies: MutableList<EnemyState>,
    val player: PlayerCombat,
    var draw: MutableList<CardInst>,
    var hand: MutableList<CardInst>,
    var discard: MutableList<CardInst>,
    val exhausted: MutableList<CardInst>,
    var turn: Int,
    var chain: Chain,
    var prismsThisTurn: MutableList<Prism>,
    var fusionsThisCombat: Int,
    var echo: Boolean,
    var attacksThisTurn: Int,
    var nextEnemyUid: Int,
    var outcome: Outcome?,
) {
    fun liveEnemies(): List<EnemyState> = enemies.filter { !it.dead }
}

@Serializable
enum class NodeType(
    val wire: String,
) {
    @SerialName("combat")
    COMBAT("combat"),

    @SerialName("elite")
    ELITE("elite"),

    @SerialName("feu")
    FEU("feu"),

    @SerialName("marchand")
    MARCHAND("marchand"),

    @SerialName("evenement")
    EVENEMENT("evenement"),

    @SerialName("tresor")
    TRESOR("tresor"),

    @SerialName("boss")
    BOSS("boss"),
}

@Serializable
data class MapNode(
    val id: Int,
    val row: Int,
    val col: Int,
    var type: NodeType,
    var next: MutableList<Int>,
)

@Serializable
data class MapState(
    val nodes: List<MapNode>,
    val rows: Int,
    val cols: Int,
)

@Serializable
data class ShopCard(
    val card: CardInst,
    val price: Int,
    var sold: Boolean,
)

@Serializable
data class ShopRelic(
    val id: String,
    val price: Int,
    var sold: Boolean,
)

@Serializable
data class ShopState(
    val cards: List<ShopCard>,
    val relics: List<ShopRelic>,
    val removePrice: Int,
    var removeUsed: Boolean,
)

@Serializable
data class RewardState(
    val gold: Int,
    var goldTaken: Boolean = false,
    var cards: List<CardInst>?,
    var relic: String? = null,
    var relicChoices: List<String>? = null,
)

@Serializable
data class EventState(
    val id: String,
    var resolved: String?,
)

@Serializable
data class TreasureState(
    val relic: String,
    var taken: Boolean,
)

@Serializable
enum class Screen(
    val wire: String,
) {
    @SerialName("map")
    MAP("map"),

    @SerialName("combat")
    COMBAT("combat"),

    @SerialName("reward")
    REWARD("reward"),

    @SerialName("shop")
    SHOP("shop"),

    @SerialName("feu")
    FEU("feu"),

    @SerialName("evenement")
    EVENEMENT("evenement"),

    @SerialName("tresor")
    TRESOR("tresor"),

    @SerialName("acte")
    ACTE("acte"),

    @SerialName("victoire")
    VICTOIRE("victoire"),

    @SerialName("defaite")
    DEFAITE("defaite"),
}

@Serializable
data class RunFlags(
    var plumeUsed: Boolean = false,
    val seenEvents: MutableList<String> = mutableListOf(),
)

@Serializable
data class RunStats(
    var floors: Int = 0,
    var kills: Int = 0,
    var fusions: Int = 0,
    var maxChain: Int = 0,
    var damageDealt: Int = 0,
    var goldEarned: Int = 0,
    var turns: Int = 0,
)

@Serializable
data class RunState(
    val seed: Long,
    val rng: RngState,
    var act: Int,
    var map: MapState,
    var pos: Int?,
    var visited: MutableList<Int>,
    var hp: Int,
    var maxHp: Int,
    var gold: Int,
    var deck: MutableList<CardInst>,
    var relics: MutableList<String>,
    var screen: Screen,
    var combat: CombatState?,
    var reward: RewardState?,
    var shop: ShopState?,
    var event: EventState?,
    var treasure: TreasureState?,
    var nextUid: Int,
    val flags: RunFlags = RunFlags(),
    val stats: RunStats = RunStats(),
) {
    val isOver: Boolean get() = screen == Screen.VICTOIRE || screen == Screen.DEFAITE
}
