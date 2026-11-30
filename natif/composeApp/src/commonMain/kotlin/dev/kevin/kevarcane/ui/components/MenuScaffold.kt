package dev.kevin.kevarcane.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import dev.kevin.kevarcane.resources.Res
import dev.kevin.kevarcane.resources.back
import dev.kevin.kevarcane.ui.theme.Dimens
import dev.kevin.kevarcane.ui.theme.KevTheme
import dev.kevin.kevarcane.ui.theme.Spacing
import org.jetbrains.compose.resources.stringResource

/** Écran de menu (Comment jouer, Réglages) : fond du titre assombri, bouton retour, titre, panneau de vitrail défilant. */
@Composable
fun MenuScaffold(
    title: String,
    onBack: () -> Unit,
    tag: String,
    content: @Composable ColumnScope.() -> Unit,
) {
    Stage(background = "fond_titre", dim = 0.8f, modifier = Modifier.testTag(tag)) {
        Column(Modifier.fillMaxSize().padding(Spacing.m)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                RoundIconButton(KevIcons.Back, stringResource(Res.string.back), onBack, Modifier.testTag("retour"))
                Text(
                    title,
                    style = KevTheme.type.display.copy(fontSize = KevTheme.type.heading.fontSize * 1.2f),
                    textAlign = TextAlign.Center,
                    modifier = Modifier.weight(1f).semantics { heading() },
                )
                Box(Modifier.size(Dimens.iconButton))
            }
            Column(
                Modifier
                    .padding(top = Spacing.m)
                    .fillMaxWidth()
                    .weight(1f, fill = false)
                    .rise()
                    .vitrail()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = Spacing.l, vertical = 14.dp),
                verticalArrangement = Arrangement.spacedBy(Spacing.m),
                content = content,
            )
        }
    }
}
