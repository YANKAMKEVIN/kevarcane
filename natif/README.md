# Kevarcane natif

Kevarcane en **Kotlin Multiplatform + Compose Multiplatform** : une seule base de code Kotlin pour Android et iOS,
rendue nativement (Skia, 120 Hz), avec les vibrations, les sons et les gestes du système. Même modèle que
KevAwalé, le jeu pilote.

L'appli Capacitor (`android/`, `ios/`) reste en place tant que la version native n'a pas fait ses preuves ;
les deux s'installent côte à côte (`dev.kevin.kevarcane` et `dev.kevin.kevarcane.natif`).

## Essayer

- **Android** : à chaque fusion dans `main`, la CI publie
  [kevarcane-natif.apk](https://github.com/yankamkevin/kevarcane/releases/download/natif-v1.2.0/kevarcane-natif.apk)
  (signé avec la clé de Kevin, R8, release).
- **iOS** : sans compte Apple Developer, l'appli est compilée et lancée sur simulateur en CI uniquement.
- **Bureau** (développement) : `./gradlew :composeApp:run` ouvre le jeu dans une fenêtre.

## Modules

| Module | Rôle | Plateformes |
|---|---|---|
| `kit:core` | Socle réutilisable, Kotlin pur : hasard reproductible (Mulberry32 identique au JS), sauvegarde versionnée (somme FNV-1a, copie de secours, migrations), pile d'écrans | JVM, iOS |
| `kit:ui` | Socle réutilisable, Compose : vibrations, sons (SoundPool, AVAudioPlayer), stockage, retour Android, glisser du bord iOS, écran allumé, plein écran | Android, iOS, bureau |
| `core` | Le jeu : domaine (cartes, ennemis, talismans, carte du voyage, combat, Résonance et Fusions, cas d'usage) et données (sauvegarde) | JVM, iOS |
| `composeApp` | Présentation (ViewModels, script d'animation du combat) et interface Compose partagée | Android, iOS, bureau |
| `androidApp` | Coquille Android : écran de démarrage, bord à bord, signature | Android |
| `iosApp` | Coquille SwiftUI générée par XcodeGen (`project.yml`) | iOS |

Architecture propre (domain / data / presentation / ui / di), MVVM, Koin, textes dans
`composeResources/values/strings.xml`, espacements en jetons. La scène reprend celle du web (720 px de large,
ramenée à 400 dp) : les tailles du web se lisent directement grâce à `wpx` et `wsp` (`ui/theme/Dimens.kt`).

## Le jeu web comme spécification

Le jeu web reste la référence. `npm run natif:fixtures` écrit dans `spec/` ce que fait le code TypeScript :
toutes les définitions (cartes, ennemis, talismans, événements), le hasard, les cartes du voyage, des combats
et des voyages complets joués coup par coup avec leurs captures, l'enveloppe de sauvegarde. Les tests de
conformité Kotlin (`core/src/jvmTest`) exigent le même résultat, et une sauvegarde du web se relit telle quelle.
La CI web vérifie que `spec/` est à jour.

`npm run natif:sons` rend le synthé WebAudio du jeu en fichiers WAV (mêmes sons, même musique par acte).

## Qualité

- `./gradlew ktlintCheck detekt` : style et analyse statique.
- `./gradlew :core:jvmTest :kit:core:jvmTest koverVerify` : domaine, conformité, couverture ≥ 90 %.
- `./gradlew :composeApp:desktopTest` : ViewModels, script de combat et voyage complet joué par l'interface.
- CI (`.github/workflows/natif.yml`) : tout ce qui précède, APK release lancé sur émulateur, parcours
  instrumenté (voyage joué au doigt jusqu'au bout, menu par le retour système, captures), tests Kotlin/Native
  et lancement sur simulateur iPhone.

## Écarts assumés au modèle KMP habituel

- **Navigation en Kotlin pur** (`AppNavigator` sur `kit:core` `BackStack`) plutôt qu'androidx.navigation.
- **Moteur à état mutable**, comme le web : le combat modifie le `RunState` en place et renvoie des
  événements ; l'interface rejoue ces événements (`CombatScript`) pour animer chaque coup. Les captures de
  conformité comparent l'état après chaque action.
- **Effets (particules, secousses, nombres flottants) hors état d'écran** : ils passent par un canal
  d'événements et ne recomposent que la couche d'effets.
