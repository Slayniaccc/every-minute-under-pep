// The shapes that more than one file uses. Match indexes run from 0 to 379, seasons from 0 (2016/17) to 9 (2025/26).

export type Position = "GK" | "DEF" | "MID" | "FWD";
export interface Season { name: string; place: number; points: number }
export interface Appearance { player: string; minutes: number; goals: number; assists: number; red: number }
export interface Match {
  season: number;
  date: string; // YYYY-MM-DD
  opponent: string;
  home: boolean;
  for: number;
  against: number;
  /** In scarf order: first season, then goalkeeper to forward, then most minutes. */
  played: Appearance[];
}
export interface Player {
  id: string;
  slug: string; // for links: "de-bruyne"
  name: string;
  position: Position;
  firstSeason: number;
  /** League totals. */
  matches: number;
  minutes: number;
  goals: number;
  /** The match indexes of his first and last league match. */
  first: number;
  last: number;
  /** His longest run of consecutive full matches, as match indexes. */
  run: { length: number; start: number; end: number };
}

export type CupId = "cl" | "fa" | "lc" | "cs" | "sc" | "cw";
/** "ot" is the Community Shield, Super Cup and Club World Cup together, for seasons where the source doesn't split them. */
export type CountedCup = CupId | "ot";
export interface CupMatch {
  season: number;
  comp: CupId;
  round: string;
  date: string;
  venue: "H" | "A" | "N";
  opponent: string;
  for: number;
  against: number;
  extra?: boolean;
  pens?: [number, number];
}
/** public/cup-players.json: [matches, goals] by player, season and cup. Ids starting with x never played in the league. */
export interface CupPlayers {
  players: Record<string, { name: string; cups: Record<string, Partial<Record<CountedCup, [number, number]>>> }>;
}
export interface Total { matches: number; goals: number }
export interface PlayerTotal extends Total { id: string; name: string }
export interface CupRun { comp: CupId; matches: CupMatch[]; won: boolean; reached: string }

export type MoveType = "academy" | "signed" | "borrowed" | "loan" | "left";
/** A transfer. Fees are in millions of pounds. The date can be a year alone, or empty for the academy. */
export interface Move { date: string; type: MoveType; club: string; gbp?: number }
export interface Profile {
  position: string; // "left-back", "attacking midfielder"
  born: string; // "" if not known, like place
  place: string;
  nation: string;
  moves: Move[];
}

/** [date, home team, away team, home goals, away goals]. Teams are indexes into LeagueSeason.teams. */
export type Result = [string, number, number, number, number];
export interface LeagueSeason { name: string; teams: string[]; deductions: Record<string, number>; matches: Result[] }
export interface Row { team: number; won: number; drawn: number; lost: number; for: number; against: number; points: number }

export interface Data {
  seasons: Season[];
  players: Map<string, Player>;
  matches: Match[];
  cups: CupMatch[];
  league: LeagueSeason[];
  /** These two are empty when their files don't load. */
  cupPlayers: CupPlayers;
  profiles: Record<string, Profile>;
}

export interface Yarn { name: string; yarn: string; text: string }
/** What is lit on the scarf: one player, two players, a season's new players, the matches against one club, or everything. */
export type Highlight =
  | { kind: "player"; id: string; other?: string }
  | { kind: "season"; n: number }
  | { kind: "opponent"; name: string }
  | null;
export type Picked = Extract<Highlight, { kind: "player" }>;
/** What the yarn's colour stands for. */
export type Look = "arrival" | "position" | "goals";
/** Where a player's yarn sits in a row, as fractions of its width, and his goals in the match. */
export interface Stretch { player: string; x: number; width: number; goals: number }

export interface Moment { text: string; trophy?: boolean }
/** What happened in a league match, and the cup matches before it (only at the start of a season) and after it. */
export interface Around { events: Moment[]; before: CupMatch[]; after: CupMatch[] }

export interface Stop { match: number; highlight: Highlight; title: string; text: string }
export interface Story {
  /** Which stop it is at, or null when the story is closed. */
  step: number | null;
  playing: boolean;
  /** Open at the first stop, playing. Also used for "Play again". */
  start(): void;
  /** Previous and next: go to a stop and keep playing. */
  go(step: number): void;
  /** Pause or continue. */
  toggle(): void;
  /** Close it. The page decides what to light next. */
  close(): void;
}
