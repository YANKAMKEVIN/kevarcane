package dev.kevin.kevarcane.ui.theme

import androidx.compose.ui.graphics.Color
import dev.kevin.kevarcane.domain.model.FusionId
import dev.kevin.kevarcane.domain.model.Prism

/** Palette du jeu web (`src/ui/styles.css`) : nuit, violet, or, encre, et les quatre Prismes. */
object KevColors {
    val Night = Color(0xFF0D1030)
    val Night2 = Color(0xFF141A3A)
    val Violet = Color(0xFF3A2466)
    val Violet2 = Color(0xFF241645)
    val Gold = Color(0xFFF2C45A)
    val Gold2 = Color(0xFFFFE7A3)
    val GoldDeep = Color(0xFFA87A22)
    val Ink = Color(0xFFF6EFE0)
    val InkDim = Color(0xFFB9B0D6)
    val InkFaint = Color(0x99B9B0D6)
    val Braise = Color(0xFFFF6A3D)
    val Maree = Color(0xFF3FD0E0)
    val Seve = Color(0xFF5FDC8A)
    val Eclat = Color(0xFFFFE08A)
    val Neutre = Color(0xFF9D93C4)
    val Danger = Color(0xFFFF4D6A)
    val HpFill = Color(0xFFE0455E)
    val HpLag = Color(0xFFFFC2A0)
    val Shield = Color(0xFF6FB6FF)
    val CardInk = Color(0xFF0D0B22)
    val CardNameTop = Color(0xFF2A2160)
    val CardNameBottom = Color(0xFF17123A)
    val CardText = Color(0xFFECE6FF)
    val UpgradedName = Color(0xFFB8FFCF)
    val UpgradedNumber = Color(0xFF9DFFBE)
    val GemCommon = Color(0xFFCFD6E6)
    val GemBase = Color(0xFF77708F)
    val Scrim = Color(0xCC07081A)
    val Panel = Color(0xE6141A3A)
    val PanelEdge = Color(0x80F2C45A)
    val Transparent = Color.Transparent

    fun prism(p: Prism?): Color =
        when (p) {
            Prism.BRAISE -> Braise
            Prism.MAREE -> Maree
            Prism.SEVE -> Seve
            Prism.ECLAT -> Eclat
            null -> Neutre
        }

    /** Les deux couleurs d'une Fusion (flash, anneaux). */
    fun fusion(id: FusionId): Pair<Color, Color> =
        when (id) {
            FusionId.VAPEUR -> Braise to Maree
            FusionId.INCENDIE -> Braise to Seve
            FusionId.FLORAISON -> Maree to Seve
        }
}
