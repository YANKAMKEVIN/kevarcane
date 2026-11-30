package dev.kevin.kevarcane.ui.title

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import dev.kevin.kevarcane.presentation.title.TitleEvent
import dev.kevin.kevarcane.presentation.title.TitleUiState
import dev.kevin.kevarcane.presentation.title.TitleViewModel
import dev.kevin.kevarcane.resources.Res
import dev.kevin.kevarcane.resources.app_name
import dev.kevin.kevarcane.resources.cancel
import dev.kevin.kevarcane.resources.replace_confirm
import dev.kevin.kevarcane.resources.replace_text
import dev.kevin.kevarcane.resources.replace_title
import dev.kevin.kevarcane.resources.restored
import dev.kevin.kevarcane.resources.title_best
import dev.kevin.kevarcane.resources.title_continue
import dev.kevin.kevarcane.resources.title_how_to
import dev.kevin.kevarcane.resources.title_new_run
import dev.kevin.kevarcane.resources.title_runs
import dev.kevin.kevarcane.resources.title_settings
import dev.kevin.kevarcane.resources.title_tagline
import dev.kevin.kevarcane.resources.title_version
import dev.kevin.kevarcane.resources.title_wins
import dev.kevin.kevarcane.ui.components.AppButton
import dev.kevin.kevarcane.ui.components.ArtImage
import dev.kevin.kevarcane.ui.components.ButtonStyle
import dev.kevin.kevarcane.ui.components.KevSheet
import dev.kevin.kevarcane.ui.components.Stage
import dev.kevin.kevarcane.ui.components.Toast
import dev.kevin.kevarcane.ui.components.rise
import dev.kevin.kevarcane.ui.fx.Motes
import dev.kevin.kevarcane.ui.theme.KevColors
import dev.kevin.kevarcane.ui.theme.KevTheme
import org.jetbrains.compose.resources.stringResource
import org.koin.compose.viewmodel.koinViewModel

@Composable
fun TitleScreen(viewModel: TitleViewModel = koinViewModel()) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    // Relu à chaque retour sur l'écran : le voyage a pu se terminer ou être abandonné entre-temps.
    LaunchedEffect(Unit) { viewModel.refresh() }
    TitleScreenContent(state, viewModel::onEvent)
}

/** Écran titre du web : logo, devise, menu (Continuer, Nouveau voyage, Comment jouer, Réglages), bilan et version. */
@Suppress("LongMethod")
@Composable
fun TitleScreenContent(
    state: TitleUiState,
    onEvent: (TitleEvent) -> Unit,
) {
    Stage(background = "fond_titre", modifier = Modifier.testTag("ecran-titre")) {
        Motes(Modifier.fillMaxSize())
        Column(
            Modifier.fillMaxSize().padding(start = 22.dp, end = 22.dp, top = 40.dp, bottom = 26.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Column(Modifier.rise(durationMs = 1200, distance = 30f), horizontalAlignment = Alignment.CenterHorizontally) {
                ArtImage(
                    "logo",
                    Modifier.width(356.dp).height(220.dp),
                    ContentScale.Fit,
                    contentDescription = stringResource(Res.string.app_name),
                )
                Text(
                    stringResource(Res.string.title_tagline),
                    modifier =
                        Modifier
                            .background(
                                Brush.horizontalGradient(
                                    listOf(
                                        Color.Transparent,
                                        KevColors.Night.copy(alpha = 0.7f),
                                        KevColors.Night.copy(alpha = 0.7f),
                                        Color.Transparent,
                                    ),
                                ),
                            ).padding(horizontal = 24.dp, vertical = 5.dp),
                    style = KevTheme.type.story.copy(color = KevColors.Gold2, fontSize = 17.sp, lineHeight = 21.sp),
                    textAlign = TextAlign.Center,
                )
            }
            Spacer(Modifier.weight(1f))
            Column(
                Modifier.rise(delayMs = 300, durationMs = 1200, distance = 30f).width(236.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                val full = Modifier.fillMaxWidth()
                if (state.canContinue) {
                    AppButton(
                        stringResource(Res.string.title_continue),
                        { onEvent(TitleEvent.Continue) },
                        full.testTag("continuer"),
                        ButtonStyle.PRIMARY,
                    )
                }
                AppButton(
                    stringResource(Res.string.title_new_run),
                    { onEvent(TitleEvent.NewRun) },
                    full.testTag("nouveau-voyage"),
                    if (state.canContinue) ButtonStyle.NORMAL else ButtonStyle.PRIMARY,
                )
                AppButton(stringResource(Res.string.title_how_to), { onEvent(TitleEvent.HowTo) }, full.testTag("comment-jouer"))
                AppButton(
                    stringResource(Res.string.title_settings),
                    { onEvent(TitleEvent.Settings) },
                    full.testTag("reglages"),
                    ButtonStyle.GHOST,
                )
            }
            Row(
                Modifier.padding(top = 16.dp).testTag("bilan"),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                val s = KevTheme.type.small.copy(fontSize = 11.sp)
                Text(stringResource(Res.string.title_runs, state.runs), style = s)
                Text(stringResource(Res.string.title_wins, state.wins), style = s)
                Text(stringResource(Res.string.title_best, state.bestScore), style = s)
            }
        }
        if (state.version.isNotEmpty()) {
            Text(
                stringResource(Res.string.title_version, state.version),
                modifier = Modifier.align(Alignment.BottomEnd).padding(end = 10.dp, bottom = 6.dp),
                style = KevTheme.type.small.copy(color = Color(0x55FFFFFF), fontSize = 9.sp),
            )
        }
        if (state.confirmReplace) {
            KevSheet(stringResource(Res.string.replace_title), { onEvent(TitleEvent.CancelReplace) }, tag = "confirmer-remplacement") {
                Text(
                    stringResource(Res.string.replace_text),
                    style = KevTheme.type.body.copy(fontSize = 15.sp),
                    textAlign = TextAlign.Center,
                    modifier = Modifier.fillMaxWidth(),
                )
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp, Alignment.CenterHorizontally)) {
                    AppButton(
                        stringResource(Res.string.replace_confirm),
                        { onEvent(TitleEvent.ConfirmReplace) },
                        Modifier.testTag("confirmer"),
                        ButtonStyle.DANGER,
                        small = true,
                    )
                    AppButton(
                        stringResource(Res.string.cancel),
                        { onEvent(TitleEvent.CancelReplace) },
                        Modifier.testTag("annuler"),
                        small = true,
                    )
                }
            }
        }
        Toast(
            if (state.restoredFromBackup) stringResource(Res.string.restored) else null,
            key = if (state.restoredFromBackup) 1 else 0,
            onShown = { onEvent(TitleEvent.RestoredSeen) },
        )
    }
}
