import { useMemo, useState } from "react";
import { formatDate, ordinal, plural, seasonLink } from "../lib/data";
import { compare, costlyWins, table } from "../lib/race";
import type { LeagueSeason, Result, Row } from "../lib/types";

const MOST_GOALS = 15;

/** Changed scores, by index into the season's matches. */
type Changes = Record<number, [number, number]>;
/** What the reader has done to a season. open is the match being changed. */
interface Edits { season: LeagueSeason; changes: Changes; team: number; open: number | null }

const cityOf = (s: LeagueSeason) => s.teams.indexOf("Manchester City");
const untouched = (season: LeagueSeason): Edits => ({ season, changes: {}, team: cityOf(season), open: null });

/** season is a name like "2018/19". Anything else falls back to 2018/19. */
export function RacePage({ seasons, season }: { seasons: LeagueSeason[]; season: string }) {
  const s = seasons.find(x => x.name === season) ?? seasons.find(x => x.name === "2018/19")!;
  const [edits, setEdits] = useState(() => untouched(s));
  // Reset here, not with a key: a key would rebuild the season menu and drop the keyboard's place in it.
  if (edits.season !== s) setEdits(untouched(s));

  const { changes, team, open } = edits;
  const update = (part: Partial<Edits>) => setEdits(e => ({ ...e, ...part }));
  const results = useMemo(
    () => s.matches.map((m, i): Result => changes[i] ? [m[0], m[1], m[2], ...changes[i]] : m),
    [s, changes],
  );
  const real = useMemo(() => table(s, s.matches), [s]);
  const now = useMemo(() => table(s, results), [s, results]);
  const count = Object.keys(changes).length;

  const change = (i: number, score: [number, number]) => {
    const next = { ...changes, [i]: score };
    const [, , , home, away] = s.matches[i];
    if (score[0] === home && score[1] === away) delete next[i];
    update({ changes: next });
  };

  return <main className="wrap race">
    <Ask seasons={seasons} s={s} real={real} count={count} update={update} />
    <p className="verdict" role="status">
      <strong>{verdict(s, real, now, count)}.</strong>{" "}
      {count ? `${plural(count, "result")} changed.` : "These are the real results."}
    </p>
    <Standings s={s} real={real} now={now} team={team} choose={t => update({ team: t, open: null })} />
    <section className="fixtures" aria-labelledby="fixtures">
      <div className="head">
        <h2 id="fixtures">Results</h2>
        <select id="race-team" aria-label="Team" value={team}
          onChange={e => update({ team: Number(e.target.value), open: null })}>
          {s.teams.map((name, t) => <option key={name} value={t}>{name}</option>)}
        </select>
      </div>
      <ul>{results.map((m, i) => (m[1] === team || m[2] === team) &&
        <Fixture key={i} s={s} match={m} was={changes[i] && s.matches[i]} open={open === i}
          toggle={() => update({ open: open === i ? null : i })} change={score => change(i, score)} />)}</ul>
    </section>
  </main>;
}

function verdict(s: LeagueSeason, real: Row[], now: Row[], count: number): string {
  const [first, second] = now;
  const name = s.teams[first.team];
  if (compare(first, second) === 0) return `${name} and ${s.teams[second.team]} can’t be separated`;

  const points = first.points - second.points;
  const sameDifference = first.for - first.against === second.for - second.against;
  const by = points ? `by ${plural(points, "point")}` : sameDifference ? "on goals scored" : "on goal difference";
  const win = first.team !== real[0].team ? "win" : count ? "still win" : "won";
  return `${name} ${win} the title ${by}`;
}

/** What the page is for, how close the real race was, and the main buttons. */
function Ask({ seasons, s, real, count, update }: {
  seasons: LeagueSeason[]; s: LeagueSeason; real: Row[]; count: number; update: (part: Partial<Edits>) => void;
}) {
  const { champion, wins, costly, winners } = useMemo(() => costlyWins(s), [s]);
  const cityPlace = real.findIndex(r => r.team === cityOf(s));
  const behind = real[0].points - real[cityPlace].points;
  const champions = s.teams[champion];

  const showOne = () => {
    const i = costly.at(-1)!;
    const goals = Math.max(s.matches[i][3], s.matches[i][4]);
    update({ team: champion, open: i, changes: { [i]: [goals, goals] } });
  };

  return <div className="ask">
    <h2>Change a result, see who wins the league</h2>
    {cityPlace > 0 &&
      <p>City finished {s.name} {ordinal(cityPlace + 1)}, {plural(behind, "point")} behind {champions}.</p>}
    {costly.length > 0
      ? <p>In {s.name}, {costly.length === wins
        ? `turning any one of ${champions}’s ${wins} wins`
        : `turning one of ${costly.length} of ${champions}’s ${wins} wins`} into a draw would have
        given {winners.map(t => s.teams[t]).join(" or ")} the title.</p>
      : <p>In {s.name}, {champions} won by enough that turning any one of their wins into a draw wouldn’t have cost
        them the title. It takes more than that.</p>}
    <div className="actions">
      <select id="race-season" aria-label="Season" value={s.name}
        onChange={e => { location.hash = `title-race-${e.target.value.replace("/", "-")}`; }}>
        {seasons.map(x => <option key={x.name}>{x.name}</option>)}
      </select>
      <a className="button" href={seasonLink(s.name)}>City’s {s.name}</a>
      {costly.length > 0 && <button onClick={showOne}>Show me one</button>}
      <SoftButton off={!count} onClick={() => update({ changes: {}, open: null })}>Undo all changes</SoftButton>
    </div>
  </div>;
}

/** A button that can switch off under the reader's finger. With `disabled`, the keyboard would lose its place. */
function SoftButton({ off, onClick, label, children }: {
  off: boolean; onClick: () => void; label?: string; children: React.ReactNode;
}) {
  return <button aria-disabled={off} aria-label={label} onClick={() => { if (!off) onClick(); }}>{children}</button>;
}

function Standings({ s, real, now, team, choose }: {
  s: LeagueSeason; real: Row[]; now: Row[]; team: number; choose: (team: number) => void;
}) {
  const deductions = Object.entries(s.deductions);
  return <section className="standings" aria-label="Table">
    <table>
      <thead><tr>
        <th scope="col"><span className="sr">Place</span></th>
        <th scope="col">Team</th>
        <th scope="col"><abbr title="Won">W</abbr></th>
        <th scope="col"><abbr title="Drawn">D</abbr></th>
        <th scope="col"><abbr title="Lost">L</abbr></th>
        <th scope="col"><abbr title="Goal difference">GD</abbr></th>
        <th scope="col"><abbr title="Points">Pts</abbr></th>
      </tr></thead>
      <tbody>{now.map((r, i) => {
        const was = real.findIndex(x => x.team === r.team);
        const moved = was !== i;
        return <tr key={r.team} className={[i === 0 && "first", moved && "moved"].filter(Boolean).join(" ")}>
          <td>{i + 1}</td>
          <th scope="row">
            <button aria-pressed={team === r.team} onClick={() => choose(r.team)}>{s.teams[r.team]}</button>
            {moved && <small>was {ordinal(was + 1)}</small>}
          </th>
          <td>{r.won}</td>
          <td>{r.drawn}</td>
          <td>{r.lost}</td>
          <td>{signed(r.for - r.against)}</td>
          <td><b>{r.points}</b></td>
        </tr>;
      })}</tbody>
    </table>
    {deductions.length > 0 && <p className="note">
      Includes points taken away by the league: {deductions.map(([name, points]) => `${name} ${points}`).join(", ")}.
    </p>}
  </section>;
}

const signed = (n: number) => (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n);

/** One result. was is the real one, if this has been changed. */
function Fixture({ s, match, was, open, toggle, change }: {
  s: LeagueSeason; match: Result; was?: Result; open: boolean;
  toggle: () => void; change: (score: [number, number]) => void;
}) {
  const [date, home, away, homeGoals, awayGoals] = match;
  return <li className={was && "changed"}>
    <button aria-expanded={open} onClick={toggle}>
      <span>{s.teams[home]}</span><b>{homeGoals}–{awayGoals}</b><span>{s.teams[away]}</span>
      <small>{formatDate(date)}{was && `, was ${was[3]}–${was[4]}`}</small>
    </button>
    {open && <div className="edit">
      <Goals team={s.teams[home]} goals={homeGoals} set={n => change([n, awayGoals])} />
      <Goals team={s.teams[away]} goals={awayGoals} set={n => change([homeGoals, n])} />
    </div>}
  </li>;
}

function Goals({ team, goals, set }: { team: string; goals: number; set: (goals: number) => void }) {
  return <div role="group" aria-label={`${team} goals`}>
    <SoftButton label={`One goal fewer for ${team}`} off={goals === 0} onClick={() => set(goals - 1)}>−</SoftButton>
    <output>{goals}</output>
    <SoftButton label={`One goal more for ${team}`} off={goals === MOST_GOALS} onClick={() => set(goals + 1)}>+</SoftButton>
  </div>;
}
