import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { Highlight, Stop, Story } from "../lib/types";

const SCROLL_KEYS = ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"];
const QUIET = 300; // ms without a wheel event before the next one counts as a new scroll

/** Slow at both ends. */
const ease = (t: number) => t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
const readingTime = (stop: Stop) => 1800 + stop.text.length * 34;

/** Plays the story: travels to each stop, waits long enough to read it, then moves on.
 *  scrollFor gives the scroll position that puts a match on the needle. light sets what is lit. */
export function useStory(stops: Stop[], scrollFor: (match: number) => number, light: (h: Highlight) => void): Story {
  const [at, setAt] = useState<{ step: number; playing: boolean } | null>(null);
  const step = at?.step ?? null, playing = at?.playing ?? false;
  const lastWheel = useRef(-Infinity);

  // Effect events see the latest props without restarting the journey when a prop changes.
  const lightStop = useEffectEvent((n: number) => light(stops[n].highlight));
  const target = useEffectEvent((n: number) => scrollFor(stops[n].match));
  const waitAt = useEffectEvent((n: number) => readingTime(stops[n]));
  const moveOn = useEffectEvent(() => setAt(s => s && (
    s.step < stops.length - 1 ? { step: s.step + 1, playing: true } : { ...s, playing: false }
  )));

  // Recorded all the time the page is open, so the story can tell whether scrolling was under way when it started.
  useEffect(() => {
    const record = (e: WheelEvent) => { lastWheel.current = e.timeStamp; };
    addEventListener("wheel", record, { passive: true });
    return () => removeEventListener("wheel", record);
  }, []);

  // Scrolling by hand pauses it.
  useEffect(() => {
    if (!playing) return;
    // A trackpad keeps sending scrolls after the hand has stopped. If they were under way at the start, they don't count.
    let last = lastWheel.current, leftover = performance.now() - last < QUIET;
    let scrolled = 0, touchedAt = NaN;
    const pause = () => setAt(s => s && { ...s, playing: false });

    const onWheel = (e: WheelEvent) => {
      if (e.timeStamp - last > QUIET) { leftover = false; scrolled = 0; }
      last = e.timeStamp;
      if (leftover) return;
      scrolled += Math.abs(e.deltaY);
      if (scrolled > 30) pause();
    };
    const onTouch = (e: TouchEvent) => { touchedAt = e.touches[0].clientY; };
    const onDrag = (e: TouchEvent) => { if (Math.abs(e.touches[0].clientY - touchedAt) > 24) pause(); };
    const onKey = (e: KeyboardEvent) => {
      const forControl = e.target instanceof Element && e.target.closest("button, a, input, select, textarea");
      if (SCROLL_KEYS.includes(e.key) || (e.key === " " && !forControl)) pause();
    };

    const listening = new AbortController(), options = { passive: true, signal: listening.signal };
    addEventListener("wheel", onWheel, options);
    addEventListener("touchstart", onTouch, options);
    addEventListener("touchmove", onDrag, options);
    addEventListener("keydown", onKey, options);
    return () => listening.abort();
  }, [playing]);

  // Travel, wait, move on.
  useEffect(() => {
    if (step === null) return;
    lightStop(step);
    if (!playing) return;

    const from = scrollY, began = performance.now();
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const travel = still ? 0 : Math.min(2600, 700 + Math.abs(target(step) - from) * 2);
    let frame = 0, timer = 0, resized = -Infinity;
    const move = (now: number) => {
      const t = travel ? Math.min(1, Math.max(0, (now - began) / travel)) : 1;
      // Measured on every frame, so turning the phone on the way doesn't miss the stop.
      scrollTo({ top: from + (target(step) - from) * ease(t), behavior: "instant" });
      if (t === 1) timer ||= window.setTimeout(moveOn, waitAt(step));
      // Leftover scrolling and a new layout would push the page off the stop, so hold it there until they settle.
      const settling = now - Math.max(lastWheel.current, resized) < QUIET;
      frame = t < 1 || settling ? requestAnimationFrame(move) : 0;
    };
    frame = requestAnimationFrame(move);
    const onResize = () => { resized = performance.now(); frame ||= requestAnimationFrame(move); };
    addEventListener("resize", onResize);
    return () => { cancelAnimationFrame(frame); clearTimeout(timer); removeEventListener("resize", onResize); };
  }, [step, playing]);

  return {
    step,
    playing,
    start: () => setAt({ step: 0, playing: true }),
    go: n => setAt({ step: n, playing: true }),
    toggle: () => setAt(s => s && { ...s, playing: !s.playing }),
    close: () => setAt(null),
  };
}
