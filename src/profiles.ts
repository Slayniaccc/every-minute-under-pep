import type { Data, Move, MoveType, Player, Profile } from "./types";

const todo = (): never => { throw new Error("Not written yet"); };

/** "attacking midfielder", in lower case. */
export function role(p: Profile): string { return todo(); }
/** "€23.9 million", or "€23.9m" when short. "" if there is no figure. */
export function fee(m: Move, short = false): string { return todo(); }
/** The fee in euros, only so that fees in pounds can be put in order with the rest. */
export function feeSize(m: Move): number { return todo(); }
export function ageOn(born: string, day: string): number { return todo(); }
/** "Signed from Lazio for about €23.9 million" */
export function moveText(m: Move): string { return todo(); }
/** "12 Jul 2016", or only the year when he moved up through the academy. */
export function moveDate(m: Move): string { return todo(); }
/** How he first came to City. */
export function arrival(p: Profile): Move { return todo(); }
/** "Lazio, 2010" or "Academy". */
export function shortArrival(p: Profile): string { return todo(); }
/** How he left for good, or null if he hasn't. */
export function departure(p: Profile): Move | null { return todo(); }
/** Transfers of one type from one date up to, not including, another. Biggest fee first. */
export function movesIn(d: Data, from: string, to: string, type: MoveType): { p: Player; m: Move }[] { return todo(); }
