import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { cupText } from "../lib/cups";
import {
  against, describe, firstTeamShare, formatDate, number, outcome, percent, place, plural, seasonLink, slugify, together,
} from "../lib/data";
import { GuideDialog } from "./Guide";
import { useRedraw } from "../lib/hooks";
import { momentsAt } from "../lib/moments";
import { arrival, departure, moveText } from "../lib/profiles";
import {
  GUTTER, KEYS, PAIR, ROW, YARN, bandAt, drawScarf, hasEdge, matchAt, rowTop, scarfHeight, stretches, yarnOf,
} from "../lib/scarf";
import { ShareDialog } from "../story/share";
import { buildStory } from "../story/story";
import { Icon, StoryPanel } from "../story/StoryPanel";
import type { Data, Highlight, Look, Match, Picked, Player, Profile } from "../lib/types";
import { useStory } from "../story/useStory";

type Show = (h: Highlight) => void;
type GoTo = (match: number) => void;

/** What an address can light. */
type Linked = Exclude<Highlight, { kind: "season" } | null>;
const AGAINST = "against-";

/** "de-bruyne-and-rodri" gives both players and "against-liverpool" the club. A name that isn't there gives null. */
function fromSlug(d: Data, slug: string): Linked | null {
  if (slug.startsWith(AGAINST)) {
    const match = d.matches.find(m => AGAINST + slugify(m.opponent) === slug);
    return match ? { kind: "opponent", name: match.opponent } : null;
  }
  const find = (s: string) => [...d.players.values()].find(p => p.slug === s);
  const [a, b, ...rest] = slug.split("-and-").map(find);
  if (!a || rest.length) return null;
  if (!slug.includes("-and-")) return { kind: "player", id: a.id };
  return b && a !== b ? { kind: "player", id: a.id, other: b.id } : null;
}

/** "" when no player or opponent is picked. */
function toSlug(d: Data, h: Highlight): string {
  if (h?.kind === "opponent") return AGAINST + slugify(h.name);
  if (h?.kind !== "player") return "";
  const one = d.players.get(h.id)!.slug;
  return h.other ? `${one}-and-${d.players.get(h.other)!.slug}` : one;
}

/** Where a link opens: a player's first match, the first that both played in, or the first against the club. */
function firstMatch(d: Data, h: Linked): number {
  if (h.kind === "opponent") return against(d, h.name)[0];
  const both = h.other ? together(d, h.id, h.other).first : undefined;
  return both ?? d.players.get(h.id)!.first;
}

/** players is what follows # in the address: "", "de-bruyne", "de-bruyne-and-rodri" or "against-liverpool". start is a match index, from #match-76. */
export function ScarfPage({ data, players, start }: { data: Data; players: string; start: number | null }) {
  const [index, setIndex] = useState(0);
  const [highlight, setHighlight] = useState<Highlight>(() => fromSlug(data, players));
  const [look, setLook] = useState<Look>("arrival");
  const [sharing, setSharing] = useState(false);
  const [guide, setGuide] = useState(false);
  const track = useRef<HTMLDivElement>(null);
  const needle = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);

  // The needle's place on screen decides the match. Nothing else sets it, so the two can't disagree.
  const readNeedle = useCallback(() => {
    const y = needle.current!.getBoundingClientRect().top - track.current!.getBoundingClientRect().top;
    setIndex(matchAt(data, y));
  }, [data]);
  useEffect(() => {
    let frame = 0;
    const queue = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(readNeedle); };
    addEventListener("scroll", queue, { passive: true });
    addEventListener("resize", queue);
    readNeedle();
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", queue);
      removeEventListener("resize", queue);
    };
  }, [readNeedle]);

  /** The scroll position that puts the middle of a match's row on the needle. */
  const scrollFor = useCallback((match: number) => {
    const top = track.current!.getBoundingClientRect().top + scrollY;
    const needleOnScreen = parseFloat(getComputedStyle(needle.current!).top);
    return top + rowTop(data, match) + ROW / 2 - needleOnScreen;
  }, [data]);
  const scrollToMatch = useCallback((match: number) => {
    scrollTo({ top: scrollFor(match), behavior: "instant" });
    readNeedle(); // now, not at the next frame, or the slider would jump back in between
  }, [scrollFor, readNeedle]);

  const stops = useMemo(() => buildStory(data), [data]);
  const story = useStory(stops, scrollFor, setHighlight);
  const telling = story.step !== null;

  // Whatever the reader does by hand goes through these, so it always closes the story.
  // The share window shows what was lit before, so it closes too.
  const show: Show = h => { story.close(); setSharing(false); setHighlight(h); };
  const goTo: GoTo = match => {
    if (telling) show(null);
    scrollToMatch(match);
  };
  const follow = (id: string) => show({ kind: "player", id });
  const focusSlider = () => panel.current!.querySelector("input")!.focus({ preventScroll: true });
  // The button that ends it goes away, so the slider that comes back takes the focus.
  const endStory = () => { flushSync(() => show(null)); focusSlider(); };
  /** For the guide, and the buttons below the scarf. The focus goes along, or the next Tab would jump back to the button. */
  const visit = (match: number, player?: string) => {
    flushSync(() => { goTo(match); if (player) follow(player); });
    focusSlider();
  };
  /** A colour chosen in the guide, from the first match it is in. */
  const showColour: Show = h => {
    setLook("arrival");
    if (h?.kind === "season") visit(data.matches.findIndex(m => m.season === h.n));
    show(h); // last, because leaving a story clears what is lit
  };
  const pick = (id: string) => {
    const already = highlight?.kind === "player" && highlight.id === id && !highlight.other;
    if (already) show(null); else follow(id);
  };

  // The picked player or opponent goes into the address. The story's players don't: the reader didn't pick them.
  const slug = toSlug(data, highlight);
  useEffect(() => {
    if (telling) return;
    const now = location.hash;
    const saysNobody = /^(#man-city|#match-.*)?$/i.test(now); // App doesn't mind capitals either
    if (slug ? now === `#${slug}` : saysNobody) return;
    location.replace(`#${slug || "man-city"}`);
  }, [slug, telling]);

  // A link opens at its match, or at its player's or opponent's first. Once the scarf is open, a new address or the back button
  // only changes who is lit, so the reader keeps his place, unless it asks for a match.
  const arrived = useRef(false);
  useEffect(() => {
    const picked = fromSlug(data, players);
    const ownChange = start === null && toSlug(data, picked) === slug;
    if (arrived.current && ownChange) return;
    if (arrived.current) show(picked);
    const match = start ?? (picked && !arrived.current ? firstMatch(data, picked) : null);
    let current = true;
    // The intro's height, and so the scarf's place, depends on the fonts.
    document.fonts.ready.then(() => requestAnimationFrame(() => {
      if (!current) return;
      arrived.current = true;
      if (match !== null) scrollToMatch(match);
    }));
    return () => { current = false; };
    // Only a change of address counts, not a change of what is lit.
  }, [data, players, start]);

  return <main>
    <section className="wrap intro">
      <p className="lead">
        All {data.matches.length} of Man City’s league matches under Pep Guardiola, knitted into one scarf. Each row is a match.
        Each stretch of yarn is a player, coloured by the season he arrived.
      </p>
      <div className="ramp" aria-hidden="true">
        <span>{data.seasons[0].name}</span>{YARN.map(y => <i key={y.name} style={{ background: y.yarn }} />)}<span>{data.seasons.at(-1)!.name}</span>
      </div>
      <div className="actions">
        <button className="main" onClick={() => { setLook("arrival"); story.start(); }}><Icon name="play" />Play the story</button>
        <button onClick={() => setGuide(true)}>How to read this</button>
      </div>
    </section>

    <section className="stage" aria-label="The scarf">
      <div className="cloth">
        <div className="track" ref={track} style={{ height: scarfHeight(data) }}>
          <Scarf data={data} highlight={highlight} look={look} onTap={(match, player) => { goTo(match); if (player) follow(player); }} />
          <div className="needle" ref={needle}>
            <Needle data={data} match={data.matches[index]} highlight={highlight} look={look} pick={pick} />
          </div>
        </div>
        <div className="fringe" aria-hidden="true" />
      </div>
      <aside className="panel" aria-label="Match" ref={panel}>
        <Now data={data} index={index} />
        {telling
          ? <StoryPanel stops={stops} story={story} end={endStory} />
          : <Controls data={data} index={index} highlight={highlight} look={look} goTo={goTo} pick={pick} show={show} setLook={setLook}
              share={() => setSharing(true)} openGuide={() => setGuide(true)} />}
      </aside>
    </section>

    <Summary data={data} pick={id => visit(data.players.get(id)!.first, id)} />
    {guide && <GuideDialog data={data} highlight={highlight} show={showColour} goTo={visit} close={() => setGuide(false)} />}
    {sharing && highlight?.kind === "player" &&
      <ShareDialog data={data} picked={highlight} slug={slug} close={() => setSharing(false)} />}
  </main>;
}

interface ScarfProps { data: Data; highlight: Highlight; look: Look; onTap: (match: number, player?: string) => void }
function Scarf({ data, highlight, look, onTap }: ScarfProps) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  useRedraw(box, useCallback(width => drawScarf(canvas.current!, data, width, highlight, look), [data, highlight, look]));

  const tap = (e: React.MouseEvent) => {
    const edge = canvas.current!.getBoundingClientRect();
    const x = (e.clientX - edge.left) / (edge.width - GUTTER);
    const y = e.clientY - edge.top;
    const band = bandAt(data, y);
    if (band >= 0) {
      location.hash = seasonLink(data.seasons[band].name);
      return;
    }
    const match = matchAt(data, y);
    onTap(match, stretches(data, data.matches[match], look).find(s => x >= s.x && x < s.x + s.width)?.player);
  };
  return <div ref={box}>
    <canvas ref={canvas} role="img" onClick={tap} style={{ height: scarfHeight(data) }}
      aria-label={`A scarf of ${data.matches.length} rows, one for each match. The match panel gives every row as text.`} />
  </div>;
}

/** The current match, drawn larger, as the stitches on the needle. The panel's list does the same for keyboards. */
function Needle({ data, match, highlight, look, pick }:
  { data: Data; match: Match; highlight: Highlight; look: Look; pick: (id: string) => void }) {
  return <div className="live" aria-hidden="true">
    <div className="loops">
      {stretches(data, match, look).map(s => {
        const yarn = yarnOf(data, highlight, look, match, s);
        return <span key={s.player} className={yarn && hasEdge(highlight, look) ? "lit" : undefined} onClick={() => pick(s.player)}
          style={{ left: `${s.x * 100}%`, width: `${s.width * 100}%`, backgroundColor: yarn?.yarn ?? "var(--dim)" }} />;
      })}
    </div>
    <div className="shaft" />
  </div>;
}

function Now({ data, index }: { data: Data; index: number }) {
  const m = data.matches[index];
  return <div className="now">
    <h2>City <b>{m.for}–{m.against}</b> {m.opponent}</h2>
    <p>{formatDate(m.date, true)}, {m.home ? "home" : "away"}. Match {index + 1} of {data.matches.length}</p>
  </div>;
}

interface ControlsProps {
  data: Data; index: number; highlight: Highlight; look: Look;
  goTo: GoTo; pick: (id: string) => void; show: Show; setLook: (look: Look) => void; share: () => void; openGuide: () => void;
}
/** Everything in the match panel under the score, unless the story is open. */
function Controls({ data, index, highlight, look, goTo, pick, show, setLook, share, openGuide }: ControlsProps) {
  const last = data.matches.length - 1;
  const picked = highlight?.kind === "player" ? highlight : null;
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => { scroller.current!.scrollTo(0, 0); }, [highlight]);
  // The match reached with the two buttons, to read out. Any other way of moving empties it.
  const [stepped, setStepped] = useState<number | null>(null);
  useEffect(() => setStepped(s => s === index ? s : null), [index]);
  const step = (to: number) => {
    if (to < 0 || to > last) return;
    goTo(to);
    setStepped(to);
  };
  // The button that clears goes away too, so keep the focus in the panel.
  const clear = () => { scroller.current!.focus({ preventScroll: true }); show(null); };

  return <>
    <div className="move">
      <button onClick={() => step(index - 1)} aria-disabled={index === 0} aria-label="Previous match"><Icon name="back" /></button>
      <input id="match" type="range" min={0} max={last} value={index} onChange={e => goTo(Number(e.target.value))}
        aria-label="Match" aria-valuetext={describe(data.matches[index])} />
      <button onClick={() => step(index + 1)} aria-disabled={index === last} aria-label="Next match"><Icon name="next" /></button>
      <span className="sr" role="status">{stepped !== null && describe(data.matches[stepped])}</span>
    </div>
    <Menus data={data} season={data.matches[index].season} picked={picked} goTo={goTo} show={show} />
    <div className="scroller" ref={scroller} tabIndex={0} role="region" aria-label="Who played">
      <div className="choose">
        <Opponents data={data} index={index} highlight={highlight} goTo={goTo} show={show} />
        <select id="look" aria-label="Colour the yarn by" value={look} onChange={e => setLook(e.target.value as Look)}>
          <option value="arrival">Colour: arrival</option>
          <option value="position">Colour: position</option>
          <option value="goals">Colour: goals</option>
        </select>
      </div>
      <Legend look={look} openGuide={openGuide} />
      {picked && <Card data={data} picked={picked} goTo={goTo} share={share} clear={clear} />}
      {highlight?.kind === "opponent" && <Versus data={data} name={highlight.name} index={index} goTo={goTo} clear={clear} />}
      {highlight?.kind === "season" && <NewPlayers data={data} season={highlight.n} clear={clear} />}
      <Moments data={data} index={index} />
      <WhoPlayed data={data} match={data.matches[index]} look={look} picked={picked} pick={pick} />
    </div>
  </>;
}

/** Go to a season and follow a player, or follow and compare once someone is picked. */
function Menus({ data, season, picked, goTo, show }: { data: Data; season: number; picked: Picked | null; goTo: GoTo; show: Show }) {
  const byName = useMemo(() => [...data.players.values()].sort((a, b) => a.name.localeCompare(b.name)), [data]);
  const options = (skip?: string) => data.seasons.map((s, n) => <optgroup key={s.name} label={`First season ${s.name}`}>
    {byName.filter(p => p.firstSeason === n && p.id !== skip).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
  </optgroup>);

  // The keys keep each menu its own element, so the focus stays on the one just used.
  return <div className="choose">
    {!picked && <select key="season" id="season" aria-label="Go to season" value={season}
      onChange={e => goTo(data.matches.findIndex(m => m.season === Number(e.target.value)))}>
      {data.seasons.map((s, n) => <option key={s.name} value={n}>{s.name}</option>)}
    </select>}
    <select key="player" id="player" aria-label="Follow a player" value={picked?.id ?? ""}
      onChange={e => show(e.target.value ? { kind: "player", id: e.target.value } : null)}>
      <option value="">{picked ? "Everyone" : "Follow a player"}</option>
      {options()}
    </select>
    {picked && <select key="other" id="other" aria-label="Compare with" value={picked.other ?? ""}
      onChange={e => show({ ...picked, other: e.target.value || undefined })}>
      <option value="">Compare with</option>
      {options(picked.id)}
    </select>}
  </div>;
}

/** Lights every match against one club. Unless it's on one already, the scarf moves to the next, or back to the last. */
function Opponents({ data, index, highlight, goTo, show }: { data: Data; index: number; highlight: Highlight; goTo: GoTo; show: Show }) {
  const names = useMemo(() => [...new Set(data.matches.map(m => m.opponent))].sort((a, b) => a.localeCompare(b)), [data]);
  const choose = (name: string) => {
    show(name ? { kind: "opponent", name } : null);
    if (!name || data.matches[index].opponent === name) return;
    const all = against(data, name);
    goTo(all.find(i => i > index) ?? all.at(-1)!);
  };
  return <select id="opponent" aria-label="Show matches against" value={highlight?.kind === "opponent" ? highlight.name : ""}
    onChange={e => choose(e.target.value)}>
    <option value="">All opponents</option>
    {names.map(name => <option key={name}>{name}</option>)}
  </select>;
}

/** What the colours on the scarf stand for now. */
function Legend({ look, openGuide }: { look: Look; openGuide: () => void }) {
  return <p className="legend">
    {look === "arrival"
      ? <>{YARN.map(y => <i key={y.name} style={{ background: y.yarn }} />)} 2016 to 2026</>
      : KEYS[look].map(([label, n]) => <span key={label}><i style={{ background: YARN[n].yarn }} />{label}</span>)}
    <button className="plain" onClick={openGuide}>How to read this</button>
  </p>;
}

function WhoPlayed({ data, match, look, picked, pick }:
  { data: Data; match: Match; look: Look; picked: Picked | null; pick: (id: string) => void }) {
  const byMinutes = [...match.played].sort((a, b) => b.minutes - a.minutes);
  const uncredited = match.for - match.played.reduce((total, a) => total + a.goals, 0);

  return <>
    <ul className="played">
      {byMinutes.map(a => {
        const player = data.players.get(a.player)!;
        const did = [a.goals && plural(a.goals, "goal"), a.assists && plural(a.assists, "assist")].filter(Boolean).join(", ");
        return <li key={a.player}>
          <button onClick={() => pick(a.player)} aria-pressed={a.player === picked?.id || a.player === picked?.other}>
            <i style={{ background: yarnOf(data, null, look, match, a)?.yarn ?? "var(--dim)" }} />
            <span>{player.name}{a.red > 0 && <em>sent off</em>}{did && <small>{did}</small>}</span>
            <b>{a.minutes}<span className="sr"> minutes</span><span aria-hidden="true">′</span></b>
          </button>
        </li>;
      })}
    </ul>
    {uncredited > 0 &&
      <p className="note">{plural(uncredited, "goal")} not credited to a City player, such as an opponent’s own goal.</p>}
  </>;
}

/** What made the match worth remembering, and the cup matches either side of it. */
function Moments({ data, index }: { data: Data; index: number }) {
  const { events, before, after } = useMemo(() => momentsAt(data, index), [data, index]);
  if (events.length + before.length + after.length === 0) return null;
  return <ul className="moments">
    {before.map(c => <li key={c.date}><small>Before this</small> {cupText(c)}</li>)}
    {events.map(e => <li key={e.text}>{e.trophy && <i className="diamond" />}{e.text}</li>)}
    {after.map(c => <li key={c.date}><small>Then</small> {cupText(c)}</li>)}
  </ul>;
}

/** City's record against one club, with a button for each match. */
function Versus({ data, name, index, goTo, clear }: { data: Data; name: string; index: number; goTo: GoTo; clear: () => void }) {
  const all = against(data, name), matches = all.map(i => data.matches[i]);
  const count = (what: string) => matches.filter(m => outcome(m) === what).length;
  const goals = (of: "for" | "against") => matches.reduce((total, m) => total + m[of], 0);
  return <div className="follow">
    <div className="head">
      <h3>Against {name}</h3>
      <button className="plain" onClick={clear}>Show all</button>
    </div>
    <dl>
      <div><dt>Won</dt><dd>{count("won")}</dd></div>
      <div><dt>Drawn</dt><dd>{count("drawn")}</dd></div>
      <div><dt>Lost</dt><dd>{count("lost")}</dd></div>
      <div><dt>Goals</dt><dd>{goals("for")}–{goals("against")}</dd></div>
    </dl>
    <ul className="versus">
      {matches.map((m, k) => <li key={m.date}>
        <button className={outcome(m)} aria-pressed={all[k] === index} aria-label={describe(m)} onClick={() => goTo(all[k])}>
          <b>{m.for}–{m.against}</b>
          <small>{m.home ? "H" : "A"} {data.seasons[m.season].name.slice(2)}</small>
        </button>
      </li>)}
    </ul>
  </div>;
}

function NewPlayers({ data, season, clear }: { data: Data; season: number; clear: () => void }) {
  const names = [...data.players.values()].filter(p => p.firstSeason === season).map(p => p.name).sort((a, b) => a.localeCompare(b));
  return <div className="follow">
    <div className="head">
      <h3>New in {data.seasons[season].name}</h3>
      <button className="plain" onClick={clear}>Show everyone</button>
    </div>
    <p>{plural(names.length, "player")}: {names.join(", ")}</p>
  </div>;
}

interface CardProps { data: Data; goTo: GoTo; share: () => void; clear: () => void }
function Card({ picked, ...rest }: CardProps & { picked: Picked }) {
  const player = rest.data.players.get(picked.id)!;
  if (!picked.other) return <PlayerCard {...rest} player={player} />;
  return <PairCard {...rest} pair={[player, rest.data.players.get(picked.other)!]} />;
}

function CardHead({ title, share, clear }: { title: string; share: () => void; clear: () => void }) {
  return <div className="head">
    <h3>{title}</h3>
    <button className="plain" onClick={share}>Share</button>
    <button className="plain" onClick={clear}>Show everyone</button>
  </div>;
}

/** A match's date, as a button that goes to it. */
function DateLink({ data, match, goTo }: { data: Data; match: number; goTo: GoTo }) {
  return <button className="plain" onClick={() => goTo(match)}>{formatDate(data.matches[match].date)}</button>;
}

function PlayerCard({ data, player, goTo, share, clear }: CardProps & { player: Player }) {
  const profile = data.profiles[player.id];
  const yarn = YARN[player.firstSeason];
  return <div className="follow">
    <CardHead title={player.name} share={share} clear={clear} />
    <dl>
      <div><dt>Matches</dt><dd>{player.matches}</dd></div>
      <div><dt>Minutes</dt><dd>{number(player.minutes)}</dd></div>
      <div><dt>Goals</dt><dd>{player.goals}</dd></div>
    </dl>
    {profile && <p>{whoHeIs(profile)}</p>}
    <p><i style={{ background: yarn.yarn }} />{yarn.name} yarn: first played in {data.seasons[player.firstSeason].name}</p>
    <p>
      First match <DateLink data={data} match={player.first} goTo={goTo} />,
      last <DateLink data={data} match={player.last} goTo={goTo} />
    </p>
    <p><LongestRun data={data} run={player.run} goTo={goTo} /></p>
    <p><a href={`#player-${player.slug}`}>Everything about {player.name}</a></p>
  </div>;
}

/** "Attacking midfielder from Belgium. Signed from Wolfsburg, 2015. Left for Napoli, 2025." */
function whoHeIs(p: Profile): string {
  const job = p.position;
  const nation = ["Netherlands", "United States"].includes(p.nation) ? `the ${p.nation}` : p.nation;
  const left = departure(p);
  const moves = [arrival(p), ...(left ? [left] : [])].map(m => ` ${[moveText(m), m.date.slice(0, 4)].filter(Boolean).join(", ")}.`);
  return `${job[0].toUpperCase()}${job.slice(1)} from ${nation}.${moves.join("")}`;
}

function LongestRun({ data, run, goTo }: { data: Data; run: Player["run"]; goTo: GoTo }) {
  if (run.length === 0) return "Never played a full match";
  if (run.length === 1) return "Never played two full matches in a row";
  return <>
    Longest run: {run.length} full matches, {formatDate(data.matches[run.start].date)}{" "}
    to <DateLink data={data} match={run.end} goTo={goTo} />
  </>;
}

function PairCard({ data, pair, goTo, share, clear }: CardProps & { pair: [Player, Player] }) {
  const both = together(data, pair[0].id, pair[1].id);
  const row = (k: number, matches: number, minutes: number, goals: number) => <tr key={k}>
    <th scope="row"><i style={{ background: YARN[PAIR[k]].yarn }} />{pair[k].name}</th>
    <td>{matches}</td><td>{number(minutes)}</td><td>{goals}</td>
  </tr>;

  return <div className="follow">
    <CardHead title={both.matches ? `Both played in ${plural(both.matches, "match", "matches")}` : "Never in the same match"}
      share={share} clear={clear} />
    {both.first !== undefined && both.last !== undefined && <p>
      City won {both.won} of them ({percent(both.won / both.matches * 100)}%). First
      on <DateLink data={data} match={both.first} goTo={goTo} />, last
      on <DateLink data={data} match={both.last} goTo={goTo} />.
    </p>}
    <table>
      <thead><tr>{["Player", "Matches", "Minutes", "Goals"].map(t => <th key={t} scope="col">{t}</th>)}</tr></thead>
      <tbody>{pair.map((p, k) => row(k, p.matches, p.minutes, p.goals))}</tbody>
      {both.matches > 0 && <tbody>
        <tr><th colSpan={4} scope="rowgroup" className="sub">In matches they both played</th></tr>
        {pair.map((_, k) => row(k, both.matches, both.minutes[k], both.goals[k]))}
      </tbody>}
    </table>
    <p className="note">
      The data has each player’s minutes, but not when he was on. Two players in the same match may not have been on the pitch together.
    </p>
  </div>;
}

/** Under the scarf: who each season used, and who played most. */
function Summary({ data, pick }: { data: Data; pick: (id: string) => void }) {
  const used = useMemo(() => data.seasons.map((_, n) => {
    const ids = new Set(data.matches.filter(m => m.season === n).flatMap(m => m.played.map(a => a.player)));
    return [...ids].map(id => data.players.get(id)!).sort((a, b) => a.firstSeason - b.firstSeason);
  }), [data]);
  const top = useMemo(() => [...data.players.values()].sort((a, b) => b.minutes - a.minutes).slice(0, 15), [data]);
  const most = Math.max(...used.map(u => u.length));
  const left = used[9].filter(p => p.firstSeason === 0).map(p => p.name);
  const share = (n: number) => percent(firstTeamShare(data, n));

  return <section className="wrap after">
    <div>
      <h2>Only {left.join(" and ")} {left.length > 1 ? "were" : "was"} left from the start</h2>
      <p>
        The players who first appeared in 2016/17 had {share(1)}% of the minutes a year later, {share(4)}% in 2020/21
        and {share(9)}% in 2025/26. City used {data.players.size} players in all. Here each block is one player used that season.
      </p>
      <ol className="used">
        {used.map((squad, n) => <li key={n}>
          <span>{data.seasons[n].name}</span>
          <div aria-hidden="true">
            {Array.from({ length: most }, (_, k) => <i key={k} style={{ background: squad[k] && YARN[squad[k].firstSeason].yarn }} />)}
          </div>
          <b>{squad.length}<span className="sr"> players used. {place(data.seasons[n].place)}, {data.seasons[n].points} points.</span></b>
        </li>)}
      </ol>
    </div>
    <div>
      <h2>Most minutes</h2>
      <p>Pick a player to see his yarn from his first match.</p>
      <ol className="top">
        {top.map(p => <li key={p.id}><button onClick={() => pick(p.id)}>
          <span>{p.name}</span>
          <span className="bar" aria-hidden="true">
            <i style={{ width: `${p.minutes / top[0].minutes * 100}%`, background: YARN[p.firstSeason].yarn }} />
          </span>
          <b>{number(p.minutes)}</b>
        </button></li>)}
      </ol>
    </div>
  </section>;
}
