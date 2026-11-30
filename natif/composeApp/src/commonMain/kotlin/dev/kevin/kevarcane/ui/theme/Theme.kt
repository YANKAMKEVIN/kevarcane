package dev.kevin.kevarcane.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.ReadOnlyComposable

/** Thème du jeu : nuit violette et or, typographie embarquée, Material 3 pour les composants système. */
@Composable
fun KevarcaneTheme(content: @Composable () -> Unit) {
    val scheme =
        darkColorScheme(
            primary = KevColors.Gold,
            onPrimary = KevColors.CardInk,
            secondary = KevColors.Maree,
            onSecondary = KevColors.CardInk,
            tertiary = KevColors.Braise,
            background = KevColors.Night,
            onBackground = KevColors.Ink,
            surface = KevColors.Night2,
            onSurface = KevColors.Ink,
            surfaceVariant = KevColors.Violet2,
            onSurfaceVariant = KevColors.InkDim,
            outline = KevColors.GoldDeep,
            error = KevColors.Danger,
        )
    MaterialTheme(colorScheme = scheme) {
        CompositionLocalProvider(LocalKevTypography provides kevTypography(), content = content)
    }
}

/** Accès court aux styles du jeu : `KevTheme.type.heading`. */
object KevTheme {
    val type: KevTypography
        @Composable @ReadOnlyComposable
        get() = LocalKevTypography.current
}
