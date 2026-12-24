import { cupWon } from "./cups";
import { formatDate } from "./data";
import { departure } from "./profiles";
import { table } from "./race";
import type { Around, CupMatch, Data, Moment } from "./types";

const LEAGUE_MATCHES = 38; // each team's matches in a season
const COUNT = ["none", "one", "two", "three", "four", "five", "six"];

const cityIn = (teams: string[]) => teams.indexOf("Manchester City");
/** "A", "A and B" or "A, B and C" */
const listNames = (names: string[]) => names.join(", ").replace(/, ([^,]*)$/, " and $1");

/** The day City could no longer be caught, or null if they didn't win the league. */
export function titleDay(d: Data, season: number): string | null {
  if (d.seasons[season].place !== 1) return null;
  const league = d.league[season], city = cityIn(league.teams);
  const outOfReach = (day: string) => {
    const rows = table(league, league.matches.filter(([date]) => date <= day));
    const points = rows.find(r => r.team === city)!.points;
    return rows.every(r => {
      const left = LEAGUE_MATCHES - r.won - r.drawn - r.lost;
      return r.team === city || r.points + 3 * left < points;
    });
  };
  // Once out of reach, always out of reach, so go back from the last day.
  const days = [...new Set(league.matches.map(([date]) => date))].sort();
  let won = days.pop()!;
  while (days.length && outOfReach(days.at(-1)!)) won = days.pop()!;
  return won;
}

/** City's league place at the end of each day they played. */
export function places(d: Data, season: number): number[] {
  const league = d.league[season], city = cityIn(league.teams);
  return d.matches.filter(m => m.season === season).map(m => {
    const soFar = league.matches.filter(([date]) => date <= m.date);
    return table(league, soFar).findIndex(r => r.team === city) + 1;
  });
}

function findMoments(d: Data): Around[] {
  const all: Around[] = d.matches.map(() => ({ events: [], before: [], after: [] }));
  const add = (i: number, text: string, more?: Partial<Moment>) => all[i].events.push({ text, ...more });

  d.seasons.forEach((_, season) => {
    const day = titleDay(d, season);
    if (!day) return;
    const i = d.matches.findLastIndex(m => m.season === season && m.date <= day);
    const played = d.matches[i].date === day;
    add(i, played ? "City are champions" : `City are champions on ${formatDate(day)}, without playing`, { trophy: true });
  });

  const players = [...d.players.values()], names = (found: typeof players) => listNames(found.map(p => p.name));
  const lastSeason = d.seasons.length - 1, end = d.matches.at(-1)!.date;
  // Before the last season, a last match is known from the matches alone. In it, only if he left before the end.
  const isOver = (id: string, season: number) => {
    const left = d.profiles[id] && departure(d.profiles[id]);
    return season < lastSeason || (!!left && left.date <= end);
  };
  const biggest = Math.max(...d.matches.map(m => m.for - m.against));
  d.matches.forEach((m, i) => {
    if (m.for - m.against === biggest) add(i, "City’s biggest league win under Pep");
    for (const a of m.played) {
      if (a.goals >= 3) add(i, `${d.players.get(a.player)!.name} scores ${COUNT[a.goals]}`);
    }
    const first = players.filter(p => p.first === i), last = players.filter(p => p.last === i && isOver(p.id, m.season));
    if (first.length && i > 0) add(i, `First league match under Pep: ${names(first)}`);
    if (last.length) add(i, `Last league match under Pep: ${names(last)}`);
  });

  for (const cup of d.cups) {
    const i = d.matches.findLastIndex(m => m.season === cup.season && m.date <= cup.date);
    if (i >= 0) all[i].after.push(cup);
    else all[d.matches.findIndex(m => m.season === cup.season)].before.push(cup);
  }
  return all;
}

const found = new WeakMap<Data, Around[]>(); // kept, because every scroll and redraw asks for it
/** What made a match worth remembering, and the cup matches either side of it. */
export function momentsAt(d: Data, i: number): Around {
  if (!found.has(d)) found.set(d, findMoments(d));
  return found.get(d)![i];
}

const isCupWin = (c: CupMatch) => c.round === "Final" && cupWon(c);
/** [match index, how many] for the rows with a trophy beside them. */
export function trophyRows(d: Data): [number, number][] {
  const count = ({ events, before, after }: Around) =>
    events.filter(e => e.trophy).length + [...before, ...after].filter(isCupWin).length;
  return d.matches.map((_, i): [number, number] => [i, count(momentsAt(d, i))]).filter(([, n]) => n > 0);
}
