package dev.kevin.kevarcane.ui.text

import androidx.compose.runtime.Composable
import dev.kevin.kevarcane.domain.model.CardType
import dev.kevin.kevarcane.domain.model.NodeType
import dev.kevin.kevarcane.domain.model.PowerId
import dev.kevin.kevarcane.domain.model.Prism
import dev.kevin.kevarcane.domain.model.StatusKey
import dev.kevin.kevarcane.resources.Res
import dev.kevin.kevarcane.resources.act_1
import dev.kevin.kevarcane.resources.act_2
import dev.kevin.kevarcane.resources.act_3
import dev.kevin.kevarcane.resources.node_boss
import dev.kevin.kevarcane.resources.node_combat
import dev.kevin.kevarcane.resources.node_elite
import dev.kevin.kevarcane.resources.node_evenement
import dev.kevin.kevarcane.resources.node_feu
import dev.kevin.kevarcane.resources.node_marchand
import dev.kevin.kevarcane.resources.node_tresor
import dev.kevin.kevarcane.resources.power_abysses
import dev.kevin.kevarcane.resources.power_aube
import dev.kevin.kevarcane.resources.power_cristallisation
import dev.kevin.kevarcane.resources.power_croissance
import dev.kevin.kevarcane.resources.power_fournaise
import dev.kevin.kevarcane.resources.prism_braise
import dev.kevin.kevarcane.resources.prism_eclat
import dev.kevin.kevarcane.resources.prism_maree
import dev.kevin.kevarcane.resources.prism_seve
import dev.kevin.kevarcane.resources.status_burn
import dev.kevin.kevarcane.resources.status_fragile
import dev.kevin.kevarcane.resources.status_frost
import dev.kevin.kevarcane.resources.status_strength
import dev.kevin.kevarcane.resources.status_thorns
import dev.kevin.kevarcane.resources.type_attaque
import dev.kevin.kevarcane.resources.type_fardeau
import dev.kevin.kevarcane.resources.type_pouvoir
import dev.kevin.kevarcane.resources.type_sort
import org.jetbrains.compose.resources.StringResource
import org.jetbrains.compose.resources.stringResource

/** Libellés des notions du jeu (mêmes mots que le jeu web). */
object Labels {
    fun actRes(act: Int): StringResource =
        when (act) {
            1 -> Res.string.act_1
            2 -> Res.string.act_2
            else -> Res.string.act_3
        }

    @Composable
    fun act(act: Int): String = stringResource(actRes(act))

    @Composable
    fun node(t: NodeType): String =
        stringResource(
            when (t) {
                NodeType.COMBAT -> Res.string.node_combat
                NodeType.ELITE -> Res.string.node_elite
                NodeType.FEU -> Res.string.node_feu
                NodeType.MARCHAND -> Res.string.node_marchand
                NodeType.EVENEMENT -> Res.string.node_evenement
                NodeType.TRESOR -> Res.string.node_tresor
                NodeType.BOSS -> Res.string.node_boss
            },
        )

    @Composable
    fun prism(p: Prism): String =
        stringResource(
            when (p) {
                Prism.BRAISE -> Res.string.prism_braise
                Prism.MAREE -> Res.string.prism_maree
                Prism.SEVE -> Res.string.prism_seve
                Prism.ECLAT -> Res.string.prism_eclat
            },
        )

    @Composable
    fun status(k: StatusKey): String =
        stringResource(
            when (k) {
                StatusKey.BURN -> Res.string.status_burn
                StatusKey.FROST -> Res.string.status_frost
                StatusKey.FRAGILE -> Res.string.status_fragile
                StatusKey.STRENGTH -> Res.string.status_strength
                StatusKey.THORNS -> Res.string.status_thorns
            },
        )

    @Composable
    fun power(p: PowerId): String =
        stringResource(
            when (p) {
                PowerId.FOURNAISE -> Res.string.power_fournaise
                PowerId.ABYSSES -> Res.string.power_abysses
                PowerId.CROISSANCE -> Res.string.power_croissance
                PowerId.CRISTALLISATION -> Res.string.power_cristallisation
                PowerId.AUBE -> Res.string.power_aube
            },
        )

    @Composable
    fun type(t: CardType): String =
        stringResource(
            when (t) {
                CardType.ATTAQUE -> Res.string.type_attaque
                CardType.SORT -> Res.string.type_sort
                CardType.POUVOIR -> Res.string.type_pouvoir
                CardType.FARDEAU -> Res.string.type_fardeau
            },
        )
}
