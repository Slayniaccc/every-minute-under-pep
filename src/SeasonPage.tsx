import type { Data } from "./types";

/** All ten seasons, with how far City went in everything. */
export function SeasonsPage({ data }: { data: Data }) {
  return <main className="wrap">Seasons</main>;
}
/** One season. n is its index. */
export function SeasonPage({ data, n }: { data: Data; n: number }) {
  return <main className="wrap">Season</main>;
}
