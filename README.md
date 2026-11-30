# Kevarcane

Roguelite de cartes original. Enchaîne les cartes d'un même Prisme pour faire monter la Résonance, change de couleur au bon moment pour déclencher une Fusion, et traverse trois actes pour rallumer le Phare-Monde.

**Jouer :** https://yankamkevin.github.io/kevarcane/

## Appli Android

APK installable (Capacitor), plein écran, icône (l’héroïne devant le ciel de l’écran titre) et écran de démarrage tirés des illustrations du jeu. L’APK se télécharge depuis le téléphone : <https://github.com/yankamkevin/kevarcane/releases/latest/download/kevarcane.apk> (l’ouvrir, puis autoriser l’installation).

- Bouton retour : il ferme la fenêtre ouverte (comme Échap ou sa croix), ouvre le menu du voyage en plein voyage (carte, combat, récompenses) et ne quitte l’appli que depuis l’écran titre.
- Chaque action est enregistrée ; quand l’appli passe derrière, le voyage est enregistré et le son se coupe.
- Tout est embarqué, polices comprises : l’appli marche hors ligne.

La CI (`.github/workflows/android.yml`) construit l’APK, le fait jouer au doigt sur un émulateur Android (`e2e/android.mjs` : règles, réglages, carte, carte jouée et fin du tour au doigt, menu, arrière-plan, paysage) puis le publie dans les Releases à chaque fusion. Signature : secrets `ANDROID_KEYSTORE_BASE64` et `ANDROID_KEYSTORE_PASSWORD`, créés par `bash mobile/creer-cle.sh`.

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
npx playwright test visual --update-snapshots  # régénérer les captures de référence (relire les images)
```

- `src/engine` : moteur pur et déterministe (graine), sans DOM — `combat.ts` (tours, cartes), `combat-core.ts` (dégâts, statuts), `enemy-ai.ts`, `resonance.ts` (Fusions), `run.ts` (voyage), `loot.ts` (butin, marchand), `legal.ts` (actions légales).
- `src/data` : cartes, ennemis, reliques, événements.
- `src/save` : sauvegarde versionnée avec somme de contrôle, migrations, copie de secours et validation stricte (`validate.ts`) ; repli en mémoire si le stockage est indisponible.
- `src/bot` : bot utilisé par les tests, l'équilibrage et la CI — `search.ts` (suites de cartes du tour, tour ennemi simulé), `evaluate.ts` (note d'une position), `sim.ts` (copies légères, pioche remélangée et aléa privé : le bot ne lit jamais le futur), `strategy.ts` + `ratings.ts` (chemin, récompenses, feu, marchand, événements), `profiles.ts` (quatre niveaux de jeu, de « fort » à « distrait ») ; `invariants.ts` vérifie l'état après chaque action.
- `src/ui` : interface DOM + particules canvas, audio synthétisé.
- `art/` : prompts et scripts de génération des illustrations (Codex) ; `npm run assets` convertit `art-src/*.png` en WebP.

La CI bloque sur les types, le lint (400 lignes max par fichier), les tests unitaires (chaque carte, ennemi, talisman, Résonance, carte du voyage, marchand, sauvegarde) avec couverture (au moins 98 % des lignes de la logique), le budget de poids JS, 200 voyages complets du bot (taux de victoire ≥ 70 %, durée ≤ 180 s) et les parcours en navigateur (chaque écran au doigt et au clavier, captures de référence de dix écrans, partie entière), puis publie sur GitHub Pages.
