package dev.kevin.kevarcane.ui.settings

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.selection.toggleable
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import dev.kevin.kevarcane.presentation.settings.SettingsEvent
import dev.kevin.kevarcane.presentation.settings.SettingsUiState
import dev.kevin.kevarcane.presentation.settings.SettingsViewModel
import dev.kevin.kevarcane.resources.Res
import dev.kevin.kevarcane.resources.percent
import dev.kevin.kevarcane.resources.settings_fast
import dev.kevin.kevarcane.resources.settings_haptics
import dev.kevin.kevarcane.resources.settings_music
import dev.kevin.kevarcane.resources.settings_reduced
import dev.kevin.kevarcane.resources.settings_sfx
import dev.kevin.kevarcane.resources.settings_title
import dev.kevin.kevarcane.resources.state_off
import dev.kevin.kevarcane.resources.state_on
import dev.kevin.kevarcane.ui.components.LocalUiFeedback
import dev.kevin.kevarcane.ui.components.MenuScaffold
import dev.kevin.kevarcane.ui.theme.KevColors
import dev.kevin.kevarcane.ui.theme.KevTheme
import org.jetbrains.compose.resources.stringResource
import org.koin.compose.viewmodel.koinViewModel
import kotlin.math.roundToInt

@Composable
fun SettingsScreen(viewModel: SettingsViewModel = koinViewModel()) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    MenuScaffold(stringResource(Res.string.settings_title), { viewModel.onEvent(SettingsEvent.BackClicked) }, tag = "ecran-reglages") {
        SettingsControls(state, viewModel::onEvent)
    }
}

/** Les réglages du web (volumes, animations rapides, effets réduits) et les vibrations du natif ; aussi dans le menu du voyage. */
@Composable
fun SettingsControls(
    state: SettingsUiState,
    onEvent: (SettingsEvent) -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Volume(stringResource(Res.string.settings_sfx), state.sfx, "effets") { onEvent(SettingsEvent.SfxChanged(it)) }
        Volume(stringResource(Res.string.settings_music), state.music, "musique") { onEvent(SettingsEvent.MusicChanged(it)) }
        Toggle(stringResource(Res.string.settings_fast), state.fastMode, "rapide") { onEvent(SettingsEvent.FastModeToggled) }
        Toggle(
            stringResource(Res.string.settings_reduced),
            state.reducedMotion,
            "effets-reduits",
        ) { onEvent(SettingsEvent.ReducedMotionToggled) }
        Toggle(stringResource(Res.string.settings_haptics), state.haptics, "vibrations") { onEvent(SettingsEvent.HapticsToggled) }
    }
}

@Composable
private fun Volume(
    label: String,
    value: Float,
    tag: String,
    onChange: (Float) -> Unit,
) {
    val pct = stringResource(Res.string.percent, (value * PERCENT).roundToInt())
    Column(Modifier.fillMaxWidth()) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(label, style = KevTheme.type.body, modifier = Modifier.weight(1f))
            Text("${(value * PERCENT).roundToInt()} %", style = KevTheme.type.small)
        }
        Slider(
            value = value,
            onValueChange = onChange,
            valueRange = 0f..1f,
            colors =
                SliderDefaults.colors(
                    thumbColor = KevColors.Gold2,
                    activeTrackColor = KevColors.Gold,
                    inactiveTrackColor = KevColors.Violet,
                ),
            modifier =
                Modifier.testTag("curseur-$tag").semantics {
                    contentDescription = label
                    stateDescription = pct
                },
        )
    }
}

@Composable
private fun Toggle(
    label: String,
    checked: Boolean,
    tag: String,
    onToggle: () -> Unit,
) {
    val feedback = LocalUiFeedback.current
    val state = stringResource(if (checked) Res.string.state_on else Res.string.state_off)
    Row(
        modifier =
            Modifier
                .fillMaxWidth()
                .toggleable(checked, role = Role.Switch) {
                    feedback()
                    onToggle()
                }.semantics { stateDescription = state }
                .padding(vertical = 2.dp)
                .testTag("interrupteur-$tag"),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text(label, style = KevTheme.type.body, modifier = Modifier.weight(1f))
        Switch(
            checked = checked,
            onCheckedChange = null,
            colors =
                SwitchDefaults.colors(
                    checkedThumbColor = KevColors.CardInk,
                    checkedTrackColor = KevColors.Gold,
                    uncheckedThumbColor = KevColors.InkDim,
                    uncheckedTrackColor = KevColors.Night2,
                    uncheckedBorderColor = KevColors.GoldDeep,
                ),
        )
    }
}

private const val PERCENT = 100
