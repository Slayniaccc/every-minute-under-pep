import { useCallback, useMemo, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { CHAPTERS } from "../lib/chapters";
import { CUPS, cupNote, cupRuns, cupScore, cupScorers, cupWon, everything } from "../lib/cups";
import { describe, formatDate, number, ordinal, outcome, place, plural, seasonLink } from "../lib/data";
import { useRedraw } from "../lib/hooks";
import { momentsAt, places } from "../lib/moments";
import { fee, movesIn, role } from "../lib/profiles";
import { YARN } from "../lib/scarf";
import type { CupMatch, CupRun, Data, Match, MoveType, Player, PlayerTotal } from "../lib/types";

const VENUE = { H: "home", A: "away", N: "neutral ground" };
const matchLink = (i: number) => `#match-${i + 1}`;
const playerLink = (p: Player) => `#player-${p.slug}`;
const margin = (m: Match) => m.for - m.against;
/** Without cup-players.json, totals for all competitions would only be the league again. */
const hasCupPlayers = (d: Data) => Object.keys(d.cupPlayers.players).length > 0;
const hasProfiles = (d: Data) => Object.keys(d.profiles).length > 0;

/** All ten seasons, with how far City went in everything. */
export function SeasonsPage({ data }: { data: Data }) {
  const titles = data.seasons.filter(s => s.place === 1).length;
  const cups = data.cups.filter(c => c.round === "Final" && cupWon(c)).length;
  return <main className="wrap seasons">
    <h2>{titles + cups} trophies in ten seasons</h2>
    <p>Pick a season to read its story. Coloured boxes are trophies.</p>
    <ol>{data.seasons.map((s, n) => <li key={s.name}><a href={seasonLink(s.name)}>
      <h3>{s.name}</h3>
      <strong>{CHAPTERS[n].title}</strong>
      <dl>
        <Finish n={n} name="League" won={s.place === 1}>{place(s.place)}, {s.points}</Finish>
        {cupRuns(data, n).map(r => <Finish key={r.comp} n={n} name={CUPS[r.comp]} won={r.won}>{r.reached}</Finish>)}
      </dl>
    </a></li>)}</ol>
    <p className="note">The number after the league place is points. The 2025 Club World Cup is counted with 2024/25.</p>
    {hasCupPlayers(data) && <Everyone data={data} />}
  </main>;
}

/** How far City went in one competition, in that season's yarn if they won it. */
function Finish({ n, name, won, children }: { n: number; name: string; won: boolean; children: ReactNode }) {
  const { yarn, text } = YARN[n];
  return <div style={won ? { background: yarn, color: text } : undefined}>
    <dt>{name}</dt>
    <dd>{won && <i className="diamond" />}{children}</dd>
  </div>;
}

function Everyone({ data }: { data: Data }) {
  const all = useMemo(() => everything(data), [data]);
  const cupsOnly = all.filter(t => !data.players.has(t.id))
    .sort((a, b) => b.matches - a.matches || a.name.localeCompare(b.name));
  return <section className="everyone">
    <h2>{all.length} players in all competitions</h2>
    <p>League, cups and Europe together, under Pep only.</p>
    <div className="tops two">
      <Ranking data={data} title="Most goals" list={ranked(all, "goals", 10)} of="goals" />
      <Ranking data={data} title="Most matches" list={ranked(all, "matches", 10)} of="matches" />
    </div>
    <h3 className="only">Never on the scarf</h3>
    <p>{cupsOnly.length} players appeared for Pep only in the cups or Europe, so they have no yarn.</p>
    <ul className="names">{cupsOnly.map(t =>
      <li key={t.id}>{t.name} <small>{plural(t.matches, "match", "matches")}</small></li>)}</ul>
  </section>;
}

type Count = "matches" | "goals";
/** The most goals or matches first. If level, whoever needed fewer matches. */
const ranked = (list: PlayerTotal[], of: Count, size: number) => list.filter(t => t[of])
  .sort((a, b) => b[of] - a[of] || a.matches - b.matches).slice(0, size);

/** A short ranking that links to player pages. Players who were only in the cups have no page. */
function Ranking({ data, title, list, of }: { data: Data; title: string; list: PlayerTotal[]; of: Count }) {
  return <div>
    <h3>{title}</h3>
    <ol>{list.map(t => {
      const p = data.players.get(t.id);
      return <li key={t.id}>{p
        ? <PlayerRow p={p} value={t[of]} />
        : <div><i /><span>{t.name}</span><b>{number(t[of])}</b></div>}</li>;
    })}</ol>
  </div>;
}

function PlayerRow({ p, value }: { p: Player; value: number }) {
  return <a href={playerLink(p)}><Swatch p={p} /><span>{p.name}</span><b>{number(value)}</b></a>;
}

const Swatch = ({ p }: { p: Player }) => <i style={{ background: YARN[p.firstSeason].yarn }} />;

/** One season. n is its index. */
export function SeasonPage({ data, n }: { data: Data; n: number }) {
  const season = data.seasons[n];
  const first = data.matches.findIndex(m => m.season === n);
  const matches = useMemo(() => data.matches.filter(m => m.season === n), [data, n]);
  const [won, drawn, lost] = record(matches);
  const total = (key: "for" | "against") => matches.reduce((sum, m) => sum + m[key], 0);

  return <main className="wrap chapter">
    <section>
      <h2>{CHAPTERS[n].title}</h2>
      <p className="lead">{CHAPTERS[n].text}</p>
      <dl className="figures">
        <div><dt>League</dt><dd>{place(season.place)}</dd></div>
        <div><dt>Points</dt><dd>{season.points}</dd></div>
        <div><dt>Won, drawn, lost</dt><dd>{won}, {drawn}, {lost}</dd></div>
        <div><dt>Goals for, against</dt><dd>{total("for")}, {total("against")}</dd></div>
      </dl>
      <div className="actions">
        <a className="button main" href={matchLink(first)}>See it on the scarf</a>
        <a className="button" href={`#title-race-${season.name.replace("/", "-")}`}>Replay the title race</a>
      </div>
    </section>
    <Places data={data} n={n} matches={matches} first={first} />
    <KeyMatches data={data} matches={matches} first={first} />
    <Cups data={data} n={n} matches={matches} />
    <Players data={data} n={n} matches={matches} />
    {hasProfiles(data) && <Transfers data={data} n={n} />}
    <nav className="turn" aria-label="Other seasons">
      {n > 0 ? <Turn data={data} n={n - 1} label="Before" /> : <span />}
      {n < data.seasons.length - 1 && <Turn data={data} n={n + 1} label="Next" />}
    </nav>
  </main>;
}

function Turn({ data, n, label }: { data: Data; n: number; label: string }) {
  const { name } = data.seasons[n];
  return <a href={seasonLink(name)}><small>{label}</small>{name}: {CHAPTERS[n].title}</a>;
}

/** How many were won, drawn and lost. */
const record = (list: { for: number; against: number }[]) =>
  (["won", "drawn", "lost"] as const).map(what => list.filter(m => outcome(m) === what).length);

const LINE = 190;    // height of the league places
const RESULTS = 90;  // height of the results under them
const MIDDLE = LINE + 45; // where a win goes up from and a defeat goes down from
const LABELS = 34;   // width of the labels on the left

/** City's league place after every match, with each result under it. */
function Places({ data, n, matches, first }: { data: Data; n: number; matches: Match[]; first: number }) {
  const at = useMemo(() => places(data, n), [data, n]);
  const [i, setI] = useState(matches.length - 1);
  // Drawn at the width it has, so the labels stay the same size on a phone.
  const [width, setWidth] = useState(358);
  const frame = useRef<HTMLElement>(null);
  useRedraw(frame, useCallback((w: number) => setWidth(w), []));

  const step = (width - LABELS) / matches.length;
  const lowest = Math.max(6, ...at);
  const x = (k: number) => LABELS + step * (k + 0.5);
  const y = (p: number) => 14 + (p - 1) / (lowest - 1) * (LINE - 28);

  const choose = (e: PointerEvent<SVGSVGElement>) => {
    const from = e.clientX - e.currentTarget.getBoundingClientRect().left;
    const k = Math.floor((from - LABELS) / step);
    setI(Math.max(0, Math.min(matches.length - 1, k)));
  };

  const m = matches[i];
  const daysTop = at.filter(p => p === 1).length;
  const half = matches.length / 2;
  return <section className="places" ref={frame}>
    <h2>{daysTop ? `Top after ${daysTop} of ${matches.length} matches` : "Never top of the table"}</h2>
    <p>City’s league place at the end of each day they played. Bars show each result: up for a win, down for a
      defeat, a short bar for a draw. Longer means a bigger score.</p>
    <svg viewBox={`0 0 ${width} ${LINE + RESULTS}`} role="img"
      aria-label={`City were ${ordinal(at[0])} after one match, ${ordinal(at[half - 1])} after ${half} and ${ordinal(at.at(-1)!)} at the end.`}
      onPointerDown={choose} onPointerMove={e => { if (e.buttons) choose(e); }}>
      {[1, Math.ceil((1 + lowest) / 2), lowest].map(p => <g key={p}>
        <line className="grid" x1={LABELS} x2={width} y1={y(p)} y2={y(p)} />
        <text x={0} y={y(p) + 6}>{ordinal(p)}</text>
      </g>)}
      <rect className="cursor" x={x(i) - step / 2} y={0} width={step} height={LINE + RESULTS} />
      <polyline points={at.map((p, k) => `${x(k)},${y(p)}`).join(" ")} />
      <circle cx={x(i)} cy={y(at[i])} r={6} />
      {matches.map((r, k) => <Bar key={k} m={r} x={x(k) - step * 0.36} width={step * 0.72} />)}
    </svg>
    <input id="season-match" type="range" min={0} max={matches.length - 1} value={i}
      onChange={e => setI(Number(e.target.value))}
      aria-label="Match of the season" aria-valuetext={`${describe(m)}. ${ordinal(at[i])} in the table`} />
    <p className="read">
      <strong>City {m.for}–{m.against} {m.opponent}</strong> {formatDate(m.date)}, {m.home ? "home" : "away"}. City ended
      the day {ordinal(at[i])}. <a href={matchLink(first + i)}>See who played</a>
    </p>
  </section>;
}

/** A win goes up, a defeat goes down and a draw is a short bar in the middle. */
function Bar({ m, x, width }: { m: Match; x: number; width: number }) {
  const what = outcome(m);
  if (what === "drawn") return <rect className={what} x={x} y={MIDDLE - 3} width={width} height={6} />;
  const height = 8 + 5 * Math.min(6, Math.abs(margin(m)));
  return <rect className={what} x={x} y={what === "won" ? MIDDLE - height : MIDDLE} width={width} height={height} />;
}

/** The biggest win, the heaviest defeat, hat-tricks and the day the title was won. */
function KeyMatches({ data, matches, first }: { data: Data; matches: Match[]; first: number }) {
  const rows = useMemo(() => {
    const best = [...matches].sort((a, b) => margin(b) - margin(a) || b.for - a.for)[0];
    const worst = [...matches].sort((a, b) => margin(a) - margin(b))[0];
    const joint = (m: Match) => matches.filter(x => margin(x) === margin(m)).length > 1;
    return matches.map((m, i) => {
      const why: string[] = [];
      if (m === best) why.push(joint(m) ? "Joint biggest win of the season" : "Biggest win of the season");
      if (m === worst) why.push(joint(m) ? "Joint heaviest defeat" : "Heaviest defeat");
      for (const { text } of momentsAt(data, first + i).events) {
        // Players' first and last matches are listed further down the page.
        if (!text.includes("league match under Pep")) why.push(text);
      }
      return { m, i, why };
    }).filter(row => row.why.length);
  }, [data, matches, first]);

  return <section>
    <h2>League matches to remember</h2>
    <ol className="key-matches">{rows.map(({ m, i, why }) => <li key={i}><a href={matchLink(first + i)}>
      <b className={outcome(m)}>{m.for}–{m.against}</b>
      <span>{m.opponent}, {m.home ? "home" : "away"}<small>{formatDate(m.date)}</small></span>
      <em>{why.join(". ")}</em>
    </a></li>)}</ol>
  </section>;
}

function Cups({ data, n, matches }: { data: Data; n: number; matches: Match[] }) {
  const runs = useMemo(() => cupRuns(data, n), [data, n]);
  const all = [...matches, ...runs.flatMap(r => r.matches)];
  const [won, drawn, lost] = record(all);
  return <section>
    <h2>The cups</h2>
    <p>In all competitions City played {all.length} matches: {won} won, {drawn} drawn and {lost} lost. Matches settled on
      penalties count as draws.</p>
    <div className="runs">{runs.map(r => <Run key={r.comp} run={r} scorers={cupScorers(data, n, r.comp)} />)}</div>
  </section>;
}

function Run({ run, scorers }: { run: CupRun; scorers: { name: string; goals: number }[] }) {
  return <section>
    <h3>{CUPS[run.comp]}
      <span className={run.won ? "won" : undefined}>{run.won && <i className="diamond" />}{run.reached}</span></h3>
    <ol>{run.matches.map(c => <li key={c.date}>
      <b className={outcome(c)}>{cupScore(c)}</b>
      <span>{c.opponent}<small>{cupDetails(c)}</small></span>
    </li>)}</ol>
    {scorers.length > 0 && <p className="note">
      Goals: {scorers.map(s => s.goals > 1 ? `${s.name} ${s.goals}` : s.name).join(", ")}
    </p>}
  </section>;
}

function cupDetails(c: CupMatch): string {
  const oneMatch = c.comp === "cs" || c.comp === "sc"; // so its round goes without saying
  return [!oneMatch && c.round, formatDate(c.date), VENUE[c.venue], cupNote(c)].filter(Boolean).join(", ");
}

interface LeagueTotal { p: Player; goals: number; assists: number; minutes: number }

/** Each player's league totals for one season. */
function leagueTotals(data: Data, matches: Match[]): LeagueTotal[] {
  const totals = new Map<string, LeagueTotal>();
  for (const a of matches.flatMap(m => m.played)) {
    const t = totals.get(a.player) ?? { p: data.players.get(a.player)!, goals: 0, assists: 0, minutes: 0 };
    t.goals += a.goals;
    t.assists += a.assists;
    t.minutes += a.minutes;
    totals.set(a.player, t);
  }
  return [...totals.values()];
}

function Players({ data, n, matches }: { data: Data; n: number; matches: Match[] }) {
  const league = useMemo(() => leagueTotals(data, matches), [data, matches]);
  const all = useMemo(() => everything(data, n), [data, n]);
  const withCups = hasCupPlayers(data);

  const top = (key: "goals" | "assists" | "minutes") => league.filter(t => t[key])
    .sort((a, b) => b[key] - a[key] || b.minutes - a.minutes).slice(0, 5);
  const lists = [["Goals", "goals"], ["Assists", "assists"], ["Minutes", "minutes"]] as const;

  const arrived = league.filter(t => t.p.firstSeason === n).sort((a, b) => b.minutes - a.minutes);
  const left = league.filter(t => data.matches[t.p.last].season === n).sort((a, b) => b.p.minutes - a.p.minutes);
  const job = (p: Player) => data.profiles[p.id] ? `${role(data.profiles[p.id])}, ` : "";

  return <section>
    <h2>The players</h2>
    <p>{withCups
      ? `City used ${league.length} in the league and ${all.length} in all competitions. These first lists are for the league.`
      : `City used ${league.length} in the league.`}</p>
    <div className="tops">{lists.map(([title, key]) => <div key={key}>
      <h3>{title}</h3>
      <ol>{top(key).map(t => <li key={t.p.id}><PlayerRow p={t.p} value={t[key]} /></li>)}</ol>
    </div>)}</div>
    {withCups && <>
      <h3 className="only">In all competitions</h3>
      <div className="tops two">
        <Ranking data={data} title="Goals" list={ranked(all, "goals", 5)} of="goals" />
        <Ranking data={data} title="Matches" list={ranked(all, "matches", 5)} of="matches" />
      </div>
    </>}
    <p className="note">Assists follow the fantasy game, which counts more of them than the official record does.</p>
    <div className="moves">
      <div>
        <h3>{n === 0 ? "Pep’s first players" : "New this season"}</h3>
        <p>{plural(arrived.length, "player")}, with their minutes this season. Their yarn
          is {YARN[n].name.toLowerCase()}.</p>
        <Names list={arrived.map(t => ({ p: t.p, text: `${job(t.p)}${number(t.minutes)} minutes` }))} />
      </div>
      {n < data.seasons.length - 1 && <div>
        <h3>Last league season under Pep</h3>
        <p>{plural(left.length, "player")}, with all their minutes under Pep.</p>
        <Names list={left.map(t => ({ p: t.p, text: `${number(t.p.minutes)} minutes` }))} />
      </div>}
    </div>
  </section>;
}

function Names({ list }: { list: { p: Player; text: string }[] }) {
  return <ul className="names">{list.map(({ p, text }) =>
    <li key={p.id}><a href={playerLink(p)}>{p.name}</a> <small>{text}</small></li>)}</ul>;
}

/** Transfers from June to May, for players who are on the scarf. */
function Transfers({ data, n }: { data: Data; n: number }) {
  const year = 2016 + n;
  const deals = (title: string, type: MoveType, word: string) =>
    <Deals title={title} word={word} moves={movesIn(data, `${year}-06-01`, `${year + 1}-06-01`, type)} />;
  return <section>
    <h2>Transfers</h2>
    <p>From June {year} to May {year + 1}, for players who are on the scarf.</p>
    <div className="tops">
      {deals("Signed", "signed", "from")}
      {deals("Left", "left", "to")}
      {deals("Out on loan", "loan", "to")}
    </div>
    <p className="note">Fees are estimates, from Transfermarkt or, for 2026, Wikipedia. If there’s no figure, he moved for
      free or the fee isn’t known.</p>
  </section>;
}

function Deals({ title, word, moves }: { title: string; word: string; moves: ReturnType<typeof movesIn> }) {
  return <div>
    <h3>{title}</h3>
    {moves.length ? <ul className="deals">{moves.map(({ p, m }) => <li key={p.id + m.date}><a href={playerLink(p)}>
      <Swatch p={p} />
      <span>{p.name}<small>{m.club && `${word} ${m.club}, `}{formatDate(m.date)}</small></span>
      <b>{fee(m, true)}</b>
    </a></li>)}</ul> : <p>No one.</p>}
  </div>;
}
