package dev.kevin.kevarcane.ui.run.combat

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue

/** Un élément affiché : présent, ou en train de quitter la scène (animation de sortie). */
data class Slot<T>(
    val key: Int,
    val item: T,
    val present: Boolean,
)

/** Garde à l'écran les éléments retirés le temps de leur animation de sortie, à leur ancienne place. */
class LeavingList<T> internal constructor(
    private val keyOf: (T) -> Int,
) {
    private var prev: List<Slot<T>> = emptyList()
    internal var version by mutableIntStateOf(0)

    internal fun merge(items: List<T>): List<Slot<T>> {
        val keys = items.mapTo(HashSet(), keyOf)
        val result = items.mapTo(ArrayList()) { Slot(keyOf(it), it, true) }
        prev.forEachIndexed { i, s ->
            if (s.key !in keys) result.add(minOf(i, result.size), s.copy(present = false))
        }
        prev = result
        return result
    }

    /** L'animation de sortie de [key] est finie : il disparaît. */
    fun gone(key: Int) {
        if (prev.none { it.key == key && !it.present }) return
        prev = prev.filterNot { it.key == key && !it.present }
        version++
    }
}

@Composable
fun <T> rememberLeaving(
    items: List<T>,
    keyOf: (T) -> Int,
): Pair<List<Slot<T>>, LeavingList<T>> {
    val list = remember { LeavingList(keyOf) }
    val slots = remember(items, list.version) { list.merge(items) }
    return slots to list
}
