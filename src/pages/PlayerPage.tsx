import { useCallback, useMemo, useRef, type ReactNode } from "react";
import { CUPS, cupTotal } from "../lib/cups";
import { formatDate, number, outcome, percent, plural, seasonLink, together } from "../lib/data";
import { useRedraw } from "../lib/hooks";
import { ageOn, moveDate, moveText, role } from "../lib/profiles";
import { YARN, drawStrip, mix } from "../lib/scarf";
import type { Appearance, CupId, Data, Match, Move, Player, Profile, Total } from "../lib/types";

const POSITION = { GK: "goalkeeper", DEF: "defender", MID: "midfielder", FWD: "forward" };
const SEASON_MINUTES = 38 * 90;

interface Game { index: number; match: Match; his: Appearance }

/** One player. */
export function PlayerPage({ data, player }: { data: Data; player: Player }) {
  const games = useMemo(() => data.matches.flatMap((match, index): Game[] => {
    const his = match.played.find(a => a.player === player.id);
    return his ? [{ index, match, his }] : [];
  }), [data, player]);
  const profile = data.profiles[player.id];
  const hasCups = Object.keys(data.cupPlayers.players).length > 0;

  return <main className="wrap person">
    <section>
      <Intro data={data} player={player} games={games} />
      <Figures data={data} player={player} games={games} hasCups={hasCups} />
      <div className="actions">
        <a className="button main" href={`#${player.slug}`}>See him on the scarf</a>
        <ChoosePlayer data={data} player={player} />
      </div>
    </section>
    {profile && <Transfers moves={profile.moves} />}
    <Strip data={data} player={player} />
    <LeagueSeasons data={data} player={player} games={games} />
    {hasCups && <Competitions data={data} player={player} />}
    <BestMatches games={games} />
    <Teammates data={data} player={player} />
  </main>;
}

interface PlayerProps { data: Data; player: Player }
interface GamesProps extends PlayerProps { games: Game[] }

function Intro({ data, player, games }: GamesProps) {
  const profile = data.profiles[player.id];
  const cups = cupTotal(data, player.id).matches;
  const yarn = YARN[player.firstSeason];
  return <>
    <p className="lead">
      {player.name} played {plural(player.matches, "league match", "league matches")} for City under Pep
      {!profile && `, listed as a ${POSITION[player.position]}`}. {wins(games)}
      {cups > 0 && ` He played ${cups} more in the cups and Europe.`}
    </p>
    {profile && <p className="moved">{whoHeIs(profile, games)}</p>}
    <p className="yarn-note" style={{ background: yarn.yarn, color: yarn.text }}>
      <strong>{yarn.name}</strong> His yarn is this colour because he first played in the league for Pep
      in {data.seasons[player.firstSeason].name}.
    </p>
  </>;
}

function wins(games: Game[]) {
  const won = games.filter(g => outcome(g.match) === "won").length;
  if (games.length === 1) return won ? "City won it." : "City didn’t win it.";
  if (!won) return "City won none of them.";
  return `City won ${won} of them, or ${Math.round(won / games.length * 100)}%.`;
}

function whoHeIs(p: Profile, games: Game[]) {
  const job = role(p);
  const the = /^(Netherlands|United)/.test(p.nation) ? "the " : "";
  const [first, last] = [games[0], games.at(-1)!].map(g => ageOn(p.born, g.match.date));
  return [
    `He’s ${/^[aeiou]/.test(job) ? "an" : "a"} ${job} from ${the}${p.nation}, born in ${p.place} on ${formatDate(p.born)}.`,
    build(p),
    `He was ${first} in his first league match for Pep${last === first ? "" : ` and ${last} in his last`}.`,
  ].filter(Boolean).join(" ");
}

/** His foot and height, when they're known. */
function build({ foot, height }: Profile) {
  const tall = height > 0 && `${(height / 100).toFixed(2)} m tall`;
  if (foot === "both") return `He uses both feet${tall ? ` and is ${tall}` : ""}.`;
  const parts = [foot && `${foot}-footed`, tall].filter(Boolean);
  return parts.length ? `He’s ${parts.join(" and ")}.` : "";
}

function Figures({ data, player, games, hasCups }: GamesProps & { hasCups: boolean }) {
  const cups = cupTotal(data, player.id);
  const total = (of: "assists" | "red") => games.reduce((sum, g) => sum + g.his[of], 0);
  const reds = total("red");
  // Without the cup file these are league figures, so they can't say "all".
  const scope = hasCups ? "All" : "League";
  return <dl className="figures">
    <Figure name={`${scope} matches`}>{player.matches + cups.matches}</Figure>
    <Figure name={`${scope} goals`}>{player.goals + cups.goals}</Figure>
    <Figure name="League minutes">{number(player.minutes)}</Figure>
    <Figure name="League assists">{total("assists")}</Figure>
    <Figure name="Longest run of full matches">{player.run.length}</Figure>
    {player.goals >= 20 &&
      <Figure name="Minutes for each league goal">{number(Math.round(player.minutes / player.goals))}</Figure>}
    {reds > 0 && <Figure name="League red cards">{reds}</Figure>}
  </dl>;
}

function Figure({ name, children }: { name: string; children: ReactNode }) {
  return <div><dt>{name}</dt><dd>{children}</dd></div>;
}

function ChoosePlayer({ data, player }: PlayerProps) {
  const everyone = [...data.players.values()].sort((a, b) => a.name.localeCompare(b.name));
  return <select aria-label="Another player" value={player.slug}
    onChange={e => { location.hash = `player-${e.target.value}`; }}>
    {everyone.map(p => <option key={p.id} value={p.slug}>{p.name}</option>)}
  </select>;
}

function Transfers({ moves }: { moves: Move[] }) {
  return <section>
    <h2>Transfers</h2>
    <ol className="timeline">
      {moves.map(m => <li key={m.date + m.type} className={m.type}>
        <time dateTime={m.date}>{moveDate(m)}</time>
        <span>{moveText(m)}</span>
      </li>)}
    </ol>
    {moves.some(m => m.type !== "academy") && <p className="note">
      Fees are estimates, from Transfermarkt or, for 2026, Wikipedia. If there’s no figure, he moved for free or the fee
      isn’t known.
    </p>}
  </section>;
}

/** The whole scarf laid small, with only his yarn at full strength. */
function Strip({ data, player }: PlayerProps) {
  const box = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const draw = useCallback((width: number) => {
    const el = canvas.current!;
    const row = 2;
    el.width = Math.round(width * Math.min(2, window.devicePixelRatio || 1));
    el.height = data.matches.length * row;
    const edge = mix(YARN[0].yarn, "#000000", 0.6);
    drawStrip(el.getContext("2d")!, data, { kind: "player", id: player.id }, { x: 0, y: 0, width: el.width, row }, edge);
  }, [data, player]);
  useRedraw(box, draw);
  return <section ref={box} className="strip">
    <canvas ref={canvas} role="img" aria-label={`The whole scarf, with ${player.name}’s minutes picked out`} />
    <p className="note">All 380 matches, from August 2016 at the top to May 2026 at the bottom.</p>
  </section>;
}

/** A table cell with a bar. The bar is drawn against the longest one; the text gives the share itself. */
function ShareCell({ share, width = share, player }: { share: number; width?: number; player: Player }) {
  return <td>
    <span className="sr">{percent(share * 100)}%</span>
    <span className="share-bar" aria-hidden="true">
      <i style={{ width: `${Math.min(1, width) * 100}%`, background: YARN[player.firstSeason].yarn }} />
    </span>
  </td>;
}

function LeagueSeasons({ data, player, games }: GamesProps) {
  const seasons = data.seasons.map(({ name }, n) => {
    const his = games.filter(g => g.match.season === n).map(g => g.his);
    const total = (of: "minutes" | "goals" | "assists") => his.reduce((sum, a) => sum + a[of], 0);
    return { name, matches: his.length, minutes: total("minutes"), goals: total("goals"), assists: total("assists") };
  }).filter(s => s.matches);
  return <section>
    <h2>The league, season by season</h2>
    <p>The bar is his share of the {number(SEASON_MINUTES)} minutes in a full league season.</p>
    <table className="career">
      <thead><tr>
        <th scope="col">Season</th>
        <th scope="col"><span className="sr">Share of minutes</span></th>
        <th scope="col">Mins</th>
        <th scope="col">Goals</th>
        <th scope="col">Assists</th>
      </tr></thead>
      <tbody>{seasons.map(s => <tr key={s.name}>
        <th scope="row"><a href={seasonLink(s.name)}>{s.name}</a></th>
        <ShareCell share={s.minutes / SEASON_MINUTES} player={player} />
        <td>{number(s.minutes)}</td>
        <td>{s.goals}</td>
        <td>{s.assists}</td>
      </tr>)}</tbody>
    </table>
    <p className="note">Assists follow the fantasy game, which counts more of them than the official record does.</p>
  </section>;
}

function Competitions({ data, player }: PlayerProps) {
  const cups = (Object.keys(CUPS) as CupId[])
    .map(comp => ({ name: CUPS[comp], ...cupTotal(data, player.id, undefined, comp) }))
    .filter(c => c.matches);
  const rows: (Total & { name: string })[] = [{ name: "League", matches: player.matches, goals: player.goals }, ...cups];
  const sum = (of: keyof Total) => rows.reduce((total, r) => total + r[of], 0);
  const matches = sum("matches"), most = Math.max(...rows.map(r => r.matches));
  return <section>
    <h2>Every competition</h2>
    <table className="career">
      <thead><tr>
        <th scope="col">Competition</th>
        <th scope="col"><span className="sr">Share of matches</span></th>
        <th scope="col">Matches</th>
        <th scope="col">Goals</th>
      </tr></thead>
      <tbody>{rows.map(r => <tr key={r.name}>
        <th scope="row">{r.name}</th>
        <ShareCell share={r.matches / matches} width={r.matches / most} player={player} />
        <td>{r.matches}</td>
        <td>{r.goals}</td>
      </tr>)}</tbody>
      <tfoot><tr><th scope="row">All</th><td /><td>{matches}</td><td>{sum("goals")}</td></tr></tfoot>
    </table>
  </section>;
}

/** Up to six matches with two or more goals and assists between them. */
function BestMatches({ games }: { games: Game[] }) {
  const both = ({ his }: Game) => his.goals + his.assists;
  const best = games.filter(g => both(g) > 1)
    .sort((a, b) => both(b) - both(a) || b.his.goals - a.his.goals || a.index - b.index)
    .slice(0, 6);
  if (!best.length) return null;
  return <section>
    <h2>Best league matches</h2>
    <ol className="key-matches">{best.map(({ index, match: m, his }) => <li key={index}>
      <a href={`#match-${index + 1}`}>
        <b className={outcome(m)}>{m.for}–{m.against}</b>
        <span>{m.opponent}, {m.home ? "home" : "away"}<small>{formatDate(m.date)}</small></span>
        <em>{[his.goals && plural(his.goals, "goal"), his.assists && plural(his.assists, "assist")]
          .filter(Boolean).join(", ")}</em>
      </a>
    </li>)}</ol>
  </section>;
}

function Teammates({ data, player }: PlayerProps) {
  const most = useMemo(() => [...data.players.values()].filter(p => p !== player)
    .map(mate => ({ mate, matches: together(data, player.id, mate.id).matches }))
    .sort((a, b) => b.matches - a.matches)
    .slice(0, 6), [data, player]);
  return <section>
    <h2>In the team with him most</h2>
    <p>League matches they both played in. Pick one to compare them on the scarf.</p>
    <ol className="top">{most.map(({ mate, matches }) => <li key={mate.id}>
      <a href={`#${player.slug}-and-${mate.slug}`}>
        <span>{mate.name}</span>
        <span className="bar" aria-hidden="true">
          <i style={{ width: `${matches / player.matches * 100}%`, background: YARN[mate.firstSeason].yarn }} />
        </span>
        <b>{matches}</b>
      </a>
    </li>)}</ol>
  </section>;
}
