import type { Highlight, Stop, Story } from "./types";

/** Plays the story: travels to each stop, waits long enough to read it, then moves on.
 *  scrollFor gives the scroll position that puts a match on the needle. light sets what is lit. */
export function useStory(stops: Stop[], scrollFor: (match: number) => number, light: (h: Highlight) => void): Story {
  return { step: null, playing: false, start() {}, go() {}, toggle() {}, close() {} };
}
