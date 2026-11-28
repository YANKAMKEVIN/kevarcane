import { describe, expect, it } from "vitest";
import { botChoose } from "../src/bot/bot";
import { createRng, int, next } from "../src/engine/rng";
import { dispatch, isOver, legalActions, newRun } from "../src/engine/run";
import type { RunState } from "../src/engine/types";
import { KEY_BACKUP, KEY_MAIN, MemoryKV, SAVE_VERSION, SaveStore, checksum, defaultSave, deserialize, pickStorage, serialize, validate, type KV, type SaveData } from "../src/save/save";

const wrap = (data: unknown, v = SAVE_VERSION) => {
  const body = JSON.stringify(data);
  return JSON.stringify({ v, savedAt: 0, sum: checksum(body), data: body });
};

function withRun(mut: (r: Record<string, unknown>) => void): string {
  const run = newRun(9) as unknown as Record<string, unknown>;
  mut(run);
  return wrap({ ...defaultSave(), run });
}

describe("sauvegarde en cours de voyage", () => {
  it("à chaque étape d'un voyage complet, l'aller-retour est exact et la suite identique", () => {
    const run = newRun(4242);
    const screens = new Set<string>();
    let steps = 0;
    while (!isOver(run) && steps++ < 4000) {
      screens.add(run.screen);
      const back = deserialize(serialize({ ...defaultSave(), run }));
      expect(back, `étape ${steps} (${run.screen})`).not.toBeNull();
      expect(back!.run).toEqual(run);
      const a = botChoose(run);
      const copy = back!.run!;
      dispatch(run, a);
      dispatch(copy, a);
      expect(copy).toEqual(run);
    }
    for (const s of ["map", "combat", "reward"]) expect(screens).toContain(s);
  }, 120_000);

  it("une sauvegarde v1 en plein combat se migre et se joue", () => {
    const run = newRun(31) as unknown as RunState;
    dispatch(run, { t: "node", id: run.map.nodes.find((n) => n.row === 0)!.id });
    const raw = JSON.parse(JSON.stringify(run)) as Record<string, unknown>;
    delete raw.flags;
    const v1 = { run: raw, profile: defaultSave().profile, settings: { music: 0.1, sfx: 0.2, fastMode: false } };
    const out = deserialize(wrap(v1, 1))!;
    expect(out).not.toBeNull();
    expect(out.run!.flags).toEqual({ plumeUsed: false, seenEvents: [] });
    expect(() => dispatch(out.run!, { t: "endTurn" })).not.toThrow();
  });
});

describe("sauvegarde : données invalides refusées", () => {
  const cases: [string, string][] = [
    ["carte inconnue dans le deck", withRun((r) => ((r.deck as { id: string }[])[0]!.id = "carte_disparue"))],
    ["talisman inconnu", withRun((r) => (r.relics = ["lanterne", "inconnu"]))],
    ["écran inconnu", withRun((r) => (r.screen = "menu_secret"))],
    ["combat annoncé mais absent", withRun((r) => (r.screen = "combat"))],
    ["marchand sans boutique", withRun((r) => (r.screen = "shop"))],
    ["événement inconnu", withRun((r) => ((r.screen = "evenement"), (r.event = { id: "nope", resolved: null })))],
    ["acte 4", withRun((r) => (r.act = 4))],
    ["PV non numériques", withRun((r) => (r.hp = "75"))],
    ["carte vide", withRun((r) => (r.map = { nodes: [], rows: 15, cols: 7 }))],
    ["état du hasard abîmé", withRun((r) => (r.rng = { s: "x" }))],
    ["version 0", wrap(defaultSave(), 0)],
    ["version négative", wrap(defaultSave(), -3)],
    ["version décimale", wrap(defaultSave(), 1.5)],
    ["enveloppe null", "null"],
    ["enveloppe tableau", "[1,2]"],
    ["données tableau", wrap([1, 2])],
    ["sans somme", JSON.stringify({ v: SAVE_VERSION, data: JSON.stringify(defaultSave()) })],
    ["données non textuelles", JSON.stringify({ v: SAVE_VERSION, sum: "0", data: { a: 1 } })],
    ["réglages abîmés", wrap({ ...defaultSave(), settings: { music: "fort" } })],
  ];
  for (const [name, raw] of cases) it(name, () => expect(deserialize(raw)).toBeNull());

  it("une sauvegarde valide passe", () => {
    expect(deserialize(withRun(() => undefined))).not.toBeNull();
  });
});

describe("sauvegarde : fuzz", () => {
  it("octets altérés : jamais d'exception, la somme de contrôle rejette", () => {
    const raw = serialize({ ...defaultSave(), run: newRun(5) });
    const rng = createRng(1);
    for (let i = 0; i < 300; i++) {
      const pos = int(rng, 0, raw.length - 1);
      const ch = String.fromCharCode(int(rng, 32, 126));
      const bad = raw.slice(0, pos) + ch + raw.slice(pos + 1);
      expect(() => deserialize(bad)).not.toThrow();
      const out = deserialize(bad);
      if (out) expect(validate(out)).toBe(true);
    }
  });

  it("champs mutés avec une somme recalculée : jamais d'exception, et ce qui est accepté reste jouable", () => {
    const base = { ...defaultSave(), run: newRun(6) } as unknown as Record<string, unknown>;
    dispatch((base as unknown as SaveData).run!, { t: "node", id: (base as unknown as SaveData).run!.map.nodes.find((n) => n.row === 0)!.id });
    const rng = createRng(2);
    const junk = [null, -1, 0, 1e9, "x", [], {}, true];
    let accepted = 0;
    for (let i = 0; i < 400; i++) {
      const d = JSON.parse(JSON.stringify(base)) as Record<string, unknown>;
      // descend au hasard dans l'arbre et remplace une valeur
      let node: Record<string, unknown> = d;
      for (let depth = 0; depth < 4; depth++) {
        const keys = Object.keys(node);
        if (!keys.length) break;
        const k = keys[int(rng, 0, keys.length - 1)]!;
        const v = node[k];
        if (depth < 3 && v && typeof v === "object" && next(rng) < 0.7) node = v as Record<string, unknown>;
        else {
          node[k] = junk[int(rng, 0, junk.length - 1)];
          break;
        }
      }
      let out: SaveData | null = null;
      expect(() => (out = deserialize(wrap(d)))).not.toThrow();
      if (out && (out as SaveData).run) {
        accepted++;
        const r = (out as SaveData).run!;
        expect(() => legalActions(r)).not.toThrow();
        // la partie continue : quelques actions du bot sans plantage
        expect(() => {
          for (let k = 0; k < 30 && !isOver(r); k++) dispatch(r, botChoose(r));
        }).not.toThrow();
      }
    }
    expect(accepted).toBeGreaterThan(0);
  });
});

describe("stockage", () => {
  it("pickStorage : stockage absent, qui lève, ou plein → mémoire", () => {
    expect(pickStorage(() => null).persistent).toBe(false);
    expect(pickStorage(() => { throw new Error("SecurityError"); }).persistent).toBe(false);
    const full: KV = { getItem: () => null, setItem: () => { throw new Error("QuotaExceeded"); }, removeItem: () => undefined };
    const r = pickStorage(() => full);
    expect(r.persistent).toBe(false);
    expect(r.kv).toBeInstanceOf(MemoryKV);
    const ok = new MemoryKV();
    expect(pickStorage(() => ok)).toEqual({ kv: ok, persistent: true });
  });
  it("une écriture qui échoue laisse la sauvegarde précédente intacte", () => {
    const kv = new MemoryKV();
    const store = new SaveStore(kv);
    const a = defaultSave();
    a.profile.runs = 3;
    store.save(a);
    const failing: KV = { getItem: (k) => kv.getItem(k), setItem: (k, v) => { if (k === KEY_MAIN) throw new Error("quota"); kv.setItem(k, v); }, removeItem: (k) => kv.removeItem(k) };
    const b = defaultSave();
    b.profile.runs = 4;
    expect(new SaveStore(failing).save(b)).toBe(false);
    expect(new SaveStore(kv).load().data.profile.runs).toBe(3);
  });
  it("la copie de secours n'est jamais écrasée par une principale corrompue", () => {
    const kv = new MemoryKV();
    const store = new SaveStore(kv);
    const a = defaultSave();
    a.profile.runs = 1;
    store.save(a);
    store.save(a);
    const good = kv.getItem(KEY_BACKUP);
    kv.setItem(KEY_MAIN, "abîmé");
    const b = defaultSave();
    b.profile.runs = 2;
    store.save(b);
    expect(kv.getItem(KEY_BACKUP)).toBe(good);
    expect(store.load().data.profile.runs).toBe(2);
  });
  it("wipeRun efface le voyage mais garde le profil", () => {
    const kv = new MemoryKV();
    const store = new SaveStore(kv);
    const d = { ...defaultSave(), run: newRun(1) };
    d.profile.wins = 2;
    store.wipeRun(d);
    const back = store.load().data;
    expect(back.run).toBeNull();
    expect(back.profile.wins).toBe(2);
  });
});
