package dev.kevin.kevarcane.presentation.navigation

import dev.kevin.kit.navigation.BackStack
import kotlinx.coroutines.flow.StateFlow

/**
 * Navigation de l'appli, en Kotlin pur. Pendant le voyage, le retour ouvre le menu (géré par l'écran du voyage) ;
 * ailleurs, il revient à l'écran précédent ; au titre, il laisse le système fermer l'appli.
 */
class AppNavigator {
    private var nextId = 0L
    private val stack = BackStack(entry(Route.Title))

    val entries: StateFlow<List<Entry>> = stack.stack

    val current: Route get() = stack.current.route

    val lastWasPop: Boolean get() = stack.lastWasPop

    fun open(route: Route) = stack.push(entry(route))

    /** Revient au titre, puis ouvre éventuellement des écrans. */
    fun home(vararg then: Route) = stack.resetTo(*then.map(::entry).toTypedArray())

    fun back(): Boolean = stack.pop()

    private fun entry(route: Route) = Entry(nextId++, route)
}
