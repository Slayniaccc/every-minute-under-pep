import type { Data, Highlight } from "./types";

/** What each colour means, with who arrived in it. Pressing one lights it up on the scarf. */
export function ColourKey({ data, highlight, show }: { data: Data; highlight: Highlight; show: (h: Highlight) => void }) {
  return null;
}
/** One real row, drawn large, with every sign it can carry. */
export function HowToRead({ data, goTo }: { data: Data; goTo: (match: number) => void }) {
  return null;
}
