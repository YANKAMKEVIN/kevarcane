package dev.kevin.kevarcane.ui.run.combat

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.keyframes
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.LayoutCoordinates
import dev.kevin.kevarcane.domain.engine.Resonance
import dev.kevin.kevarcane.domain.model.FusionId
import dev.kevin.kevarcane.domain.model.Prism
import dev.kevin.kevarcane.presentation.run.Banner
import dev.kevin.kevarcane.presentation.run.FloatText
import dev.kevin.kevarcane.presentation.run.Fx
import dev.kevin.kevarcane.presentation.run.PLAYER
import dev.kevin.kevarcane.presentation.run.ShakeLevel
import dev.kevin.kevarcane.presentation.run.Sparks
import dev.kevin.kevarcane.ui.fx.ParticleField
import dev.kevin.kevarcane.ui.theme.KevColors
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlin.random.Random

/** Un nombre flottant en cours d'animation. */
data class FloatItem(
    val id: Int,
    val at: Offset,
    val text: FloatText,
)

data class BannerItem(
    val id: Int,
    val banner: Banner,
)

data class FusionItem(
    val id: Int,
    val fusion: FusionId,
    val power: Int,
)

/**
 * État visuel passager du combat, piloté par les [Fx] du ViewModel (comme `CombatFx` du web) :
 * nombres flottants, bandeaux, Fusions, tremblements, particules, coups portés, talismans qui s'allument.
 * Les positions des unités sont relevées par la mise en page, en pixels de la zone de combat.
 */
@Stable
class CombatFxState(
    private val scope: CoroutineScope,
) {
    val particles = ParticleField()

    /** Repère de la zone de combat, et de chaque unité ([PLAYER] pour l'Arcaniste) : relevés par la mise en page. */
    var root: LayoutCoordinates? = null
    val coords = HashMap<Int, LayoutCoordinates>()
    var handCoords: LayoutCoordinates? = null

    /** Cadre d'une unité en pixels de la zone de combat (null si elle n'est pas affichée). */
    fun rect(key: Int): Rect? {
        val r = root ?: return null
        val c = coords[key] ?: return null
        if (!r.isAttached || !c.isAttached) return null
        return r.localBoundingBoxOf(c, clipBounds = false)
    }

    /** Les ennemis affichés et leur cadre. */
    fun enemyRects(): Map<Int, Rect> =
        coords.keys
            .filter { it != PLAYER }
            .mapNotNull { k -> rect(k)?.let { k to it } }
            .toMap()

    /** Taille d'un px du jeu web en pixels d'écran (posée par la zone de combat). */
    var unit by mutableStateOf(1f)

    val floats = mutableStateListOf<FloatItem>()
    var banner by mutableStateOf<BannerItem?>(null)
        private set
    var fusion by mutableStateOf<FusionItem?>(null)
        private set
    val shakeX = Animatable(0f)
    val shakeY = Animatable(0f)

    /** Compteurs par unité : chaque changement relance l'animation correspondante. */
    val hits = mutableStateMapOf<Int, Int>()
    val lunges = mutableStateMapOf<Int, Int>()
    val relicProcs = mutableStateMapOf<String, Int>()
    val nopes = mutableStateMapOf<Int, Int>()

    /** La main part à la défausse (fin du tour). */
    var discarding by mutableStateOf(false)
        private set
    var reduced = false
        set(value) {
            field = value
            particles.reduced = value
        }

    private var nextId by mutableIntStateOf(0)

    private fun center(target: Int?): Offset =
        target?.let { rect(it)?.center }
            ?: enemyRects().values.firstOrNull()?.let { Offset(STAGE_CENTER_X * unit, it.center.y) }
            ?: Offset(STAGE_CENTER_X * unit, STAGE_CENTER_Y * unit)

    fun play(fx: Fx) {
        when (fx) {
            is Fx.FloatUp -> float(fx)
            is Fx.ShowBanner -> showBanner(fx.banner, fx.ms)
            is Fx.Shake -> shake(fx.level)
            is Fx.Fusion -> fusion(fx.id, fx.power)
            is Fx.Burst -> burst(fx)
            is Fx.Lunge -> lunges[fx.uid] = (lunges[fx.uid] ?: 0) + 1
            is Fx.Hit -> hits[fx.target] = (hits[fx.target] ?: 0) + 1
            is Fx.RelicProc -> relicProcs[fx.id] = (relicProcs[fx.id] ?: 0) + 1
            is Fx.Nope -> nopes[fx.uid] = (nopes[fx.uid] ?: 0) + 1
            is Fx.CardPlayed -> cardPlayed(fx.prism)
            Fx.Discard -> discard()
            // La disparition et l'arrivée des ennemis sont animées par la zone des ennemis elle-même.
            is Fx.Dying, is Fx.Summoned -> Unit
        }
    }

    private fun float(fx: Fx.FloatUp) {
        val c = center(fx.target)
        val jitter = (Random.nextFloat() - 0.5f) * FLOAT_JITTER * unit
        val item = FloatItem(nextId++, Offset(c.x + jitter, c.y - FLOAT_RISE * unit), fx.text)
        floats += item
        scope.launch {
            delay(FLOAT_MS)
            floats.remove(item)
        }
    }

    private fun showBanner(
        b: Banner,
        ms: Int,
    ) {
        val item = BannerItem(nextId++, b)
        banner = item
        scope.launch {
            delay(ms.toLong())
            if (banner == item) banner = null
        }
    }

    private fun shake(level: ShakeLevel) {
        if (reduced) return
        val (amp, ms) =
            when (level) {
                ShakeLevel.S -> SHAKE_S to SHAKE_S_MS
                ShakeLevel.M -> SHAKE_M to SHAKE_M_MS
                ShakeLevel.L -> SHAKE_L to SHAKE_L_MS
            }
        val a = amp * unit
        scope.launch {
            shakeX.animateTo(
                0f,
                keyframes {
                    durationMillis = ms
                    -a at ms / 4
                    a * 0.85f at ms / 2
                    -a * 0.5f at ms * 3 / 4
                },
            )
        }
        scope.launch {
            shakeY.animateTo(
                0f,
                keyframes {
                    durationMillis = ms
                    a * 0.5f at ms / 4
                    -a * 0.35f at ms * 3 / 4
                },
            )
        }
    }

    private fun fusion(
        id: FusionId,
        power: Int,
    ) {
        val item = FusionItem(nextId++, id, power)
        fusion = item
        val (a, b) = Resonance.INFO.getValue(id).colors
        val enemies = enemyRects().values
        val c = Offset(STAGE_CENTER_X * unit, enemies.firstOrNull()?.center?.y ?: (STAGE_CENTER_Y * unit))
        particles.unit = unit
        particles.ring(c, prismColor(a), RING_A)
        particles.ring(c, prismColor(b), RING_B)
        particles.burst(c, prismColor(a), BURST_BASE + power * BURST_PER, 11f)
        particles.burst(c, prismColor(b), BURST_BASE + power * BURST_PER, 9f, shards = true)
        for (r in enemies) particles.burst(r.center, prismColor(if (id == FusionId.FLORAISON) Prism.SEVE else a), 30, 7f, shards = true)
        scope.launch {
            delay(FUSION_MS)
            if (fusion == item) fusion = null
        }
    }

    private fun burst(fx: Fx.Burst) {
        particles.unit = unit
        val at = if (fx.target == null) Offset(STAGE_CENTER_X * unit, BURST_CENTER_Y * unit) else center(fx.target)
        when (val s = fx.sparks) {
            is Sparks.OfPrism -> particles.burst(at, prismColor(s.prism), fx.count, if (fx.target == null) 10f else 8f)
            Sparks.PlayerHit -> particles.burst(at, Color(0xFFFF505A), fx.count, 6f)
            Sparks.EnemyHit -> particles.burst(at, Color(0xFFFFE6C8), fx.count, 6f)
            Sparks.Death -> particles.burst(at, Color(0xFFC8B4FF), fx.count, 8f, shards = true)
        }
    }

    private fun cardPlayed(prism: Prism?) {
        particles.unit = unit
        val hand = handCoords?.takeIf { it.isAttached }
        val r = root?.takeIf { it.isAttached }
        val at =
            if (hand != null &&
                r != null
            ) {
                r.localBoundingBoxOf(hand, clipBounds = false).topCenter
            } else {
                Offset(STAGE_CENTER_X * unit, HAND_Y * unit)
            }
        particles.burst(at, prismColor(prism), CARD_SPARKS, 5f)
    }

    private fun discard() {
        discarding = true
    }

    /** La main a été redistribuée : les cartes défaussées ont quitté la scène. */
    fun handChanged() {
        discarding = false
    }

    companion object {
        /** Couleurs des particules du web (`PRISM_RGB`). */
        fun prismColor(p: Prism?): Color =
            when (p) {
                Prism.BRAISE -> KevColors.Braise
                Prism.MAREE -> KevColors.Maree
                Prism.SEVE -> KevColors.Seve
                Prism.ECLAT -> KevColors.Eclat
                null -> Color(0xFFDCD2FF)
            }

        private const val STAGE_CENTER_X = 360f
        private const val STAGE_CENTER_Y = 420f
        private const val BURST_CENTER_Y = 420f
        private const val FLOAT_JITTER = 60f
        private const val FLOAT_RISE = 40f
        private const val FLOAT_MS = 1200L
        private const val SHAKE_S = 6f
        private const val SHAKE_M = 8f
        private const val SHAKE_L = 14f
        private const val SHAKE_S_MS = 250
        private const val SHAKE_M_MS = 400
        private const val SHAKE_L_MS = 600
        private const val RING_A = 520f
        private const val RING_B = 380f
        private const val BURST_BASE = 70
        private const val BURST_PER = 10
        private const val FUSION_MS = 950L
        private const val CARD_SPARKS = 26
        private const val HAND_Y = 1000f
    }
}

@Composable
fun rememberCombatFxState(): CombatFxState {
    val scope = rememberCoroutineScope()
    return remember { CombatFxState(scope) }
}
