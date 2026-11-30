package dev.kevin.kevarcane.ui.howto

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import dev.kevin.kevarcane.domain.model.FusionId
import dev.kevin.kevarcane.resources.Res
import dev.kevin.kevarcane.resources.howto_combat
import dev.kevin.kevarcane.resources.howto_combat_title
import dev.kevin.kevarcane.resources.howto_fusion
import dev.kevin.kevarcane.resources.howto_fusion_floraison
import dev.kevin.kevarcane.resources.howto_fusion_incendie
import dev.kevin.kevarcane.resources.howto_fusion_title
import dev.kevin.kevarcane.resources.howto_fusion_vapeur
import dev.kevin.kevarcane.resources.howto_resonance
import dev.kevin.kevarcane.resources.howto_resonance_title
import dev.kevin.kevarcane.resources.howto_run
import dev.kevin.kevarcane.resources.howto_run_title
import dev.kevin.kevarcane.resources.howto_status
import dev.kevin.kevarcane.resources.howto_status_title
import dev.kevin.kevarcane.resources.howto_title
import dev.kevin.kevarcane.resources.howto_touch
import dev.kevin.kevarcane.resources.howto_touch_title
import dev.kevin.kevarcane.ui.components.KevIcons
import dev.kevin.kevarcane.ui.components.MenuScaffold
import dev.kevin.kevarcane.ui.theme.KevColors
import dev.kevin.kevarcane.ui.theme.KevTheme
import org.jetbrains.compose.resources.StringResource
import org.jetbrains.compose.resources.stringResource

/** « Comment jouer » : les règles du web, la section clavier remplacée par le jeu au doigt. */
@Composable
fun HowToScreen(onBack: () -> Unit) {
    MenuScaffold(stringResource(Res.string.howto_title), onBack, tag = "ecran-regles") {
        Section(Res.string.howto_run_title) { Para(Res.string.howto_run) }
        Section(Res.string.howto_combat_title) { Para(Res.string.howto_combat) }
        Section(Res.string.howto_resonance_title) { Para(Res.string.howto_resonance) }
        Section(Res.string.howto_fusion_title) {
            Para(Res.string.howto_fusion)
            Fusion(FusionId.VAPEUR, Res.string.howto_fusion_vapeur)
            Fusion(FusionId.INCENDIE, Res.string.howto_fusion_incendie)
            Fusion(FusionId.FLORAISON, Res.string.howto_fusion_floraison)
        }
        Section(Res.string.howto_touch_title) { Para(Res.string.howto_touch) }
        Section(Res.string.howto_status_title) { Para(Res.string.howto_status) }
    }
}

@Composable
private fun Section(
    title: StringResource,
    content: @Composable ColumnScope.() -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(
            stringResource(title),
            style = KevTheme.type.subheading.copy(color = KevColors.Gold2, fontSize = 17.sp),
            modifier = Modifier.semantics { heading() },
        )
        content()
    }
}

@Composable
private fun Para(text: StringResource) {
    Text(stringResource(text), style = KevTheme.type.body)
}

/** Une Fusion : deux pastilles aux couleurs des Prismes (la couleur n'est pas le seul indice : le nom est écrit). */
@Composable
private fun Fusion(
    id: FusionId,
    text: StringResource,
) {
    val (a, b) = KevColors.fusion(id)
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy((-4).dp)) {
            Icon(KevIcons.Star, null, tint = a, modifier = Modifier.size(14.dp))
            Icon(KevIcons.Star, null, tint = b, modifier = Modifier.size(14.dp))
        }
        Text(stringResource(text), style = KevTheme.type.body)
    }
}
