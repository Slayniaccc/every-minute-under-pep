import { afterEach, beforeAll, describe, expect, test, vi } from "vitest";
import * as data from "../src/lib/data";
import type { Data, Player } from "../src/lib/types";
import { serveFiles } from "./files";

let d: Data;
let players: Player[];
const byName = (name: string) => players.find(p => p.name === name)!;

beforeAll(async () => {
  serveFiles();
  d = await data.loadData();
  players = [...d.players.values()];
});

describe("the league", () => {
  test("has 380 matches, 38 in each season, oldest first", () => {
    expect(d.matches).toHaveLength(380);
    for (let n = 0; n < 10; n++) {
      expect(d.matches.filter(m => m.season === n)).toHaveLength(38);
      expect(data.lastOfSeason(d, n)).toBe(n * 38 + 37);
    }
    const dates = d.matches.map(m => m.date);
    expect(dates).toEqual(dates.toSorted());
    expect([dates[0], dates[379]]).toEqual(["2016-08-13", "2026-05-24"]);
  });

  test("has the right points and places", () => {
    expect(d.seasons.map(s => s.points)).toEqual([78, 100, 98, 81, 86, 93, 89, 91, 71, 78]);
    expect(d.seasons.map(s => s.place)).toEqual([3, 1, 1, 2, 1, 1, 1, 1, 3, 2]);
  });

  test("matches City's scores in results.json", () => {
    d.league.forEach((season, n) => {
      const city = season.teams.indexOf("Manchester City");
      const scores = season.matches.filter(([, home, away]) => home === city || away === city)
        .map(([date, home, , x, y]) => home === city ? `${date} home ${x}–${y}` : `${date} away ${y}–${x}`);
      const ours = d.matches.filter(m => m.season === n).map(m => `${m.date} ${m.home ? "home" : "away"} ${m.for}–${m.against}`);
      expect(ours.toSorted()).toEqual(scores.toSorted());
    });
  });

  test("minutes add up to 11 players for 90, give or take a few", () => {
    for (const m of d.matches) {
      const minutes = m.played.reduce((sum, a) => sum + a.minutes, 0);
      expect(minutes).toBeLessThanOrEqual(data.FULL_MATCH + 2);
      // Only a red card leaves a real gap.
      if (!m.played.some(a => a.red)) expect(minutes).toBeGreaterThanOrEqual(data.FULL_MATCH - 5);
    }
  });
});

describe("players", () => {
  test("there are 85, with a different link each", () => {
    expect(players).toHaveLength(85);
    const slugs = players.map(p => p.slug);
    expect(new Set(slugs).size).toBe(85);
    for (const slug of slugs) {
      expect(slug).toMatch(/^[a-z]+(-[a-z]+)*$/);
      // These already mean something in a link.
      expect(slug).not.toMatch(/^(man-city|seasons|players|(season|match|player|title-race|against)-.*)$|-and-/);
    }
  });

  test("totals add up to the matches", () => {
    for (const p of players) {
      const played = d.matches.flatMap((m, i) => m.played.filter(a => a.player === p.id).map(a => ({ ...a, i, season: m.season })));
      expect(p).toMatchObject({
        matches: played.length,
        minutes: played.reduce((sum, a) => sum + a.minutes, 0),
        goals: played.reduce((sum, a) => sum + a.goals, 0),
        first: played[0].i,
        last: played.at(-1)!.i,
        firstSeason: played[0].season,
      });
    }
  });

  test("come in the same order in every row", () => {
    const positions = ["GK", "DEF", "MID", "FWD"];
    const order = (a: Player, b: Player) => a.firstSeason - b.firstSeason
      || positions.indexOf(a.position) - positions.indexOf(b.position) || b.minutes - a.minutes;
    for (const m of d.matches) {
      const row = m.played.map(a => d.players.get(a.player)!);
      expect(row).toEqual(row.toSorted(order));
    }
  });

  test("runs are the longest stretch of full matches", () => {
    for (const { id, run } of players) {
      const row = d.matches.map(m => m.played.some(a => a.player === id && a.minutes === 90) ? "x" : " ").join("");
      const longest = Math.max(...row.split(" ").map(x => x.length));
      expect(run.length).toBe(longest);
      if (longest) expect([run.start, run.end]).toEqual([row.indexOf("x".repeat(longest)), run.start + longest - 1]);
    }
    expect(byName("Ederson").run).toEqual({ length: 62, start: 198, end: 259 });
  });

  test("the 2016/17 share falls from 100% to almost nothing", () => {
    expect(data.firstTeamShare(d, 0)).toBe(100);
    expect(data.firstTeamShare(d, 9)).toBeGreaterThan(0);
    expect(data.firstTeamShare(d, 9)).toBeLessThan(2);
  });

  test("two players together counts only the matches both played in", () => {
    const [a, b] = [byName("De Bruyne"), byName("Rodri")];
    const both = d.matches.flatMap((m, i) => [a, b].every(p => m.played.some(x => x.player === p.id)) ? [i] : []);
    const pair = data.together(d, a.id, b.id);
    expect(pair).toMatchObject({ matches: both.length, first: both[0], last: both.at(-1) });
    expect(pair.won).toBe(both.filter(i => d.matches[i].for > d.matches[i].against).length);
    const swapped = data.together(d, b.id, a.id);
    expect(swapped.minutes).toEqual(pair.minutes.toReversed());
    expect(swapped.goals).toEqual(pair.goals.toReversed());
  });

  test("two players who never met have nothing together", () => {
    expect(data.together(d, byName("Zabaleta").id, byName("Haaland").id))
      .toEqual({ matches: 0, won: 0, minutes: [0, 0], goals: [0, 0], first: undefined, last: undefined });
  });
});

describe("wording", () => {
  test.each([
    [0, "0"], [0.2, "<1"], [0.99, "<1"], [1, "1"], [49.4, "49"], [49.5, "49.5"], [49.97, "49.9"], [50, "50"], [50.4, "50"], [100, "100"],
  ])("percent(%s) is %s", (n, text) => expect(data.percent(n)).toBe(text));

  test.each([
    [1, "1st"], [2, "2nd"], [3, "3rd"], [4, "4th"], [10, "10th"], [11, "11th"], [12, "12th"], [13, "13th"],
    [20, "20th"], [21, "21st"], [22, "22nd"], [101, "101st"], [111, "111th"], [113, "113th"],
  ])("ordinal(%s) is %s", (n, text) => expect(data.ordinal(n)).toBe(text));

  test("place", () => expect([1, 2, 3].map(data.place)).toEqual(["Champions", "2nd", "3rd"]));

  test("plural", () => {
    expect(data.plural(0, "goal")).toBe("0 goals");
    expect(data.plural(1, "match", "matches")).toBe("1 match");
    expect(data.plural(2, "match", "matches")).toBe("2 matches");
    expect(data.plural(1234, "minute")).toBe("1,234 minutes");
  });

  test("outcome", () => {
    expect(data.outcome({ for: 2, against: 1 })).toBe("won");
    expect(data.outcome({ for: 1, against: 1 })).toBe("drawn");
    expect(data.outcome({ for: 0, against: 1 })).toBe("lost");
  });

  test("dates, matches and links", () => {
    expect(data.formatDate("2016-08-13")).toBe("13 Aug 2016");
    expect(data.formatDate("2016-08-13", true)).toBe("Sat, 13 Aug 2016");
    expect(data.describe(d.matches[0])).toBe("13 Aug 2016, City 2–1 Sunderland, home");
    expect(data.seasonLink("2017/18")).toBe("#season-2017-18");
  });

  describe("west of London", () => {
    afterEach(() => { vi.unstubAllEnvs(); });
    test("dates are still the day of the match", () => {
      vi.stubEnv("TZ", "America/Los_Angeles");
      expect(new Date("2016-08-13").getDate()).toBe(12); // the time zone really has changed
      expect(data.formatDate("2016-08-13", true)).toBe("Sat, 13 Aug 2016");
    });
  });

  test.each([
    ["Gündoğan", "gundogan"], ["Ødegaard", "odegaard"], ["De Bruyne", "de-bruyne"], ["O’Reilly", "oreilly"],
    ["Kovačić", "kovacic"], ["Aït-Nouri", "ait-nouri"],
  ])("slugify(%s) is %s", (name, slug) => expect(data.slugify(name)).toBe(slug));
});
