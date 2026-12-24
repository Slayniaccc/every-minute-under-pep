import { beforeAll, describe, expect, test } from "vitest";
import { CHAPTERS } from "../src/lib/chapters";
import { cupRuns, cupScore } from "../src/lib/cups";
import { firstTeamShare, formatDate, lastOfSeason, loadData, outcome, percent } from "../src/lib/data";
import { table } from "../src/lib/race";
import { buildStory } from "../src/story/story";
import type { CupId, Data, Stop } from "../src/lib/types";
import { serveFiles } from "./files";

// The seasons and the story are written by hand, so work their figures out again from the data.

let d: Data;
let story: Stop[];
beforeAll(async () => {
  serveFiles();
  d = await loadData();
  story = buildStory(d);
});

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const word = (n: number) => WORDS[n] ?? String(n);
const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0);

/** One season's league figures. */
function season(n: number) {
  const matches = d.matches.filter(m => m.season === n);
  const results = matches.map(m => outcome(m)[0]).join(""); // "wwdl..."
  const run = results.match(/w+/g)!.reduce((a, b) => b.length > a.length ? b : a);
  const start = results.indexOf(run);
  const league = d.league[n];
  const rows = table(league, league.matches);
  const city = rows.findIndex(r => league.teams[r.team] === "Manchester City");
  const rival = rows[city === 0 ? 1 : 0];
  return {
    points: rows[city].points,
    rival: league.teams[rival.team],
    rivalPoints: rival.points,
    gap: Math.abs(rows[city].points - rival.points),
    lost: rows[city].lost,
    won: rows[city].won,
    goals: rows[city].for,
    afterEight: sum(matches.slice(0, 8).map(m => ({ won: 3, drawn: 1, lost: 0 })[outcome(m)])),
    opening: results.match(/^w*/)![0].length,
    closing: results.match(/w*$/)![0].length,
    run: { length: run.length, months: [start, start + run.length - 1].map(i => matches[i].date.slice(0, 7)) },
    last: matches.at(-1)!,
  };
}
const player = (name: string) => [...d.players.values()].find(p => p.name === name)!;
/** In his first season, 2022/23. */
const haalandGoals = () => sum(d.matches.filter(m => m.season === 6)
  .flatMap(m => m.played.filter(a => a.player === player("Haaland").id).map(a => a.goals)));

const cup = (n: number, comp: CupId) => cupRuns(d, n).find(r => r.comp === comp)!;
const trophies = (n: number) => cupRuns(d, n).filter(r => r.won).map(r => r.comp);
/** The last match of a cup run. */
const final = (n: number, comp: CupId) => cup(n, comp).matches.at(-1)!;
/** City's league place as a word. */
const placed = (n: number) => ["first", "second", "third"][d.seasons[n].place - 1];
/** Goals over the last two legs of a cup run. */
const twoLegs = (n: number, comp: CupId) => {
  const legs = cup(n, comp).matches.slice(-2);
  return [sum(legs.map(m => m.for)), sum(legs.map(m => m.against))];
};

describe("the ten seasons", () => {
  const says = (n: number, ...phrases: string[]) => {
    for (const phrase of phrases) expect(CHAPTERS[n].text).toContain(phrase);
  };

  test("2016/17", () => {
    const s = season(0);
    says(0, `win their first ${word(s.opening)} league matches`, `finish ${placed(0)}, ${s.gap} points behind ${s.rival}`,
      `${final(0, "cl").opponent} put them out of the Champions League on away goals after a ${twoLegs(0, "cl").join("–")} draw`,
      "the only season under Pep without a trophy");
    const without = d.seasons.flatMap(({ place }, n) => place > 1 && !trophies(n).length ? [n] : []);
    expect(without).toEqual([0]);
  });

  test("2017/18", () => {
    const s = season(1);
    says(1, `City win ${s.run.length} league matches in a row between August and December`,
      `A ${s.last.for}–${s.last.against} win at ${s.last.opponent} on the last day takes them to ${s.points} points, ${s.gap} ahead of ${s.rival}`,
      `They beat ${final(1, "lc").opponent} ${cupScore(final(1, "lc"))} to win the League Cup, Pep’s first trophy at City`);
    expect(CHAPTERS[1].title).toBe("One hundred points");
    expect(s.points).toBe(100);
    expect(s.run.months).toEqual(["2017-08", "2017-12"]);
    expect(s.last.home).toBe(false);
    expect([trophies(0), trophies(1)]).toEqual([[], ["lc"]]);
    expect(d.seasons[0].place).not.toBe(1);
  });

  test("2018/19", () => {
    const s = season(2);
    says(2, `${s.rival} take ${s.rivalPoints} points and still come second`,
      `have to win their last ${s.closing} league matches to finish in front, and they do`, "win both domestic cups",
      `a ${cupScore(final(2, "fa"))} win over ${final(2, "fa").opponent} in the FA Cup final`);
    expect(CHAPTERS[2].title).toBe("Fourteen wins to finish");
    expect(s.closing).toBe(14);
    // Two points fewer would have lost it, so they needed every one of those wins.
    expect(s.gap).toBe(1);
    expect(trophies(2)).toEqual(expect.arrayContaining(["fa", "lc"]));
  });

  test("2019/20", () => {
    const s = season(3);
    const matches = d.matches.filter(m => m.season === 3);
    const watford = Math.max(...matches.filter(m => m.opponent === "Watford").map(m => m.for));
    says(3, `score ${s.goals} league goals and put ${word(watford)} past Watford`,
      `${word(s.lost)} defeats leave them ${s.gap} points behind ${s.rival}`, "They keep the League Cup",
      "stops in March because of Covid", `ends in August with a Champions League defeat to ${final(3, "cl").opponent}`);
    expect(CHAPTERS[3].title).toMatch(/^Second,/);
    expect(d.seasons[3].place).toBe(2);
    expect([trophies(2), trophies(3)]).toEqual([expect.arrayContaining(["lc"]), expect.arrayContaining(["lc"])]);
    expect(matches.filter(m => /^2020-0[3-5]/.test(m.date)).every(m => m.date < "2020-03-13")).toBe(true);
    expect(final(3, "cl").date).toMatch(/^2020-08/);
    expect(outcome(final(3, "cl"))).toBe("lost");
  });

  test("2020/21", () => {
    const s = season(4);
    const lost = final(4, "cl");
    says(4, `After eight matches City have ${s.afterEight} points`, `From December they win ${s.run.length} league matches in a row`,
      `finishing ${s.gap} points ahead of ${s.rival}`,
      `reach their first Champions League final and lose it ${lost.against}–${lost.for} to ${lost.opponent}`);
    expect(CHAPTERS[4].title).toMatch(/^Fifteen in a row/);
    expect(s.run).toMatchObject({ length: 15, months: ["2020-12", "2021-03"] });
    expect(cup(4, "cl").reached).toBe("Runners-up");
    expect([0, 1, 2, 3].some(n => final(n, "cl").round === "Final")).toBe(false);
  });

  test("2021/22", () => {
    const s = season(5);
    // The goal times aren't in the data. City scored in the 76th, 78th and 81st minutes, from 2–0 down.
    says(5, `2–0 down to ${s.last.opponent} with 15 minutes left`, `They win ${s.last.for}–${s.last.against} and finish a point ahead of ${s.rival}`,
      `${final(5, "cl").opponent} knock them out of the Champions League semi-final after extra time, ${twoLegs(5, "cl").toReversed().join("–")} over the two legs`);
    expect(CHAPTERS[5].title).toBe("Three goals in five minutes");
    expect(s.gap).toBe(1);
    expect(cup(5, "cl").reached).toBe("Semi-final");
    expect(final(5, "cl").extra).toBe(true);
  });

  test("2022/23", () => {
    const s = season(6);
    says(6, `Haaland arrives and scores ${haalandGoals()} league goals`, `City catch ${s.rival} in the spring and win the league by ${word(s.gap)} points`,
      `They beat ${final(6, "fa").opponent} in the FA Cup final, then ${final(6, "cl").opponent} in Istanbul to win the Champions League for the first time`);
    expect(player("Haaland").firstSeason).toBe(6);
    expect(d.seasons[6].place).toBe(1);
    expect(trophies(6)).toEqual(["cl", "fa"]);
    expect([0, 1, 2, 3, 4, 5].flatMap(trophies)).not.toContain("cl");
    const league = d.league[6];
    const march = table(league, league.matches.filter(([date]) => date < "2023-04-01"));
    expect(league.teams[march[0].team]).toBe(s.rival);
  });

  test("2023/24", () => {
    const s = season(7);
    says(7, `win their last ${word(s.closing)} league matches to finish ${word(s.gap)} points ahead of ${s.rival}`,
      "had won four league titles in a row before", "also win the Super Cup and the Club World Cup",
      `lose on penalties to ${final(7, "cl").opponent} in the Champions League`);
    expect(CHAPTERS[7].title).toBe("Four in a row");
    expect(d.seasons.slice(3, 8).map(x => x.place)).toEqual([2, 1, 1, 1, 1]);
    expect(trophies(7)).toEqual(["sc", "cw"]);
    expect(final(7, "cl").pens).toEqual([3, 4]);
  });

  test("2024/25", () => {
    const s = season(8);
    says(8, `lose ${word(s.lost)} league matches and finish ${placed(8)} with ${s.points} points, their lowest total under Pep`,
      "go out of the Champions League before the last 16", `lose the FA Cup final to ${final(8, "fa").opponent}`,
      "have only the Community Shield to show for it", "De Bruyne leaves");
    expect(Math.min(...d.seasons.map(x => x.points))).toBe(s.points);
    expect([cup(8, "cl").reached, cup(8, "fa").reached]).toEqual(["Play-off", "Runners-up"]);
    expect(trophies(8)).toEqual(["cs"]);
    expect(d.matches[player("De Bruyne").last].season).toBe(8);
  });

  test("2025/26", () => {
    const s = season(9);
    says(9, "win every match in both domestic cups",
      `beating ${final(9, "lc").opponent} in one final and ${final(9, "fa").opponent} in the other`,
      `finish ${placed(9)} in the league, ${word(s.gap)} points behind ${s.rival}`,
      `Pep’s last match is a ${s.last.against}–${s.last.for} defeat at home to ${s.last.opponent}`);
    expect(CHAPTERS[9].title).toMatch(/^Two cups/);
    expect(trophies(9)).toEqual(["fa", "lc"]);
    for (const comp of ["fa", "lc"] as const) expect(cup(9, comp).matches.every(m => outcome(m) === "won")).toBe(true);
    expect([s.last.home, outcome(s.last)]).toEqual([true, "lost"]);
  });
});

describe("the story", () => {
  /** The stop at one match, which must say all of these. */
  const says = (match: number, ...phrases: string[]) => {
    const stop = story.find(s => s.match === match)!;
    expect(stop, `a stop at match ${match}`).toBeDefined();
    for (const phrase of phrases) expect(stop.text).toContain(phrase);
  };

  test("has 13 stops, from the first match to the last", () => {
    expect(story).toHaveLength(13);
    const matches = story.map(s => s.match);
    expect(matches).toEqual([...new Set(matches)].toSorted((a, b) => a - b));
    expect([matches[0], matches[12]]).toEqual([0, 379]);
    for (const { title, text } of story) {
      expect(title).not.toBe("");
      expect(text).not.toMatch(/undefined|NaN|null/);
    }
  });

  test("the seasons", () => {
    const [first, hundred, point, villa, four] = [0, 1, 2, 5, 7].map(season);
    const darkest = d.matches[0].played.every(a => d.players.get(a.player)!.firstSeason === 0);
    expect(darkest).toBe(true);
    says(0, "13 August 2016, Sunderland at home", "Pep’s first league match", "every player on the needle has the darkest yarn");
    says(lastOfSeason(d, 0), `finish ${placed(0)} with ${first.points} points`,
      `${final(0, "cl").opponent} knock them out of the Champions League and ${final(0, "fa").opponent} beat them in the FA Cup semi-final`);
    expect(cup(0, "fa").reached).toBe("Semi-final");
    says(lastOfSeason(d, 1), `win 2017/18 with ${hundred.points} points, ${hundred.won} wins and ${hundred.goals} goals, and the League Cup too`,
      "with Ederson, Walker and Bernardo Silva among them");
    expect(["Ederson", "Walker", "Bernardo Silva"].map(name => player(name).firstSeason)).toEqual([1, 1, 1]);
    says(lastOfSeason(d, 2), `${point.points} points for City, ${point.rivalPoints} for ${point.rival}`,
      `win their last ${point.closing} league matches`, "take the FA Cup and League Cup as well");
    says(lastOfSeason(d, 4), "By 2020/21", `just ${percent(firstTeamShare(d, 4))}% of the minutes`, "win the league anyway",
      `lose the Champions League final to ${final(4, "cl").opponent}`);
    says(lastOfSeason(d, 5), `22 May 2022. ${villa.last.opponent} lead 2–0 with 15 minutes left`, "score three in five minutes",
      `finish a point ahead of ${villa.rival}`);
    says(lastOfSeason(d, 6), `${haalandGoals()} league goals in his first season`, "win the league, the FA Cup and, at last, the Champions League");
    says(lastOfSeason(d, 7), `win their last ${word(four.closing)} league matches to finish ${word(four.gap)} points ahead of ${four.rival}`,
      "had won four league titles in a row before");
  });

  test("the biggest win", () => {
    const margins = d.matches.map(m => m.for - m.against);
    const biggest = margins.indexOf(Math.max(...margins));
    expect(d.matches[biggest]).toMatchObject({ opponent: "Watford", for: 8, against: 0 });
    says(biggest, "City’s biggest league win under Pep", `finish 2019/20 ${placed(3)}, ${season(3).gap} points behind ${season(3).rival}`);
    expect(story.find(s => s.match === biggest)!.title).toBe("Eight against Watford");
  });

  test("the players", () => {
    const silva = player("David Silva"), kevin = player("De Bruyne"), ederson = player("Ederson");
    expect(d.matches[silva.last].date).toBe("2020-07-26");
    says(silva.last, "His last league match for City, on 26 July 2020", `He played ${silva.matches} of them`);
    says(kevin.last, formatDate(d.matches[kevin.last].date), `${kevin.matches} league matches and ${kevin.goals} goals`,
      `finish ${placed(8)}, their first season without the league title since 2019/20`);
    expect(d.seasons.slice(3).map(s => s.place === 1)).toEqual([false, true, true, true, true, false, false]);
    says(ederson.run.end, `${ederson.run.length} league matches in a row`,
      formatDate(d.matches[ederson.run.start].date), formatDate(d.matches[ederson.run.end].date));
    expect(Math.max(...[...d.players.values()].map(p => p.run.length))).toBe(ederson.run.length);
  });

  test("John Stones is the only one at both ends", () => {
    says(379, "24 May 2026, Pep’s last match", "John Stones played in the first match on this scarf, and he plays in the last",
      "No one else from 2016/17 is still in the team");
    const at = (i: number) => d.matches[i].played.map(a => a.player);
    expect(at(379).filter(id => d.players.get(id)!.firstSeason === 0)).toEqual([player("Stones").id]);
    expect(at(0)).toContain(player("Stones").id);
  });

  test("lights players and seasons that exist", () => {
    for (const { highlight } of story) {
      if (highlight?.kind === "player") expect(d.players.has(highlight.id)).toBe(true);
      if (highlight?.kind === "season") expect(d.seasons[highlight.n]).toBeDefined();
    }
  });
});
