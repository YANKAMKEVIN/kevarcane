package dev.kevin.kevarcane.ui.game

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shadow
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import dev.kevin.kevarcane.domain.model.CardType
import dev.kevin.kevarcane.domain.model.Prism
import dev.kevin.kevarcane.domain.model.Rarity
import dev.kevin.kevarcane.presentation.run.CardGlow
import dev.kevin.kevarcane.presentation.run.CardModel
import dev.kevin.kevarcane.ui.components.ArtImage
import dev.kevin.kevarcane.ui.components.LocalReducedMotion
import dev.kevin.kevarcane.ui.text.Labels
import dev.kevin.kevarcane.ui.theme.KevColors
import dev.kevin.kevarcane.ui.theme.KevTheme

private val CardShape = RoundedCornerShape(10.dp)
private val ArtShape = RoundedCornerShape(topStartPercent = 42, topEndPercent = 42, bottomEndPercent = 6, bottomStartPercent = 6)
private val Keyword = Regex("(Brûlure|Givre|Fragilité|Bouclier|Résonance|Force|Épines|Consumée|Fusions?|énergie|\\d+)")

/** Le texte d'une carte, mots-clés en or et nombres en blanc (vert si la carte est améliorée), comme le web. */
fun richText(
    text: String,
    upgraded: Boolean,
) = buildAnnotatedString {
    var last = 0
    for (m in Keyword.findAll(text)) {
        if (m.range.first > last) append(text.substring(last, m.range.first))
        val isNumber = m.value.first().isDigit()
        val style =
            if (isNumber) {
                SpanStyle(
                    color = if (upgraded) KevColors.UpgradedNumber else Color.White,
                    fontWeight = FontWeight.Black,
                    fontSize = 1.12.em,
                )
            } else {
                SpanStyle(color = KevColors.Gold2, fontWeight = FontWeight.Black)
            }
        withStyle(style) { append(m.value) }
        last = m.range.last + 1
    }
    if (last < text.length) append(text.substring(last))
}

private fun gem(r: Rarity): Color =
    when (r) {
        Rarity.COMMUNE -> KevColors.GemCommon
        Rarity.RARE -> KevColors.Shield
        Rarity.LEGENDAIRE -> KevColors.Gold2
        Rarity.BASE, Rarity.FARDEAU -> KevColors.GemBase
    }

/**
 * Une carte, dessinée comme celle du jeu web : cadre aux couleurs du Prisme, illustration en arche,
 * cartouche du nom, type, texte aux mots-clés dorés, gemme de rareté et orbe de coût.
 * Une carte injouable est assombrie ; une carte qui déclencherait une Fusion pulse d'or.
 */
@Composable
fun CardView(
    card: CardModel,
    width: Dp,
    modifier: Modifier = Modifier,
    lifted: Boolean = false,
) {
    val pc = KevColors.prism(card.prism)
    val reduced = LocalReducedMotion.current
    val pulse =
        if (card.glow is CardGlow.Fuse && !reduced) {
            val t = rememberInfiniteTransition(label = "fusion")
            val a by t.animateFloat(0.5f, 1f, infiniteRepeatable(tween(500, easing = LinearEasing), RepeatMode.Reverse), label = "pulse")
            a
        } else {
            1f
        }
    val glow =
        when {
            card.glow is CardGlow.Fuse -> pulse
            lifted -> 0.9f
            card.glow == CardGlow.Chain -> 0.55f
            else -> 0f
        }
    val emPx = with(LocalDensity.current) { (width * 0.088f).toSp() }
    Box(modifier.width(width).aspectRatio(CARD_RATIO)) {
        if (glow > 0f) {
            Box(
                Modifier
                    .fillMaxSize()
                    .drawBehind {
                        val spread = 7.dp.toPx()
                        val gold = card.glow is CardGlow.Fuse
                        drawRoundRect(
                            brush =
                                Brush.radialGradient(
                                    listOf((if (gold) KevColors.Gold else pc).copy(alpha = 0.75f * glow), Color.Transparent),
                                    center = Offset(size.width / 2, size.height / 2),
                                    radius = size.maxDimension * 0.75f,
                                ),
                            topLeft = Offset(-spread, -spread),
                            size = Size(size.width + spread * 2, size.height + spread * 2),
                            cornerRadius = CornerRadius(14.dp.toPx()),
                        )
                    },
            )
        }
        Frame(card, pc, emPx)
        if (card.cost != null) CostOrb(card, pc, width, emPx)
        if (!card.playable) Box(Modifier.fillMaxSize().clip(CardShape).background(Color(0x7A0A0820)))
    }
}

// Composable d'animation : découpé, il perdrait la lecture d'un seul tenant de ses états.
@Suppress("LongMethod")
@Composable
private fun Frame(
    card: CardModel,
    pc: Color,
    em: TextUnit,
) {
    val fardeau = card.type == CardType.FARDEAU
    val frameFill =
        if (fardeau) {
            Brush.linearGradient(listOf(Color(0xFF2B2B33), Color(0xFF121218)))
        } else {
            Brush.linearGradient(listOf(lerp(Color(0xFF1B1640), pc, 0.3f), Color(0xFF151236), Color(0xFF0E0C26)))
        }
    val ring =
        when (card.rarity) {
            Rarity.RARE -> KevColors.Gold
            Rarity.LEGENDAIRE -> KevColors.Gold2
            else -> KevColors.GoldDeep
        }
    val type = KevTheme.type
    BoxWithConstraints(
        Modifier
            .fillMaxSize()
            .shadow(8.dp, CardShape, clip = false)
            .clip(CardShape)
            .background(frameFill)
            .border(2.dp, lerp(pc, Color.White, 0.3f), CardShape)
            .drawBehind {
                val inset = 4.5.dp.toPx()
                drawRoundRect(
                    color = ring,
                    topLeft = Offset(inset, inset),
                    size = Size(size.width - inset * 2, size.height - inset * 2),
                    cornerRadius = CornerRadius(7.dp.toPx()),
                    style = Stroke(1.4.dp.toPx()),
                )
            },
    ) {
        val w = maxWidth
        val h = maxHeight
        // Illustration en arche.
        Box(
            Modifier
                .offset(x = w * 0.08f, y = h * 0.065f)
                .size(w * 0.84f, h * 0.44f)
                .clip(ArtShape)
                .background(Brush.radialGradient(listOf(lerp(pc, Color.White, 0.2f), Color(0xFF1B1640))))
                .border(1.5.dp, lerp(pc, Color.Black, 0.4f), ArtShape),
        ) {
            ArtImage(card.art, Modifier.fillMaxSize())
            Box(Modifier.fillMaxSize().background(Brush.verticalGradient(0.6f to Color.Transparent, 1f to Color(0x88000000))))
        }
        // Cartouche du nom.
        Box(
            Modifier
                .offset(x = w * 0.04f, y = h * 0.47f)
                .width(w * 0.92f)
                .shadow(3.dp, RoundedCornerShape(5.dp))
                .background(Brush.verticalGradient(listOf(KevColors.CardNameTop, KevColors.CardNameBottom)), RoundedCornerShape(5.dp))
                .border(1.dp, KevColors.GoldDeep, RoundedCornerShape(5.dp))
                .padding(vertical = h * 0.018f, horizontal = 2.dp),
            contentAlignment = Alignment.Center,
        ) {
            Text(
                card.name,
                style =
                    TextStyle(
                        fontFamily = type.serif,
                        fontWeight = FontWeight.Bold,
                        fontSize = em * 1.32f,
                        lineHeight = em * 1.32f,
                        color = if (card.upgraded) KevColors.UpgradedName else Color(0xFFFFF8E4),
                        shadow = Shadow(Color.Black, blurRadius = 3f),
                    ),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                textAlign = TextAlign.Center,
            )
        }
        // Type et Prisme.
        Text(
            typeLine(card),
            modifier = Modifier.offset(y = h * 0.595f).fillMaxWidth(),
            style =
                TextStyle(
                    fontFamily = type.ui,
                    fontWeight = FontWeight.ExtraBold,
                    fontSize = em * 0.72f,
                    letterSpacing = 0.14.em,
                    color = lerp(pc, Color.White, 0.25f),
                ),
            textAlign = TextAlign.Center,
            maxLines = 1,
        )
        // Texte de règle.
        Box(
            Modifier
                .offset(x = w * 0.07f, y = h * 0.65f)
                .size(w * 0.86f, h * 0.28f),
            contentAlignment = Alignment.Center,
        ) {
            Text(
                richText(card.text, card.upgraded),
                style =
                    TextStyle(
                        fontFamily = type.ui,
                        fontWeight = FontWeight.ExtraBold,
                        fontSize = em * 0.98f,
                        lineHeight = em * 1.18f,
                        color = KevColors.CardText,
                    ),
                textAlign = TextAlign.Center,
                maxLines = 4,
                overflow = TextOverflow.Ellipsis,
            )
        }
        // Gemme de rareté.
        Box(
            Modifier
                .align(Alignment.BottomCenter)
                .offset(y = w * 0.035f)
                .size(w * 0.09f)
                .rotate(45f)
                .background(gem(card.rarity))
                .border(1.5.dp, KevColors.CardInk),
        )
    }
}

@Composable
private fun typeLine(card: CardModel): String {
    val t = Labels.type(card.type).uppercase()
    val p = card.prism ?: return t
    val prism = Labels.prism(p).uppercase()
    return if (p == Prism.ECLAT) "$t · $prism ✦+1" else "$t · $prism"
}

@Composable
private fun CostOrb(
    card: CardModel,
    pc: Color,
    width: Dp,
    em: TextUnit,
) {
    val dark = card.prism == Prism.ECLAT || card.prism == null
    val size = width * 0.31f
    Box(
        Modifier
            .offset(x = -width * 0.06f, y = -width * 0.057f)
            .size(size)
            .shadow(4.dp, CircleShape)
            .background(KevColors.Gold, CircleShape)
            .padding(2.dp)
            .background(KevColors.CardInk, CircleShape)
            .padding(2.dp)
            .background(
                Brush.radialGradient(
                    0f to Color.White,
                    0.25f to lerp(pc, Color.White, 0.15f),
                    0.8f to lerp(pc, Color.Black, 0.15f),
                    center = Offset.Unspecified,
                ),
                CircleShape,
            ),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            "${card.cost}",
            style =
                TextStyle(
                    fontFamily = KevTheme.type.title,
                    fontWeight = FontWeight.Black,
                    fontSize = em * 1.6f,
                    color = if (dark) Color(0xFF2A1606) else Color.White,
                    shadow = Shadow(if (dark) Color(0x88FFFFFF) else Color(0xCC000000), blurRadius = 4f),
                ),
        )
    }
}

/** Hauteur d'une carte : 1,42 fois sa largeur (comme le web). */
const val CARD_RATIO = 1f / 1.42f
