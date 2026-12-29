import { useEffect, useMemo, useRef, useState } from "react";
import { FULL_MATCH, formatDate, plural } from "../lib/data";
import { YARN, stretches } from "../lib/scarf";
import type { Data, Highlight, Match } from "../lib/types";

/** What each colour means, with who arrived in it. Pressing one lights it up on the scarf. */
export function ColourKey({ data, highlight, show }: { data: Data; highlight: Highlight; show: (h: Highlight) => void }) {
  const byMinutes = useMemo(() => [...data.players.values()].sort((a, b) => b.minutes - a.minutes), [data]);

  return <ol className="key" aria-labelledby="key">
    {data.seasons.map((season, n) => {
      const arrived = byMinutes.filter(p => p.firstSeason === n);
      const lit = highlight?.kind === "season" && highlight.n === n;
      return <li key={season.name}>
        <button aria-pressed={lit} onClick={() => show(lit ? null : { kind: "season", n })}>
          <b style={{ background: YARN[n].yarn, color: YARN[n].text }}>{season.name}</b>
          <span>
            <strong>{YARN[n].name}</strong> {plural(arrived.length, "new player")}
            <small>{arrived.slice(0, 3).map(p => p.name).join(", ")}{arrived.length > 3 && " and more"}</small>
          </span>
        </button>
      </li>;
    })}
  </ol>;
}

const minutesPlayed = (m: Match) => m.played.reduce((total, a) => total + a.minutes, 0);

/** The match with a red card that City spent longest with fewer men: it has the widest gap. */
function widestGap(d: Data): number {
  let best = -1;
  d.matches.forEach((m, i) => {
    if (!m.played.some(a => a.red > 0)) return;
    if (best < 0 || minutesPlayed(m) < minutesPlayed(d.matches[best])) best = i;
  });
  return best;
}

/** One real row, drawn large, with every sign it can carry. */
export function HowToRead({ data, goTo }: { data: Data; goTo: (match: number) => void }) {
  const index = useMemo(() => widestGap(data), [data]);
  const match = data.matches[index];
  const sentOff = match.played.find(a => a.red > 0)!;
  const [chosen, setChosen] = useState(sentOff);
  const player = data.players.get(chosen.player)!;
  const yarn = YARN[player.firstSeason];
  const missing = FULL_MATCH - minutesPlayed(match);

  return <div className="sample">
    <h2>How to read a row</h2>
    <p>This is City {match.for}–{match.against} {match.opponent} on {formatDate(match.date)}, drawn large. Tap a block to see who it is.</p>
    <div className="big-row" role="group" aria-label="Players in this match">
      {stretches(data, match).map((s, k) => {
        const a = match.played[k], p = data.players.get(s.player)!;
        return <button key={s.player} aria-pressed={a === chosen} aria-label={`${p.name}, ${plural(a.minutes, "minute")}`}
          onClick={() => setChosen(a)} style={{ width: `${s.width * 100}%`, backgroundColor: YARN[p.firstSeason].yarn }} />;
      })}
      <span className="gap" style={{ width: `${missing / FULL_MATCH * 100}%` }} />
      <i className="card" />
    </div>
    <p className="told" role="status">
      <i style={{ background: yarn.yarn }} /><strong>{player.name}</strong> played {plural(chosen.minutes, "minute")}
      {chosen.red > 0 && " and was sent off"}. His yarn is {yarn.name.toLowerCase()} because his first league season under Pep
      was {data.seasons[player.firstSeason].name}.
    </p>
    <dl className="signs">
      <div><dt><i className="sign" />Wide block</dt><dd>He played most or all of the match.</dd></div>
      <div><dt><i className="sign thin" />Thin block</dt><dd>He came on late, or went off early.</dd></div>
      <div>
        <dt><i className="sign hole" />Gap</dt>
        <dd>City had fewer men after a red card. Here, {missing} minutes are missing
          after {data.players.get(sentOff.player)!.name} was sent off.</dd>
      </div>
      <div><dt><i className="card" />Red card</dt><dd>Someone was sent off. A late one leaves almost no gap.</dd></div>
      <div><dt><i className="diamond" />Diamond</dt><dd>City won a trophy, in this match or in a cup just before or after it.</dd></div>
      <div>
        <dt><i className="sign grey" />Grey</dt>
        <dd>You’re following someone, so everyone else fades. If you compare two players, the first turns claret and the second
          blue. Picking an opponent fades every other match.</dd>
      </div>
    </dl>
    <p><button className="plain" onClick={() => goTo(index)}>Find this row on the scarf</button></p>
  </div>;
}

/** Everything needed to read the scarf, in a window, so the scarf itself can come first on the page. */
export function GuideDialog({ data, highlight, show, goTo, close }:
  { data: Data; highlight: Highlight; show: (h: Highlight) => void; goTo: (match: number) => void; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current!.showModal(), []);
  // Closed first, because that gives the focus back to the button that opened it.
  const leave = (then: () => void) => { dialog.current!.close(); then(); };

  // The padding is on the inner box, so a click on the dialog itself is a click outside it.
  return <dialog ref={dialog} className="guide" aria-labelledby="key" onClose={close}
    onClick={e => { if (e.target === dialog.current) dialog.current.close(); }}>
    <div>
      <div className="head">
        <h2 id="key">What the colours mean</h2>
        <button className="button" onClick={() => dialog.current!.close()}>Close</button>
      </div>
      <p>
        Colour tells you when a player arrived, not his position or how good he was. Everyone keeps the colour of his first league
        season under Pep. As the scarf runs from dark claret to sky blue, you’re watching the old team leave and a new one come in.
      </p>
      <ColourKey data={data} highlight={highlight} show={h => leave(() => show(h))} />
      <p className="note">
        Tap a colour to light it up on the scarf. In the match panel you can also colour the yarn by position, or by who scored.
      </p>
      <HowToRead data={data} goTo={match => leave(() => goTo(match))} />
      <p className="note">Tap the dark band after a season for its full story.</p>
    </div>
  </dialog>;
}
