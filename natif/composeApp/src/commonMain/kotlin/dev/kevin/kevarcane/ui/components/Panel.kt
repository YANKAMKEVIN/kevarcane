package dev.kevin.kevarcane.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import dev.kevin.kevarcane.ui.theme.Dimens
import dev.kevin.kevarcane.ui.theme.KevColors
import dev.kevin.kevarcane.ui.theme.KevTheme
import dev.kevin.kevarcane.ui.theme.Spacing

val PanelShape = RoundedCornerShape(Dimens.panelRadius)

/** Fond de vitrail : nuit translucide, double filet d'or, lueur violette en haut. */
fun Modifier.vitrail(): Modifier =
    this
        .shadow(18.dp, PanelShape, clip = false)
        .background(Brush.verticalGradient(listOf(Color(0xF02A1C5A), Color(0xF2141A3A), Color(0xF50D1030))), PanelShape)
        .border(1.5.dp, Brush.verticalGradient(listOf(KevColors.Gold2, KevColors.GoldDeep, KevColors.Gold)), PanelShape)
        .drawBehind {
            val inset = 5.dp.toPx()
            drawRoundRect(
                color = KevColors.Gold.copy(alpha = 0.22f),
                topLeft = Offset(inset, inset),
                size = Size(size.width - inset * 2, size.height - inset * 2),
                cornerRadius = CornerRadius(Dimens.panelRadius.toPx() - inset),
                style = Stroke(width = 1.dp.toPx()),
            )
        }

/** Panneau d'écran (récompense, marchand, feu de camp…) : titre, sous-titre en récit, contenu. */
@Composable
fun Panel(
    title: String,
    modifier: Modifier = Modifier,
    subtitle: String? = null,
    content: @Composable ColumnScope.() -> Unit,
) {
    Column(
        modifier =
            modifier
                .fillMaxWidth()
                .rise(durationMs = 450, distance = 30f)
                .vitrail()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = Spacing.l, vertical = Spacing.l),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(Spacing.m),
    ) {
        Text(
            title,
            style =
                KevTheme.type.display.copy(
                    fontSize = 22.sp,
                    lineHeight = 25.sp,
                ),
            textAlign = TextAlign.Center,
            modifier =
                Modifier.semantics {
                    heading()
                },
        )
        if (subtitle != null) Text(subtitle, style = KevTheme.type.story, textAlign = TextAlign.Center)
        content()
    }
}
