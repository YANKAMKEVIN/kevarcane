package dev.kevin.kevarcane.ui.theme

import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shadow
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import dev.kevin.kevarcane.resources.Res
import dev.kevin.kevarcane.resources.cinzel_black
import dev.kevin.kevarcane.resources.cinzel_bold
import dev.kevin.kevarcane.resources.cormorant_bold
import dev.kevin.kevarcane.resources.cormorant_italic
import dev.kevin.kevarcane.resources.cormorant_medium
import dev.kevin.kevarcane.resources.nunito_black
import dev.kevin.kevarcane.resources.nunito_extrabold
import dev.kevin.kevarcane.resources.nunito_semibold
import org.jetbrains.compose.resources.Font

/** Typographie du jeu web : Cinzel Decorative (titres), Cormorant Garamond (récit), Nunito Sans (interface). */
@Immutable
data class KevTypography(
    val title: FontFamily,
    val serif: FontFamily,
    val ui: FontFamily,
    val display: TextStyle,
    val heading: TextStyle,
    val subheading: TextStyle,
    val story: TextStyle,
    val body: TextStyle,
    val small: TextStyle,
    val label: TextStyle,
    val button: TextStyle,
    val number: TextStyle,
)

val TextGlow = Shadow(Color(0xCC000000), blurRadius = 6f)

// Composable d'animation : découpé, il perdrait la lecture d'un seul tenant de ses états.
@Suppress("LongMethod")
@Composable
fun kevTypography(): KevTypography {
    val title =
        FontFamily(
            Font(Res.font.cinzel_bold, FontWeight.Bold),
            Font(Res.font.cinzel_black, FontWeight.Black),
        )
    val serif =
        FontFamily(
            Font(Res.font.cormorant_medium, FontWeight.Medium),
            Font(Res.font.cormorant_bold, FontWeight.Bold),
            Font(Res.font.cormorant_italic, FontWeight.Medium, FontStyle.Italic),
        )
    val ui =
        FontFamily(
            Font(Res.font.nunito_semibold, FontWeight.SemiBold),
            Font(Res.font.nunito_extrabold, FontWeight.ExtraBold),
            Font(Res.font.nunito_black, FontWeight.Black),
        )
    return KevTypography(
        title = title,
        serif = serif,
        ui = ui,
        display =
            TextStyle(
                fontFamily = title,
                fontWeight = FontWeight.Black,
                fontSize = 30.sp,
                color = KevColors.Gold2,
                shadow = TextGlow,
            ),
        heading =
            TextStyle(
                fontFamily = title,
                fontWeight = FontWeight.Bold,
                fontSize = 21.sp,
                color = KevColors.Gold2,
                shadow = TextGlow,
            ),
        subheading = TextStyle(fontFamily = serif, fontWeight = FontWeight.Bold, fontSize = 19.sp, color = KevColors.Ink),
        story =
            TextStyle(
                fontFamily = serif,
                fontWeight = FontWeight.Medium,
                fontStyle = FontStyle.Italic,
                fontSize = 18.sp,
                lineHeight = 23.sp,
                color = KevColors.InkDim,
            ),
        body = TextStyle(fontFamily = ui, fontWeight = FontWeight.SemiBold, fontSize = 14.sp, lineHeight = 19.sp, color = KevColors.Ink),
        small =
            TextStyle(
                fontFamily = ui,
                fontWeight = FontWeight.SemiBold,
                fontSize = 12.sp,
                lineHeight = 16.sp,
                color = KevColors.InkDim,
            ),
        label =
            TextStyle(
                fontFamily = ui,
                fontWeight = FontWeight.ExtraBold,
                fontSize = 11.sp,
                letterSpacing = 0.12.em,
                color = KevColors.Gold,
            ),
        button =
            TextStyle(
                fontFamily = ui,
                fontWeight = FontWeight.ExtraBold,
                fontSize = 15.sp,
                letterSpacing = 0.02.em,
                color = KevColors.Ink,
            ),
        number = TextStyle(fontFamily = ui, fontWeight = FontWeight.Black, fontSize = 16.sp, color = KevColors.Ink, shadow = TextGlow),
    )
}

val LocalKevTypography = staticCompositionLocalOf<KevTypography> { error("KevarcaneTheme absent") }
