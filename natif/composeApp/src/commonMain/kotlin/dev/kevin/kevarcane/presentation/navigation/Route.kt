package dev.kevin.kevarcane.presentation.navigation

/** Les écrans de l'appli. Le voyage est un seul écran qui suit `run.screen` (carte, combat, marchand…). */
sealed interface Route {
    data object Title : Route

    data object HowTo : Route

    data object Settings : Route

    data object Run : Route
}

/** Une entrée de la pile : un écran et son identifiant unique (durée de vie de ses ViewModels). */
data class Entry(
    val id: Long,
    val route: Route,
)
