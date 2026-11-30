package dev.kevin.kevarcane.ui.run.combat

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.StartOffset
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.keyframes
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import dev.kevin.kevarcane.domain.model.Intent
import dev.kevin.kevarcane.domain.model.Tier
import dev.kevin.kevarcane.presentation.run.EnemyModel
import dev.kevin.kevarcane.presentation.run.PLAYER
import dev.kevin.kevarcane.presentation.run.UnitModel
import dev.kevin.kevarcane.resources.Res
import dev.kevin.kevarcane.resources.intent_a11y
import dev.kevin.kevarcane.resources.intent_damage_a11y
import dev.kevin.kevarcane.resources.intent_hits_a11y
import dev.kevin.kevarcane.resources.unit_a11y
import dev.kevin.kevarcane.resources.unit_block_a11y
import dev.kevin.kevarcane.ui.components.ArtImage
import dev.kevin.kevarcane.ui.components.KevIcons
import dev.kevin.kevarcane.ui.components.LocalReducedMotion
import dev.kevin.kevarcane.ui.game.HpBar
import dev.kevin.kevarcane.ui.game.StatusRow
import dev.kevin.kevarcane.ui.theme.KevColors
import dev.kevin.kevarcane.ui.theme.KevTheme
import dev.kevin.kevarcane.ui.theme.TextGlow
import dev.kevin.kevarcane.ui.theme.wpx
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch
import org.jetbrains.compose.resources.stringResource

private val NameStyle
    @Composable get() =
        KevTheme.type.subheading.copy(color = Color.White, fontSize = 12.sp, lineHeight = 13.sp, shadow = TextGlow)

/** Largeur d'un ennemi selon leur nombre et son rang (règles `.enemy-zone[data-count]` du web). */
fun enemyWidth(
    tier: Tier,
    count: Int,
): Dp =
    when {
        tier == Tier.BOSS && count in 2..3 -> 330.wpx
        tier == Tier.BOSS -> 470.wpx
        tier == Tier.ELITE && count <= 2 -> 380.wpx
        count <= 1 -> 320.wpx
        count == 2 -> 250.wpx
        count == 3 -> 220.wpx
        else -> 172.wpx
    }

/** Couleur d'une intention (classes `.i-*` du web). */
fun intentColor(i: Intent): Color =
    when (i) {
        Intent.ATTAQUE, Intent.ATTAQUE_MALUS -> Color(0xFFFF6B7F)
        Intent.DEFENSE -> Color(0xFF6FC8FF)
        Intent.BUFF -> Color(0xFFFFD36B)
        Intent.MALUS -> Color(0xFFC99BFF)
        Intent.INVOCATION -> Color(0xFF8FFFB0)
        Intent.INCONNU -> KevColors.Ink
    }

/** Les ennemis du combat : chacun respire, annonce son intention, encaisse, se dissout à sa mort. */
@Composable
fun EnemyZone(
    enemies: List<EnemyModel>,
    targeting: Boolean,
    hovered: Int?,
    fx: CombatFxState,
    onTap: (Int) -> Unit,
    modifier: Modifier = Modifier,
) {
    val (slots, leaving) = rememberLeaving(enemies) { it.unit.key }
    val initial = remember { enemies.map { it.unit.key }.toSet() }
    val count = enemies.size.coerceAtLeast(1)
    Row(
        modifier.padding(horizontal = 5.dp),
        horizontalArrangement = Arrangement.spacedBy(3.dp, Alignment.CenterHorizontally),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        slots.forEachIndexed { i, slot ->
            key(slot.key) {
                EnemyView(
                    e = slot.item,
                    width = enemyWidth(slot.item.tier, count).coerceAtMost(390.dp / count),
                    index = i,
                    present = slot.present,
                    summoned = slot.key !in initial,
                    targetable = targeting && slot.present,
                    hovered = hovered == slot.key,
                    fx = fx,
                    onTap = { onTap(slot.key) },
                    onGone = { leaving.gone(slot.key) },
                )
            }
        }
    }
}

// Composable d'animation : découpé, il perdrait la lecture d'un seul tenant de ses états.
@Suppress("LongMethod", "CyclomaticComplexMethod")
@Composable
private fun EnemyView(
    e: EnemyModel,
    width: Dp,
    index: Int,
    present: Boolean,
    summoned: Boolean,
    targetable: Boolean,
    hovered: Boolean,
    fx: CombatFxState,
    onTap: () -> Unit,
    onGone: () -> Unit,
) {
    val key = e.unit.key
    val reduced = LocalReducedMotion.current
    // Arrivée (invocation) et dissolution (mort), comme `summon` et `dissolve` du web.
    val life = remember { Animatable(if (summoned && !reduced) 0f else 1f) }
    LaunchedEffect(present) {
        if (present) {
            life.animateTo(1f, tween(500, easing = FastOutSlowInEasing))
        } else {
            life.animateTo(0f, tween(if (reduced) 1 else 600))
            fx.coords.remove(key)
            onGone()
        }
    }
    val hit = rememberHit(fx.hits[key] ?: 0)
    val lunge = rememberLunge(fx.lunges[key] ?: 0)
    val bob = rememberBob(3200, index * -1100, reduced)
    val glow by animateFloatAsState(if (targetable || hovered) 1f else 0f, label = "cible")
    val scale = if (hovered) 1.05f else 1f
    val description = unitDescription(e.unit) + ". " + intentDescription(e)
    Column(
        Modifier
            .width(width)
            .graphicsLayer {
                alpha = life.value
                val s = if (present) 0.4f + 0.6f * life.value else 0.7f + 0.3f * life.value
                scaleX = s * scale
                scaleY = s * scale
                translationY = if (present) 0f else (1 - life.value) * 30.wpx.toPx()
            }.testTag("ennemi-$key")
            .clearAndSetSemantics {
                contentDescription = description
                if (targetable) {
                    role = Role.Button
                    onClick {
                        onTap()
                        true
                    }
                }
            }.then(
                if (targetable) {
                    Modifier.clickable(remember { MutableInteractionSource() }, indication = null, onClick = onTap)
                } else {
                    Modifier
                },
            ),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Box(
            Modifier
                .fillMaxWidth()
                .aspectRatio(1f)
                .onGloballyPositioned { if (present) fx.coords[key] = it }
                .drawBehind {
                    val c =
                        when {
                            glow > 0f -> KevColors.Eclat.copy(alpha = 0.45f * glow)
                            e.phase2 -> KevColors.Danger.copy(alpha = 0.4f)
                            else -> Color.Transparent
                        }
                    if (c.alpha > 0f) {
                        drawCircle(
                            Brush.radialGradient(listOf(c, Color.Transparent), center, size.minDimension * 0.55f),
                            size.minDimension * 0.55f,
                        )
                    }
                    drawOval(
                        Brush.radialGradient(listOf(Color(0x99000000), Color.Transparent)),
                        topLeft = Offset(size.width * 0.15f, size.height * 0.86f),
                        size = Size(size.width * 0.7f, size.height * 0.12f),
                    )
                },
            contentAlignment = Alignment.BottomCenter,
        ) {
            ArtImage(
                e.unit.art,
                Modifier
                    .fillMaxSize()
                    .graphicsLayer {
                        translationX = hit.offset * 10.wpx.toPx()
                        translationY = (lunge * 40.wpx.toPx()) - bob * 8.wpx.toPx()
                        val s = 1f + lunge * 0.12f + bob * 0.01f
                        scaleX = s
                        scaleY = s
                    },
                ContentScale.Fit,
                colorFilter = if (hit.flash > 0.01f) flash(hit.flash) else null,
            )
            IntentPill(e, Modifier.align(Alignment.TopCenter).padding(top = width * 0.02f), reduced)
        }
        Column(
            Modifier.fillMaxWidth().offset(y = (-3).dp).padding(horizontal = 4.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(2.dp),
        ) {
            Text(e.unit.name, style = NameStyle, maxLines = 1)
            HpBar(e.unit.hp, e.unit.maxHp, e.unit.block, Modifier.widthIn(max = 200.wpx).fillMaxWidth().padding(start = 8.dp))
            StatusRow(e.unit.chips)
        }
    }
}

@Composable
private fun IntentPill(
    e: EnemyModel,
    modifier: Modifier,
    reduced: Boolean,
) {
    val c = intentColor(e.intent)
    val bob = rememberBob(2000, 0, reduced)
    Row(
        modifier
            .graphicsLayer { translationY = -bob * 4.wpx.toPx() }
            .background(Brush.verticalGradient(listOf(Color(0xEE2A2160), Color(0xEE120E2E))), RoundedCornerShape(50))
            .border(1.dp, KevColors.Gold.copy(alpha = 0.6f), RoundedCornerShape(50))
            .padding(start = 3.dp, end = 7.dp, top = 2.dp, bottom = 2.dp)
            .testTag("intention"),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        Icon(KevIcons.intent(e.intent), null, tint = c, modifier = Modifier.size(17.dp))
        e.damage?.let { d ->
            Text(
                if (e.hits > 1) "$d×${e.hits}" else "$d",
                style =
                    TextStyle(
                        fontFamily = KevTheme.type.ui,
                        fontWeight = FontWeight.Black,
                        fontSize = 13.sp,
                        color = c,
                        shadow = TextGlow,
                    ),
            )
        }
    }
}

/** L'Arcaniste : silhouette qui respire, nom, PV, statuts et pouvoirs. */
@Composable
fun HeroView(
    hero: UnitModel,
    fx: CombatFxState,
    modifier: Modifier = Modifier,
) {
    val reduced = LocalReducedMotion.current
    val hit = rememberHit(fx.hits[PLAYER] ?: 0)
    val bob = rememberBob(3600, 0, reduced)
    val description = unitDescription(hero)
    Row(
        modifier.testTag("heroine").clearAndSetSemantics { contentDescription = description },
        verticalAlignment = Alignment.Bottom,
        horizontalArrangement = Arrangement.spacedBy(3.dp),
    ) {
        Box(
            Modifier
                .size(170.wpx, 220.wpx)
                .onGloballyPositioned { fx.coords[PLAYER] = it },
        ) {
            ArtImage(
                hero.art,
                Modifier.fillMaxSize().graphicsLayer {
                    translationX = hit.offset * 10.wpx.toPx()
                    translationY = -bob * 8.wpx.toPx()
                },
                ContentScale.Fit,
                colorFilter = if (hit.flash > 0.01f) flash(hit.flash) else null,
            )
        }
        Column(
            Modifier.width(210.wpx).padding(bottom = 18.wpx),
            verticalArrangement = Arrangement.spacedBy(2.dp),
        ) {
            Text(hero.name, style = NameStyle, maxLines = 1)
            HpBar(hero.hp, hero.maxHp, hero.block, Modifier.fillMaxWidth().padding(start = 10.dp), height = 14.dp, textSize = 11f)
            StatusRow(hero.chips)
        }
    }
}

@Composable
private fun unitDescription(u: UnitModel): String {
    val base = stringResource(Res.string.unit_a11y, u.name, u.hp.coerceAtLeast(0), u.maxHp)
    return if (u.block > 0) base + ", " + stringResource(Res.string.unit_block_a11y, u.block) else base
}

@Composable
private fun intentDescription(e: EnemyModel): String {
    val dmg =
        e.damage?.let {
            if (e.hits > 1) stringResource(Res.string.intent_hits_a11y, it, e.hits) else stringResource(Res.string.intent_damage_a11y, it)
        }
    return stringResource(Res.string.intent_a11y, if (dmg != null) "${e.moveName}, $dmg" else e.moveName)
}

/** Éclair blanc d'un coup reçu. */
private fun flash(k: Float): ColorFilter {
    val add = (k * FLASH_ADD).toInt().coerceIn(0, 255)
    return ColorFilter.lighting(Color.White, Color(add, add, add))
}

/** État d'un coup reçu : recul horizontal et éclair (keyframes `hit` du web, 350 ms). */
class HitState(
    val offset: Float,
    val flash: Float,
)

@Composable
private fun rememberHit(tick: Int): HitState {
    val x = remember { Animatable(0f) }
    val f = remember { Animatable(0f) }
    LaunchedEffect(tick) {
        if (tick == 0) return@LaunchedEffect
        coroutineScope {
            launch {
                x.animateTo(
                    0f,
                    keyframes {
                        durationMillis = 350
                        1f at 70
                        -0.6f at 210
                    },
                )
            }
            f.snapTo(1f)
            f.animateTo(0f, tween(300))
        }
    }
    return HitState(x.value, f.value)
}

/** Élan d'une attaque ennemie (`lunge` du web, 400 ms) : 0 au repos, 1 au plus près. */
@Composable
private fun rememberLunge(tick: Int): Float {
    val a = remember { Animatable(0f) }
    LaunchedEffect(tick) {
        if (tick == 0) return@LaunchedEffect
        a.animateTo(
            0f,
            keyframes {
                durationMillis = 400
                1f at 160
            },
        )
    }
    return a.value
}

/** Respiration au repos (`idle` du web) : 0 → 1 → 0, déphasée par [offsetMs]. */
@Composable
private fun rememberBob(
    periodMs: Int,
    offsetMs: Int,
    reduced: Boolean,
): Float {
    if (reduced) return 0f
    val t = rememberInfiniteTransition(label = "respiration")
    val v by t.animateFloat(
        0f,
        1f,
        infiniteRepeatable(tween(periodMs / 2, easing = FastOutSlowInEasing), RepeatMode.Reverse, StartOffset((-offsetMs).mod(periodMs))),
        label = "bob",
    )
    return v
}

private const val FLASH_ADD = 220f
