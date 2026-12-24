import type { LeagueSeason } from "./types";

/** season is a name like "2018/19". Anything else falls back to 2018/19. */
export function RacePage({ seasons, season }: { seasons: LeagueSeason[]; season: string }) {
  return <main className="wrap">Title race</main>;
}
