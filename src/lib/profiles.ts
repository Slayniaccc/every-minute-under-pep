import type { Data, Move, MoveType, Player, Profile } from "./types";
import { formatDate } from "./data";

/** "attacking midfielder", in lower case. */
export function role(p: Profile): string {
  return p.position.toLowerCase().replace(/midfield$/, "midfielder");
}

/** "€23.9 million", or "€23.9m" when short. "" if there is no figure. */
export function fee(m: Move, short = false): string {
  const millions = m.eur || m.gbp;
  if (!millions) return "";
  const amount = Number(millions.toFixed(1)); // drops a trailing .0
  return `${m.eur ? "€" : "£"}${amount}${short ? "m" : " million"}`;
}

/** The fee in euros, only so that fees in pounds can be put in order with the rest. */
export function feeSize(m: Move): number {
  return m.eur ?? (m.gbp ?? 0) * 1.15;
}

export function ageOn(born: string, day: string): number {
  const years = Number(day.slice(0, 4)) - Number(born.slice(0, 4));
  const hadBirthday = day.slice(5) >= born.slice(5);
  return hadBirthday ? years : years - 1;
}

/** "Signed from Lazio for about €23.9 million" */
export function moveText(m: Move): string {
  const cost = fee(m) && ` for about ${fee(m)}`;
  switch (m.type) {
    case "academy": return m.club ? `Joined the academy from ${m.club}` : "Moved up through City’s academy";
    case "signed": return `Signed from ${m.club}${cost}`;
    case "borrowed": return `Arrived on loan from ${m.club}`;
    case "loan": return `Went on loan to ${m.club}`;
    case "left": return m.club ? `Left for ${m.club}${cost}` : "Left City";
  }
}

/** "12 Jul 2016", or only the year when he moved up through the academy. */
export function moveDate(m: Move): string {
  const throughAcademy = m.type === "academy" && !m.club;
  return throughAcademy ? m.date.slice(0, 4) : formatDate(m.date);
}

/** How he first came to City. */
export function arrival(p: Profile): Move {
  return p.moves[0];
}

/** "Lazio, 2010" or "Academy". */
export function shortArrival(p: Profile): string {
  const { type, club, date } = arrival(p);
  return type === "academy" ? "Academy" : `${club}, ${date.slice(0, 4)}`;
}

/** How he left for good, or null if he hasn't. */
export function departure(p: Profile): Move | null {
  const last = p.moves.findLast(m => m.type !== "loan");
  return last?.type === "left" ? last : null;
}

/** Transfers of one type from one date up to, not including, another. Biggest fee first. */
export function movesIn(d: Data, from: string, to: string, type: MoveType): { p: Player; m: Move }[] {
  return Object.entries(d.profiles)
    .flatMap(([id, profile]) => profile.moves
      .filter(m => m.type === type && m.date >= from && m.date < to)
      .map(m => ({ p: d.players.get(id)!, m })))
    .sort((a, b) => feeSize(b.m) - feeSize(a.m) || b.p.minutes - a.p.minutes);
}
