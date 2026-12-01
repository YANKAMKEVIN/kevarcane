import type { RunState } from "../engine/types";
import { validate } from "./validate";

export { validate } from "./validate";

/**
 * Sauvegarde versionnée et robuste :
 *  - enveloppe { v, savedAt, sum, data } avec somme de contrôle FNV-1a ;
 *  - double emplacement (principal + secours) : une écriture corrompue ou
 *    interrompue retombe sur la copie précédente ;
 *  - migrations successives v1 → v2 → … ;
 *  - validation structurelle avant de rendre la main au jeu.
 */
export const SAVE_VERSION = 2;
export const KEY_MAIN = "kevarcane.save";
export const KEY_BACKUP = "kevarcane.save.bak";

export interface Settings {
  music: number;
  sfx: number;
  fastMode: boolean;
  reducedMotion: boolean;
}

export interface Profile {
  runs: number;
  wins: number;
  bestScore: number;
  bestAct: number;
  totalFusions: number;
  seenCards: string[];
  /**
   * Premier voyage guidé terminé (première carte jouée). Champ facultatif : absent, il vaut faux,
   * et le guidage ne vise de toute façon que le tout premier voyage (`runs <= 1`). Le format reste en
   * v2 (aucune migration nécessaire) et la version native lit toujours les mêmes sauvegardes.
   */
  tutorialDone?: boolean;
}

export interface SaveData {
  run: RunState | null;
  profile: Profile;
  settings: Settings;
}

export interface KV {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

export function defaultSave(): SaveData {
  return {
    run: null,
    profile: { runs: 0, wins: 0, bestScore: 0, bestAct: 1, totalFusions: 0, seenCards: [] },
    settings: { music: 0.5, sfx: 0.8, fastMode: false, reducedMotion: false },
  };
}

export function checksum(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

type Migration = (d: Record<string, unknown>) => Record<string, unknown>;

/** MIGRATIONS[n] transforme une donnée de version n en version n+1. */
export const MIGRATIONS: Record<number, Migration> = {
  // v1 : pas de réglages "reducedMotion" ni de flags.seenEvents dans le voyage.
  1: (d) => {
    const settings = { ...(d.settings as Record<string, unknown>), reducedMotion: false };
    const run = d.run as Record<string, unknown> | null;
    if (run) {
      const flags = (run.flags as Record<string, unknown> | undefined) ?? {};
      run.flags = { plumeUsed: false, seenEvents: [], ...flags };
    }
    return { ...d, settings, run };
  },
};

export function migrate(v: number, data: Record<string, unknown>): Record<string, unknown> {
  let cur = data;
  for (let ver = v; ver < SAVE_VERSION; ver++) {
    const m = MIGRATIONS[ver];
    if (!m) throw new Error(`Migration manquante v${ver}`);
    cur = m(cur);
  }
  return cur;
}

export function serialize(data: SaveData, now = Date.now()): string {
  const body = JSON.stringify(data);
  return JSON.stringify({ v: SAVE_VERSION, savedAt: now, sum: checksum(body), data: body });
}

export function deserialize(raw: string | null): SaveData | null {
  if (!raw) return null;
  try {
    const env = JSON.parse(raw) as { v?: unknown; sum?: unknown; data?: unknown } | null;
    if (!env || !Number.isInteger(env.v) || typeof env.v !== "number" || env.v < 1 || typeof env.data !== "string") return null;
    if (env.v > SAVE_VERSION) return null;
    if (env.sum !== checksum(env.data)) return null;
    const parsed = JSON.parse(env.data) as unknown;
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return null;
    const migrated = migrate(env.v, parsed as Record<string, unknown>);
    return validate(migrated) ? migrated : null;
  } catch {
    return null;
  }
}

export class SaveStore {
  constructor(private kv: KV) {}

  load(): { data: SaveData; source: "main" | "backup" | "new" } {
    const main = deserialize(this.safeGet(KEY_MAIN));
    if (main) return { data: main, source: "main" };
    const bak = deserialize(this.safeGet(KEY_BACKUP));
    if (bak) return { data: bak, source: "backup" };
    return { data: defaultSave(), source: "new" };
  }

  save(data: SaveData): boolean {
    try {
      const prev = this.kv.getItem(KEY_MAIN);
      if (prev && deserialize(prev)) this.kv.setItem(KEY_BACKUP, prev);
      this.kv.setItem(KEY_MAIN, serialize(data));
      return true;
    } catch {
      return false;
    }
  }

  wipeRun(data: SaveData): void {
    this.save({ ...data, run: null });
  }

  private safeGet(k: string): string | null {
    try {
      return this.kv.getItem(k);
    } catch {
      return null;
    }
  }
}

/**
 * Stockage du navigateur si utilisable (navigation privée, quota, cookies
 * bloqués : on retombe sur la mémoire, la partie reste jouable).
 */
export function pickStorage(get: () => KV | undefined | null): { kv: KV; persistent: boolean } {
  try {
    const ls = get();
    if (!ls) throw new Error("absent");
    const k = "__kev_test";
    ls.setItem(k, "1");
    ls.removeItem(k);
    return { kv: ls, persistent: true };
  } catch {
    return { kv: new MemoryKV(), persistent: false };
  }
}

export class MemoryKV implements KV {
  map = new Map<string, string>();
  getItem(k: string) {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, v);
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
}
