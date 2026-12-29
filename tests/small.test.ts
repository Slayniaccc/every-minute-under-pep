import { describe, expect, test } from "vitest";
import { ONE_OFFS, cupRuns, cupScorers, cupTotal, everything } from "../src/lib/cups";
import { movesIn } from "../src/lib/profiles";
import type { CountedCup, CupMatch, Data, Match, Player, Profile, Total } from "../src/lib/types";

// Made-up data, small enough to check by eye.

const player = (id: string, name: string, minutes: number): Player => ({
  id, slug: id, name, position: "MID", firstSeason: 0, matches: 1, minutes, goals: 1, first: 0, last: 1,
  run: { length: 0, start: 0, end: 0 },
});
const match = (season: number, id: string, goals: number): Match => ({
  season, date: `${2016 + season}-08-13`, opponent: "Sunderland", home: true, for: goals, against: 0,
  played: [{ player: id, minutes: 90, goals, assists: 0, red: 0 }],
});
const profile = (...moves: Profile["moves"]): Profile =>
  ({ position: "central midfielder", born: "1990-01-01", place: "", nation: "", moves });
const tie: CupMatch = { season: 0, comp: "fa", round: "Fifth round", date: "2017-02-18", venue: "A", opponent: "Huddersfield Town", for: 0, against: 0 };

const d: Data = {
  seasons: [],
  league: [],
  players: new Map([["a", player("a", "Adam", 90)], ["b", player("b", "Ben", 180)]]),
  matches: [match(0, "a", 1), match(1, "b", 2)],
  cups: [tie, { ...tie, round: "Fifth round replay", date: "2017-03-01", against: 1 }],
  cupPlayers: {
    players: {
      a: { name: "Adam", cups: { 0: { cl: [3, 1], fa: [2, 5] }, 1: { cl: [4, 6], cs: [1, 0] }, 7: { ot: [2, 1] } } },
      b: { name: "Ben", cups: { 1: { cl: [7, 8], fa: [1, 0] } } },
      x1: { name: "Carl", cups: { 0: { lc: [1, 0] } } }, // never played in the league
    },
  },
  profiles: {
    a: profile(
      { date: "2016-07-01", type: "signed", club: "Lazio", gbp: 8 },
      { date: "2016-08-31", type: "loan", club: "Roma" },
      { date: "2017-05-31", type: "left", club: "Roma" },
    ),
    b: profile(
      { date: "2017-05-31", type: "signed", club: "Leeds United", gbp: 9 },
      { date: "2017-05-31", type: "left", club: "Leeds United" },
      { date: "2017-06-01", type: "signed", club: "Everton", gbp: 50 },
    ),
  },
};

describe("cupTotal", () => {
  test.each([
    ["everything", undefined, undefined, { matches: 12, goals: 13 }],
    ["one season", 0, undefined, { matches: 5, goals: 6 }],
    ["one cup", undefined, ["cl"], { matches: 7, goals: 7 }],
    ["one cup in one season", 1, ["cl"], { matches: 4, goals: 6 }],
    ["a cup he didn't play in", 1, ["fa"], { matches: 0, goals: 0 }],
    ["the one-off cups", undefined, ONE_OFFS, { matches: 3, goals: 1 }],
  ] as [string, number | undefined, CountedCup[] | undefined, Total][])("%s", (_, season, only, total) =>
    expect(cupTotal(d, "a", season, only)).toEqual(total));
});

test("cupScorers gives one cup in one season, most goals first, and only scorers", () => {
  expect(cupScorers(d, 1, "cl")).toEqual([{ name: "Ben", goals: 8 }, { name: "Adam", goals: 6 }]);
  expect(cupScorers(d, 0, "fa")).toEqual([{ name: "Adam", goals: 5 }]);
  expect(cupScorers(d, 1, "fa")).toEqual([]);
});

test("everything adds the league to the cups, for one season or all of them", () => {
  const totals = (season?: number) => everything(d, season).toSorted((a, b) => a.id.localeCompare(b.id));
  expect(totals()).toEqual([
    { id: "a", name: "Adam", matches: 13, goals: 14 },
    { id: "b", name: "Ben", matches: 9, goals: 10 },
    { id: "x1", name: "Carl", matches: 1, goals: 0 },
  ]);
  expect(totals(0)).toEqual([
    { id: "a", name: "Adam", matches: 6, goals: 7 },
    { id: "x1", name: "Carl", matches: 1, goals: 0 },
  ]);
  expect(totals(1)).toEqual([
    { id: "a", name: "Adam", matches: 5, goals: 6 },
    { id: "b", name: "Ben", matches: 9, goals: 10 },
  ]);
});

describe("movesIn", () => {
  const found = (from: string, to: string, type: "signed" | "left" | "loan") =>
    movesIn(d, from, to, type).map(({ p, m }) => `${p.name} ${m.club}`);

  test("has the first day but not the last, biggest fee first", () => {
    expect(found("2016-07-01", "2017-06-01", "signed")).toEqual(["Ben Leeds United", "Adam Lazio"]);
    expect(found("2016-07-02", "2017-06-02", "signed")).toEqual(["Ben Everton", "Ben Leeds United"]);
  });
  test("has one type of move", () => {
    expect(found("2016-07-01", "2017-06-01", "loan")).toEqual(["Adam Roma"]);
  });
  test("puts whoever played more first when the fees are level", () => {
    expect(found("2016-07-01", "2017-06-01", "left")).toEqual(["Ben Leeds United", "Adam Roma"]);
  });
});

test("a run that ends in a replay reached that round", () => {
  expect(cupRuns(d, 0)).toMatchObject([{ comp: "fa", won: false, reached: "Fifth round" }]);
});
