import { describe, expect, it } from "vitest";
import { dispatch, newRun } from "../src/engine/run";
import { KEY_BACKUP, KEY_MAIN, MemoryKV, SAVE_VERSION, SaveStore, checksum, defaultSave, deserialize, migrate, serialize } from "../src/save/save";

describe("sauvegarde", () => {
  it("aller-retour complet en plein combat, rejouable à l'identique", () => {
    const run = newRun(77);
    dispatch(run, { t: "node", id: run.map.nodes.find((n) => n.row === 0)!.id });
    const data = { ...defaultSave(), run };
    const back = deserialize(serialize(data))!;
    expect(back.run).toEqual(run);
    // la suite est identique (rng sérialisé)
    dispatch(run, { t: "endTurn" });
    dispatch(back.run!, { t: "endTurn" });
    expect(back.run).toEqual(run);
  });
  it("détecte la corruption (somme de contrôle)", () => {
    const raw = serialize(defaultSave());
    const env = JSON.parse(raw);
    env.data = env.data.replace('"runs":0', '"runs":9');
    expect(deserialize(JSON.stringify(env))).toBeNull();
    expect(deserialize("{pas du json")).toBeNull();
    expect(deserialize(null)).toBeNull();
  });
  it("refuse une version future", () => {
    const body = JSON.stringify(defaultSave());
    expect(deserialize(JSON.stringify({ v: SAVE_VERSION + 1, sum: checksum(body), data: body }))).toBeNull();
  });
  it("migre une sauvegarde v1", () => {
    const run = newRun(3) as unknown as Record<string, unknown>;
    delete run.flags;
    const v1 = { run, profile: defaultSave().profile, settings: { music: 0.2, sfx: 0.3, fastMode: true } };
    const body = JSON.stringify(v1);
    const out = deserialize(JSON.stringify({ v: 1, sum: checksum(body), data: body }))!;
    expect(out).not.toBeNull();
    expect(out.settings.reducedMotion).toBe(false);
    expect(out.settings.music).toBe(0.2);
    expect(out.run!.flags).toEqual({ plumeUsed: false, seenEvents: [] });
    expect(() => migrate(0, {})).toThrow();
  });
  it("retombe sur la copie de secours si la principale est abîmée", () => {
    const kv = new MemoryKV();
    const store = new SaveStore(kv);
    const a = defaultSave();
    a.profile.runs = 1;
    store.save(a);
    const b = defaultSave();
    b.profile.runs = 2;
    store.save(b);
    expect(kv.getItem(KEY_BACKUP)).not.toBeNull();
    kv.setItem(KEY_MAIN, kv.getItem(KEY_MAIN)!.slice(0, 40));
    const loaded = store.load();
    expect(loaded.source).toBe("backup");
    expect(loaded.data.profile.runs).toBe(1);
  });
  it("profil neuf si rien n'est lisible, et survit à un stockage qui lève", () => {
    const broken = { getItem: () => { throw new Error("x"); }, setItem: () => { throw new Error("quota"); }, removeItem: () => undefined };
    const store = new SaveStore(broken);
    expect(store.load().source).toBe("new");
    expect(store.save(defaultSave())).toBe(false);
  });
  it("rejette une structure invalide même avec une bonne somme", () => {
    const body = JSON.stringify({ run: { seed: "x" }, profile: defaultSave().profile, settings: {} });
    expect(deserialize(JSON.stringify({ v: SAVE_VERSION, sum: checksum(body), data: body }))).toBeNull();
  });
  it("garde le drapeau du premier voyage guidé, facultatif et booléen (format inchangé)", () => {
    const d = defaultSave();
    expect(d.profile.tutorialDone).toBeUndefined();
    d.profile.tutorialDone = true;
    expect(deserialize(serialize(d))!.profile.tutorialDone).toBe(true);
    const bad = JSON.stringify({ ...d, profile: { ...d.profile, tutorialDone: "oui" } });
    expect(deserialize(JSON.stringify({ v: SAVE_VERSION, sum: checksum(bad), data: bad }))).toBeNull();
    expect(SAVE_VERSION).toBe(2);
  });
});
