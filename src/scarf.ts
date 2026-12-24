import type { Data, Highlight, Match, Stretch, Yarn } from "./types";

const todo = (): never => { throw new Error("Not written yet"); };

export const ROW = 9;     // height of a match
export const BAND = 38;   // height of the band after each season
export const GUTTER = 24; // space on the right for red cards and trophies

/** The yarn for each first league season under Pep, 2016/17 to 2025/26. */
export const YARN: Yarn[] = [
  { name: "Dark claret", yarn: "#5c0f2c", text: "#ffffff" },
  { name: "Claret", yarn: "#80203f", text: "#ffffff" },
  { name: "Rose red", yarn: "#a63a5b", text: "#ffffff" },
  { name: "Rose", yarn: "#cf6e89", text: "#22050f" },
  { name: "Pink", yarn: "#e798ab", text: "#22050f" },
  { name: "Pale pink", yarn: "#f6c9d3", text: "#22050f" },
  { name: "Ice blue", yarn: "#d3e3f5", text: "#22050f" },
  { name: "Pale blue", yarn: "#abd0f1", text: "#22050f" },
  { name: "Light blue", yarn: "#7bb6e6", text: "#22050f" },
  { name: "Sky blue", yarn: "#469ad8", text: "#22050f" },
];
/** The two yarns for comparing players, as indexes into YARN. */
export const PAIR = [1, 8];
/** Mixes two hex colours evenly to the eye. t = 0 gives a, 1 gives b. */
export function mix(a: string, b: string, t: number): string { return todo(); }

export function scarfHeight(d: Data): number { return todo(); }
/** How far down the scarf a match's row starts. */
export function rowTop(d: Data, i: number): number { return todo(); }
/** The match at a height on the scarf. On a season's band, the nearer match. */
export function matchAt(d: Data, y: number): number { return todo(); }
/** The season whose band is at a height on the scarf, or -1. */
export function bandAt(d: Data, y: number): number { return todo(); }
export function stretches(m: Match): Stretch[] { return todo(); }
/** A player's yarn, or null when someone else is lit. */
export function yarnOf(d: Data, h: Highlight, id: string): Yarn | null { return todo(); }

/** Draws the scarf. Reads the canvas's CSS color, background-color and outline-color (ink, ground, faded yarn). */
export function drawScarf(canvas: HTMLCanvasElement, d: Data, width: number, h: Highlight): void { todo(); }
/** The whole scarf squeezed into a box, without bands: for the share picture and the player pages. */
export function drawStrip(ctx: CanvasRenderingContext2D, d: Data, h: Highlight,
  box: { x: number; y: number; width: number; row: number }, ink: string): void { todo(); }
/** The knitted page title. One string for each line, in capitals. */
export function drawTitle(canvas: HTMLCanvasElement, width: number, title: { narrow: string[]; wide: string[] }): void { todo(); }
