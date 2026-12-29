import { beforeAll, describe, expect, test } from "vitest";
import { against, loadData } from "../src/lib/data";
import { trophyRows } from "../src/lib/moments";
import { KEYS, PAIR, ROW, YARN, bandAt, matchAt, rowTop, stretches, yarnOf } from "../src/lib/scarf";
import type { Data, Look } from "../src/lib/types";
import { serveFiles } from "./files";

let d: Data;
beforeAll(async () => {
  serveFiles();
  d = await loadData();
});
const LOOKS: Look[] = ["arrival", "position", "goals"];
const byName = (name: string) => [...d.players.values()].find(p => p.name === name)!;

test("every match can reach the needle", () => {
  d.matches.forEach((_, i) => expect(matchAt(d, rowTop(d, i) + ROW / 2)).toBe(i));
});

test("each season's band follows its last match", () => {
  const bands = d.matches.flatMap((m, i) => bandAt(d, rowTop(d, i) + ROW + 1) >= 0 ? [m.season] : []);
  expect(bands).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
});

test("20 trophies each have a diamond", () => {
  expect(trophyRows(d).reduce((total, [, count]) => total + count, 0)).toBe(20);
});

describe("colours", () => {
  test("a row holds the same yarn in every look, side by side and inside the scarf", () => {
    for (const m of d.matches) {
      const widths = LOOKS.map(look => {
        const row = stretches(d, m, look);
        let x = 0;
        for (const s of row) {
          expect(s.x).toBeCloseTo(x);
          x += s.width;
        }
        expect(x).toBeLessThanOrEqual(1.000001);
        return Object.fromEntries(row.map(s => [s.player, s.width]));
      });
      expect(Object.keys(widths[0])).toHaveLength(m.played.length);
      expect(widths[1]).toEqual(widths[0]);
      expect(widths[2]).toEqual(widths[0]);
    }
  });

  test("by position, a row runs from goalkeeper to attack, in four colours", () => {
    const order = ["GK", "DEF", "MID", "FWD"];
    for (const m of d.matches) {
      const row = stretches(d, m, "position").map(s => order.indexOf(d.players.get(s.player)!.position));
      expect(row).toEqual(row.toSorted((a, b) => a - b));
    }
    const colour = (name: string) => yarnOf(d, null, "position", d.matches[0], { player: byName(name).id, goals: 0 });
    expect(["Ederson", "Stones", "De Bruyne", "Haaland"].map(colour)).toEqual(KEYS.position.map(([, n]) => YARN[n]));
  });

  test("by goals, only scorers have a colour, and three or more share one", () => {
    const { id } = byName("Haaland");
    const colours = [0, 1, 2, 3, 5].map(goals => yarnOf(d, null, "goals", d.matches[0], { player: id, goals }));
    expect(colours).toEqual([null, ...[0, 1, 2, 2].map(k => YARN[KEYS.goals[k][1]])]);
  });

  test("following and comparing work in every look", () => {
    const [a, b, c] = ["De Bruyne", "Rodri", "Haaland"].map(name => ({ player: byName(name).id, goals: 1 }));
    const [m] = d.matches;
    for (const look of LOOKS) {
      const one = { kind: "player", id: a.player } as const, two = { ...one, other: b.player };
      expect(yarnOf(d, one, look, m, a)).toEqual(yarnOf(d, null, look, m, a));
      expect(yarnOf(d, one, look, m, b)).toBeNull();
      expect([a, b, c].map(s => yarnOf(d, two, look, m, s))).toEqual([YARN[PAIR[0]], YARN[PAIR[1]], null]);
    }
  });

  test("picking an opponent lights every match against them and no others", () => {
    const h = { kind: "opponent", name: "Liverpool" } as const;
    const lit = d.matches.flatMap((m, i) => stretches(d, m).some(s => yarnOf(d, h, "arrival", m, s)) ? [i] : []);
    expect(lit).toHaveLength(20); // home and away for ten seasons
    expect(lit).toEqual(against(d, "Liverpool"));
    for (const i of lit) expect(stretches(d, d.matches[i]).every(s => yarnOf(d, h, "arrival", d.matches[i], s))).toBe(true);
  });
});
