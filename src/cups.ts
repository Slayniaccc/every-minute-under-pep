import type { CupId, CupMatch, CupRun, Data, PlayerTotal, Total } from "./types";

const todo = (): never => { throw new Error("Not written yet"); };

/** The name of each cup, in the order pages list them. */
export const CUPS: Record<CupId, string> = { cl: "", fa: "", lc: "", cs: "", sc: "", cw: "" };

export function cupWon(c: CupMatch): boolean { return todo(); }
/** "3–1" */
export function cupScore(c: CupMatch): string { return todo(); }
/** "4–1 on penalties", "after extra time" or "". */
export function cupNote(c: CupMatch): string { return todo(); }
/** "Champions League final: City 1–0 Inter" */
export function cupText(c: CupMatch): string { return todo(); }

/** A player's matches and goals outside the league, for one season, one cup, or all of them. */
export function cupTotal(d: Data, id: string, season?: number, comp?: CupId): Total { return todo(); }
/** Everyone's matches and goals in all competitions, for one season or all ten. */
export function everything(d: Data, season?: number): PlayerTotal[] { return todo(); }
/** The scorers in one cup run, most goals first. */
export function cupScorers(d: Data, season: number, comp: CupId): { name: string; goals: number }[] { return todo(); }
/** City's run in each cup they entered in a season. */
export function cupRuns(d: Data, season: number): CupRun[] { return todo(); }
