package dev.kevin.kevarcane.ui.run

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import dev.kevin.kevarcane.domain.model.Action
import dev.kevin.kevarcane.presentation.run.DeckPurpose
import dev.kevin.kevarcane.presentation.run.EventModel
import dev.kevin.kevarcane.presentation.run.RestModel
import dev.kevin.kevarcane.presentation.run.RewardModel
import dev.kevin.kevarcane.presentation.run.RunEndModel
import dev.kevin.kevarcane.presentation.run.RunEvent
import dev.kevin.kevarcane.presentation.run.ShopModel
import dev.kevin.kevarcane.presentation.run.TreasureModel
import dev.kevin.kevarcane.resources.Res
import dev.kevin.kevarcane.resources.act_done
import dev.kevin.kevarcane.resources.act_done_text
import dev.kevin.kevarcane.resources.act_go
import dev.kevin.kevarcane.resources.act_next
import dev.kevin.kevarcane.resources.act_rest
import dev.kevin.kevarcane.resources.continue_on
import dev.kevin.kevarcane.resources.continue_run
import dev.kevin.kevarcane.resources.end_chain
import dev.kevin.kevarcane.resources.end_damage
import dev.kevin.kevarcane.resources.end_floors
import dev.kevin.kevarcane.resources.end_fusions
import dev.kevin.kevarcane.resources.end_kills
import dev.kevin.kevarcane.resources.end_lose_text
import dev.kevin.kevarcane.resources.end_lose_title
import dev.kevin.kevarcane.resources.end_score
import dev.kevin.kevarcane.resources.end_to_title
import dev.kevin.kevarcane.resources.end_win_text
import dev.kevin.kevarcane.resources.end_win_title
import dev.kevin.kevarcane.resources.event_chosen
import dev.kevin.kevarcane.resources.event_need_gold
import dev.kevin.kevarcane.resources.rest_heal
import dev.kevin.kevarcane.resources.rest_heal_detail
import dev.kevin.kevarcane.resources.rest_sub
import dev.kevin.kevarcane.resources.rest_title
import dev.kevin.kevarcane.resources.rest_upgrade
import dev.kevin.kevarcane.resources.rest_upgrade_detail
import dev.kevin.kevarcane.resources.reward_boss_relic
import dev.kevin.kevarcane.resources.reward_cards
import dev.kevin.kevarcane.resources.reward_gold
import dev.kevin.kevarcane.resources.reward_skip
import dev.kevin.kevarcane.resources.reward_sub
import dev.kevin.kevarcane.resources.reward_title
import dev.kevin.kevarcane.resources.shop_buy_a11y
import dev.kevin.kevarcane.resources.shop_leave
import dev.kevin.kevarcane.resources.shop_remove
import dev.kevin.kevarcane.resources.shop_remove_used
import dev.kevin.kevarcane.resources.shop_sold
import dev.kevin.kevarcane.resources.shop_sub
import dev.kevin.kevarcane.resources.shop_title
import dev.kevin.kevarcane.resources.treasure_gold
import dev.kevin.kevarcane.resources.treasure_relic
import dev.kevin.kevarcane.resources.treasure_title
import dev.kevin.kevarcane.ui.components.AppButton
import dev.kevin.kevarcane.ui.components.ArtImage
import dev.kevin.kevarcane.ui.components.ButtonStyle
import dev.kevin.kevarcane.ui.components.KevIcons
import dev.kevin.kevarcane.ui.components.Panel
import dev.kevin.kevarcane.ui.text.Labels
import dev.kevin.kevarcane.ui.theme.KevColors
import dev.kevin.kevarcane.ui.theme.KevTheme
import dev.kevin.kevarcane.ui.theme.wpx
import org.jetbrains.compose.resources.pluralStringResource
import org.jetbrains.compose.resources.stringResource

/** Place un panneau au centre de l'écran, avec la marge du web (`margin: auto 26px`). */
@Composable
private fun PanelBox(content: @Composable BoxScope.() -> Unit) {
    Box(Modifier.fillMaxSize().padding(horizontal = 14.dp, vertical = 10.dp), contentAlignment = Alignment.Center, content = content)
}

private fun act(
    onEvent: (RunEvent) -> Unit,
    a: Action,
) = onEvent(RunEvent.Act(a))

@Composable
fun RewardScreen(
    r: RewardModel,
    onEvent: (RunEvent) -> Unit,
) = PanelBox {
    Panel(stringResource(Res.string.reward_title), Modifier.testTag("ecran-recompense"), stringResource(Res.string.reward_sub)) {
        if (!r.goldTaken) {
            AppButton(
                pluralStringResource(Res.plurals.reward_gold, r.gold, r.gold),
                { act(onEvent, Action.TakeGold) },
                Modifier.fillMaxWidth().testTag("prendre-or"),
                icon = KevIcons.Coin,
            )
        }
        r.relic?.let { id ->
            RelicOffer(id, { onEvent(RunEvent.OpenRelic(it)) }) { TakeButton({ act(onEvent, Action.TakeRelic()) }, "prendre-talisman") }
        }
        r.relicChoices?.let { choices ->
            Text(stringResource(Res.string.reward_boss_relic), style = KevTheme.type.subheading)
            choices.forEachIndexed { i, id ->
                RelicOffer(id, { onEvent(RunEvent.OpenRelic(it)) }) { TakeButton({ act(onEvent, Action.TakeRelic(i)) }, "talisman-$i") }
            }
        }
        r.cards?.let { cards ->
            Text(stringResource(Res.string.reward_cards), style = KevTheme.type.subheading)
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                cards.forEachIndexed { i, c ->
                    PickableCard(c, 190.wpx * 0.95f, "carte-recompense-$i", { act(onEvent, Action.TakeCard(i)) }, dealDelayMs = i * 120)
                }
            }
            AppButton(stringResource(Res.string.reward_skip), {
                act(onEvent, Action.SkipCards)
            }, Modifier.testTag("passer"), ButtonStyle.GHOST, small = true)
        }
        AppButton(stringResource(Res.string.continue_run), {
            act(onEvent, Action.Leave)
        }, Modifier.fillMaxWidth().testTag("continuer"), ButtonStyle.PRIMARY)
    }
}

@Composable
fun ShopScreen(
    s: ShopModel,
    onEvent: (RunEvent) -> Unit,
) = PanelBox {
    Panel(stringResource(Res.string.shop_title), Modifier.testTag("ecran-marchand"), stringResource(Res.string.shop_sub)) {
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            s.cards.forEachIndexed { i, offer ->
                val canBuy = !offer.sold && offer.affordable
                Column(
                    Modifier.graphicsLayer { alpha = if (offer.sold) 0.35f else 1f },
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    PickableCard(
                        offer.card.copy(playable = canBuy || offer.sold),
                        150.wpx,
                        "achat-carte-$i",
                        if (canBuy) ({ act(onEvent, Action.BuyCard(i)) }) else null,
                        description = stringResource(Res.string.shop_buy_a11y, cardText(offer.card), offer.price),
                    )
                    Price(if (offer.sold) stringResource(Res.string.shop_sold) else "${offer.price}", offer.affordable || offer.sold)
                }
            }
        }
        s.relics.forEachIndexed { i, offer ->
            RelicOffer(
                offer.id,
                { id -> onEvent(RunEvent.OpenRelic(id)) },
                Modifier.graphicsLayer { alpha = if (offer.sold) 0.4f else 1f },
            ) {
                if (offer.sold) {
                    Text(stringResource(Res.string.shop_sold), style = KevTheme.type.number.copy(fontSize = 12.sp, color = KevColors.Gold2))
                } else {
                    AppButton(
                        "${offer.price}",
                        { act(onEvent, Action.BuyRelic(i)) },
                        Modifier.testTag("achat-talisman-$i"),
                        enabled = offer.affordable,
                        small = true,
                        icon = KevIcons.Coin,
                    )
                }
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
            AppButton(
                if (s.removeUsed) stringResource(Res.string.shop_remove_used) else stringResource(Res.string.shop_remove, s.removePrice),
                { onEvent(RunEvent.PickFromDeck(DeckPurpose.REMOVE)) },
                Modifier.testTag("retirer"),
                enabled = s.canRemove,
                small = true,
            )
            AppButton(stringResource(Res.string.shop_leave), {
                act(onEvent, Action.Leave)
            }, Modifier.testTag("partir"), ButtonStyle.PRIMARY, small = true)
        }
    }
}

@Composable
fun RestScreen(
    r: RestModel,
    onEvent: (RunEvent) -> Unit,
) = PanelBox {
    Panel(stringResource(Res.string.rest_title), Modifier.testTag("ecran-feu"), stringResource(Res.string.rest_sub)) {
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            ChoiceButton(
                stringResource(Res.string.rest_heal),
                stringResource(Res.string.rest_heal_detail, r.heal),
                enabled = true,
                tag = "se-reposer",
                onClick = { act(onEvent, Action.RestHeal) },
                modifier = Modifier.weight(1f),
                leading = { RestIcon(KevIcons.Heart, listOf(KevColors.Seve, Color(0xFF1D5E3A))) },
                centered = true,
            )
            ChoiceButton(
                stringResource(Res.string.rest_upgrade),
                stringResource(Res.string.rest_upgrade_detail),
                enabled = r.canUpgrade,
                tag = "mediter",
                onClick = { onEvent(RunEvent.PickFromDeck(DeckPurpose.UPGRADE)) },
                modifier = Modifier.weight(1f),
                leading = { RestIcon(KevIcons.Star, listOf(KevColors.Eclat, KevColors.GoldDeep)) },
                centered = true,
            )
        }
    }
}

@Composable
private fun RestIcon(
    icon: ImageVector,
    colors: List<Color>,
) {
    Box(Modifier.size(80.wpx).background(Brush.radialGradient(colors), CircleShape), contentAlignment = Alignment.Center) {
        Icon(icon, null, tint = Color.White, modifier = Modifier.size(22.dp))
    }
}

@Composable
fun EventScreen(
    e: EventModel,
    onEvent: (RunEvent) -> Unit,
) = PanelBox {
    Panel(e.title, Modifier.testTag("ecran-evenement")) {
        Text(
            e.text,
            style = KevTheme.type.story.copy(fontStyle = null, color = KevColors.Ink, fontSize = 15.sp, lineHeight = 20.sp),
            textAlign = TextAlign.Center,
        )
        if (e.resolved == null) {
            Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(7.dp)) {
                e.choices.forEachIndexed { i, c ->
                    ChoiceButton(
                        c.label,
                        if (c.enabled) c.detail else c.detail + " · " + stringResource(Res.string.event_need_gold),
                        enabled = c.enabled,
                        tag = "choix-$i",
                        onClick = { act(onEvent, Action.EventChoice(i)) },
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
            }
        } else {
            Text(stringResource(Res.string.event_chosen, e.resolved), style = KevTheme.type.subheading, textAlign = TextAlign.Center)
            AppButton(stringResource(Res.string.continue_on), {
                act(onEvent, Action.Leave)
            }, Modifier.fillMaxWidth().testTag("continuer"), ButtonStyle.PRIMARY)
        }
    }
}

@Composable
fun TreasureScreen(
    t: TreasureModel,
    onEvent: (RunEvent) -> Unit,
) = PanelBox {
    val hasRelic = t.relic.isNotEmpty()
    Panel(
        stringResource(Res.string.treasure_title),
        Modifier.testTag("ecran-tresor"),
        stringResource(if (hasRelic) Res.string.treasure_relic else Res.string.treasure_gold),
    ) {
        ArtImage("n_tresor", Modifier.size(220.wpx), ContentScale.Fit)
        if (hasRelic && !t.taken) {
            RelicOffer(
                t.relic,
                { onEvent(RunEvent.OpenRelic(it)) },
            ) { TakeButton({ act(onEvent, Action.TakeRelic()) }, "prendre-talisman") }
        }
        AppButton(stringResource(Res.string.continue_on), {
            act(onEvent, Action.Leave)
        }, Modifier.fillMaxWidth().testTag("continuer"), ButtonStyle.PRIMARY)
    }
}

@Composable
fun ActEndScreen(
    act: Int,
    onEvent: (RunEvent) -> Unit,
) = PanelBox {
    Panel(
        stringResource(Res.string.act_done, act),
        Modifier.testTag("ecran-fin-acte"),
        stringResource(Res.string.act_done_text, Labels.act(act)),
    ) {
        if (act < 3) {
            Text(
                stringResource(Res.string.act_next, Labels.act(act + 1)),
                style = KevTheme.type.subheading.copy(color = KevColors.Gold2, fontSize = 16.sp),
                textAlign = TextAlign.Center,
            )
        }
        Text(stringResource(Res.string.act_rest), style = KevTheme.type.story, textAlign = TextAlign.Center)
        AppButton(stringResource(Res.string.act_go), {
            act(onEvent, Action.NextAct)
        }, Modifier.fillMaxWidth().testTag("acte-suivant"), ButtonStyle.PRIMARY)
    }
}

@Composable
fun RunEndScreen(
    e: RunEndModel,
    onEvent: (RunEvent) -> Unit,
) = PanelBox {
    Panel(
        stringResource(if (e.win) Res.string.end_win_title else Res.string.end_lose_title),
        Modifier.testTag(if (e.win) "ecran-victoire" else "ecran-defaite"),
        if (e.win) stringResource(Res.string.end_win_text) else stringResource(Res.string.end_lose_text, Labels.act(e.act)),
    ) {
        val s = e.stats
        val rows =
            listOf(
                Res.string.end_score to e.score,
                Res.string.end_floors to s.floors,
                Res.string.end_kills to s.kills,
                Res.string.end_fusions to s.fusions,
                Res.string.end_chain to s.maxChain,
                Res.string.end_damage to s.damageDealt,
            )
        Column(Modifier.fillMaxWidth().testTag("bilan-voyage"), verticalArrangement = Arrangement.spacedBy(5.dp)) {
            rows.chunked(2).forEach { pair ->
                Row(horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                    pair.forEach { (label, v) ->
                        Row(
                            Modifier
                                .weight(
                                    1f,
                                ).background(Color(0x66000000), RoundedCornerShape(7.dp))
                                .padding(horizontal = 8.dp, vertical = 5.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(
                                stringResource(label),
                                style = KevTheme.type.small.copy(fontSize = 11.sp, color = KevColors.Ink),
                                modifier = Modifier.weight(1f),
                            )
                            Text("$v", style = KevTheme.type.number.copy(fontSize = 12.sp, color = KevColors.Gold2))
                        }
                    }
                }
            }
        }
        FlowRow(
            Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(3.dp, Alignment.CenterHorizontally),
            verticalArrangement = Arrangement.spacedBy(3.dp),
        ) {
            e.deck.take(MAX_CHIPS).forEach {
                Text(
                    it,
                    modifier = Modifier.background(Color(0x12FFFFFF), RoundedCornerShape(50)).padding(horizontal = 6.dp, vertical = 2.dp),
                    style = KevTheme.type.small.copy(fontSize = 9.sp),
                )
            }
        }
        AppButton(stringResource(Res.string.end_to_title), {
            onEvent(RunEvent.EndRun)
        }, Modifier.fillMaxWidth().testTag("retour-titre"), ButtonStyle.PRIMARY)
    }
}

private const val MAX_CHIPS = 40
