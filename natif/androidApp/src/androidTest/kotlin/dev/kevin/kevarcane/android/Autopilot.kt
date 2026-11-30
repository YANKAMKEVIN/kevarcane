package dev.kevin.kevarcane.android

import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsNodeInteractionsProvider
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performSemanticsAction

/** Joue un voyage au doigt, sans stratégie : la carte jouable la plus à gauche, sinon fin du tour. */
object Autopilot {
    private fun tagged(prefix: String) =
        SemanticsMatcher("tag $prefix*") {
            it.config.getOrNull(SemanticsProperties.TestTag)?.startsWith(prefix) ==
                true
        }

    private val handCard =
        SemanticsMatcher("carte de la main") {
            it.config
                .getOrNull(SemanticsProperties.TestTag)
                ?.removePrefix("carte-")
                ?.toIntOrNull() != null
        }

    private fun SemanticsNodeInteractionsProvider.tags(m: SemanticsMatcher): List<String> =
        onAllNodes(m).fetchSemanticsNodes().mapNotNull { it.config.getOrNull(SemanticsProperties.TestTag) }

    private fun SemanticsNodeInteractionsProvider.clickableTags(m: SemanticsMatcher): List<String> =
        onAllNodes(m)
            .fetchSemanticsNodes()
            .filter { SemanticsActions.OnClick in it.config && SemanticsProperties.Disabled !in it.config }
            .mapNotNull { it.config.getOrNull(SemanticsProperties.TestTag) }

    fun SemanticsNodeInteractionsProvider.exists(tag: String) = onAllNodes(hasTestTag(tag)).fetchSemanticsNodes().isNotEmpty()

    private fun SemanticsNodeInteractionsProvider.enabled(tag: String) = clickableTags(hasTestTag(tag)).isNotEmpty()

    fun SemanticsNodeInteractionsProvider.click(tag: String) {
        onNodeWithTag(tag).performSemanticsAction(SemanticsActions.OnClick)
    }

    /** Une action ; renvoie ce qui a été fait (null : rien à faire pour l'instant, une animation se joue). */
    @Suppress("CyclomaticComplexMethod", "ReturnCount")
    fun SemanticsNodeInteractionsProvider.step(): String? {
        if (exists("fenetre-deck")) {
            val pick = clickableTags(tagged("carte-deck-")).firstOrNull() ?: "fermer"
            click(pick)
            return pick
        }
        if (exists("fenetre-talisman") || exists("fenetre-menu")) return "fermer".also { click(it) }
        if (exists("ecran-combat")) return combat()
        val order =
            listOf(
                "prendre-or",
                "prendre-talisman",
                "talisman-0",
                "carte-recompense-0",
                "se-reposer",
                "partir",
                "acte-suivant",
                "continuer",
            )
        order.firstOrNull { enabled(it) }?.let {
            click(it)
            return it
        }
        clickableTags(tagged("choix-")).firstOrNull()?.let {
            click(it)
            return it
        }
        clickableTags(tagged("etape-accessible-")).firstOrNull()?.let {
            click(it)
            return it
        }
        return null
    }

    private fun SemanticsNodeInteractionsProvider.combat(): String? {
        if (exists("choisir-cible")) {
            clickableTags(tagged("ennemi-")).firstOrNull()?.let {
                click(it)
                return it
            }
        }
        val playable =
            onAllNodes(handCard)
                .fetchSemanticsNodes()
                .filter { n ->
                    val d =
                        n.config
                            .getOrNull(SemanticsProperties.ContentDescription)
                            ?.joinToString()
                            .orEmpty()
                    SemanticsActions.OnClick in n.config && "trop chère" !in d && "injouable" !in d
                }
                // La carte choisie d'abord : la sélection réordonne la main.
                .sortedByDescending { it.config.getOrNull(SemanticsProperties.Selected) == true }
                .mapNotNull { it.config.getOrNull(SemanticsProperties.TestTag) }
        // Un toucher sélectionne la carte, le suivant la joue (ou l'on touche ensuite la cible).
        playable.firstOrNull()?.let {
            click(it)
            return it
        }
        if (enabled("fin-du-tour")) return "fin-du-tour".also { click(it) }
        return null
    }

    /** Le voyage est fini (victoire ou défaite affichée). */
    fun SemanticsNodeInteractionsProvider.over() = exists("ecran-victoire") || exists("ecran-defaite")

    /** Écrans traversés (pour vérifier qu'un voyage passe par la carte, un combat, une récompense…). */
    fun SemanticsNodeInteractionsProvider.screen(): String? =
        tags(tagged("ecran-")).firstOrNull { it != "ecran-voyage" }
}
