import { FULL_MATCH, POSITIONS, lastOfSeason, place } from "./data";
import { trophyRows } from "./moments";
import type { Data, Highlight, Look, Match, Season, Stretch, Yarn } from "./types";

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
/** What the other two looks colour, with indexes into YARN. Positions are in the order of POSITIONS. */
export const KEYS: Record<Exclude<Look, "arrival">, [label: string, yarn: number][]> = {
  position: [["Keeper", 0], ["Defence", 3], ["Midfield", 7], ["Attack", 9]],
  goals: [["One goal", 4], ["Two", 1], ["Three or more", 9]],
};

type Triple = [number, number, number];
/** Mixing happens in the OKLab colour space, where equal steps look equal. These turn light into it and back. */
const TO_LMS: Triple[] = [[0.4122, 0.5363, 0.0515], [0.2119, 0.6807, 0.1074], [0.0883, 0.2817, 0.63]];
const TO_LAB: Triple[] = [[0.2105, 0.7936, -0.0041], [1.978, -2.4286, 0.4506], [0.0259, 0.7828, -0.8087]];
const FROM_LAB: Triple[] = [[1, 0.3963, 0.2158], [1, -0.1056, -0.0639], [1, -0.0895, -1.2915]];
const FROM_LMS: Triple[] = [[4.0767, -3.3077, 0.231], [-1.2684, 2.6098, -0.3413], [-0.0042, -0.7034, 1.7076]];

const times = (rows: Triple[], [x, y, z]: Triple) => rows.map(([a, b, c]) => a * x + b * y + c * z) as Triple;
const each = (v: Triple, change: (n: number) => number) => v.map(change) as Triple;
const toLight = (v: number) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
const toScreen = (v: number) => v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055;

function toLab(hex: string): Triple {
  const light = [1, 3, 5].map(i => toLight(parseInt(hex.slice(i, i + 2), 16) / 255)) as Triple;
  return times(TO_LAB, each(times(TO_LMS, light), Math.cbrt));
}
/** Mixes two hex colours evenly to the eye. t = 0 gives a, 1 gives b. */
export function mix(a: string, b: string, t: number): string {
  const from = toLab(a), to = toLab(b);
  const lab = from.map((v, i) => v + (to[i] - v) * t) as Triple;
  const light = times(FROM_LMS, each(times(FROM_LAB, lab), v => v ** 3));
  const hex = (v: number) => {
    const byte = Math.round(Math.min(1, toScreen(Math.max(0, v))) * 255);
    return byte.toString(16).padStart(2, "0");
  };
  return "#" + light.map(hex).join("");
}

export function scarfHeight(d: Data): number {
  return d.matches.length * ROW + d.seasons.length * BAND;
}
/** How far down the scarf a match's row starts. */
export function rowTop(d: Data, i: number): number {
  return i * ROW + d.matches[i].season * BAND;
}
/** The last match whose row starts at or above a height. */
function matchAbove(d: Data, y: number): number {
  return Math.max(0, d.matches.findLastIndex((_, i) => rowTop(d, i) <= y));
}
/** The match at a height on the scarf. On a season's band, the nearer match. */
export function matchAt(d: Data, y: number): number {
  const i = matchAbove(d, y), next = i + 1;
  if (next === d.matches.length) return i;
  const past = y - (rowTop(d, i) + ROW), before = rowTop(d, next) - y;
  return before < past ? next : i;
}
/** The season whose band is at a height on the scarf, or -1. */
export function bandAt(d: Data, y: number): number {
  const i = matchAbove(d, y), top = rowTop(d, i) + ROW;
  return y >= top && y < top + BAND ? d.matches[i].season : -1;
}
/** The yarn in a row. By position it runs from goalkeeper to attack, otherwise in scarf order. */
export function stretches(d: Data, m: Match, look: Look = "arrival"): Stretch[] {
  const position = (id: string) => POSITIONS.indexOf(d.players.get(id)!.position);
  const played = look === "position" ? m.played.toSorted((a, b) => position(a.player) - position(b.player)) : m.played;
  const minutes = m.played.reduce((sum, a) => sum + a.minutes, 0);
  const full = Math.max(FULL_MATCH, minutes); // the data sometimes counts a few minutes too many
  let x = 0;
  return played.map(a => {
    const width = a.minutes / full, stretch = { player: a.player, x, width, goals: a.goals };
    x += width;
    return stretch;
  });
}
/** The colour of a player's yarn in one match, or null when it's faded. */
export function yarnOf(d: Data, h: Highlight, look: Look, m: Match, { player, goals }: Pick<Stretch, "player" | "goals">): Yarn | null {
  const { firstSeason, position } = d.players.get(player)!;
  if (h?.kind === "opponent" && m.opponent !== h.name) return null;
  if (h?.kind === "season" && firstSeason !== h.n) return null;
  if (h?.kind === "player") {
    // Two compared players get set colours, in case both arrived in the same season.
    if (h.other) return player === h.id ? YARN[PAIR[0]] : player === h.other ? YARN[PAIR[1]] : null;
    if (player !== h.id) return null;
  }
  if (look === "position") return YARN[KEYS.position[POSITIONS.indexOf(position)][1]];
  if (look === "goals") return goals ? YARN[KEYS.goals[Math.min(goals, 3) - 1][1]] : null;
  return YARN[firstSeason];
}
/** Yarn lit on its own gets a dark edge, so the pale colours still show on a white page. An opponent lights whole rows. */
export function hasEdge(h: Highlight, look: Look): boolean {
  return look === "goals" || (h !== null && h.kind !== "opponent");
}

/** One V-shaped stitch as see-through shading, to repeat over the flat colours. */
function knitTexture(ctx: CanvasRenderingContext2D, ratio: number): CanvasPattern {
  const width = 6, tile = document.createElement("canvas");
  tile.width = width * ratio;
  tile.height = ROW * ratio;
  const t = tile.getContext("2d")!;
  t.scale(ratio, ratio);
  t.lineWidth = 1.1;
  const vee = (colour: string, y: number) => {
    t.strokeStyle = colour;
    t.beginPath();
    t.moveTo(0, y);
    t.lineTo(width / 2, y + ROW - 1);
    t.lineTo(width, y);
    t.stroke();
  };
  // Each stitch runs into the row below, so the tile also needs the end of the stitch above.
  for (const top of [-ROW, 0]) {
    vee("rgba(30,0,12,.2)", top + 3);
    vee("rgba(255,255,255,.17)", top + 6);
  }
  const pattern = ctx.createPattern(tile, "repeat")!;
  pattern.setTransform(new DOMMatrix().scale(1 / ratio));
  return pattern;
}

const pixelRatio = () => Math.min(2, window.devicePixelRatio || 1); // more would make the canvas too big for phones

interface Pen {
  ctx: CanvasRenderingContext2D;
  cloth: number; // the scarf's width, without the margin
  ink: string;
  ground: string;
  faded: string;
}

function drawRow({ ctx, cloth, ink, ground, faded }: Pen, d: Data, m: Match, y: number, h: Highlight, look: Look, texture: CanvasPattern) {
  const row = stretches(d, m, look).map(s => ({ x: s.x * cloth, width: s.width * cloth, yarn: yarnOf(d, h, look, m, s) }));
  for (const { x, width, yarn } of row) {
    ctx.fillStyle = yarn?.yarn ?? faded;
    ctx.fillRect(x, y, width, ROW);
    ctx.fillStyle = texture;
    ctx.fillRect(x, y, width, ROW);
  }
  row.forEach(({ x, width, yarn }, i) => {
    if (yarn && hasEdge(h, look)) {
      ctx.fillStyle = ink;
      ctx.fillRect(x, y, 1, ROW);
      ctx.fillRect(x + width - 1, y, 1, ROW);
    } else if (i > 0) {
      ctx.fillStyle = ground;
      ctx.fillRect(x - 0.4, y, 0.8, ROW);
    }
  });
  const end = row.at(-1)!;
  ctx.fillStyle = "rgba(30,0,12,.16)";
  ctx.fillRect(0, y + ROW - 0.6, end.x + end.width, 0.6);

  // A late red card leaves a gap too small to see, so each one also gets a card in the margin.
  ctx.fillStyle = "#d5122e";
  m.played.filter(a => a.red).forEach((_, n) => ctx.fillRect(cloth + 3 + n * 6, y + 0.5, 5, 8));
}

function drawTrophy({ ctx, ink }: Pen, x: number, y: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - 5);
  ctx.lineTo(x + 4.5, y);
  ctx.lineTo(x, y + 5);
  ctx.lineTo(x - 4.5, y);
  ctx.closePath();
  ctx.fillStyle = "#e0a800";
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawBand({ ctx, cloth, ink, ground }: Pen, season: Season, yarn: string, y: number) {
  ctx.fillStyle = ink;
  ctx.fillRect(0, y, cloth, BAND);
  ctx.fillStyle = yarn;
  ctx.fillRect(0, y + 3, cloth, 3);
  ctx.fillRect(0, y + BAND - 6, cloth, 3);
  ctx.fillStyle = ground;
  ctx.font = '700 17px "Barlow Semi Condensed", "Arial Narrow", sans-serif';
  ctx.textBaseline = "middle";
  const middle = y + BAND / 2 + 1;
  ctx.textAlign = "left";
  ctx.fillText(season.name, 10, middle);
  ctx.textAlign = "right";
  ctx.fillText(`${place(season.place)}, ${season.points} points  ›`, cloth - 10, middle);
}

/** Draws the scarf. Reads the canvas's CSS color, background-color and outline-color (ink, ground, faded yarn). */
export function drawScarf(canvas: HTMLCanvasElement, d: Data, width: number, h: Highlight, look: Look): void {
  const ratio = pixelRatio(), css = getComputedStyle(canvas), ctx = canvas.getContext("2d")!;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(scarfHeight(d) * ratio);
  ctx.scale(ratio, ratio);
  const pen: Pen = { ctx, cloth: width - GUTTER, ink: css.color, ground: css.backgroundColor, faded: css.outlineColor };
  const texture = knitTexture(ctx, ratio);

  d.matches.forEach((m, i) => drawRow(pen, d, m, rowTop(d, i), h, look, texture));
  for (const [i, count] of trophyRows(d)) {
    for (let n = 0; n < count; n++) drawTrophy(pen, pen.cloth + 19, rowTop(d, i) + ROW / 2 - n * 9);
  }
  d.seasons.forEach((s, n) => drawBand(pen, s, YARN[n].yarn, rowTop(d, lastOfSeason(d, n)) + ROW));
}

const FAINT = YARN.map(y => mix(y.yarn, "#ffffff", 0.8));
/** Pink to light blue: too pale to see on white without a dark edge. */
const isPale = (y: Yarn) => YARN.indexOf(y) >= 4 && YARN.indexOf(y) <= 8;

/** The whole scarf squeezed into a box, without bands: for the share picture and the player pages. */
export function drawStrip(ctx: CanvasRenderingContext2D, d: Data, h: Highlight,
  box: { x: number; y: number; width: number; row: number }, ink: string): void {
  d.matches.forEach((m, i) => {
    const y = box.y + i * box.row;
    for (const s of stretches(d, m)) {
      const x = box.x + s.x * box.width, width = s.width * box.width, lit = yarnOf(d, h, "arrival", m, s);
      ctx.fillStyle = lit?.yarn ?? FAINT[d.players.get(s.player)!.firstSeason];
      ctx.fillRect(x, y, width, box.row);
      if (lit && isPale(lit)) {
        ctx.fillStyle = ink;
        ctx.fillRect(x, y, 2, box.row);
        ctx.fillRect(x + width - 2, y, 2, box.row);
      }
    }
  });
}
/** Letter shapes for the title, five stitches wide and seven rows tall. */
const LETTERS: Record<string, string> = {
  " ": "... ... ... ... ... ... ...",
  "/": "....# ....# ...#. ..#.. .#... #.... #....",
  "0": ".###. #...# #..## #.#.# ##..# #...# .###.",
  "1": "..#.. .##.. ..#.. ..#.. ..#.. ..#.. .###.",
  "2": ".###. #...# ....# ..##. .#... #.... #####",
  "3": "####. ....# ....# .###. ....# ....# ####.",
  "4": "...#. ..##. .#.#. #..#. ##### ...#. ...#.",
  "5": "##### #.... ####. ....# ....# #...# .###.",
  "6": ".###. #.... #.... ####. #...# #...# .###.",
  "7": "##### ....# ...#. ..#.. .#... .#... .#...",
  "8": ".###. #...# #...# .###. #...# #...# .###.",
  "9": ".###. #...# #...# .#### ....# ....# .###.",
  A: ".###. #...# #...# ##### #...# #...# #...#",
  B: "####. #...# #...# ####. #...# #...# ####.",
  C: ".#### #.... #.... #.... #.... #.... .####",
  D: "####. #...# #...# #...# #...# #...# ####.",
  E: "##### #.... #.... ####. #.... #.... #####",
  F: "##### #.... #.... ####. #.... #.... #....",
  G: ".#### #.... #.... #..## #...# #...# .####",
  H: "#...# #...# #...# ##### #...# #...# #...#",
  I: "### .#. .#. .#. .#. .#. ###",
  J: "..### ...#. ...#. ...#. ...#. #..#. .##..",
  K: "#...# #..#. #.#.. ##... #.#.. #..#. #...#",
  L: "#.... #.... #.... #.... #.... #.... #####",
  M: "#...# ##.## #.#.# #.#.# #...# #...# #...#",
  N: "#...# ##..# #.#.# #..## #...# #...# #...#",
  O: ".###. #...# #...# #...# #...# #...# .###.",
  P: "####. #...# #...# ####. #.... #.... #....",
  Q: ".###. #...# #...# #...# #.#.# #..#. .##.#",
  R: "####. #...# #...# ####. #.#.. #..#. #...#",
  S: ".#### #.... #.... .###. ....# ....# ####.",
  T: "##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..",
  U: "#...# #...# #...# #...# #...# #...# .###.",
  V: "#...# #...# #...# #...# #...# .#.#. ..#..",
  W: "#...# #...# #...# #.#.# #.#.# ##.## #...#",
  X: "#...# #...# .#.#. ..#.. .#.#. #...# #...#",
  Y: "#...# #...# .#.#. ..#.. ..#.. ..#.. ..#..",
  Z: "##### ....# ...#. ..#.. .#... #.... #####",
};
/** One of a letter's rows. A character with no shape leaves a space. */
const letterRow = (letter: string, row: number) => (LETTERS[letter] ?? LETTERS[" "]).split(" ")[row];

/** One V stitch: two curved legs that end in the row below. */
function drawStitch(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const middle = x + w / 2, bottom = y + h * 1.42;
  for (const side of [-1, 1]) {
    const inner = middle + side * w * 0.03, outer = middle + side * w * 0.47;
    ctx.beginPath();
    ctx.moveTo(inner, bottom);
    ctx.quadraticCurveTo(middle + side * w * 0.02, y + h * 0.75, outer, y + h * 0.08);
    ctx.quadraticCurveTo(outer + side * w * 0.12, y + h * 0.8, inner, bottom);
    ctx.fill();
  }
}

/** The knitted page title. One string for each line, in capitals. */
export function drawTitle(canvas: HTMLCanvasElement, width: number, title: { narrow: string[]; wide: string[] }): void {
  const wide = width > 640, lines = wide ? title.wide : title.narrow, dark = YARN[0].yarn;
  const cloth = [mix(dark, "#ffffff", 0.05), mix(dark, "#ffffff", 0.08)]; // two shades, so the plain cloth isn't flat
  const behind = mix(dark, YARN[4].yarn, 0.6); // fills the gaps between a letter's stitches
  const letters = (wide ? [5, 7] : [5, 5, 6, 7]).map(n => YARN[n].yarn);

  const letterRows = lines.map(line =>
    Array.from({ length: 7 }, (_, row) => [...line].map(c => letterRow(c, row)).join(".")));
  const longest = Math.max(...letterRows.map(rows => rows[0].length));
  const w = Math.min(15, width / (longest + 4)), h = w * 0.84;
  const cols = Math.ceil(width / w), rows = lines.length * 9 + 3; // seven rows of letters and two of space, plus the edges
  // On wide screens the letters line up with the page's text, which has a 24px margin and is 1120px wide at most.
  const left = wide ? Math.max(2, Math.round((width - Math.min(1120, width - 48)) / 2 / w)) : 2;

  const ratio = pixelRatio(), ctx = canvas.getContext("2d")!;
  canvas.width = width * ratio;
  canvas.height = rows * h * ratio;
  canvas.style.height = `${rows * h}px`;
  ctx.scale(ratio, ratio);
  ctx.fillStyle = mix(dark, "#000000", 0.32);
  ctx.fillRect(0, 0, width, rows * h);

  // Starts a row early, for the stitches that hang into the first one.
  for (let row = -1; row < rows; row++) {
    const line = Math.floor((row - 2) / 9), shape = letterRows[line]?.[(row - 2) % 9];
    for (let col = 0; col < cols; col++) {
      const x = col * w, y = row * h, lit = shape?.[col - left] === "#";
      if (lit) {
        ctx.fillStyle = behind;
        ctx.fillRect(x, y + h * 0.35, w + 0.5, h + 0.5);
      }
      ctx.fillStyle = lit ? letters[line % letters.length] : cloth[(row + col) & 1];
      drawStitch(ctx, x, y, w, h);
    }
  }
}
