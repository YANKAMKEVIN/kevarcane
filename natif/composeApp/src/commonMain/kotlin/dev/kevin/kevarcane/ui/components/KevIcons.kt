package dev.kevin.kevarcane.ui.components

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.addPathNodes
import androidx.compose.ui.unit.dp
import dev.kevin.kevarcane.domain.model.Intent
import dev.kevin.kevarcane.domain.model.StatusKey

/** Icônes vectorielles (mêmes tracés que `src/ui/icons.ts`), sans dépendance ni fichier. */
object KevIcons {
    val Sword by lazy {
        fill("sword", "M14.5 2.5 21.5 2.5 21.5 9.5 10 21 7.5 21 7.5 18.5 3 14 6 11 10.5 15.5 19 7 19 5 17 5 8.5 13.5 5.5 10.5Z")
    }
    val Shield by lazy { fill("shield", "M12 2 20 5v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5l8-3Z") }
    val Up by lazy { fill("up", "M12 3 20 13h-5v8H9v-8H4l8-10Z") }
    val Skull by lazy {
        fill(
            "skull",
            "M12 2a8 8 0 0 0-8 8c0 3 1.6 5.2 3.5 6.3V20h2v-2h1v2h3v-2h1v2h2v-3.7C18.4 15.2 20 13 20 10a8 8 0 0 0-8-8Z" +
                "m-3 7.5a2 2 0 1 1 0 4 " +
                "2 2 0 0 1 0-4Zm6 0a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z",
        )
    }
    val Plus by lazy { fill("plus", "M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7V3Z") }
    val Eye by lazy { fill("eye", "M12 5c5 0 9 4.5 10 7-1 2.5-5 7-10 7S3 14.5 2 12c1-2.5 5-7 10-7Zm0 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z") }
    val Flame by lazy { fill("flame", "M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 1.5-5 3-6 0 2 1 3 2 3 0-4-1-6 1-9Z") }
    val Snow by lazy {
        fill(
            "snow",
            "M11 2h2v4.3l2.5-2.5 1.4 1.4L13 9.1V11h1.9l3.9-3.9 1.4 1.4-2.5 2.5H22v2h-4.3l2.5 2.5" +
                "-1.4 1.4-3.9-3.9H13v1.9l3.9 3.9-1.4 1.4" +
                "-2.5-2.5V22h-2v-4.3l-2.5 2.5-1.4-1.4 3.9-3.9V13H9.1l-3.9 3.9-1.4-1.4L6.3 13H2v-2h4.3" +
                "L3.8 8.5l1.4-1.4L9.1 11H11V9.1L7.1 5.2l1.4" +
                "-1.4L11 6.3V2Z",
        )
    }
    val Crack by lazy { fill("crack", "M12 2 4 6v6c0 5 3.4 8.6 8 10 4.6-1.4 8-5 8-10V6l-8-4Zm1 4-2 5 3 1-3 7 1-5-3-1 4-7Z") }
    val Fist by lazy { fill("fist", "M7 4h3v6h1V3h3v7h1V5h3v9a7 7 0 0 1-7 7h-1a6 6 0 0 1-6-6V9h3v3h1V4Z") }
    val Thorn by lazy { fill("thorn", "M12 2 14 9 21 7 16 12 21 17 14 15 12 22 10 15 3 17 8 12 3 7 10 9Z") }
    val Heart by lazy { fill("heart", "M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11Z") }
    val Bolt by lazy { fill("bolt", "M13 2 4 14h6l-1 8 9-12h-6l1-8Z") }
    val Star by lazy { fill("star", "M12 1.5 14.6 9.4 23 12 14.6 14.6 12 22.5 9.4 14.6 1 12 9.4 9.4Z") }
    val Coin by lazy { fill("coin", "M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18Zm0 4a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z") }
    val Deck by lazy { stroke("deck", "M7 4h10a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z", "M3 7v12a2 2 0 0 0 2 2") }
    val Menu by lazy { stroke("menu", "M4 7h16M4 12h16M4 17h16") }
    val Back by lazy { stroke("back", "M15 18l-6-6 6-6") }
    val Close by lazy { stroke("close", "M6 6l12 12M18 6L6 18") }

    fun intent(i: Intent): ImageVector =
        when (i) {
            Intent.ATTAQUE, Intent.ATTAQUE_MALUS -> Sword
            Intent.DEFENSE -> Shield
            Intent.BUFF -> Up
            Intent.MALUS -> Skull
            Intent.INVOCATION -> Plus
            Intent.INCONNU -> Eye
        }

    fun status(k: StatusKey): ImageVector =
        when (k) {
            StatusKey.BURN -> Flame
            StatusKey.FROST -> Snow
            StatusKey.FRAGILE -> Crack
            StatusKey.STRENGTH -> Fist
            StatusKey.THORNS -> Thorn
        }

    private fun fill(
        name: String,
        path: String,
    ): ImageVector =
        ImageVector
            .Builder(name, 24.dp, 24.dp, 24f, 24f)
            .addPath(pathData = addPathNodes(path), fill = SolidColor(Color.White))
            .build()

    private fun stroke(
        name: String,
        vararg paths: String,
    ): ImageVector {
        val b = ImageVector.Builder(name, 24.dp, 24.dp, 24f, 24f)
        paths.forEach {
            b.addPath(
                pathData = addPathNodes(it),
                stroke = SolidColor(Color.White),
                strokeLineWidth = 2f,
                strokeLineCap = StrokeCap.Round,
                strokeLineJoin = StrokeJoin.Round,
            )
        }
        return b.build()
    }
}
