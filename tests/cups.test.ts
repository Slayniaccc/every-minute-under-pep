import { beforeAll, describe, expect, test } from "vitest";
import { CUPS, ONE_OFFS, cupNote, cupRuns, cupScorers, cupText, cupTotal, cupWon, everything } from "../src/lib/cups";
import { loadData } from "../src/lib/data";
import type { CupId, CupMatch, Data } from "../src/lib/types";
import { serveFiles } from "./files";

let d: Data;
const seasons = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
beforeAll(async () => {
  serveFiles();
  d = await loadData();
});

test("213 matches, and every one belongs to a run", () => {
  expect(d.cups).toHaveLength(213);
  expect(seasons.flatMap(n => cupRuns(d, n).flatMap(r => r.matches))).toHaveLength(213);
});

test("14 cups and 6 league titles make 20 trophies", () => {
  const won = seasons.flatMap(n => cupRuns(d, n).filter(r => r.won).map(r => `${d.seasons[n].name} ${CUPS[r.comp]}`));
  expect(won.toSorted()).toEqual([
    "2017/18 League Cup",
    "2018/19 Community Shield", "2018/19 FA Cup", "2018/19 League Cup",
    "2019/20 Community Shield", "2019/20 League Cup",
    "2020/21 League Cup",
    "2022/23 Champions League", "2022/23 FA Cup",
    "2023/24 Club World Cup", "2023/24 Super Cup",
    "2024/25 Community Shield",
    "2025/26 FA Cup", "2025/26 League Cup",
  ]);
  expect(won.length + d.seasons.filter(s => s.place === 1).length).toBe(20);
});

test("how far City got", () => {
  const reached = (n: number, comp: CupId) => cupRuns(d, n).find(r => r.comp === comp)?.reached;
  expect(reached(4, "cl")).toBe("Runners-up");
  expect(reached(6, "cl")).toBe("Winners");
  expect(reached(0, "fa")).toBe("Semi-final");
  expect(reached(0, "cs")).toBeUndefined();
});

describe("one match", () => {
  const match: CupMatch = { season: 2, comp: "lc", round: "Final", date: "2019-02-24", venue: "N", opponent: "Chelsea", for: 0, against: 0 };
  test("won in 90 minutes", () => {
    const c: CupMatch = { ...match, comp: "cl", opponent: "Inter", for: 1 };
    expect(cupWon(c)).toBe(true);
    expect(cupText(c)).toBe("Champions League final: City 1–0 Inter");
  });
  test("won and lost on penalties", () => {
    const won: CupMatch = { ...match, extra: true, pens: [4, 3] };
    expect(cupWon(won)).toBe(true);
    expect(cupText(won)).toBe("League Cup final: City 0–0 Chelsea, 4–3 on penalties");
    expect(cupWon({ ...won, pens: [3, 4] })).toBe(false);
  });
  test("after extra time, and a draw", () => {
    expect(cupNote({ ...match, extra: true })).toBe("after extra time");
    expect(cupNote(match)).toBe("");
    expect(cupWon(match)).toBe(false);
  });
  test("the Community Shield and Super Cup show no round", () => {
    expect(cupText({ ...match, comp: "cs", for: 2 })).toBe("Community Shield: City 2–0 Chelsea");
    expect(cupText({ ...match, comp: "sc", for: 2 })).toBe("Super Cup: City 2–0 Chelsea");
  });
});

describe("players in the cups", () => {
  test("no one has more matches or goals than City did", () => {
    for (const id of Object.keys(d.cupPlayers.players)) {
      for (const n of seasons) {
        for (const { comp, matches } of cupRuns(d, n)) {
          const total = cupTotal(d, id, n, [comp]);
          expect(total.matches).toBeLessThanOrEqual(matches.length);
          expect(total.goals).toBeLessThanOrEqual(matches.reduce((sum, m) => sum + m.for, 0));
        }
      }
    }
  });

  test("the one-off cups count together, even in seasons where the source doesn't split them", () => {
    expect(Object.values(d.cupPlayers.players).some(p => p.cups[7]?.ot)).toBe(true);
    for (const id of Object.keys(d.cupPlayers.players)) {
      for (const n of seasons) {
        const played = cupRuns(d, n).filter(r => ONE_OFFS.includes(r.comp)).flatMap(r => r.matches).length;
        expect(cupTotal(d, id, n, ONE_OFFS).matches).toBeLessThanOrEqual(played);
      }
      const split = [cupTotal(d, id, undefined, ["cl", "fa", "lc"]), cupTotal(d, id, undefined, ONE_OFFS)];
      expect(split[0].matches + split[1].matches).toBe(cupTotal(d, id).matches);
    }
  });

  test("seasons add up to the total", () => {
    for (const id of Object.keys(d.cupPlayers.players)) {
      const bySeason = seasons.map(n => cupTotal(d, id, n));
      expect(cupTotal(d, id)).toEqual({
        matches: bySeason.reduce((sum, t) => sum + t.matches, 0),
        goals: bySeason.reduce((sum, t) => sum + t.goals, 0),
      });
    }
  });

  test("everything is the league and the cups", () => {
    const all = everything(d);
    for (const p of d.players.values()) {
      const cups = cupTotal(d, p.id);
      expect(all.find(x => x.id === p.id)).toMatchObject({ matches: p.matches + cups.matches, goals: p.goals + cups.goals });
    }
    // Some only ever played in the cups.
    expect(all.length).toBeGreaterThan(85);
  });

  test("cup scorers come most goals first", () => {
    const scorers = cupScorers(d, 6, "cl");
    expect(scorers[0]).toEqual({ name: "Haaland", goals: 12 });
    expect(scorers.map(s => s.goals)).toEqual(scorers.map(s => s.goals).toSorted((a, b) => b - a));
    expect(scorers.every(s => s.goals > 0)).toBe(true);
  });
});
