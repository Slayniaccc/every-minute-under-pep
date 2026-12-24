import { existsSync, readFileSync } from "node:fs";
import { vi } from "vitest";

const PUBLIC = `${import.meta.dirname}/../public/`;
const LOCAL_ONLY = ["cup-players.json", "profiles.json"];

/** False on GitHub, where these two files don't exist. `WITHOUT_LOCAL=1 npm test` acts the same way here. */
export const hasLocalFiles = !process.env.WITHOUT_LOCAL && LOCAL_ONLY.every(f => existsSync(PUBLIC + f));

const notFound = () => new Response("Not found", { status: 404 });
/** What Vite's dev server sends for a file it doesn't have. */
export const indexHtml = () => new Response("<!doctype html>", { headers: { "Content-Type": "text/html" } });

/** Answers fetch with the real files in public/. `instead` replaces the answer for some of them. */
export function serveFiles(instead: Record<string, () => Response> = {}) {
  const fetch = vi.fn(async (url: string) => {
    const path = url.replace("./", "");
    if (instead[path]) return instead[path]();
    if (LOCAL_ONLY.includes(path) && !hasLocalFiles) return notFound();
    return existsSync(PUBLIC + path) ? new Response(readFileSync(PUBLIC + path)) : notFound();
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}
