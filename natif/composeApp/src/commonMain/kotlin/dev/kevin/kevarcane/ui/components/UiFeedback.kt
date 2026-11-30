package dev.kevin.kevarcane.ui.components

import androidx.compose.runtime.staticCompositionLocalOf

/** Son et effleurement des boutons (fourni par l'appli, muet dans les aperçus). */
val LocalUiFeedback = staticCompositionLocalOf<() -> Unit> { {} }

/** Vrai si le joueur a demandé de réduire les effets visuels (secousses, particules, respirations). */
val LocalReducedMotion = staticCompositionLocalOf { false }
