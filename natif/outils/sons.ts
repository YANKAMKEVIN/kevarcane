/**
 * Banque de sons des versions natives, rendue hors ligne depuis le synthé du jeu web (src/ui/audio.ts) :
 * mêmes oscillateurs, mêmes bruits, même musique générative (une gamme par acte).
 * Les applis natives jouent ces fichiers avec les lecteurs du système (SoundPool, AVAudioEngine) :
 * aucune synthèse en direct, donc aucun coût processeur pendant le combat.
 *
 *   npm run natif:sons      # régénère natif/composeApp/src/commonMain/composeResources/files/sons/*.wav (déterministe)
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { OfflineAudioContext } from "node-web-audio-api";
import { createRng, next } from "../../src/engine/rng";
import { audio } from "../../src/ui/audio";

const RATE = 44100;
const OUT = new URL("../composeApp/src/commonMain/composeResources/files/sons/", import.meta.url);

/** Les sons du jeu web (mêmes noms que `audio.play`). */
export const SFX = ["card", "hit", "bighit", "block", "fusion", "coin", "click", "heal", "burn", "death", "turn", "victory", "defeat", "chain"] as const;

/** Gammes de la musique d'ambiance, une par acte (identiques à `startMusic`). */
const SCALES: Record<number, number[]> = {
  1: [220, 261.6, 293.7, 329.6, 392, 440],
  2: [196, 233.1, 261.6, 293.7, 349.2, 392],
  3: [174.6, 207.7, 233.1, 261.6, 311.1, 349.2],
};
const MUSIC_STEP = 0.52;
/** Le motif se répète toutes les 24 notes : deux périodes bouclent sans couture. */
const MUSIC_STEPS = 48;
const MUSIC_GAIN = 0.18;
/** Des sinusoïdes graves : 22 kHz suffisent et divisent le poids par deux. */
const MUSIC_RATE = 22050;

interface Internals {
  ctx: unknown;
  master: unknown;
  noiseBufs: Map<number, unknown>;
  sfxVol: number;
}

function wav(samples: Float32Array, rate = RATE): Buffer {
  const buf = Buffer.alloc(44 + samples.length * 2);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + samples.length * 2, 4);
  buf.write("WAVEfmt ", 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(rate, 24);
  buf.writeUInt32LE(rate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((v, k) => buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + k * 2));
  return buf;
}

/** Retire le silence final (seuil -66 dB) pour des fichiers courts. */
function trim(s: Float32Array): Float32Array {
  let end = s.length;
  while (end > 1 && Math.abs(s[end - 1] ?? 0) < 0.0005) end--;
  return s.slice(0, Math.min(s.length, end + Math.round(RATE * 0.01)));
}

/** Hasard déterministe pendant `run` (le bruit blanc du synthé tire Math.random). */
async function seeded<T>(seed: string, run: () => Promise<T>): Promise<T> {
  const real = Math.random;
  const rng = createRng([...seed].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7));
  Math.random = () => next(rng);
  try {
    return await run();
  } finally {
    Math.random = real;
  }
}

async function sfx(name: (typeof SFX)[number]): Promise<void> {
  await seeded(name, async () => {
    const ctx = new OfflineAudioContext(1, Math.ceil(2 * RATE), RATE);
    const i = audio as unknown as Internals;
    const master = ctx.createGain();
    master.connect(ctx.destination);
    Object.assign(i, { ctx, master, noiseBufs: new Map(), sfxVol: 1 });
    audio.play(name);
    const out = await ctx.startRendering();
    writeFileSync(new URL(`${name}.wav`, OUT), wav(trim(out.getChannelData(0))));
  });
}

/** Musique d'un acte : les arpèges de `startMusic`, rejoués note pour note, la traîne repliée au début. */
async function music(act: number): Promise<void> {
  const sc = SCALES[act]!;
  const loopLen = Math.round(MUSIC_STEPS * MUSIC_STEP * MUSIC_RATE);
  const tail = Math.round(2.6 * MUSIC_RATE);
  const ctx = new OfflineAudioContext(1, loopLen + tail, MUSIC_RATE);
  const gain = ctx.createGain();
  gain.gain.value = MUSIC_GAIN;
  gain.connect(ctx.destination);
  for (let step = 0; step < MUSIC_STEPS; step++) {
    const t = step * MUSIC_STEP + 0.001;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.value = sc[(step * 3 + (step >> 2)) % sc.length]! * (step % 8 === 0 ? 0.5 : 1);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
    o.connect(g).connect(gain);
    o.start(t);
    o.stop(t + 2.5);
  }
  const out = (await ctx.startRendering()).getChannelData(0);
  const loop = out.slice(0, loopLen);
  for (let k = 0; k < tail && loopLen + k < out.length; k++) loop[k] = (loop[k] ?? 0) + (out[loopLen + k] ?? 0);
  writeFileSync(new URL(`musique_${act}.wav`, OUT), wav(loop, MUSIC_RATE));
}

async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  for (const s of SFX) await sfx(s);
  for (const act of [1, 2, 3]) await music(act);
  console.log("sons rendus dans composeApp/src/commonMain/composeResources/files/sons");
}

void main();
