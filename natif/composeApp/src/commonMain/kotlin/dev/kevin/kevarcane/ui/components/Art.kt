package dev.kevin.kevarcane.ui.components

import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Box
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.layout.ContentScale
import dev.kevin.kevarcane.resources.Res
import dev.kevin.kevarcane.resources.allDrawableResources
import org.jetbrains.compose.resources.DrawableResource
import org.jetbrains.compose.resources.painterResource

/** Les illustrations du jeu web (public/assets/<id>.webp), retrouvées par leur identifiant. */
object Art {
    fun of(id: String): DrawableResource? = Res.allDrawableResources[id]
}

/**
 * Une illustration par son identifiant (carte, ennemi, fond, talisman). Si elle manque, rien n'est dessiné :
 * le cadre et ses couleurs de Prisme restent, comme le dégradé de secours du jeu web.
 */
@Composable
fun ArtImage(
    id: String,
    modifier: Modifier = Modifier,
    contentScale: ContentScale = ContentScale.Crop,
    contentDescription: String? = null,
    colorFilter: ColorFilter? = null,
    alpha: Float = 1f,
) {
    val res = Art.of(id)
    if (res == null) {
        Box(modifier)
        return
    }
    Image(
        painter = painterResource(res),
        contentDescription = contentDescription,
        modifier = modifier,
        contentScale = contentScale,
        colorFilter = colorFilter,
        alpha = alpha,
    )
}
