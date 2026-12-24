import type { Stop, Story } from "./types";

/** The line icons on buttons, for the story and the match panel. */
export function Icon({ name }: { name: "back" | "next" | "play" | "pause" }) {
  return null;
}
/** Takes the place of the match panel's controls while story.step isn't null. end is the "End story" button. */
export function StoryPanel({ stops, story, end }: { stops: Stop[]; story: Story; end: () => void }) {
  return null;
}
