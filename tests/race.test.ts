import { beforeAll, expect, test } from "vitest";
import { loadData } from "../src/lib/data";
import { costlyWins, table } from "../src/lib/race";
import type { Data } from "../src/lib/types";
import { serveFiles } from "./files";

let d: Data;
beforeAll(async () => {
  serveFiles();
  d = await loadData();
});

test("every season has 20 clubs and 380 results", () => {
  for (const s of d.league) {
    expect(new Set(s.teams).size).toBe(20);
    expect(s.matches).toHaveLength(380);
    for (const row of table(s, s.matches)) expect(row.won + row.drawn + row.lost).toBe(38);
  }
});

test("the table gives City's place and points", () => {
  d.league.forEach((s, n) => {
    const rows = table(s, s.matches);
    const i = rows.findIndex(row => s.teams[row.team] === "Manchester City");
    expect({ name: s.name, place: i + 1, points: rows[i].points }).toEqual(d.seasons[n]);
  });
});

test("the 2023/24 table takes points off Everton and Nottingham Forest", () => {
  const s = d.league[7];
  expect(d.league.map(l => l.deductions).filter(x => Object.keys(x).length)).toEqual([{ Everton: 8, "Nottingham Forest": 4 }]);
  const points = Object.fromEntries(table(s, s.matches).map(row => [s.teams[row.team], row.points]));
  expect(points).toMatchObject({ Everton: 40, "Nottingham Forest": 32, "Manchester City": 91, Arsenal: 89 });
});

test("a costly win is one the champions needed", () => {
  for (const s of d.league) {
    const { champion, wins, costly, winners } = costlyWins(s);
    expect(table(s, s.matches)[0]).toMatchObject({ team: champion, won: wins });
    expect(costly.every(i => s.matches[i][1] === champion || s.matches[i][2] === champion)).toBe(true);
    expect(winners).not.toContain(champion);
    expect(winners.length > 0).toBe(costly.length > 0);
  }
  // City finished one point ahead in 2018/19, so any of their 32 wins would have done it.
  expect(costlyWins(d.league[2])).toMatchObject({ wins: 32, winners: [d.league[2].teams.indexOf("Liverpool")] });
  expect(costlyWins(d.league[2]).costly).toHaveLength(32);
});
