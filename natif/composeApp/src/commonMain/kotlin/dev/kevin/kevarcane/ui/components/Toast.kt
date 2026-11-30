package dev.kevin.kevarcane.ui.components

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import dev.kevin.kevarcane.ui.theme.KevColors
import dev.kevin.kevarcane.ui.theme.KevTheme
import dev.kevin.kevarcane.ui.theme.Spacing
import kotlinx.coroutines.delay

/** Message bref en bas de la scène (2,6 s, comme le web), annoncé par le lecteur d'écran. */
@Composable
fun BoxScope.Toast(
    message: String?,
    key: Int,
    onShown: () -> Unit,
) {
    var visible by remember { mutableStateOf(false) }
    var text by remember { mutableStateOf("") }
    LaunchedEffect(message, key) {
        if (message == null) return@LaunchedEffect
        text = message
        visible = true
        delay(TOAST_MS)
        visible = false
        onShown()
    }
    AnimatedVisibility(
        visible = visible,
        enter = fadeIn() + slideInVertically { it / 2 },
        exit = fadeOut() + slideOutVertically { it / 2 },
        modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = 150.dp),
    ) {
        Box(
            Modifier
                .background(Color90, RoundedCornerShape(12.dp))
                .border(1.dp, KevColors.Gold.copy(alpha = 0.5f), RoundedCornerShape(12.dp))
                .padding(horizontal = Spacing.l, vertical = Spacing.s)
                .semantics { liveRegion = LiveRegionMode.Polite }
                .testTag("message"),
        ) {
            Text(text, style = KevTheme.type.body)
        }
    }
}

private val Color90 = KevColors.Night2.copy(alpha = 0.94f)
private const val TOAST_MS = 2600L
