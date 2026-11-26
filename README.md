# Kevarcane

Roguelite de cartes original. Enchaîne les cartes d'un même Prisme pour faire monter la Résonance, change de couleur au bon moment pour déclencher une Fusion, et traverse trois actes pour rallumer le Phare-Monde.

**Jouer :** https://yankamkevin.github.io/kevarcane/

## Développement

```bash
npm ci
npm run dev        # serveur local
npm run check      # types + lint + tests
npm run test:e2e   # parcours navigateur (Playwright)
npm run simulate   # équilibrage : le bot joue des centaines de parties
```

- `src/engine` : moteur pur et déterministe (graine), sans DOM.
- `src/data` : cartes, ennemis, reliques, événements.
- `src/save` : sauvegarde versionnée avec somme de contrôle, migrations et copie de secours.
- `src/bot` : bot de recherche utilisé par les tests et la simulation.
- `src/ui` : interface DOM + particules canvas, audio synthétisé.
- `art/` : prompts et scripts de génération des illustrations (Codex) ; `npm run assets` convertit `art-src/*.png` en WebP.

La CI bloque sur les types, le lint, les tests unitaires, le budget de poids JS et le parcours complet en navigateur, puis publie sur GitHub Pages.
