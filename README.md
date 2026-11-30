# Kevarcane

Roguelite de cartes original. Enchaîne les cartes d'un même Prisme pour faire monter la Résonance, change de couleur au bon moment pour déclencher une Fusion, et traverse trois actes pour rallumer le Phare-Monde.

**Jouer :** https://yankamkevin.github.io/kevarcane/

## Commandes

- **Doigt** : glisser une carte vers le haut la joue (ou la toucher, puis sa cible). Chaque bouton offre une zone de toucher d'au moins 44 px, même sur un petit téléphone de 375 × 667 (zone invisible autour des boutons ronds, piles côte à côte).
- **Clavier** : Tab et Entrée partout (Tab reste dans la fenêtre ouverte), chiffres 1 à 9 pour jouer une carte, E pour finir le tour, Échap pour annuler ou fermer.
- **Manette** (disposition standard) : la croix ou le stick passe à la cible voisine à l'écran, A valide, B annule ou ferme, X finit le tour, Start ouvre ou ferme le menu ; gauche et droite règlent les volumes. La manette n'est lue que lorsqu'elle est branchée et que l'onglet est visible ; un bouton déjà enfoncé au branchement est ignoré jusqu'au relâchement.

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
npm run test:e2e   # parcours navigateur (Playwright) ; PW_PORT=5617 pour changer de port
npm run bot        # 200 voyages complets headless (~25 s) : aucun plantage, invariants, taux de victoire
npm run simulate   # le bot joue 60 parties, résumé rapide
npm run equilibrage # 1 000 voyages : boss, rencontres, cartes et talismans (voir docs/EQUILIBRAGE.md)
npm run niveaux    # courbe de difficulté : quatre niveaux de bot sur les mêmes 300 voyages
npm run coverage   # tests unitaires + couverture (seuils bloquants dans vite.config.ts)
PW_PORT=5617 npx playwright test doigt manette clavier  # cibles au doigt, manette, clavier
npx playwright test visual --update-snapshots  # régénérer les captures de référence (relire les images)
```

- `src/engine` : moteur pur et déterministe (graine), sans DOM — `combat.ts` (tours, cartes), `combat-core.ts` (dégâts, statuts), `enemy-ai.ts`, `resonance.ts` (Fusions), `run.ts` (voyage), `loot.ts` (butin, marchand), `legal.ts` (actions légales).
- `src/data` : cartes, ennemis, reliques, événements.
- `src/save` : sauvegarde versionnée avec somme de contrôle, migrations, copie de secours et validation stricte (`validate.ts`) ; repli en mémoire si le stockage est indisponible.
- `src/bot` : bot utilisé par les tests, l'équilibrage et la CI — `search.ts` (suites de cartes du tour, tour ennemi simulé), `evaluate.ts` (note d'une position), `sim.ts` (copies légères, pioche remélangée et aléa privé : le bot ne lit jamais le futur), `strategy.ts` + `ratings.ts` (chemin, récompenses, feu, marchand, événements), `profiles.ts` (quatre niveaux de jeu, de « fort » à « distrait ») ; `invariants.ts` vérifie l'état après chaque action.
- `src/input` : manette, logique pure (appuis, répétition, navigation spatiale), testée sous Node.
- `src/ui` : interface DOM + particules canvas, audio synthétisé ; `manette.ts` et `focus.ts` (focus des fenêtres).
- `art/` : prompts et scripts de génération des illustrations (Codex) ; `npm run assets` convertit `art-src/*.png` en WebP.

La CI bloque sur les types, le lint (400 lignes max par fichier), les tests unitaires (chaque carte, ennemi, talisman, Résonance, carte du voyage, marchand, sauvegarde) avec couverture (au moins 98 % des lignes de la logique), le budget de poids JS, 200 voyages complets du bot (taux de victoire ≥ 70 %, durée ≤ 180 s) et les parcours en navigateur (chaque écran au doigt et au clavier, captures de référence de dix écrans, partie entière), puis publie sur GitHub Pages.

## À décider par Kevin

- Difficulté pour débutants : Reine Mirage et Sentinelle (voir `docs/EQUILIBRAGE.md`, recommandations).
- Téléphone en paysage : la scène reste en portrait, réduite au centre.
- « Se reposer » proposé même à PV pleins.
- Le conseil du premier combat couvre l'énergie et les piles sur petit téléphone pendant 12 s (il laisse désormais passer les touchers) : le déplacer ou le raccourcir ?
- Bandeau des talismans : avec des cibles de 44 px, il passe sur deux lignes à partir de sept talismans et descend le combat d’environ 100 px de scène.
