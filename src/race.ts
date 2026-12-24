import type { LeagueSeason, Result, Row } from "./types";

const todo = (): never => { throw new Error("Not written yet"); };

/** Puts rows in league order: points, then goal difference, then goals scored. 0 if they can't be separated. */
export function compare(a: Row, b: Row): number { return todo(); }
/** The table for a set of results, with points deductions, in order. */
export function table(s: LeagueSeason, results: Result[]): Row[] { return todo(); }
/** The champions' wins that would have cost them the title as draws, as indexes into s.matches, and who would have won it. */
export function costlyWins(s: LeagueSeason): { champion: number; wins: number; costly: number[]; winners: number[] } { return todo(); }
