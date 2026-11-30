package dev.kevin.kevarcane.domain.engine

import dev.kevin.kevarcane.domain.model.RngState
import kotlin.math.floor

/**
 * Hasard reproductible du moteur : mulberry32 sur un état sérialisable, bit pour bit comme le jeu web
 * (`src/engine/rng.ts`) et comme `dev.kevin.kit.random.Mulberry32`.
 */
object Rng {
    fun create(seed: Long): RngState = RngState(seed and MASK)

    /** Flottant dans [0, 1) ; fait avancer l'état. */
    fun next(r: RngState): Double {
        val s = r.s.toInt() + 0x6d2b79f5
        r.s = s.toLong() and MASK
        var t = s
        t = (t xor (t ushr 15)) * (t or 1)
        t = t xor (t + (t xor (t ushr 7)) * (t or 61))
        return (t xor (t ushr 14)).toUInt().toDouble() / TWO_32
    }

    fun int(
        r: RngState,
        minIncl: Int,
        maxIncl: Int,
    ): Int = minIncl + floor(next(r) * (maxIncl - minIncl + 1)).toInt()

    fun <T> pick(
        r: RngState,
        items: List<T>,
    ): T {
        require(items.isNotEmpty()) { "pick: tableau vide" }
        return items[floor(next(r) * items.size).toInt()]
    }

    /** Mélange en place (Fisher-Yates du jeu web) et renvoie la même liste. */
    fun <T> shuffle(
        r: RngState,
        items: MutableList<T>,
    ): MutableList<T> {
        for (i in items.size - 1 downTo 1) {
            val j = floor(next(r) * (i + 1)).toInt()
            val a = items[i]
            items[i] = items[j]
            items[j] = a
        }
        return items
    }

    fun <T> weighted(
        r: RngState,
        items: List<Pair<T, Int>>,
    ): T {
        val total = items.sumOf { it.second }
        var x = next(r) * total
        for ((v, w) in items) {
            x -= w
            if (x < 0) return v
        }
        return items.last().first
    }

    private const val MASK = 0xffffffffL
    private const val TWO_32 = 4_294_967_296.0
}
