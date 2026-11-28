# Kevarcane

Roguelite de cartes original. Enchaîne les cartes d'un même Prisme pour faire monter la Résonance, change de couleur au bon moment pour déclencher une Fusion, et traverse trois actes pour rallumer le Phare-Monde.

**Jouer :** https://yankamkevin.github.io/kevarcane/

## Développement

```bash
npm ci
npm run dev        # serveur local
npm run check      # types + lint + tests
npm run test:e2e   # parcours navigateur (Playwright) ; PW_PORT=5617 pour changer de port
npm run bot        # 40 voyages complets headless : aucun plantage, invariants, taux de victoire
npm run simulate   # équilibrage : le bot joue des centaines de parties
```

- `src/engine` : moteur pur et déterministe (graine), sans DOM — `combat.ts` (tours, cartes), `combat-core.ts` (dégâts, statuts), `enemy-ai.ts`, `resonance.ts` (Fusions), `run.ts` (voyage), `loot.ts` (butin, marchand), `legal.ts` (actions légales).
- `src/data` : cartes, ennemis, reliques, événements.
- `src/save` : sauvegarde versionnée avec somme de contrôle, migrations, copie de secours et validation stricte (`validate.ts`) ; repli en mémoire si le stockage est indisponible.
- `src/bot` : bot de recherche utilisé par les tests, la simulation et la CI ; `invariants.ts` vérifie l'état après chaque action.
- `src/ui` : interface DOM + particules canvas, audio synthétisé.
- `art/` : prompts et scripts de génération des illustrations (Codex) ; `npm run assets` convertit `art-src/*.png` en WebP.

La CI bloque sur les types, le lint (400 lignes max par fichier), les tests unitaires (chaque carte, ennemi, talisman, Résonance, carte du voyage, marchand, sauvegarde), le budget de poids JS, 40 voyages complets du bot et les parcours en navigateur (chaque écran + partie entière), puis publie sur GitHub Pages.
