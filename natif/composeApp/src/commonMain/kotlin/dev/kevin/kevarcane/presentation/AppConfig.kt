package dev.kevin.kevarcane.presentation

/** Réglages de lancement. Les parcours automatisés lancent le jeu en mode rapide, sur une graine fixe. */
data class AppConfig(
    /** Animations instantanées et aucune attente artificielle. */
    val fast: Boolean = false,
    /** Graine imposée pour les nouveaux voyages (comme `?seed=` du jeu web), sinon tirée au hasard. */
    val seed: Long? = null,
    val version: String = "",
)
