import { beforeAll, expect, test } from "vitest";
import { loadData } from "../src/lib/data";
import { momentsAt } from "../src/lib/moments";
import type { Data } from "../src/lib/types";
import { hasLocalFiles, serveFiles } from "./files";

let d: Data;
beforeAll(async () => {
  serveFiles();
  d = await loadData();
});

/** The "Last league match" lines in one season, by match index. */
const goodbyes = (data: Data, season: number) => data.matches.flatMap((m, i) => m.season !== season ? []
  : momentsAt(data, i).events.filter(e => e.text.startsWith("Last league match")).map(e => ({ i, text: e.text })));

test.skipIf(!hasLocalFiles)("Bobb is the only one who left during the last season after playing in it", () => {
  expect(d.matches[353]).toMatchObject({ date: "2025-11-22", opponent: "Newcastle United" });
  expect(goodbyes(d, 9)).toEqual([{ i: 353, text: "Last league match under Pep: Bobb" }]);
});

test("without profiles, no one is said to have left in the last season", () => {
  const bare = { ...d, profiles: {} };
  expect(goodbyes(bare, 9)).toEqual([]);
  expect(goodbyes(bare, 8).at(-1)!.text).toContain("De Bruyne"); // earlier seasons don't need them
});
