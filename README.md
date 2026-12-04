# Kevarcane

Roguelite de cartes original. Enchaîne les cartes d'un même Prisme pour faire monter la Résonance, change de couleur au bon moment pour déclencher une Fusion, et traverse trois actes pour rallumer le Phare-Monde.

**Jouer :** https://yankamkevin.github.io/kevarcane/

## Identité : vitrail et tarot (version 1.4.0)

L'interface est fabriquée avec ce dont le jeu parle : des lames de tarot et du verre de vitrail.

- **Matière** : verre coloré serti de plomb (cadres, fenêtres, bandeau du voyage, jauge de Résonance) et carton ivoire des lames de tarot (boutons).
- **Lettrage** : Cinzel Decorative pour le titre et les numéros des lames (embarquée, woff2, latin et latin étendu ; licence OFL dans `docs/licences/`).
- **Forme de bouton** : une lame de tarot avec son numéro romain. Couchée pour les actions courantes (`lame()`), debout pour les choix (`lameDebout()`, avec son vitrail tracé en SVG).
- **Vocabulaire** : on ne « joue » pas, on **tire une lame** ; voyage en cours : « Retourner la lame ».
- **Mouvement** : la lumière traverse le vitrail de la lame majeure, trois rais colorés tombent de l'imposte ; la lame choisie se retourne avant de partir. Tout est coupé en mouvement réduit (réglage du système ou du jeu).
- Palette : violet `#3B1E6D`, rose `#E24C9B`, turquoise `#2FB7B0`, or pâle `#F1D27A` en accent.
- Code : `src/ui/identite/` (un module par composant : `lame`, `vitrail`, `cadres`, `hud`, `titre`, `jetons`, `polices`) ; tests dans `e2e/identite.spec.ts` et `tests/vitrail.test.ts`.

## Premier contact

Le jeu suit la « grille top 10 » des jeux mobiles :

- **Accueil à une seule lame majeure** : « Tirer une lame » (ou « Retourner la lame » si un voyage est en cours), sous le pouce à 75 % de la hauteur ; « Comment jouer » et « Réglages » sont deux lames mineures à ses côtés. En paysage, le titre passe à gauche et le tirage à droite.
- **Deux touchers avant de jouer** : l'accueil, puis le premier combat sur la carte.
- **Premier voyage guidé** : une main fantôme désigne un combat, puis une carte à jouer (et l'ennemi s'il y en a plusieurs) ; le reste s'assombrit. Elle disparaît à la première carte jouée et ne revient plus (`profile.tutorialDone`, champ facultatif de la sauvegarde v2). Logique pure dans `src/engine/guide.ts`.
- **Cibles d'au moins 48 px** sur un téléphone de 390 px de large pour les lames, le bandeau et les fenêtres (90 px de scène ; zones de toucher agrandies pour les pièces du bandeau), 44 px pour les salles de la carte.
- **Couleurs** : texte à 4,5:1 au moins, Marée un peu bleuie pour que les quatre Prismes restent distincts en protanopie, deutéranopie et tritanopie (ΔE ≥ 10, `tests/palette.test.ts`) ; le nom du Prisme est aussi écrit sur chaque carte, et l'aperçu de Fusion porte le symbole « ✦ Fusion ».
- **Fin de voyage** : titres de victoire qui changent (`src/engine/praise.ts`), une phrase qui nomme l'exploit ou dit face à qui la lanterne s'est éteinte, éléments en file toutes les 300 ms, le prochain record en dernier ; « Tirer une autre lame » relance en un toucher.
- `e2e/grille.spec.ts` mesure tout cela au téléphone à chaque PR.

## Appli Android

APK installable (Capacitor), plein écran, icône (l’héroïne devant le ciel de l’écran titre) et écran de démarrage tirés des illustrations du jeu. L’APK se télécharge depuis le téléphone : <https://github.com/yankamkevin/kevarcane/releases/latest/download/kevarcane.apk> (l’ouvrir, puis autoriser l’installation).

- Bouton retour : il ferme la fenêtre ouverte (comme Échap ou sa croix), ouvre le menu du voyage en plein voyage (carte, combat, récompenses) et ne quitte l’appli que depuis l’écran titre.
- Chaque action est enregistrée ; quand l’appli passe derrière, le voyage est enregistré et le son se coupe.
- Tout est embarqué, polices comprises : l’appli marche hors ligne.

La CI (`.github/workflows/android.yml`) construit l’APK, le fait jouer au doigt sur un émulateur Android (`e2e/android.mjs` : règles, réglages, carte, carte jouée et fin du tour au doigt, menu, arrière-plan, paysage) puis le publie dans les Releases à chaque fusion. Signature : secrets `ANDROID_KEYSTORE_BASE64` et `ANDROID_KEYSTORE_PASSWORD`, créés par `bash mobile/creer-cle.sh`.

## Appli iOS

Le même jeu existe en appli iPhone et iPad (Capacitor), construite et lancée sur un simulateur iPhone à chaque PR (`.github/workflows/ios.yml`, `e2e/ios.mjs`).

- **Usages d'iOS** : plein écran sans barre d'état, indicateur d'accueil discret (un premier glisser du bas ne quitte pas la partie par mégarde), interface hors de l'encoche et de la barre d'accueil (`env(safe-area-inset-*)`), pas de rebond de la page. Le **glisser depuis le bord gauche** fait ce que fait le bouton retour d'Android ; l'appli ne se ferme jamais d'elle-même (règle de l'App Store). En arrière-plan, la partie se met en pause.
- **Icône et démarrage** : `npm run mobile:icones-ios` (même source que l'icône Android).
- **Version** : `npm run mobile:ios` reprend la version de `package.json` (et le numéro de build, comme le versionCode d'Android).

```bash
npm run mobile:ios      # jeu construit -> ios/ (Mac avec Xcode pour la suite)
open ios/App/App.xcodeproj
```

**Ce qu'il reste à faire de ton côté (Kevin)** : sans compte Apple Developer (99 $ par an), l'appli n'est pas signée ; elle tourne sur le simulateur mais ne s'installe ni sur un vrai iPhone, ni sur TestFlight, ni sur l'App Store. Avec le compte, il faudra créer l'identifiant `dev.kevin.kevarcane` dans App Store Connect et ajouter aux secrets du dépôt le certificat de distribution et une clé d'API App Store Connect ; la CI pourra alors publier sur TestFlight.

## Développement

```bash
npm ci
npm run dev        # serveur local
npm run check      # types + lint + tests
npm run test:e2e   # parcours navigateur (Playwright, dont la grille top 10) ; PW_PORT=5617 pour changer de port
npm run bot        # 200 voyages complets headless (~25 s) : aucun plantage, invariants, taux de victoire
npm run simulate   # le bot joue 60 parties, résumé rapide
npm run equilibrage # 1 000 voyages : boss, rencontres, cartes et talismans (voir docs/EQUILIBRAGE.md)
npm run niveaux    # courbe de difficulté : quatre niveaux de bot sur les mêmes 300 voyages
npm run coverage   # tests unitaires + couverture (seuils bloquants dans vite.config.ts)
npx playwright test visual --update-snapshots  # régénérer les captures de référence (relire les images)
```

- `src/engine` : moteur pur et déterministe (graine), sans DOM — `combat.ts` (tours, cartes), `combat-core.ts` (dégâts, statuts), `enemy-ai.ts`, `resonance.ts` (Fusions), `run.ts` (voyage), `loot.ts` (butin, marchand), `legal.ts` (actions légales).
- `src/data` : cartes, ennemis, reliques, événements.
- `src/save` : sauvegarde versionnée avec somme de contrôle, migrations, copie de secours et validation stricte (`validate.ts`) ; repli en mémoire si le stockage est indisponible.
- `src/bot` : bot utilisé par les tests, l'équilibrage et la CI — `search.ts` (suites de cartes du tour, tour ennemi simulé), `evaluate.ts` (note d'une position), `sim.ts` (copies légères, pioche remélangée et aléa privé : le bot ne lit jamais le futur), `strategy.ts` + `ratings.ts` (chemin, récompenses, feu, marchand, événements), `profiles.ts` (quatre niveaux de jeu, de « fort » à « distrait ») ; `invariants.ts` vérifie l'état après chaque action.
- `src/ui` : interface DOM + particules canvas, audio synthétisé.
- `art/` : prompts et scripts de génération des illustrations (Codex) ; `npm run assets` convertit `art-src/*.png` en WebP.

La CI bloque sur les types, le lint (400 lignes max par fichier), les tests unitaires (chaque carte, ennemi, talisman, Résonance, carte du voyage, marchand, sauvegarde) avec couverture (au moins 98 % des lignes de la logique), le budget de poids JS, 200 voyages complets du bot (taux de victoire ≥ 70 %, durée ≤ 180 s) et les parcours en navigateur (chaque écran au doigt et au clavier, captures de référence de dix écrans, partie entière), puis publie sur GitHub Pages.
