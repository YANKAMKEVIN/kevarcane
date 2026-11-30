package dev.kevin.kevarcane.android

import android.content.Context
import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import dev.kevin.kevarcane.App
import dev.kevin.kevarcane.di.appModules
import dev.kevin.kevarcane.presentation.AppConfig
import dev.kevin.kit.ui.AndroidHaptics
import dev.kevin.kit.ui.AndroidSounds
import dev.kevin.kit.ui.AndroidStore
import dev.kevin.kit.ui.PlatformServices
import org.koin.core.context.GlobalContext
import org.koin.core.context.startKoin

/** Coquille Android : écran de démarrage du système, bord à bord, puis le jeu partagé. */
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        startGame(applicationContext, configFrom(intent))
        setContent { App() }
    }

    companion object {
        /** Mode rapide pour les parcours automatisés (animations instantanées). */
        const val EXTRA_FAST = "rapide"

        /** Graine du voyage pour les parcours automatisés (voyage reproductible). */
        const val EXTRA_SEED = "graine"

        private const val STORE = "kevarcane"

        fun configFrom(intent: Intent?): AppConfig =
            AppConfig(
                fast = intent?.getBooleanExtra(EXTRA_FAST, false) ?: false,
                seed = intent?.takeIf { it.hasExtra(EXTRA_SEED) }?.getLongExtra(EXTRA_SEED, 0L),
                version = BuildConfig.VERSION_NAME,
            )

        /** Démarre Koin une seule fois par processus (l'activité peut être recréée). */
        fun startGame(
            context: Context,
            config: AppConfig,
        ) {
            if (GlobalContext.getOrNull() != null) return
            val services =
                PlatformServices(AndroidStore(context, STORE), AndroidHaptics(context), AndroidSounds(context), edgeSwipeBack = false)
            startKoin { modules(appModules(services, config)) }
        }
    }
}
