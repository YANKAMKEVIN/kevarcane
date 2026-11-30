package dev.kevin.kevarcane.ui.theme

import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/** Espacements (tokens) : jamais de valeur en dur dans les écrans. */
object Spacing {
    val xxs = 2.dp
    val xs = 4.dp
    val s = 8.dp
    val m = 12.dp
    val l = 16.dp
    val xl = 24.dp
    val xxl = 32.dp
}

/** Tailles des éléments récurrents (scène de 400 dp de large, comme la scène 720 px du web). */
object Dimens {
    val stageWidth = 400.dp
    val stageMinHeight = 711.dp
    val stageMaxHeight = 866.dp
    val buttonHeight = 50.dp
    val buttonHeightSmall = 42.dp
    val iconButton = 42.dp
    val icon = 20.dp
    val border = 1.dp
    val menuWidth = 300.dp
    val panelRadius = 18.dp
    val cardWidth = 104.dp
    val cardWidthSmall = 96.dp
    val cardWidthBig = 124.dp
    val relic = 28.dp
    val relicBig = 56.dp
    val node = 46.dp
}

/** Rapport entre la scène native (400 dp) et la scène du jeu web (720 px). */
const val WEB_SCALE = 400f / 720f

/** Une longueur du jeu web (px sur la scène de 720), en dp sur la scène native. */
val Number.wpx: Dp get() = (toFloat() * WEB_SCALE).dp

/** Une taille de police du jeu web (px), en sp sur la scène native. */
val Number.wsp: TextUnit get() = (toFloat() * WEB_SCALE).sp
