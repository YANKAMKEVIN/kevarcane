package dev.kevin.kevarcane.ui.fx

import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotateRad
import androidx.compose.ui.graphics.drawscope.translate
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin
import kotlin.random.Random

/**
 * Système de particules du jeu web (`src/ui/fx/particles.ts`) : tableaux préalloués, aucune allocation par image,
 * budget qui baisse si les images ralentissent. Coordonnées en pixels de la couche, vitesses à l'échelle [unit].
 */
class ParticleField(
    private val capacity: Int = CAP,
) {
    private val x = FloatArray(capacity)
    private val y = FloatArray(capacity)
    private val vx = FloatArray(capacity)
    private val vy = FloatArray(capacity)
    private val life = FloatArray(capacity)
    private val max = FloatArray(capacity)
    private val size = FloatArray(capacity)
    private val rot = FloatArray(capacity)
    private val vr = FloatArray(capacity)
    private val kind = IntArray(capacity)
    private val color = LongArray(capacity)
    private var budget = capacity
    private var slowFrames = 0

    /** Nombre de particules vivantes. */
    var live by mutableIntStateOf(0)
        private set

    /** Change à chaque image calculée, pour redessiner la couche. */
    var frame by mutableLongStateOf(0L)
        private set

    /** Moins d'effets visuels : quatre fois moins de particules. */
    var reduced = false

    /** Taille d'un pixel du jeu web dans la couche (les vitesses du web sont en px par image à 60 i/s). */
    var unit = 1f

    private fun spawn(): Int = if (live >= budget) -1 else live++

    fun burst(
        at: Offset,
        c: Color,
        n: Int = 30,
        speed: Float = 6f,
        shards: Boolean = false,
    ) {
        val count = if (reduced) (n + 3) / 4 else n
        repeat(count) {
            val i = spawn()
            if (i < 0) return
            val a = Random.nextFloat() * 2 * PI.toFloat()
            val s = (0.3f + Random.nextFloat()) * speed
            x[i] = at.x
            y[i] = at.y
            vx[i] = cos(a) * s
            vy[i] = sin(a) * s - speed * 0.3f
            life[i] = 0.5f + Random.nextFloat() * 0.7f
            max[i] = life[i]
            size[i] = if (shards) 4 + Random.nextFloat() * 7 else 1.5f + Random.nextFloat() * 3.5f
            color[i] = c.value.toLong()
            kind[i] = if (shards) SHARD else SPARK
            rot[i] = Random.nextFloat() * 6
            vr[i] = (Random.nextFloat() - 0.5f) * 0.4f
        }
    }

    fun ring(
        at: Offset,
        c: Color,
        radius: Float = 300f,
    ) {
        val i = spawn()
        if (i < 0) return
        x[i] = at.x
        y[i] = at.y
        vx[i] = 0f
        vy[i] = 0f
        life[i] = RING_LIFE
        max[i] = RING_LIFE
        size[i] = radius
        color[i] = c.value.toLong()
        kind[i] = RING
    }

    fun clear() {
        live = 0
    }

    /** Avance d'un pas de [dt] secondes. */
    fun step(dt: Float) {
        if (dt > SLOW_FRAME) {
            if (++slowFrames > SLOW_LIMIT) {
                budget = max(MIN_BUDGET, (budget * BUDGET_CUT).toInt())
                slowFrames = 0
            }
        } else {
            slowFrames = max(0, slowFrames - 1)
        }
        var i = 0
        var n = live
        while (i < n) {
            life[i] -= dt
            if (life[i] <= 0) {
                swap(i, n - 1)
                n--
                continue
            }
            if (kind[i] != RING) {
                vy[i] += GRAVITY * dt * (if (kind[i] == SHARD) SHARD_FALL else SPARK_FALL)
                vx[i] *= DRAG
                vy[i] *= DRAG
                x[i] += vx[i] * dt * FPS * unit
                y[i] += vy[i] * dt * FPS * unit
                rot[i] += vr[i]
            }
            i++
        }
        live = n
        frame++
    }

    private fun swap(
        a: Int,
        b: Int,
    ) {
        fun f(arr: FloatArray) {
            val t = arr[a]
            arr[a] = arr[b]
            arr[b] = t
        }
        f(x)
        f(y)
        f(vx)
        f(vy)
        f(life)
        f(max)
        f(size)
        f(rot)
        f(vr)
        kind[a] = kind[b].also { kind[b] = kind[a] }
        color[a] = color[b].also { color[b] = color[a] }
    }

    internal fun draw(scope: DrawScope) {
        val shard = Path()
        for (i in 0 until live) {
            val k = life[i] / max[i]
            val c = Color(color[i].toULong())
            when (kind[i]) {
                RING -> {
                    val rad = (size[i] * (1 - k) + RING_START) * unit
                    scope.drawCircle(
                        c,
                        rad,
                        Offset(x[i], y[i]),
                        alpha = k,
                        style = Stroke((RING_WIDTH * k + 1) * unit),
                        blendMode = BlendMode.Plus,
                    )
                }
                SHARD -> {
                    val s = size[i] * unit
                    scope.translate(x[i], y[i]) {
                        rotateRad(rot[i], Offset.Zero) {
                            shard.reset()
                            shard.moveTo(0f, -s)
                            shard.lineTo(s * 0.5f, s * 0.6f)
                            shard.lineTo(-s * 0.6f, s * 0.3f)
                            shard.close()
                            drawPath(shard, c, alpha = k, blendMode = BlendMode.Plus)
                        }
                    }
                }
                else -> scope.drawCircle(c, size[i] * unit * (0.4f + k * 0.6f), Offset(x[i], y[i]), alpha = k, blendMode = BlendMode.Plus)
            }
        }
    }

    private companion object {
        const val CAP = 900
        const val SPARK = 0
        const val RING = 1
        const val SHARD = 2
        const val RING_LIFE = 0.7f
        const val RING_START = 10f
        const val RING_WIDTH = 10f
        const val GRAVITY = 9f
        const val SHARD_FALL = 1.6f
        const val SPARK_FALL = 0.6f
        const val DRAG = 0.985f
        const val FPS = 60f
        const val SLOW_FRAME = 0.03f
        const val SLOW_LIMIT = 10
        const val MIN_BUDGET = 150
        const val BUDGET_CUT = 0.7f
    }
}

/** Couche de dessin des particules : la boucle d'images ne tourne que tant qu'il en reste. */
@Composable
fun ParticleLayer(
    field: ParticleField,
    modifier: Modifier = Modifier,
) {
    val live = field.live
    LaunchedEffect(live > 0) {
        if (live == 0) return@LaunchedEffect
        var last = withFrameNanos { it }
        while (field.live > 0) {
            withFrameNanos { now ->
                field.step(min(MAX_DT, (now - last) / NANOS))
                last = now
            }
        }
    }
    Canvas(modifier) {
        if (field.frame >= 0) field.draw(this)
    }
}

private const val MAX_DT = 0.05f
private const val NANOS = 1_000_000_000f

/** Un ParticleField gardé par la composition. */
@Composable
fun rememberParticleField(): ParticleField = remember { ParticleField() }
