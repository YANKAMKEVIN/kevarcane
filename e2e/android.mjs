/**
 * Parcours complet de l'appli Android de Kevarcane sur un vrai Android (émulateur de la CI ou
 * téléphone branché en USB) : installation, démarrage, polices embarquées, pont natif, menus au
 * doigt, nouveau voyage, premier combat joué au doigt (carte touchée puis lancée, fin du tour),
 * bouton retour (règles, réglages, menu en plein voyage, titre), arrière-plan (voyage
 * enregistré), paysage, cadence d'images, reprise au titre, puis sortie de l'appli.
 *
 * Lancer : npm run mobile:test -- [chemin/vers/app.apk]
 * (APK de debug par défaut : il autorise l'inspection de la WebView par adb)
 */
import { spawn } from 'node:child_process';
import { createWriteStream, mkdirSync, readFileSync } from 'node:fs';
import { back, check, diag, finish, homeAndBack, inForeground, launch, measureFps, MIN_FPS, OUT, rotate, shot, sh, sleep, tapOn, until, VERSION } from './android-kit.mjs';

const APK = process.argv[2] || 'android/app/build/outputs/apk/debug/app-debug.apk';
const fenetre = () => !!document.querySelector('.overlay .modal');
const titre = () => !!document.querySelector('.title-screen') && !document.querySelector('.overlay .modal');
const enVoyage = () => !document.querySelector('.title-screen') && !document.querySelector('.overlay .modal');
const energie = (page) => page.evaluate(() => document.querySelector('[data-test=energy] span')?.textContent ?? '');

/** Bouton retour, puis attente de l'état attendu. */
async function retourVers(page, libelle, fn, arg = null) {
  await back();
  if (await until(page, libelle, fn, 8000, arg)) check(true, libelle);
  else await diag(libelle);
}

/** Attend la fin des animations du combat (le jeu ignore les touchers pendant ce temps). */
const calme = (page) => until(page, 'combat au calme', () => !window.__kev.busy && document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity), 20000);

// Journal d'Android en continu dans un fichier : il reste lisible même si l'émulateur s'arrête net.
mkdirSync(OUT, { recursive: true });
const journal = createWriteStream(`${OUT}/logcat-continu.txt`);
const logcat = spawn('adb', ['logcat', '-v', 'time'], { stdio: ['ignore', 'pipe', 'ignore'] });
logcat.stdout.pipe(journal);
const finJournal = () => {
  logcat.kill();
  const lignes = readFileSync(`${OUT}/logcat-continu.txt`, 'utf8').split('\n');
  const utiles = lignes.filter((l) => /chromium|WebView|renderer|lowmem|lmkd|kill|crash|SIGSEGV|OOM|ActivityManager|Capacitor|AndroidRuntime|DEBUG|libc/i.test(l));
  console.log(`      journal continu (${lignes.length} lignes), dernières lignes utiles :\n${utiles.slice(-60).map((l) => '      | ' + l.trim()).join('\n')}`);
};

let error = null;
try {
  const t0 = Date.now();
  const page = await launch(APK);
  await until(page, 'le jeu démarre', () => !!window.__kev && !!document.querySelector('[data-test=new-run]'), 60000);
  check(true, `appli ouverte et écran titre affiché en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  // Charge les polices depuis les fichiers de l'appli (elles ne sont lues qu'à leur premier usage).
  const POLICES = ['Cinzel Decorative', 'Cormorant Garamond', 'Nunito Sans'];
  await page.evaluate(() => Promise.all(['700 20px "Cinzel Decorative"', '500 20px "Cormorant Garamond"', '800 20px "Nunito Sans"'].map((f) => document.fonts.load(f))).then(() => document.fonts.ready)).catch(() => {});
  check(await page.evaluate((noms) => noms.every((n) => [...document.fonts].some((f) => f.family.replace(/"/g, '') === n && f.status === 'loaded')), POLICES), 'polices embarquées chargées (hors ligne)');
  check(await page.evaluate(() => window.Capacitor?.isNativePlatform() && document.documentElement.classList.contains('natif')), 'pont natif Capacitor actif');
  check((await sh('logcat -d -s Capacitor/Console:*')).includes(`KEVARCANE natif prêt v${VERSION}`), `plugin App branché (journal : « natif prêt v${VERSION} »)`);
  check(await page.evaluate(() => !navigator.serviceWorker?.controller), "pas de service worker dans l'appli (fichiers déjà embarqués)");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'portrait : aucun débordement horizontal');
  await shot('1-titre');

  // Règles et réglages au doigt ; le retour les referme sans quitter l'appli.
  for (const bouton of ['Comment jouer', 'Réglages']) {
    await tapOn(page, `text=${bouton}`);
    await until(page, `${bouton} au toucher`, fenetre, 8000);
    await retourVers(page, `retour sur « ${bouton} » : la fenêtre se ferme (on reste au titre)`, titre);
  }

  // Nouveau voyage : carte, puis premier combat.
  await tapOn(page, '[data-test=new-run]');
  await until(page, 'carte du voyage', () => !!document.querySelector('.map-node.reach'), 15000);
  await shot('2-carte');
  await retourVers(page, 'retour sur la carte : menu du voyage', () => !!document.querySelector('.overlay .modal .menu'));
  await retourVers(page, 'retour sur le menu : il se referme', enVoyage);
  await tapOn(page, '.map-node.reach');
  if (!(await until(page, 'premier combat', () => document.querySelectorAll('.card.in-hand').length === 5, 20000))) throw new Error("le combat n'a pas commencé");
  await calme(page);

  // Une carte touchée deux fois (sélection puis lancement), ou une cible touchée. On regarde
  // après chaque toucher où en est la carte (l'émulateur lent peut avaler un toucher).
  const avant = await energie(page);
  for (let essai = 0; essai < 5 && (await energie(page)) === avant; essai++) {
    const etat = await page.evaluate(() => ({ choisie: !!document.querySelector('.card.in-hand.selected'), cible: !!document.querySelector('.choose-target') && document.querySelectorAll('.enemy:not(.dead)').length > 1 }));
    if (!etat.choisie) await tapOn(page, '.card.in-hand:not(.off)');
    else if (etat.cible) await tapOn(page, '.enemy:not(.dead) .enemy-sprite');
    else await tapOn(page, '.card.in-hand.selected');
    await sleep(600);
    await calme(page);
  }
  const joue = await until(page, 'carte jouée au doigt', (e) => document.querySelector('[data-test=energy] span')?.textContent !== e, 6000, avant);
  if (!check(joue, `carte jouée au doigt (énergie ${avant} → ${await energie(page)})`)) await diag('carte au doigt');
  await calme(page);
  await shot('3-combat');
  await tapOn(page, '[data-test=end-turn]');
  const tour = await until(page, 'tour suivant', () => !window.__kev.busy && document.querySelectorAll('.card.in-hand').length === 5 && /^[34]$/.test(document.querySelector('[data-test=energy] span')?.textContent ?? ''), 30000);
  check(tour, 'fin du tour au doigt : les ennemis jouent, nouvelle main de 5 cartes');

  const fps = await measureFps(page);
  check(fps >= MIN_FPS, `cadence en combat : ${fps.toFixed(0)} images/s (minimum ${MIN_FPS} sur l'émulateur sans carte graphique)`);

  // Bouton retour en combat : menu (l'appli ne se ferme pas) ; une deuxième fois : il se referme.
  await calme(page);
  await retourVers(page, "retour en combat : menu du voyage (l'appli ne se ferme pas)", () => !!document.querySelector('.overlay .modal .menu'));
  await shot('4-menu');
  await retourVers(page, 'retour sur le menu : le combat reprend', enVoyage);

  // Arrière-plan (bouton accueil) : voyage enregistré, toujours là au retour.
  await page.evaluate(() => localStorage.removeItem('kevarcane.save'));
  await homeAndBack();
  await sleep(1500);
  const sauve = await page.evaluate(() => (localStorage.getItem('kevarcane.save') || '').length > 20);
  if (!check(sauve && (await page.evaluate(() => !!document.querySelector('.combat-screen'))), `après un passage en arrière-plan : voyage enregistré (${sauve}), combat toujours ouvert`)) await diag('après accueil');

  // Paysage (téléphone tenu à l'horizontale) : la scène entière, réduite à la hauteur.
  await rotate(page, 1);
  const land = await page.evaluate(() => {
    const s = document.getElementById('stage').getBoundingClientRect();
    return { w: innerWidth, h: innerHeight, landscape: innerWidth > innerHeight, overflow: document.documentElement.scrollWidth > innerWidth + 1, scene: s.left >= -1 && s.right <= innerWidth + 1 && s.top >= -1 && s.bottom <= innerHeight + 1 };
  });
  check(land.landscape && !land.overflow && land.scene, `paysage : scène entière à l'écran (${JSON.stringify(land)})`);
  await shot('5-paysage');
  await rotate(page, 0);

  // Menu au retour, « Écran titre » au doigt, « Continuer le voyage » proposé, puis sortie.
  // Juste après le retour en portrait, le premier toucher peut tomber à côté (écran qui se
  // réajuste) : on vérifie où il a mené et on recommence au besoin.
  await sleep(1500);
  let auTitre = false;
  for (let essai = 1; essai <= 3 && !auTitre; essai++) {
    await calme(page);
    if (!(await page.evaluate(() => !!document.querySelector('.overlay .modal .menu')))) {
      await back();
      await page.waitForFunction(() => !!document.querySelector('.overlay .modal .menu'), null, { timeout: 8000 }).catch(() => {});
    }
    await tapOn(page, 'text=Écran titre');
    auTitre = await page.waitForFunction(titre, null, { timeout: 6000 }).then(() => true, () => false);
    if (!auTitre) console.log(`      essai ${essai} : ${JSON.stringify(await page.evaluate(() => ({ titre: !!document.querySelector('.title-screen'), fenetre: !!document.querySelector('.overlay .modal'), combat: !!document.querySelector('.combat-screen'), w: innerWidth, h: innerHeight })))}`);
  }
  check(auTitre, "« Écran titre » au doigt depuis le menu du voyage");
  check(await page.evaluate(() => !!document.querySelector('[data-test=continue]')), 'voyage gardé : « Continuer le voyage » proposé au titre');
  await sleep(800);
  await back();
  await sleep(2500);
  if (!check(!(await inForeground()), "retour depuis le titre : l'appli se ferme")) await diag('retour au titre');
  logcat.kill();
} catch (e) {
  error = e;
  finJournal();
}
await finish(error);
