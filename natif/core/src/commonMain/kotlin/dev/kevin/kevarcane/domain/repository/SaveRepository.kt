package dev.kevin.kevarcane.domain.repository

import dev.kevin.kevarcane.domain.model.NativePrefs
import dev.kevin.kevarcane.domain.model.SaveData
import kotlinx.coroutines.flow.StateFlow

/** Sauvegarde du joueur (voyage en cours, bilan, réglages), chargée au démarrage et écrite à chaque action. */
interface SaveRepository {
    val save: StateFlow<SaveData>

    /** Préférences propres aux applis natives (vibrations). */
    val prefs: StateFlow<NativePrefs>

    /** Vrai si la sauvegarde principale était abîmée et que la copie de secours a été reprise. */
    val restoredFromBackup: Boolean

    /** Remplace la sauvegarde et l'écrit durablement ; renvoie faux si l'écriture a échoué. */
    fun write(data: SaveData): Boolean

    fun updatePrefs(transform: (NativePrefs) -> NativePrefs)
}
