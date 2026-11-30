package dev.kevin.kevarcane.ui.run

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.itemsIndexed
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import dev.kevin.kevarcane.domain.data.Relics
import dev.kevin.kevarcane.presentation.run.DeckPurpose
import dev.kevin.kevarcane.presentation.run.RunEvent
import dev.kevin.kevarcane.presentation.run.SheetModel
import dev.kevin.kevarcane.presentation.settings.SettingsViewModel
import dev.kevin.kevarcane.resources.Res
import dev.kevin.kevarcane.resources.deck_discard
import dev.kevin.kevarcane.resources.deck_draw
import dev.kevin.kevarcane.resources.deck_remove
import dev.kevin.kevarcane.resources.deck_upgrade
import dev.kevin.kevarcane.resources.deck_view
import dev.kevin.kevarcane.resources.menu_abandon
import dev.kevin.kevarcane.resources.menu_abandon_confirm
import dev.kevin.kevarcane.resources.menu_resume
import dev.kevin.kevarcane.resources.menu_title
import dev.kevin.kevarcane.resources.menu_to_title
import dev.kevin.kevarcane.ui.components.AppButton
import dev.kevin.kevarcane.ui.components.ArtImage
import dev.kevin.kevarcane.ui.components.ButtonStyle
import dev.kevin.kevarcane.ui.components.KevSheet
import dev.kevin.kevarcane.ui.settings.SettingsControls
import dev.kevin.kevarcane.ui.theme.KevTheme
import dev.kevin.kevarcane.ui.theme.wpx
import org.jetbrains.compose.resources.stringResource
import org.koin.compose.viewmodel.koinViewModel

/** La fenêtre ouverte par-dessus le voyage : deck (voir, retirer, améliorer), piles, talisman, menu. */
@Composable
fun RunSheet(
    sheet: SheetModel,
    canAbandon: Boolean,
    onEvent: (RunEvent) -> Unit,
) {
    val close = { onEvent(RunEvent.CloseSheet) }
    when (sheet) {
        is SheetModel.Deck -> DeckSheet(sheet, onEvent, close)
        is SheetModel.Relic -> {
            val def = Relics.def(sheet.id)
            KevSheet(def.name, close, tag = "fenetre-talisman") {
                ArtImage(def.art, Modifier.size(200.wpx).align(Alignment.CenterHorizontally), ContentScale.Fit)
                Text(
                    def.text,
                    style = KevTheme.type.body.copy(fontSize = 15.sp),
                    textAlign = TextAlign.Center,
                    modifier = Modifier.fillMaxWidth(),
                )
            }
        }
        SheetModel.Menu -> MenuSheet(canAbandon, onEvent, close)
    }
}

@Composable
private fun DeckSheet(
    sheet: SheetModel.Deck,
    onEvent: (RunEvent) -> Unit,
    close: () -> Unit,
) {
    val title =
        when (sheet.purpose) {
            DeckPurpose.VIEW -> stringResource(Res.string.deck_view, sheet.count)
            DeckPurpose.REMOVE -> stringResource(Res.string.deck_remove, sheet.count)
            DeckPurpose.UPGRADE -> stringResource(Res.string.deck_upgrade, sheet.count)
            DeckPurpose.DRAW_PILE -> stringResource(Res.string.deck_draw, sheet.count)
            DeckPurpose.DISCARD_PILE -> stringResource(Res.string.deck_discard, sheet.count)
        }
    val choosing = sheet.purpose == DeckPurpose.REMOVE || sheet.purpose == DeckPurpose.UPGRADE
    KevSheet(title, close, tag = "fenetre-deck", maxHeight = 700.dp) {
        LazyVerticalGrid(
            GridCells.Fixed(COLUMNS),
            Modifier.fillMaxWidth().weight(1f, fill = false),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            itemsIndexed(sheet.cards, key = { _, c -> c.uid }) { _, c ->
                PickableCard(
                    c,
                    DECK_CARD.dp,
                    "carte-deck-${c.uid}",
                    if (choosing && c.playable) ({ onEvent(RunEvent.DeckCardChosen(c.uid)) }) else null,
                    Modifier.padding(top = 6.dp),
                )
            }
        }
    }
}

@Composable
private fun MenuSheet(
    canAbandon: Boolean,
    onEvent: (RunEvent) -> Unit,
    close: () -> Unit,
) {
    val settings: SettingsViewModel = koinViewModel()
    val state by settings.state.collectAsStateWithLifecycle()
    var armed by remember { mutableStateOf(false) }
    KevSheet(stringResource(Res.string.menu_title), close, tag = "fenetre-menu") {
        SettingsControls(state, settings::onEvent)
        Column(Modifier.fillMaxWidth().padding(top = 4.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            AppButton(
                stringResource(Res.string.menu_resume),
                close,
                Modifier.fillMaxWidth().testTag("reprendre"),
                ButtonStyle.PRIMARY,
                small = true,
            )
            AppButton(stringResource(Res.string.menu_to_title), {
                onEvent(RunEvent.ToTitle)
            }, Modifier.fillMaxWidth().testTag("ecran-titre-menu"), small = true)
            if (canAbandon) {
                AppButton(
                    stringResource(if (armed) Res.string.menu_abandon_confirm else Res.string.menu_abandon),
                    { if (armed) onEvent(RunEvent.Abandon) else armed = true },
                    Modifier.fillMaxWidth().testTag("abandonner"),
                    if (armed) ButtonStyle.DANGER else ButtonStyle.GHOST,
                    small = true,
                )
            }
        }
    }
}

private const val COLUMNS = 3
private const val DECK_CARD = 104
