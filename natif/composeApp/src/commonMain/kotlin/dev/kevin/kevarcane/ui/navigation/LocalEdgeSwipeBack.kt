package dev.kevin.kevarcane.ui.navigation

import androidx.compose.runtime.staticCompositionLocalOf

/** Vrai sur iOS : le retour se fait en glissant depuis le bord gauche. */
val LocalEdgeSwipeBack = staticCompositionLocalOf { false }
