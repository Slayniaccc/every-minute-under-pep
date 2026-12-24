import { useEffect, useRef, useState } from "react";
import { formatDate, plural, together } from "../lib/data";
import { drawStrip, mix, YARN } from "../lib/scarf";
import type { Data, Picked } from "../lib/types";

const WIDTH = 1080, HEIGHT = 1350, MARGIN = 72;
const STRIP = { x: MARGIN, y: 290, width: WIDTH - 2 * MARGIN, row: 2 };

const names = (d: Data, { id, other }: Picked) =>
  [id, other].flatMap(x => x ? d.players.get(x)!.name : []).join(" and ");

/** Draws the picture and gives it as a PNG address. The canvas is never on the page, so only the picture can show. */
async function drawPicture(d: Data, picked: Picked): Promise<string> {
  // A canvas doesn't wait for fonts. If they fail, it uses the fallback.
  await Promise.all(["700 90px", "600 34px"].map(f => document.fonts.load(`${f} "Barlow Semi Condensed"`))).catch(() => {});

  const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d")!;
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const claret = YARN[0].yarn, ink = mix(claret, "#000000", 0.6);
  const font = (weight: number, size: number) => {
    ctx.font = `${weight} ${size}px "Barlow Semi Condensed", "Arial Narrow", sans-serif`;
  };

  ctx.fillStyle = mix(YARN[5].yarn, "#ffffff", 0.35);
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.fillStyle = ink;
  const name = names(d, picked);
  let size = picked.other ? 88 : 128;
  font(700, size);
  while (ctx.measureText(name).width > STRIP.width && size > 30) font(700, size -= 4);
  ctx.fillText(name, MARGIN, 170);
  font(600, 40);
  ctx.fillText(summary(d, picked), MARGIN, 236);

  drawStrip(ctx, d, picked, STRIP, ink);
  const end = STRIP.y + d.matches.length * STRIP.row;
  ctx.fillStyle = claret;
  for (let x = MARGIN; x < WIDTH - MARGIN - 6; x += 18) ctx.fillRect(x, end, 9, 64); // the fringe

  ctx.fillStyle = ink;
  font(700, 44);
  ctx.fillText("Every Minute Under Pep", MARGIN, 1190);
  font(600, 30);
  ctx.fillText(`League matches, ${formatDate(d.matches[0].date)} to ${formatDate(d.matches.at(-1)!.date)}`, MARGIN, 1232);
  ctx.fillText("A fan project. Not connected with the club or the Premier League.", MARGIN, 1272);
  return canvas.toDataURL("image/png");
}

function summary(d: Data, { id, other }: Picked): string {
  if (other) {
    const both = together(d, id, other);
    return `Both played in ${plural(both.matches, "league match", "league matches")} for Man City, ${both.won} won`;
  }
  const p = d.players.get(id)!;
  return `${plural(p.matches, "match", "matches")}, ${plural(p.minutes, "minute")}, ${plural(p.goals, "goal")}`;
}

/** The window with a picture of the scarf to save and a link to copy. slug names the file: "de-bruyne-and-rodri". */
export function ShareDialog({ data, picked, slug, close }: { data: Data; picked: Picked; slug: string; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [image, setImage] = useState(""), [message, setMessage] = useState("");
  const label = names(data, picked);

  useEffect(() => dialog.current!.showModal(), []);
  useEffect(() => {
    let wanted = true;
    drawPicture(data, picked).then(
      url => { if (wanted) setImage(url); },
      () => { if (wanted) setMessage("The picture couldn’t be made. Close this and try again."); },
    );
    return () => { wanted = false; };
  }, [data, picked]);

  const save = () => Object.assign(document.createElement("a"), { href: image, download: `${slug}-scarf.png` }).click();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      setMessage("Link copied.");
    } catch {
      setMessage(`Copy this link: ${location.href}`);
    }
  };

  // The padding is on the inner box, so a click on the dialog itself is a click outside it.
  return <dialog ref={dialog} className="share" aria-labelledby="share-title" onClose={close}
    onClick={e => { if (e.target === dialog.current) dialog.current.close(); }}>
    <div>
      <h2 id="share-title">Share {label}</h2>
      {image
        ? <img src={image} width={WIDTH} height={HEIGHT} alt={`The whole scarf with only ${label} in colour`} />
        : !message && <p>Drawing the picture…</p>}
      <div className="actions">
        <button className="main" onClick={save} disabled={!image}>Save picture</button>
        <button onClick={copy}>Copy link</button>
        <button onClick={() => dialog.current!.close()}>Close</button>
      </div>
      <p role="status">{message}</p>
    </div>
  </dialog>;
}
