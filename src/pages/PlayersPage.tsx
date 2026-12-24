import { useMemo, useState } from "react";
import { cupTotal } from "../lib/cups";
import { number, plural, slugify } from "../lib/data";
import { arrival, departure, fee, feeSize, movesIn, role, shortArrival } from "../lib/profiles";
import { YARN } from "../lib/scarf";
import type { Data, Move, Player, Profile } from "../lib/types";

/** Matches and goals are in every competition. */
interface Person { player: Player; profile?: Profile; matches: number; goals: number }
type Order = "minutes" | "matches" | "goals" | "name" | "fee" | "first";

const ORDERS: Record<Order, string> = {
  minutes: "Most minutes",
  matches: "Most matches",
  goals: "Most goals",
  name: "Name",
  fee: "Biggest fee",
  first: "First to play",
};

/** His most expensive signing. He may have come back for more than his first arrival cost. */
const topSigning = ({ profile }: Person) => profile?.moves
  .filter(m => m.type === "signed" && feeSize(m) > 0)
  .sort((a, b) => feeSize(b) - feeSize(a))[0];
const biggestFee = (p: Person) => {
  const signing = topSigning(p);
  return signing ? feeSize(signing) : 0;
};

const COMPARE: Record<Order, (a: Person, b: Person) => number> = {
  minutes: (a, b) => b.player.minutes - a.player.minutes,
  matches: (a, b) => b.matches - a.matches,
  goals: (a, b) => b.goals - a.goals || b.matches - a.matches,
  name: (a, b) => a.player.name.localeCompare(b.player.name),
  fee: (a, b) => biggestFee(b) - biggestFee(a),
  first: (a, b) => a.player.first - b.player.first || b.player.minutes - a.player.minutes,
};

/** Slugs have no accents, capitals or punctuation, so "right back" finds "Right-Back". */
function searchText({ player, profile }: Person) {
  const about = profile ? [profile.nation, role(profile), ...profile.moves.map(m => m.club)] : [];
  return slugify([player.name, ...about].join(" "));
}

/** Everyone on the scarf. */
export function PlayersPage({ data }: { data: Data }) {
  const [search, setSearch] = useState("");
  const [season, setSeason] = useState(-1);
  const [order, setOrder] = useState<Order>("minutes");

  const people = useMemo(() => [...data.players.values()].map((player): Person => {
    const cups = cupTotal(data, player.id);
    return {
      player,
      profile: data.profiles[player.id],
      matches: player.matches + cups.matches,
      goals: player.goals + cups.goals,
    };
  }), [data]);
  const hasProfiles = Object.keys(data.profiles).length > 0;
  const hasCups = Object.keys(data.cupPlayers.players).length > 0;
  const orders = (Object.keys(ORDERS) as Order[]).filter(o => o !== "fee" || hasProfiles);

  const words = slugify(search).replace(/^-|-$/g, "");
  const nothingToFind = search.trim() !== "" && !words; // only punctuation or an emoji
  const shown = people
    .filter(p => season < 0 || p.player.firstSeason === season)
    .filter(p => !nothingToFind && searchText(p).includes(words))
    .sort(COMPARE[order]);

  return <main className="wrap squad">
    <h2>Everyone on the scarf</h2>
    <p>
      All {people.length} players who had league minutes under Pep.
      {hasCups ? " Matches and goals count every competition." : " Matches and goals are in the league only."} The colour is his first league season.
    </p>
    <div className="filters">
      <input type="search" aria-label="Find a player" value={search} onChange={e => setSearch(e.target.value)}
        placeholder={hasProfiles ? "Name, club, country or position" : "Name"} />
      <select aria-label="Colour" value={season} onChange={e => setSeason(Number(e.target.value))}>
        <option value={-1}>All colours</option>
        {data.seasons.map((s, n) => <option key={s.name} value={n}>{YARN[n].name}, {s.name}</option>)}
      </select>
      <select aria-label="Order" value={order} onChange={e => setOrder(e.target.value as Order)}>
        {orders.map(o => <option key={o} value={o}>{ORDERS[o]}</option>)}
      </select>
    </div>
    <p className="note" role="status">
      {shown.length ? plural(shown.length, "player") : "No one matches. Try a shorter word, or choose all colours."}
    </p>
    <ul className="cards">
      {shown.map(p => <Card key={p.player.id} person={p} season={data.seasons[p.player.firstSeason].name}
        signing={order === "fee" ? topSigning(p) : undefined} />)}
    </ul>
    {hasProfiles && <Fees data={data} />}
  </main>;
}

/** Shows how he first arrived, unless it is given another signing to show. */
function Card({ person, season, signing }: { person: Person; season: string; signing?: Move }) {
  const { player, profile, matches, goals } = person;
  const yarn = YARN[player.firstSeason];
  const left = profile && departure(profile);
  return <li>
    <a href={`#player-${player.slug}`} style={{ borderColor: yarn.yarn }}>
      <strong>{player.name}</strong>
      <span className="sr">{yarn.name}, {season}</span>
      {profile && <span>{sentenceCase(role(profile))}, {profile.nation}</span>}
      <span className="tally">
        <span><b>{matches}</b> {matches === 1 ? "match" : "matches"}</span>{" "}
        <span><b>{goals}</b> {goals === 1 ? "goal" : "goals"}</span>{" "}
        <span><b>{number(player.minutes)}</b> league {player.minutes === 1 ? "min" : "mins"}</span>
      </span>
      {profile && <small>In: {signing ? brief(signing) : listed(shortArrival(profile), fee(arrival(profile)))}</small>}
      {profile && <small>Out: {left ? brief(left) : "still a City player"}</small>}
    </a>
  </li>;
}

const sentenceCase = (text: string) => text[0].toUpperCase() + text.slice(1);
const listed = (...parts: string[]) => parts.filter(Boolean).join(", ");
const brief = (m: Move) => listed(m.club || "left City", m.date.slice(0, 4), fee(m));

function Fees({ data }: { data: Data }) {
  const bought = movesIn(data, "2016-06-01", "2026-06-01", "signed").slice(0, 12);
  const sold = movesIn(data, "2016-06-01", "2027-01-01", "left").slice(0, 12);
  const biggest = feeSize(bought[0].m);

  const list = (moves: typeof bought, word: string) => <ol className="top fees">
    {moves.map(({ p, m }) => <li key={p.id + m.date}>
      <a href={`#player-${p.slug}`}>
        <span>{p.name}<small>{word} {m.club}, {m.date.slice(0, 4)}</small></span>
        <span className="bar" aria-hidden="true">
          <i style={{ width: `${feeSize(m) / biggest * 100}%`, background: YARN[p.firstSeason].yarn }} />
        </span>
        <b>{fee(m, true)}</b>
      </a>
    </li>)}
  </ol>;

  return <div className="money">
    <section>
      <h2>Biggest signings</h2>
      <p>Bought while Pep was manager.</p>
      {list(bought, "from")}
    </section>
    <section>
      <h2>Biggest sales</h2>
      <p>Players from the scarf, up to summer 2026.</p>
      {list(sold, "to")}
    </section>
    <p className="note">
      Fees are estimates. Those in euros are from Transfermarkt. Those from 2026 are in pounds, from Wikipedia, and are
      ordered at about €1.15 to the pound.
    </p>
  </div>;
}
