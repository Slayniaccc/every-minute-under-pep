import type { Data, Match } from "./types";

const todo = (): never => { throw new Error("Not written yet"); };

/** 11 players for 90 minutes. */
export const FULL_MATCH = 990;

/** Loads a JSON file from public/ once. A failed load can be tried again. */
export function loadFile<T>(path: string): Promise<T> { return todo(); }
/** Everything the pages need. cup-players.json and profiles.json may be missing. */
export async function loadData(): Promise<Data> { return todo(); }

/** A name for links: "Gündoğan" gives "gundogan". */
export function slugify(name: string): string { return todo(); }
/** "2017/18" gives "#season-2017-18". */
export function seasonLink(name: string): string { return todo(); }

/** Percent of a season's minutes that went to players from 2016/17. */
export function firstTeamShare(d: Data, season: number): number { return todo(); }
/** The index of a season's last match. */
export function lastOfSeason(d: Data, n: number): number { return todo(); }
/** What two players did in the matches they both played in. minutes and goals are [a, b]. */
export function together(d: Data, a: string, b: string):
  { matches: number; won: number; minutes: number[]; goals: number[]; first?: number; last?: number } { return todo(); }
export function outcome(m: { for: number; against: number }): "won" | "drawn" | "lost" { return todo(); }

/** "13 Aug 2016", or "Sat, 13 Aug 2016" with the weekday. */
export function formatDate(iso: string, weekday = false): string { return todo(); }
/** 1234 gives "1,234". */
export function number(n: number): string { return todo(); }
/** plural(2, "match", "matches") gives "2 matches". */
export function plural(n: number, word: string, many = word + "s"): string { return todo(); }
/** Whole percents, without the sign, except just under 1 and just under a half. */
export function percent(n: number): string { return todo(); }
export function ordinal(n: number): string { return todo(); }
/** "Champions" for first, otherwise the ordinal. */
export function place(n: number): string { return todo(); }
/** "13 Aug 2016, City 2–1 Sunderland, home" */
export function describe(m: Match): string { return todo(); }
