package dev.kevin.kevarcane.domain.model

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

/** Les quatre Prismes. L'ordre est celui du jeu web (`PRISMS`). */
@Serializable
enum class Prism(
    val wire: String,
) {
    @SerialName("braise")
    BRAISE("braise"),

    @SerialName("maree")
    MAREE("maree"),

    @SerialName("seve")
    SEVE("seve"),

    @SerialName("eclat")
    ECLAT("eclat"),
}

enum class CardType(
    val wire: String,
) {
    ATTAQUE("attaque"),
    SORT("sort"),
    POUVOIR("pouvoir"),
    FARDEAU("fardeau"),
}

enum class Rarity(
    val wire: String,
) {
    BASE("base"),
    COMMUNE("commune"),
    RARE("rare"),
    LEGENDAIRE("legendaire"),
    FARDEAU("fardeau"),
}

/** Pouvoirs permanents posés par les cartes « pouvoir ». */
enum class PowerId(
    val wire: String,
) {
    FOURNAISE("fournaise"),
    ABYSSES("abysses"),
    CROISSANCE("croissance"),
    CRISTALLISATION("cristallisation"),
    AUBE("aube"),
    ;

    companion object {
        fun of(wire: String): PowerId = entries.first { it.wire == wire }
    }
}

/** Statuts d'un combattant (clé JSON du web). */
enum class StatusKey(
    val wire: String,
) {
    BURN("burn"),
    FROST("frost"),
    FRAGILE("fragile"),
    STRENGTH("strength"),
    THORNS("thorns"),
}

enum class FusionId(
    val wire: String,
) {
    VAPEUR("vapeur"),
    INCENDIE("incendie"),
    FLORAISON("floraison"),
}

/** Effets d'une carte du joueur. `perChain` ajoute n × Résonance courante. */
sealed interface Effect {
    data class Dmg(
        val n: Int,
        val perChain: Int = 0,
        val hits: Int = 1,
        val all: Boolean = false,
    ) : Effect

    data class Block(
        val n: Int,
        val perChain: Int = 0,
    ) : Effect

    data class Draw(
        val n: Int,
    ) : Effect

    data class Energy(
        val n: Int,
    ) : Effect

    /** Brûlure, Givre ou Fragilité infligés. */
    data class Debuff(
        val status: StatusKey,
        val n: Int,
        val all: Boolean = false,
    ) : Effect

    data class Heal(
        val n: Int,
    ) : Effect

    data class Strength(
        val n: Int,
    ) : Effect

    data class Thorns(
        val n: Int,
    ) : Effect

    data class Chain(
        val n: Int,
    ) : Effect

    data object Echo : Effect

    data class Detonate(
        val mult: Int,
    ) : Effect

    data class Rainbow(
        val n: Int,
    ) : Effect

    data class IfChain(
        val min: Int,
        val then: List<Effect>,
    ) : Effect

    data class Power(
        val id: PowerId,
        val n: Int,
    ) : Effect
}

/** Version améliorée (+) d'une carte : ce qui change. */
data class Upgrade(
    val cost: Int? = null,
    val effects: List<Effect>? = null,
    val exhaust: Boolean? = null,
)

data class CardDef(
    val id: String,
    val name: String,
    val prism: Prism?,
    val type: CardType,
    val cost: Int,
    val rarity: Rarity,
    val effects: List<Effect>,
    val up: Upgrade,
    /** Consumée : retirée du combat une fois jouée. */
    val exhaust: Boolean = false,
    /** Fardeau injouable. */
    val unplayable: Boolean = false,
    val art: String,
)

enum class Intent(
    val wire: String,
) {
    ATTAQUE("attaque"),
    DEFENSE("defense"),
    BUFF("buff"),
    MALUS("malus"),
    ATTAQUE_MALUS("attaque_malus"),
    INVOCATION("invocation"),
    INCONNU("inconnu"),
}

/** Effets d'un coup ennemi. */
sealed interface EnemyEffect {
    data class Atk(
        val n: Int,
        val hits: Int = 1,
    ) : EnemyEffect

    data class Block(
        val n: Int,
    ) : EnemyEffect

    data class BlockAll(
        val n: Int,
    ) : EnemyEffect

    data class Str(
        val n: Int,
    ) : EnemyEffect

    data class Heal(
        val n: Int,
    ) : EnemyEffect

    /** Brûlure, Givre ou Fragilité infligés au joueur. */
    data class Debuff(
        val status: StatusKey,
        val n: Int,
    ) : EnemyEffect

    data class AddCard(
        val id: String,
        val n: Int,
    ) : EnemyEffect

    data class Summon(
        val id: String,
    ) : EnemyEffect

    data class Thorns(
        val n: Int,
    ) : EnemyEffect
}

data class EnemyMove(
    val id: String,
    val name: String,
    val intent: Intent,
    val effects: List<EnemyEffect>,
)

sealed interface EnemyAi {
    data class Cycle(
        val order: List<String>,
    ) : EnemyAi

    data class Random(
        val weights: List<Pair<String, Int>>,
        val noRepeat: Boolean = false,
    ) : EnemyAi
}

enum class Tier(
    val wire: String,
) {
    NORMAL("normal"),
    ELITE("elite"),
    BOSS("boss"),
}

/** Phase 2 d'un gardien sous un seuil de PV (fraction). */
data class Phase2(
    val below: Double,
    val ai: EnemyAi,
    val line: String,
)

data class EnemyDef(
    val id: String,
    val name: String,
    val tier: Tier,
    val act: Int,
    val hp: IntRange,
    val moves: List<EnemyMove>,
    val ai: EnemyAi,
    val phase2: Phase2? = null,
    /** Premier coup imposé. */
    val opener: String? = null,
    val art: String,
    val lore: String,
)

enum class RelicRarity(
    val wire: String,
) {
    DEPART("depart"),
    COMMUNE("commune"),
    RARE("rare"),
    BOSS("boss"),
}

data class RelicDef(
    val id: String,
    val name: String,
    val text: String,
    val rarity: RelicRarity,
    val art: String,
)

/** Effets d'un choix d'événement sur le voyage. */
sealed interface RunEffect {
    data class Gold(
        val n: Int,
    ) : RunEffect

    data class Hp(
        val n: Int,
    ) : RunEffect

    data class MaxHp(
        val n: Int,
    ) : RunEffect

    data class Card(
        val id: String,
    ) : RunEffect

    data class RandomCard(
        val rarity: Rarity,
    ) : RunEffect

    data class Curse(
        val id: String,
    ) : RunEffect

    data class UpgradeRandom(
        val n: Int,
    ) : RunEffect

    data class RemoveBase(
        val n: Int,
    ) : RunEffect

    data object Relic : RunEffect

    data class Fight(
        val kind: CombatKind,
    ) : RunEffect
}

data class EventChoice(
    val label: String,
    val detail: String,
    val effects: List<RunEffect>,
    /** Condition de disponibilité. */
    val needGold: Int? = null,
)

data class EventDef(
    val id: String,
    val title: String,
    val text: String,
    val choices: List<EventChoice>,
    val art: String,
)

/** Groupes d'ennemis possibles dans un acte. */
data class Encounters(
    val easy: List<List<String>>,
    val normal: List<List<String>>,
    val elite: List<List<String>>,
    val boss: List<String>,
)
