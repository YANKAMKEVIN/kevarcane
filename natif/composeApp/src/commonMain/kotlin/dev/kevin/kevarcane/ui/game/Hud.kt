package dev.kevin.kevarcane.ui.game

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import dev.kevin.kevarcane.presentation.run.HudModel
import dev.kevin.kevarcane.resources.Res
import dev.kevin.kevarcane.resources.hud_act
import dev.kevin.kevarcane.resources.hud_deck
import dev.kevin.kevarcane.resources.hud_gold
import dev.kevin.kevarcane.resources.hud_hp
import dev.kevin.kevarcane.resources.hud_menu
import dev.kevin.kevarcane.ui.components.KevIcons
import dev.kevin.kevarcane.ui.components.LocalUiFeedback
import dev.kevin.kevarcane.ui.text.Labels
import dev.kevin.kevarcane.ui.theme.Dimens
import dev.kevin.kevarcane.ui.theme.KevColors
import dev.kevin.kevarcane.ui.theme.KevTheme
import org.jetbrains.compose.resources.pluralStringResource
import org.jetbrains.compose.resources.stringResource

private val PillShape = RoundedCornerShape(50)
private val BtnShape = RoundedCornerShape(10.dp)

/**
 * Bandeau du voyage (comme `hud()` du web) : PV, or, acte et contrée, deck, menu, puis la rangée de talismans.
 * [procs] compte les déclenchements de chaque talisman (il pulse à chaque changement).
 */
@Composable
fun Hud(
    hud: HudModel,
    onDeck: () -> Unit,
    onMenu: () -> Unit,
    onRelic: (String) -> Unit,
    modifier: Modifier = Modifier,
    procs: Map<String, Int> = emptyMap(),
) {
    Column(
        modifier
            .fillMaxWidth()
            .background(Brush.verticalGradient(listOf(KevColors.Night.copy(alpha = 0.95f), Color.Transparent)))
            .padding(start = 10.dp, end = 10.dp, top = 6.dp, bottom = 4.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            val hpText = stringResource(Res.string.hud_hp, hud.hp, hud.maxHp)
            Stat(KevIcons.Heart, KevColors.HpFill, "${hud.hp}/${hud.maxHp}", hpText, "pv")
            Stat(KevIcons.Coin, KevColors.Gold, "${hud.gold}", stringResource(Res.string.hud_gold, hud.gold), "or")
            Column(Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally) {
                Text(
                    stringResource(Res.string.hud_act, hud.act).uppercase(),
                    style = KevTheme.type.label.copy(color = KevColors.InkDim, fontSize = 8.sp, letterSpacing = 1.6.sp),
                )
                Text(
                    Labels.act(hud.act),
                    style = KevTheme.type.subheading.copy(color = KevColors.Gold2, fontSize = 13.sp, lineHeight = 14.sp),
                    textAlign = TextAlign.Center,
                    maxLines = 2,
                )
            }
            HudButton(pluralStringResource(Res.plurals.hud_deck, hud.deckSize, hud.deckSize), "deck", onDeck) {
                Icon(KevIcons.Deck, null, tint = KevColors.Gold, modifier = Modifier.size(16.dp))
                Text("${hud.deckSize}", style = KevTheme.type.number.copy(fontSize = 13.sp))
            }
            HudButton(stringResource(Res.string.hud_menu), "menu", onMenu) {
                Icon(KevIcons.Menu, null, tint = KevColors.Ink, modifier = Modifier.size(18.dp))
            }
        }
        if (hud.relics.isNotEmpty()) {
            Row(
                Modifier.padding(top = 5.dp).horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                for (id in hud.relics) RelicIcon(id, Dimens.relic, proc = procs[id] ?: 0, onClick = { onRelic(id) })
            }
        }
    }
}

@Composable
private fun Stat(
    icon: ImageVector,
    tint: Color,
    value: String,
    description: String,
    tag: String,
) {
    Row(
        Modifier
            .height(26.dp)
            .background(Color(0x88000000), PillShape)
            .border(1.dp, Color(0x22FFFFFF), PillShape)
            .padding(start = 4.dp, end = 8.dp)
            .testTag("hud-$tag")
            .clearAndSetSemantics { contentDescription = description },
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(3.dp),
    ) {
        Icon(icon, null, tint = tint, modifier = Modifier.size(16.dp))
        Text(value, style = KevTheme.type.number.copy(fontSize = 13.sp))
    }
}

@Composable
private fun HudButton(
    description: String,
    tag: String,
    onClick: () -> Unit,
    content: @Composable RowScope.() -> Unit,
) {
    val feedback = LocalUiFeedback.current
    Row(
        Modifier
            .defaultMinSize(minWidth = 40.dp, minHeight = 40.dp)
            .background(Color(0x88000000), BtnShape)
            .border(1.dp, Color(0x22FFFFFF), BtnShape)
            .clickable {
                feedback()
                onClick()
            }.padding(horizontal = 6.dp)
            .testTag("hud-$tag")
            .clearAndSetSemantics {
                contentDescription = description
                role = Role.Button
            },
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(3.dp, Alignment.CenterHorizontally),
        content = content,
    )
}
