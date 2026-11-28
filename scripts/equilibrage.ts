// Balayage d'équilibrage : le bot joue des voyages sur une plage de graines et
// agrège taux de victoire, rencontres (PV perdus, taux de défaite), cartes et
// talismans liés aux victoires. Ne modifie rien au jeu.
// Usage : npx tsx scripts/equilibrage.ts [N=200] [processus=2] [--out fichier.json]
// Graines : i × SEED_STEP (104729 par défaut, distinctes de celles de la CI).
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { playFullRun } from "../src/bot/bot";
import { newRun } from "../src/engine/run";
import type { RunState } from "../src/engine/types";

interface Fight {
  key: string;
  act: number;
  kind: string;
  hpLost: number;
  lost: boolean;
}

export interface RunRecord {
  seed: number;
  result: string;
  act: number;
  fights: Fight[];
  /** Deck et talismans à l'entrée de chaque boss (indice = acte − 1). */
  atBoss: { deck: string[]; relics: string[]; hp: number; maxHp: number }[];
  deck: string[];
  relics: string[];
}

export function recordRun(seed: number): RunRecord {
  const run = newRun(seed);
  const fights: Fight[] = [];
  const atBoss: RunRecord["atBoss"] = [];
  let cur: { f: Fight; hp: number } | null = null;
  const r = playFullRun(run, 20000, (s: RunState) => {
    if (s.combat && !cur) {
      const c = s.combat;
      cur = { f: { key: `acte ${s.act} · ${c.kind} · ${c.enemies.map((e) => e.id).join("+")}`, act: s.act, kind: c.kind, hpLost: 0, lost: false }, hp: s.hp };
      if (c.kind === "boss") atBoss.push({ deck: s.deck.map((x) => x.id + (x.up ? "+" : "")), relics: [...s.relics], hp: s.hp, maxHp: s.maxHp });
    } else if (!s.combat && cur) {
      cur.f.lost = s.screen === "defaite";
      cur.f.hpLost = cur.f.lost ? cur.hp : cur.hp - s.hp;
      fights.push(cur.f);
      cur = null;
    }
  });
  return { seed, result: r.result, act: r.act, fights, atBoss, deck: run.deck.map((c) => c.id + (c.up ? "+" : "")), relics: [...run.relics] };
}

const pct = (n: number, d: number) => (d ? Math.round((1000 * n) / d) / 10 : 0);
const avg = (xs: number[]) => (xs.length ? Math.round((10 * xs.reduce((a, b) => a + b, 0)) / xs.length) / 10 : 0);

/** Écart de taux de victoire finale selon la présence d'un élément à l'entrée d'un boss. */
function lift(recs: RunRecord[], bossIdx: number, key: "deck" | "relics") {
  const pool = recs.filter((r) => r.atBoss[bossIdx]);
  const ids = new Set(pool.flatMap((r) => r.atBoss[bossIdx]![key].map((x) => x.replace(/\+$/, ""))));
  const out = [];
  for (const id of ids) {
    const has = pool.filter((r) => r.atBoss[bossIdx]![key].some((x) => x.replace(/\+$/, "") === id));
    const not = pool.filter((r) => !has.includes(r));
    const w1 = has.filter((r) => r.result === "victoire").length;
    const w0 = not.filter((r) => r.result === "victoire").length;
    out.push({ id, avec: has.length, tauxAvec: pct(w1, has.length), sans: not.length, tauxSans: pct(w0, not.length), ecart: Math.round(10 * (pct(w1, has.length) - pct(w0, not.length))) / 10 });
  }
  return out.sort((a, b) => b.ecart - a.ecart);
}

export function analyse(recs: RunRecord[]) {
  const N = recs.length;
  const wins = recs.filter((r) => r.result === "victoire").length;
  const fights = recs.flatMap((r) => r.fights);
  const enc = new Map<string, Fight[]>();
  for (const f of fights) enc.set(f.key, [...(enc.get(f.key) ?? []), f]);
  const rencontres = [...enc.entries()]
    .map(([key, fs]) => ({ rencontre: key, combats: fs.length, defaites: fs.filter((f) => f.lost).length, tauxDefaite: pct(fs.filter((f) => f.lost).length, fs.length), pvPerdus: avg(fs.filter((f) => !f.lost).map((f) => f.hpLost)) }))
    .sort((a, b) => b.defaites - a.defaites);
  const parType = ["normal", "elite", "boss"].flatMap((kind) =>
    [1, 2, 3].map((act) => {
      const fs = fights.filter((f) => f.kind === kind && f.act === act);
      return { acte: act, type: kind, combats: fs.length, tauxDefaite: pct(fs.filter((f) => f.lost).length, fs.length), pvPerdus: avg(fs.filter((f) => !f.lost).map((f) => f.hpLost)) };
    }),
  );
  const boss = [1, 2, 3].map((act) => {
    const fs = fights.filter((f) => f.kind === "boss" && f.act === act);
    const won = fs.filter((f) => !f.lost);
    const pv = recs.filter((r) => r.atBoss[act - 1]).map((r) => (100 * r.atBoss[act - 1]!.hp) / r.atBoss[act - 1]!.maxHp);
    return { acte: act, affrontes: fs.length, battus: won.length, taux: pct(won.length, fs.length), pvEntreeMoyens: Math.round(avg(pv)), pvPerdusSiVictoire: avg(won.map((f) => f.hpLost)) };
  });
  return {
    N,
    victoires: wins,
    tauxVictoire: pct(wins, N),
    acteAtteint: [1, 2, 3].map((a) => recs.filter((r) => r.act >= a).length),
    boss,
    parType,
    rencontres,
    tailleDeckFinale: avg(recs.map((r) => r.deck.length)),
    // à l'entrée du boss de l'acte 2 : comparaison à étape égale (pas de biais de survie)
    cartesBoss2: lift(recs, 1, "deck"),
    talismansBoss2: lift(recs, 1, "relics"),
  };
}

process.stdout.on("error", () => process.exit(0));
const args = process.argv.slice(2);
if (args[0] === "--worker") {
  const [from, to, step] = args.slice(1).map(Number) as [number, number, number];
  const out: RunRecord[] = [];
  for (let i = from; i <= to; i++) out.push(recordRun(i * step));
  process.stdout.write(JSON.stringify(out));
} else {
  const nums = args.filter((a) => /^\d+$/.test(a)).map(Number);
  const N = nums[0] ?? 200;
  const W = Math.max(1, Math.min(nums[1] ?? 2, cpus().length));
  const outIdx = args.indexOf("--out");
  const STEP = Number(process.env.SEED_STEP ?? 104729);
  const t0 = Date.now();
  const per = Math.ceil(N / W);
  // un processus par tranche de graines
  const parts = await Promise.all(
    Array.from({ length: W }, (_, w) => {
      const from = w * per + 1;
      const to = Math.min(N, (w + 1) * per);
      return new Promise<RunRecord[]>((res, rej) => {
        if (from > to) return res([]);
        const p = spawn(process.execPath, [...process.execArgv, process.argv[1]!, "--worker", String(from), String(to), String(STEP)], { stdio: ["ignore", "pipe", "inherit"] });
        let buf = "";
        p.stdout.setEncoding("utf8");
        p.stdout.on("data", (d) => (buf += d));
        p.on("close", (code) => (code === 0 ? res(JSON.parse(buf) as RunRecord[]) : rej(new Error(`processus ${w} : code ${code}`))));
      });
    }),
  );
  const recs = parts.flat();
  const report = { graines: `i × ${STEP}, i = 1..${N}`, secondes: (Date.now() - t0) / 1000, ...analyse(recs) };
  if (outIdx >= 0) writeFileSync(args[outIdx + 1]!, JSON.stringify({ report, recs }));
  console.log(`${report.N} voyages en ${report.secondes} s : ${report.tauxVictoire} % de victoires ; actes atteints ${report.acteAtteint.join(" / ")}`);
  for (const b of report.boss) console.log(`  boss acte ${b.acte} : ${b.battus}/${b.affrontes} (${b.taux} %), PV d'entrée ${b.pvEntreeMoyens} %`);
  console.log("  rencontres les plus meurtrières :", report.rencontres.slice(0, 5).map((r) => `${r.rencontre} ${r.defaites}/${r.combats}`).join(" ; "));
}
