# Rapport d'équilibrage (novembre 2026)

Ce rapport décrit ce que le bot observe en jouant **1 000 voyages complets**. Il ne change rien au jeu : les recommandations en fin de document sont des pistes, et c'est à Kevin de décider.

Pour reproduire les chiffres :

```bash
npm run equilibrage          # 1 000 voyages sur 2 processus (~1 min), détail dans equilibrage.json
npx tsx scripts/equilibrage.ts 300 2   # balayage plus court
npm run niveaux              # 300 voyages pour chacun des quatre niveaux du bot (~45 s)
```

Graines : `i × 104729` pour i = 1…1000. Ce ne sont pas les graines de la CI (`i × 7919`), pour ne pas régler le bot sur les parties qu'il doit réussir en CI.

## 1. Le bot utilisé pour mesurer

L'ancien bot gagnait trop peu de voyages pour qu'on puisse juger quoi que ce soit : avec 8 % de victoires, une défaite pouvait venir de l'équilibrage comme du bot. Le nouveau bot :

- **Combat** : il essaie toutes les suites de cartes possibles pour le tour (dans un budget fixe), puis simule le tour ennemi pour noter chaque fin de tour : PV restants, PV et Force des ennemis, Brûlure, Givre et Fragilité qui restent, pouvoirs posés, Fêlures ajoutées au deck. Il pare un coup mortel, achève un ennemi qui est à sa portée, et place les Fusions au bon moment.
- **Il ne triche pas** : dans ses simulations, sa pioche est remélangée (il sait quelles cartes elle contient, pas dans quel ordre) et les intentions ennemies tirées au hasard viennent de son propre aléa, pas de celui de la partie. Un test vérifie qu'il décide exactement la même chose quel que soit l'ordre caché de la pioche.
- **Hors combat** : il choisit son chemin en évaluant toute la suite jusqu'au boss avec une estimation des PV qu'il perdra (il évite une élite quand il a peu de PV). Il note les cartes selon son deck (doublons, taille du deck, manque de défense ou d'attaques de zone), se repose ou améliore une carte selon ses PV et la proximité du boss, retire en priorité les Fêlures puis les Étincelles chez le marchand, et a une règle pour chaque événement.

| | Ancien bot | Nouveau bot |
|---|---|---|
| Victoires (1 000 voyages) | **7,9 %** | **84,0 %** |
| Acte 2 atteint / acte 3 atteint | 771 / 208 | 970 / 915 |
| Boss battus : Reine / Arbre / Souverain | 85,7 % / 77,9 % / 54,9 % | 97,6 % / 98,6 % / 93,6 % |
| Graines de la CI (200 voyages) | ≈ 17 % (40 voyages) | 81,0 % |
| Durée de 200 voyages (un processus) | ≈ 10 min (extrapolé de 40 voyages en 117 s) | ≈ 25 s |

Un bot aussi fort ne joue pas comme un humain. Ses résultats disent **où le jeu est dur pour un joueur qui optimise**, pas quelle difficulté ressentira un débutant. L'écart entre l'ancien bot (qui joue à peu près « carte par carte ») et le nouveau montre surtout que **le jeu récompense fortement le calcul** : un joueur appliqué gagne souvent, un joueur distrait perd presque toujours.

## 1 bis. Courbe de difficulté : quatre niveaux de bot (30/11)

Un seul bot très fort ne dit pas ce que vivra une joueuse. Le bot a maintenant **quatre niveaux** (`src/bot/profiles.ts`) ; seule sa façon de combattre change, ses choix de chemin, de cartes, de feu de camp et de marchand restent les mêmes :

- **fort** : calcule toutes les suites de cartes du tour et anticipe le tour ennemi (le bot de la CI) ;
- **appliqué** : envisage des suites de deux cartes au plus, avec une attention limitée ;
- **intuitif** : joue carte par carte celle qui paraît la meilleure sur le moment, en regardant les intentions ennemies ;
- **distrait** : joue carte par carte sans regarder les intentions ennemies (il ne pare presque jamais).

Mêmes 300 voyages pour chaque niveau (`npm run niveaux`, graines `i × 104729`) :

| Niveau | Victoires | Acte 2 atteint | Acte 3 atteint | Étages moyens | Rencontres qui arrêtent le plus de voyages |
|---|---|---|---|---|---|
| fort | **81,3 %** | 96,7 % | 89,7 % | 42,7 | Souverain (acte 3) : 21 ; Chimère (élite acte 2) : 8 ; Reine Mirage (acte 1) : 7 |
| appliqué | **41,7 %** | 82,0 % | 65,0 % | 35,0 | Souverain : 39 ; Reine Mirage : 20 ; Chimère : 17 |
| intuitif | **5,3 %** | 41,7 % | 17,0 % | 19,9 | Reine Mirage (avec un ou deux Nomades) : 85 ; Sentinelle (élite acte 1) : 46 |
| distrait | **0,3 %** | 8,0 % | 2,3 % | 11,1 | Sentinelle : 73 ; Reine Mirage : 67 ; Scarabée + Nomade (combat normal acte 1) : 34 |

Ce que ça montre (constat, pas décision) :

- **La marche entre « intuitif » et « appliqué » est énorme** : passer de « une carte à la fois » à « deux cartes pensées ensemble » fait passer de 5 % à 42 % de victoires. Le jeu demande de planifier son tour ; une joueuse qui découvre le jeu sera probablement plus près de « intuitif » au début.
- **L'acte 1 est le mur pour les joueurs peu calculateurs** : la Sentinelle et la Reine Mirage arrêtent la plupart des voyages des deux niveaux faibles, avant même l'acte 2. Pour les joueurs forts, le mur est le Souverain (acte 3), ce qui est plus classique.
- Si Kevin vise « un débutant attentif gagne de temps en temps », les leviers sont dans les recommandations ci-dessous (Reine Mirage et Sentinelle en premier) ; c'est sa décision.

Un bot encore plus fort ne changerait pas ces mesures : avec un budget de recherche trois fois plus grand (3 000 positions par tour au lieu de 900), le niveau « fort » fait 84,5 % au lieu de 85,5 % sur 200 voyages. La limite est la note qu'il donne aux positions, pas la quantité de calcul.

## 2. Taux de victoire et difficulté par acte

| Acte | Type de combat | Combats | Défaites | PV perdus en moyenne (combats gagnés) |
|---|---|---|---|---|
| 1 | normal | 6 507 | 0,1 % | 2,3 |
| 1 | élite (Sentinelle) | 1 360 | 0,1 % | 11,6 |
| 1 | boss (Reine Mirage) | 994 | 2,4 % | 28,6 |
| 2 | normal | 5 975 | 0,4 % | 1,3 |
| 2 | élite (Chimère) | 550 | **3,8 %** | **22,9** |
| 2 | boss (Arbre-Prisme) | 928 | 1,4 % | 21,5 |
| 3 | normal | 5 560 | 0,2 % | 2,0 |
| 3 | élite (Hydre) | 732 | 0,8 % | 7,3 |
| 3 | boss (Souverain) | 897 | **6,4 %** | **36,5** |

Le bot entre dans chaque boss avec environ **90 % de ses PV** (feu de camp juste avant, et le repos de fin d'acte rend 75 % des PV manquants).

Où se terminent les voyages perdus (160 défaites sur 1 000) :

| Rencontre | Défaites | Taux de défaite |
|---|---|---|
| Acte 3 · Souverain d'Éclipse | 57 | 6,4 % |
| Acte 1 · Reine Mirage | 24 | 2,4 % |
| Acte 2 · Chimère de cristal | 21 | 3,8 % |
| Acte 2 · Jardinier + Spectre | 14 | 1,8 % |
| Acte 2 · Arbre-Prisme | 13 | 1,4 % |
| Toutes les autres rencontres | 31 | ≤ 0,9 % chacune |

Avec l'ancien bot, la Chimère causait à elle seule **288 des 921 défaites** (31 %). C'est la rencontre qui punit le plus un jeu approximatif.

## 3. Cartes surreprésentées dans les victoires

Pour éviter un piège (un voyage long accumule plus de cartes, donc les decks gagnants contiennent « de tout »), on compare les decks **au même moment** : à l'entrée du boss de l'acte 2 (928 voyages). « Écart » = taux de victoire finale des decks qui contiennent la carte, moins celui des decks qui ne l'ont pas (moyenne : 90,5 %). Seules les cartes présentes dans au moins 50 decks sont listées.

**Plus souvent dans les victoires**

| Carte | Decks qui l'ont | Victoire avec / sans | Écart |
|---|---|---|---|
| Cœur de chêne | 781 | 91,9 % / 83,0 % | **+8,9** |
| Lentille | 51 | 96,1 % / 90,2 % | +5,9 |
| Morsure du givre | 647 | 92,1 % / 86,8 % | +5,3 |
| Surcharge | 326 | 93,6 % / 88,9 % | +4,7 |
| Floraison sauvage | 349 | 93,4 % / 88,8 % | +4,6 |
| Courant | 140 | 94,3 % / 89,8 % | +4,5 |
| Spores | 288 | 93,4 % / 89,2 % | +4,2 |
| Kaléidoscope | 295 | 93,2 % / 89,3 % | +3,9 |

**Moins souvent dans les victoires**

| Carte | Decks qui l'ont | Victoire avec / sans | Écart |
|---|---|---|---|
| Pluie de cendres | 507 | 87,8 % / 93,8 % | **−6,0** |
| Colère du volcan | 520 | 88,7 % / 92,9 % | −4,2 |
| Fournaise | 54 | 87,0 % / 90,7 % | −3,7 |
| Arc-en-ciel | 191 | 88,0 % / 91,2 % | −3,2 |
| Étincelle (gardée) | 756 | 89,9 % / 93,0 % | −3,1 |
| Abysses | 153 | 88,2 % / 91,0 % | −2,8 |

Deux expériences complètent ce tableau. On a changé **une seule** note de carte du bot, puis rejoué les 1 000 voyages :

- quand le bot prend **Fournaise** volontiers (note 7 au lieu de 2), il passe de **84,0 % à 77,1 %** ;
- quand il prend **Croissance** volontiers (note 7 au lieu de 3,5), il passe à **80,4 %**.

Ces deux pouvoirs à 2 énergie rapportent trop lentement : les combats durent peu (environ 3 tours pour un combat normal, 5 à 6 pour une élite, 8 à 9 pour un boss, mesuré sur 150 voyages), donc l'énergie dépensée au premier tour coûte plus cher que ce que le pouvoir rend ensuite. Les cartes de Brûlure (Pluie de cendres, Détonation, Fournaise) sont aussi en retrait, pour la même raison : la Brûlure frappe plus tard. À l'inverse, ce qui gagne est **défensif ou fait gagner du tempo** : bouclier (Cœur de chêne), Givre, pioche et énergie (Surcharge, Courant, Kaléidoscope, Lentille).

Prudence : ce sont des corrélations, mesurées avec un bot qui a ses propres habitudes. Une carte « en retrait » peut être bonne entre les mains d'un humain qui construit son deck autour d'elle.

## 4. Talismans

Même méthode (entrée du boss de l'acte 2) :

| Talisman | Écart | Remarque |
|---|---|---|
| Couronne de prismes (+1 énergie) | **+11,4** | choisi dans 708 voyages sur 928 : seul talisman de rareté « boss » |
| Sceau solaire | +8,8 | |
| Coquillage chantant | +5,2 | |
| Sablier nacré | +4,7 | |
| Œil de verre | +4,5 | |
| Plume de phénix | −3,7 | une résurrection unique pèse peu quand on perd rarement |
| Carte du ciel | −1,8 | l'or en plus ne sert guère |
| Braise éternelle | −1,3 | |

## 5. Recommandations (à décider par Kevin)

Rien de ceci n'a été appliqué.

1. **Lisser la Chimère de cristal (élite de l'acte 2)**. Elle fait perdre 3 fois plus de PV que l'Hydre de l'acte 3 (22,9 contre 7,3) et tue 5 fois plus souvent (3,8 % contre 0,8 %) : la difficulté des élites monte puis redescend. Pistes : Morsure de quartz 20 → 16, ou Rugissement avec 1 Fragilité au lieu de 2, ou renforcer l'Hydre.
2. **Inverser l'ordre de difficulté des deux premiers boss**. La Reine Mirage (acte 1) tue plus souvent que l'Arbre-Prisme (acte 2) : 2,4 % contre 1,4 %. Un Arbre un peu plus robuste (ou une Reine un peu plus douce) donnerait une courbe qui monte.
3. **Revoir Fournaise et Croissance**. Ces pouvoirs à 2 énergie font baisser le taux de victoire du bot quand il les prend (−6,9 et −3,6 points). Pistes : coût 1, ou un effet immédiat en plus (par exemple 1 Brûlure à tous en jouant Fournaise).
4. **Donner du choix au talisman de boss**. La Couronne est le seul talisman de rareté « boss » et domine (+11 points). D'autres talismans de boss (avec une contrepartie) rendraient ce choix intéressant.
5. **Faire compter l'usure des PV entre les actes**. Le joueur entre dans chaque boss avec environ 90 % de ses PV. Si le jeu doit punir l'usure, le repos de fin d'acte (75 % des PV manquants) pourrait rendre moins.
6. **Rendre les combats normaux plus dangereux, surtout en fin de partie**. Pour un joueur appliqué, ils sont presque gratuits (≈ 2 PV perdus, moins de 0,5 % de défaites, à tous les actes). Le danger vient uniquement des élites et des boss.
7. **Tester avec des humains**. Les quatre niveaux du bot (section 1 bis) vont de 0,3 % à 81 % de victoires : la vraie difficulté pour un joueur se situe quelque part sur cette courbe. Quelques parties enregistrées (taux de victoire, acte atteint) diraient si le jeu est trop dur pour un nouveau venu ; un mode de difficulté pourrait couvrir les deux publics.

## 6. Garde-fous en CI

- `npm run bot` : 200 voyages sur les graines de la CI ; échoue au moindre plantage, voyage bloqué ou invariant violé, si le taux de victoire passe sous **70 %** (81 % mesuré, environ 10 points de marge pour les retouches d'équilibrage) ou si les 200 voyages prennent plus de 180 s (≈ 25 s mesurées).
- `tests/bot.test.ts` : 40 voyages doivent donner au moins 60 % de victoires (80 % mesurés).
- `tests/bot-niveaux.test.ts` : chaque niveau termine ses voyages sans blocage ni invariant violé, la profondeur de calcul est respectée, le niveau fort va plus loin que le distrait.
- `tests/bot-strategie.test.ts` : loyauté du bot (aucune lecture de la pioche cachée ou de l'aléa, état non modifié) et décisions de base (achever, parer un coup mortel, feu de camp, marchand, récompenses, éviter une élite avec peu de PV).

Si un changement d'équilibrage fait légitimement baisser le taux de victoire sous le seuil, il faut abaisser `BOT_MIN_WIN_RATE` dans `.github/workflows/ci.yml` et le seuil de `tests/bot.test.ts`, en le disant dans le commit.
