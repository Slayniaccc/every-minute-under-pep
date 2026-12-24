import { beforeEach, describe, expect, test, vi } from "vitest";
import { indexHtml, serveFiles } from "./files";

const serverError = () => new Response("", { status: 500 });

// Each test needs its own copy of data.ts, because it remembers the files it has loaded.
let data: typeof import("../src/lib/data");
beforeEach(async () => {
  vi.resetModules();
  data = await import("../src/lib/data");
});

describe("without cup-players.json and profiles.json", () => {
  test.each([
    ["missing", () => new Response("", { status: 404 })],
    ["answered with index.html", indexHtml],
  ])("%s: the rest still works", async (_, answer) => {
    serveFiles({ "cup-players.json": answer, "profiles.json": answer });
    const d = await data.loadData();
    expect(d.cupPlayers).toEqual({ players: {} });
    expect(d.profiles).toEqual({});
    expect(d.matches).toHaveLength(380);
    expect(d.cups).toHaveLength(213);

    const { cupRuns, cupScorers, cupTotal, everything } = await import("../src/lib/cups");
    const { movesIn } = await import("../src/lib/profiles");
    const [id, player] = [...d.players][0];
    expect(cupTotal(d, id)).toEqual({ matches: 0, goals: 0 });
    expect(cupScorers(d, 6, "cl")).toEqual([]);
    expect(cupRuns(d, 6)).toHaveLength(4);
    expect(everything(d)).toHaveLength(85);
    expect(everything(d).find(p => p.id === id)).toMatchObject({ matches: player.matches, goals: player.goals });
    expect(movesIn(d, "2016-07-01", "2026-12-31", "signed")).toEqual([]);
  });
});

test.each(["clubs/man-city.json", "results.json", "cups.json"])("%s has to load, and can be tried again", async path => {
  serveFiles({ [path]: serverError });
  await expect(data.loadData()).rejects.toThrow(path);
  serveFiles();
  expect((await data.loadData()).matches).toHaveLength(380);
});

test("a file is only fetched once", async () => {
  const fetch = serveFiles();
  await Promise.all([data.loadFile("cups.json"), data.loadFile("cups.json")]);
  await data.loadFile("cups.json");
  expect(fetch).toHaveBeenCalledTimes(1);
});
