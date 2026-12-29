import type { CountedCup, CupId, CupMatch, CupRun, Data, PlayerTotal, Total } from "./types";
import { outcome } from "./data";

/** The name of each cup, in the order pages list them. */
export const CUPS: Record<CupId, string> = {
  cl: "Champions League",
  fa: "FA Cup",
  lc: "League Cup",
  cs: "Community Shield",
  sc: "Super Cup",
  cw: "Club World Cup",
};

/** The cups that are one or a few matches. They are counted together, because some seasons aren't split. */
export const ONE_OFFS: CountedCup[] = ["cs", "sc", "cw", "ot"];

export function cupWon(c: CupMatch): boolean {
  return c.pens ? c.pens[0] > c.pens[1] : outcome(c) === "won";
}

/** "3–1" */
export function cupScore(c: CupMatch): string {
  return `${c.for}–${c.against}`;
}

/** "4–1 on penalties", "after extra time" or "". */
export function cupNote(c: CupMatch): string {
  if (c.pens) return `${c.pens[0]}–${c.pens[1]} on penalties`;
  return c.extra ? "after extra time" : "";
}

/** "Champions League final: City 1–0 Inter" */
export function cupText(c: CupMatch): string {
  // The Community Shield and Super Cup are one match each, so naming the round adds nothing.
  const oneMatch = c.comp === "cs" || c.comp === "sc";
  const title = oneMatch ? CUPS[c.comp] : `${CUPS[c.comp]} ${c.round.toLowerCase()}`;
  const note = cupNote(c);
  return `${title}: City ${cupScore(c)} ${c.opponent}${note && `, ${note}`}`;
}

/** A player's matches and goals outside the league, for one season, some of the cups, or all of them. */
export function cupTotal(d: Data, id: string, season?: number, only?: CountedCup[]): Total {
  const total = { matches: 0, goals: 0 };
  for (const [n, cups] of Object.entries(d.cupPlayers.players[id]?.cups ?? {})) {
    if (season !== undefined && Number(n) !== season) continue;
    for (const [cup, [matches, goals]] of Object.entries(cups)) {
      if (only && !only.includes(cup as CountedCup)) continue;
      total.matches += matches;
      total.goals += goals;
    }
  }
  return total;
}

/** Everyone's matches and goals in all competitions, for one season or all ten. */
export function everything(d: Data, season?: number): PlayerTotal[] {
  const totals = new Map<string, PlayerTotal>();
  for (const [id, { name }] of Object.entries(d.cupPlayers.players)) {
    const cups = cupTotal(d, id, season);
    if (cups.matches) totals.set(id, { id, name, ...cups });
  }
  for (const match of d.matches) {
    if (season !== undefined && match.season !== season) continue;
    for (const { player: id, goals } of match.played) {
      const total = totals.get(id) ?? { id, name: d.players.get(id)!.name, matches: 0, goals: 0 };
      total.matches++;
      total.goals += goals;
      totals.set(id, total);
    }
  }
  return [...totals.values()];
}

/** The scorers in one cup run, most goals first. */
export function cupScorers(d: Data, season: number, comp: CupId): { name: string; goals: number }[] {
  return Object.entries(d.cupPlayers.players)
    .map(([id, { name }]) => ({ name, goals: cupTotal(d, id, season, [comp]).goals }))
    .filter(p => p.goals > 0)
    .sort((a, b) => b.goals - a.goals);
}

/** City's run in each cup they entered in a season. */
export function cupRuns(d: Data, season: number): CupRun[] {
  return (Object.keys(CUPS) as CupId[]).flatMap(comp => {
    const matches = d.cups.filter(c => c.season === season && c.comp === comp);
    const last = matches.at(-1);
    if (!last) return [];
    const won = last.round === "Final" && cupWon(last);
    const reached = last.round === "Final" ? (won ? "Winners" : "Runners-up") : last.round.replace(" replay", "");
    return [{ comp, matches, won, reached }];
  });
}
