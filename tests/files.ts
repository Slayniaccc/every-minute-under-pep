import { existsSync, readFileSync } from "node:fs";
import { vi } from "vitest";

const PUBLIC = `${import.meta.dirname}/../public/`;

const notFound = () => new Response("Not found", { status: 404 });
/** What Vite's dev server sends for a file it doesn't have. */
export const indexHtml = () => new Response("<!doctype html>", { headers: { "Content-Type": "text/html" } });

/** Answers fetch with the real files in public/. `instead` replaces the answer for some of them. */
export function serveFiles(instead: Record<string, () => Response> = {}) {
  const fetch = vi.fn(async (url: string) => {
    const path = url.replace("./", "");
    if (instead[path]) return instead[path]();
    return existsSync(PUBLIC + path) ? new Response(readFileSync(PUBLIC + path)) : notFound();
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}
