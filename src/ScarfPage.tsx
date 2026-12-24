import type { Data } from "./types";

/** players is what follows # in the address: "", "de-bruyne" or "de-bruyne-and-rodri". start is a match index, from #match-76. */
export function ScarfPage({ data, players, start }: { data: Data; players: string; start: number | null }) {
  return <main className="wrap">The scarf</main>;
}
