import type { Around, Data } from "./types";

const todo = (): never => { throw new Error("Not written yet"); };

/** The day City could no longer be caught, or null if they didn't win the league. */
export function titleDay(d: Data, season: number): string | null { return todo(); }
/** City's league place at the end of each day they played. */
export function places(d: Data, season: number): number[] { return todo(); }
/** What made a match worth remembering, and the cup matches either side of it. */
export function momentsAt(d: Data, i: number): Around { return todo(); }
/** [match index, how many] for the rows with a trophy beside them. */
export function trophyRows(d: Data): [number, number][] { return todo(); }
