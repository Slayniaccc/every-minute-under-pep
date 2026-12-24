import type { LeagueSeason, Result, Row } from "./types";

/** Puts rows in league order: points, then goal difference, then goals scored. 0 if they can't be separated. */
export function compare(a: Row, b: Row): number {
  return b.points - a.points
    || (b.for - b.against) - (a.for - a.against)
    || b.for - a.for;
}

function add(row: Row, scored: number, conceded: number): void {
  row.for += scored;
  row.against += conceded;
  if (scored > conceded) {
    row.won++;
    row.points += 3;
  } else if (scored === conceded) {
    row.drawn++;
    row.points++;
  } else {
    row.lost++;
  }
}

/** The table for a set of results, with points deductions, in order. */
export function table(s: LeagueSeason, results: Result[]): Row[] {
  const rows = s.teams.map((name, team): Row => (
    { team, won: 0, drawn: 0, lost: 0, for: 0, against: 0, points: -(s.deductions[name] ?? 0) }
  ));
  for (const [, home, away, homeGoals, awayGoals] of results) {
    add(rows[home], homeGoals, awayGoals);
    add(rows[away], awayGoals, homeGoals);
  }
  return rows.sort(compare);
}

/** The champions' wins that would have cost them the title as draws, as indexes into s.matches, and who would have won it. */
export function costlyWins(s: LeagueSeason): { champion: number; wins: number; costly: number[]; winners: number[] } {
  const champion = table(s, s.matches)[0].team;
  const costly: number[] = [];
  const winners = new Set<number>();
  let wins = 0;

  s.matches.forEach(([date, home, away, homeGoals, awayGoals], i) => {
    const winner = homeGoals > awayGoals ? home : awayGoals > homeGoals ? away : -1;
    if (winner !== champion) return;
    wins++;
    // The losers score more, so 2–1 becomes 2–2.
    const goals = Math.max(homeGoals, awayGoals);
    const first = table(s, s.matches.with(i, [date, home, away, goals, goals]))[0].team;
    if (first === champion) return;
    costly.push(i);
    winners.add(first);
  });
  return { champion, wins, costly, winners: [...winners] };
}
