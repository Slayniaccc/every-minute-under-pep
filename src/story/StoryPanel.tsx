import { useEffect, useRef } from "react";
import type { Stop, Story } from "../lib/types";

const LINES = { back: "M15 5l-7 7 7 7", next: "M9 5l7 7-7 7", play: "M8 5v14l11-7z", pause: "M8 5v14M16 5v14" };

/** The line icons on buttons, for the story and the match panel. */
export function Icon({ name }: { name: "back" | "next" | "play" | "pause" }) {
  return <svg className={name === "play" ? "icon solid" : "icon"} viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
    <path d={LINES[name]} />
  </svg>;
}

/** Takes the place of the match panel's controls while story.step isn't null. end is the "End story" button. */
export function StoryPanel({ stops, story, end }: { stops: Stop[]; story: Story; end: () => void }) {
  const main = useRef<HTMLButtonElement>(null);
  // Without preventScroll the page jumps to the button and fights the story. autoFocus can't do this.
  useEffect(() => main.current?.focus({ preventScroll: true }), []);

  const { step, playing } = story;
  if (step === null) return null;
  const last = stops.length - 1, finished = step === last && !playing;

  // At either end the button stays focusable, or the keyboard would lose its place as it reaches the end.
  const move = (label: string, icon: "back" | "next", to: number) =>
    <button aria-label={label} aria-disabled={!stops[to]} onClick={() => { if (stops[to]) story.go(to); }}><Icon name={icon} /></button>;

  return <section className="story" aria-label="Story">
    <div className="text" aria-live="polite" aria-atomic="true">
      <p className="count"><span className="sr">Stop {step + 1} of {stops.length}: </span>{stops[step].title}</p>
      <p>{stops[step].text}</p>
    </div>
    <div className="steps" aria-hidden="true">
      {stops.map((stop, n) => <i key={stop.match} className={n <= step ? "on" : ""} />)}
    </div>
    <div className="actions">
      {move("Previous stop", "back", step - 1)}
      <button ref={main} className="main" onClick={finished ? story.start : story.toggle}>
        <Icon name={playing ? "pause" : "play"} />{finished ? "Play again" : playing ? "Pause" : "Continue"}
      </button>
      {move("Next stop", "next", step + 1)}
      <button onClick={end}>End story</button>
    </div>
  </section>;
}
