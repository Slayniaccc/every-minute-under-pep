import type { CupMatch, CupPlayers, Data, LeagueSeason, Match, Player, Position, Profile, Season } from "./types";

/** 11 players for 90 minutes. */
export const FULL_MATCH = 990;

export const POSITIONS: Position[] = ["GK", "DEF", "MID", "FWD"];

/** public/clubs/man-city.json. Appearances aren't in scarf order yet. */
interface LeagueFile {
  seasons: Season[];
  players: Record<string, { name: string; position: Position; first_season: number }>;
  matches: Match[];
}

const files = new Map<string, Promise<unknown>>();

/** Loads a JSON file from public/ once. A failed load can be tried again. */
export function loadFile<T>(path: string): Promise<T> {
  let file = files.get(path);
  if (!file) {
    file = fetchJson(path);
    file.catch(() => files.delete(path));
    files.set(path, file);
  }
  return file as Promise<T>;
}

async function fetchJson(path: string): Promise<unknown> {
  const response = await fetch(`./${path}`);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
}

/** Everything the pages need. The site still works if cup-players.json or profiles.json doesn't load. */
export async function loadData(): Promise<Data> {
  const [file, league, cups, cupPlayers, profiles] = await Promise.all([
    loadFile<LeagueFile>("clubs/man-city.json"),
    loadFile<LeagueSeason[]>("results.json"),
    loadFile<CupMatch[]>("cups.json"),
    loadFile<CupPlayers>("cup-players.json").catch((): CupPlayers => ({ players: {} })),
    loadFile<Record<string, Profile>>("profiles.json").catch((): Record<string, Profile> => ({})),
  ]);
  const players = addUpPlayers(file);
  return { seasons: file.seasons, players, matches: inScarfOrder(file.matches, players), league, cups, cupPlayers, profiles };
}

function addUpPlayers(file: LeagueFile): Map<string, Player> {
  const players = new Map<string, Player>();
  const streaks = new Map<string, Player["run"]>();

  file.matches.forEach((match, i) => {
    for (const a of match.played) {
      const player = players.get(a.player) ?? newPlayer(file, a.player, i);
      players.set(player.id, player);
      player.matches++;
      player.minutes += a.minutes;
      player.goals += a.goals;
      player.last = i;

      if (a.minutes < 90) continue;
      const before = streaks.get(player.id);
      // Missing a match, or being taken off, starts the count again.
      const start = before?.end === i - 1 ? before.start : i;
      const streak = { length: i - start + 1, start, end: i };
      streaks.set(player.id, streak);
      if (streak.length > player.run.length) player.run = streak;
    }
  });
  return players;
}

function newPlayer(file: LeagueFile, id: string, match: number): Player {
  const { name, position, first_season } = file.players[id];
  return {
    id, slug: slugify(name), name, position, firstSeason: first_season,
    matches: 0, minutes: 0, goals: 0,
    first: match, last: match,
    run: { length: 0, start: match, end: match },
  };
}

/** Every row lists players in the same order, so colours line up from match to match. */
function inScarfOrder(matches: Match[], players: Map<string, Player>): Match[] {
  const order = [...players.values()].sort((a, b) =>
    a.firstSeason - b.firstSeason
    || POSITIONS.indexOf(a.position) - POSITIONS.indexOf(b.position)
    || b.minutes - a.minutes);
  const rank = new Map(order.map((p, i) => [p.id, i]));
  return matches.map(m => ({ ...m, played: m.played.toSorted((a, b) => rank.get(a.player)! - rank.get(b.player)!) }));
}

// Letters that don't split into a plain letter and an accent.
const LETTERS: Record<string, string> = { ø: "o", đ: "d", ł: "l", ı: "i", æ: "ae", ß: "ss" };

/** A name for links: "Gündoğan" gives "gundogan". */
export function slugify(name: string): string {
  return name.toLowerCase()
    .normalize("NFD").replace(/\p{M}/gu, "")
    .replace(/[øđłıæß]/g, letter => LETTERS[letter])
    .replace(/['’.]/g, "")
    .replace(/[^a-z0-9]+/g, "-");
}

/** "2017/18" gives "#season-2017-18". */
export function seasonLink(name: string): string {
  return `#season-${name.replace("/", "-")}`;
}

/** Percent of a season's minutes that went to players from 2016/17. */
export function firstTeamShare(d: Data, season: number): number {
  let all = 0, first = 0;
  for (const match of d.matches) {
    if (match.season !== season) continue;
    for (const a of match.played) {
      all += a.minutes;
      if (d.players.get(a.player)!.firstSeason === 0) first += a.minutes;
    }
  }
  return first / all * 100;
}

/** The indexes of City's matches against one club. */
export function against(d: Data, opponent: string): number[] {
  return d.matches.flatMap((m, i) => m.opponent === opponent ? [i] : []);
}

/** The index of a season's last match. */
export function lastOfSeason(d: Data, n: number): number {
  return d.matches.findLastIndex(m => m.season === n);
}

/** What two players did in the matches they both played in. minutes and goals are [a, b]. */
export function together(d: Data, a: string, b: string):
  { matches: number; won: number; minutes: number[]; goals: number[]; first?: number; last?: number } {
  const total = { matches: 0, won: 0, minutes: [0, 0], goals: [0, 0], first: undefined as number | undefined, last: undefined as number | undefined };
  d.matches.forEach((match, i) => {
    const one = match.played.find(x => x.player === a);
    const two = match.played.find(x => x.player === b);
    if (!one || !two) return;
    total.matches++;
    if (outcome(match) === "won") total.won++;
    total.minutes[0] += one.minutes;
    total.minutes[1] += two.minutes;
    total.goals[0] += one.goals;
    total.goals[1] += two.goals;
    total.first ??= i;
    total.last = i;
  });
  return total;
}

export function outcome(m: { for: number; against: number }): "won" | "drawn" | "lost" {
  if (m.for === m.against) return "drawn";
  return m.for > m.against ? "won" : "lost";
}

/** "13 Aug 2016", or "Sat, 13 Aug 2016" with the weekday. */
export function formatDate(iso: string, weekday = false): string {
  // Reading and showing the date in UTC keeps it the same day in every time zone.
  return new Date(iso).toLocaleDateString("en-GB", {
    weekday: weekday ? "short" : undefined,
    day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
  });
}

/** 1234 gives "1,234". */
export function number(n: number): string {
  return n.toLocaleString("en-GB");
}

/** plural(2, "match", "matches") gives "2 matches". */
export function plural(n: number, word: string, many = word + "s"): string {
  return `${number(n)} ${n === 1 ? word : many}`;
}

/** Whole percents, without the sign, except just under 1 and just under a half. */
export function percent(n: number): string {
  if (n > 0 && n < 1) return "<1";
  // 49.7 as "50" would hide which side of a half it is on. Cutting, not rounding, keeps 49.97 below 50 too.
  if (n >= 49.5 && n < 50) return (Math.floor(n * 10) / 10).toFixed(1);
  return String(Math.round(n));
}

export function ordinal(n: number): string {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  return n + (teen ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th");
}

/** "Champions" for first, otherwise the ordinal. */
export function place(n: number): string {
  return n === 1 ? "Champions" : ordinal(n);
}

/** "13 Aug 2016, City 2–1 Sunderland, home" */
export function describe(m: Match): string {
  return `${formatDate(m.date)}, City ${m.for}–${m.against} ${m.opponent}, ${m.home ? "home" : "away"}`;
}
