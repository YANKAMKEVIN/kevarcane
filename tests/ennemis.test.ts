import { describe, expect, it } from "vitest";
import { ENCOUNTERS, ENEMIES } from "../src/data/enemies";
import { chooseMove, endTurn, intentDamage, liveEnemies, MAX_ENEMIES } from "../src/engine/combat";
import type { EnemyDef, EnemyMove, RunState } from "../src/engine/types";
import { hand, setup } from "./helpers";

/**
 * Chaque coup de chaque ennemi est forcé puis exécuté : on vérifie ses
 * effets sur le joueur et sur l'ennemi à partir des données.
 */

function solo(d: EnemyDef): RunState {
  const run = setup({ enemies: [d.id], seed: 7 });
  const c = run.combat!;
  c.player.hp = c.player.maxHp = 999;
  c.player.block = 0;
  hand(run, []);
  return run;
}

function simulateMove(m: EnemyMove) {
  let str = 0;
  let fragile = 0;
  let dmg = 0;
  const out = { dmg: 0, block: 0, str: 0, heal: 0, burn: 0, frost: 0, fragile: 0, thorns: 0, cards: 0, summons: 0, blockAll: 0 };
  for (const fx of m.effects) {
    switch (fx.k) {
      case "atk": {
        const per = Math.floor((fx.n + str) * (fragile > 0 ? 1.5 : 1));
        dmg += per * (fx.hits ?? 1);
        break;
      }
      case "block": out.block += fx.n; break;
      case "blockAll": out.blockAll += fx.n; break;
      case "str": str += fx.n; out.str += fx.n; break;
      case "heal": out.heal += fx.n; break;
      case "burn": out.burn += fx.n; break;
      case "frost": out.frost += fx.n; break;
      case "fragile": fragile += fx.n; out.fragile += fx.n; break;
      case "thorns": out.thorns += fx.n; break;
      case "addCard": out.cards += fx.n; break;
      case "summon": out.summons += 1; break;
    }
  }
  out.dmg = dmg;
  return out;
}

describe("ennemis : chaque coup", () => {
  for (const d of ENEMIES) {
    for (const m of d.moves) {
      it(`${d.name} — ${m.name}`, () => {
        const run = solo(d);
        const c = run.combat!;
        const e = c.enemies[0]!;
        e.moveId = m.id;
        e.hp = Math.floor(e.maxHp * 0.6); // marge pour le soin, au-dessus de la phase 2
        const hp0 = e.hp;
        const x = simulateMove(m);
        const php = c.player.hp;
        const ev = endTurn(run);
        expect(ev.some((v) => v.e === "enemyMove" && v.moveId === m.id)).toBe(true);
        // la Brûlure infligée brûle une première fois au début du tour du joueur
        expect(php - c.player.hp, "dégâts infligés").toBe(x.dmg + x.burn);
        expect(e.st.strength, "force").toBe(x.str);
        expect(e.st.thorns, "épines").toBe(x.thorns);
        expect(e.hp, "soin").toBe(Math.min(e.maxHp, hp0 + x.heal));
        // le bouclier ennemi tient jusqu'au début de son prochain tour
        expect(e.block, "bouclier").toBe(x.block + x.blockAll);
        // les malus infligés ce tour restent actifs au tour du joueur
        expect(c.player.st.burn, "brûlure").toBe(Math.max(0, x.burn - 1));
        expect(c.player.st.frost, "givre").toBe(x.frost);
        expect(c.player.st.fragile, "fragilité").toBe(x.fragile);
        const added = [...c.draw, ...c.hand, ...c.discard].filter((k) => k.id === "felure").length;
        expect(added, "cartes ajoutées").toBe(x.cards);
        expect(liveEnemies(c).length, "invocations").toBe(1 + x.summons);
      });
    }
  }
});

describe("ennemis : IA", () => {
  for (const d of ENEMIES) {
    it(`${d.name} : PV dans la fourchette, coups valides sur 12 tours`, () => {
      const run = solo(d);
      const c = run.combat!;
      const e = c.enemies[0]!;
      expect(e.hp).toBeGreaterThanOrEqual(d.hp[0]);
      expect(e.hp).toBeLessThanOrEqual(d.hp[1]);
      e.hp = e.maxHp = 100000; // ne passe jamais en phase 2
      const seq: string[] = [e.moveId];
      for (let i = 0; i < 12; i++) {
        c.player.hp = 999;
        hand(run, []);
        endTurn(run);
        // les invocations ne gênent pas : on les retire
        for (const o of c.enemies) if (o !== e) o.dead = true;
        seq.push(e.moveId);
      }
      const ids = new Set(d.moves.map((m) => m.id));
      for (const s of seq) expect(ids.has(s)).toBe(true);
      if (d.opener) expect(seq[0]).toBe(d.opener);
      if (d.ai.type === "cycle") {
        const order = d.ai.order;
        const body = d.opener ? seq.slice(1) : seq;
        body.forEach((s, i) => expect(s).toBe(order[i % order.length]));
      } else if (d.ai.noRepeat) {
        for (let i = 1; i < seq.length; i++) expect(seq[i]).not.toBe(seq[i - 1]);
      }
    });
  }

  it("l'intention affichée correspond aux dégâts réellement subis", () => {
    for (const d of ENEMIES) {
      for (const m of d.moves) {
        if (!m.effects.some((f) => f.k === "atk")) continue;
        const run = solo(d);
        const c = run.combat!;
        const e = c.enemies[0]!;
        e.moveId = m.id;
        e.st.strength = 2;
        const i = intentDamage(run, e)!;
        const pre = m.effects.findIndex((f) => f.k === "str" || f.k === "fragile");
        const atk = m.effects.findIndex((f) => f.k === "atk");
        if (pre >= 0 && pre < atk) continue; // buff avant l'attaque : l'intention est une estimation
        const php = c.player.hp;
        endTurn(run);
        const hits = m.effects.filter((f) => f.k === "atk").reduce((s, f) => s + (f.k === "atk" ? f.hits ?? 1 : 0), 0);
        const burn = m.effects.reduce((s, f) => s + (f.k === "burn" ? f.n : 0), 0);
        if (m.effects.filter((f) => f.k === "atk").length === 1) expect(php - c.player.hp).toBe(i.per * hits + burn);
      }
    }
  });

  it("chooseMove est déterministe à graine égale", () => {
    const a = setup({ enemies: ["nomade"], seed: 11 });
    const b = setup({ enemies: ["nomade"], seed: 11 });
    expect(chooseMove(a, a.combat!.enemies[0]!)).toBe(chooseMove(b, b.combat!.enemies[0]!));
  });

  it("toutes les rencontres se lancent, avec au plus 4 ennemis", () => {
    for (const act of [1, 2, 3] as const) {
      const enc = ENCOUNTERS[act];
      for (const group of [...enc.easy, ...enc.normal, ...enc.elite, [enc.boss[0]!]]) {
        const run = setup({ enemies: group });
        expect(run.combat!.enemies.length).toBe(group.length);
        expect(group.length).toBeLessThanOrEqual(MAX_ENEMIES);
      }
    }
  });
});
