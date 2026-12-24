import { beforeAll, describe, expect, test } from "vitest";
import { loadData } from "../src/lib/data";
import { ageOn, arrival, departure, fee, feeSize, moveDate, movesIn, moveText, role, shortArrival } from "../src/lib/profiles";
import type { Data, Move, Profile } from "../src/lib/types";
import { hasLocalFiles, serveFiles } from "./files";

const signed: Move = { date: "2010-07-24", type: "signed", club: "Lazio", eur: 23.86 };
const loan: Move = { date: "2012-01-05", type: "loan", club: "Roma" };
const left: Move = { date: "2017-07-22", type: "left", club: "Roma", gbp: 5 };
const academy: Move = { date: "2016-07-01", type: "academy", club: "" };
const player = (...moves: Move[]): Profile =>
  ({ position: "Left-Back", born: "1985-11-10", place: "Belgrade", nation: "Serbia", height: 187, foot: "left", moves });

test("role is in lower case, ready for a or an", () => {
  const roleOf = (position: string) => role({ ...player(), position });
  expect(roleOf("Attacking Midfield")).toBe("attacking midfielder");
  expect(roleOf("Central Midfield")).toBe("central midfielder");
  expect(roleOf("Left-Back")).toBe("left-back");
  expect(roleOf("Goalkeeper")).toBe("goalkeeper");
});

test("fees", () => {
  expect(fee(signed)).toBe("€23.9 million");
  expect(fee(signed, true)).toBe("€23.9m");
  expect(fee(left)).toBe("£5 million");
  expect(fee(left, true)).toBe("£5m");
  expect(fee(loan)).toBe("");
  expect(fee({ ...signed, eur: 0 })).toBe("");
  expect(feeSize({ ...left, gbp: 10 })).toBeGreaterThan(feeSize({ ...signed, eur: 11 }));
  expect(feeSize(loan)).toBe(0);
});

test("age changes on the birthday", () => {
  expect(ageOn("1985-11-10", "2016-11-09")).toBe(30);
  expect(ageOn("1985-11-10", "2016-11-10")).toBe(31);
  expect(ageOn("1985-11-10", "2017-01-01")).toBe(31);
});

test("moves in words", () => {
  expect(moveText(signed)).toBe("Signed from Lazio for about €23.9 million");
  expect(moveText({ ...signed, eur: undefined })).toBe("Signed from Lazio");
  expect(moveText({ ...loan, type: "borrowed" })).toBe("Arrived on loan from Roma");
  expect(moveText(loan)).toBe("Went on loan to Roma");
  expect(moveText(left)).toBe("Left for Roma for about £5 million");
  expect(moveText({ ...left, club: "" })).toBe("Left City");
  expect(moveText(academy)).toBe("Moved up through City’s academy");
  expect(moveText({ ...academy, club: "Girona" })).toBe("Joined the academy from Girona");
  expect(moveDate(signed)).toBe("24 Jul 2010");
  expect(moveDate(academy)).toBe("2016");
  expect(moveDate({ ...academy, club: "Girona" })).toBe("1 Jul 2016");
});

test("arriving and leaving", () => {
  expect(arrival(player(signed, loan))).toBe(signed);
  expect(shortArrival(player(signed))).toBe("Lazio, 2010");
  expect(shortArrival(player(academy))).toBe("Academy");
  expect(departure(player(signed, loan))).toBeNull();
  expect(departure(player(signed, left))).toBe(left);
  expect(departure(player(signed, left, signed))).toBeNull(); // he came back
});

describe.skipIf(!hasLocalFiles)("the real profiles", () => {
  let d: Data;
  beforeAll(async () => {
    serveFiles();
    d = await loadData();
  });

  test("every player has one, and arrived before his first match", () => {
    expect(Object.keys(d.profiles).toSorted()).toEqual([...d.players.keys()].toSorted());
    for (const [id, p] of Object.entries(d.profiles)) {
      expect(arrival(p).date <= d.matches[d.players.get(id)!.first].date).toBe(true);
      expect(["academy", "signed", "borrowed"]).toContain(arrival(p).type);
    }
  });

  test("moves in a window come biggest fee first, without the last day", () => {
    const all = movesIn(d, "2016-07-01", "2026-12-31", "signed");
    expect(all.map(x => feeSize(x.m))).toEqual(all.map(x => feeSize(x.m)).toSorted((a, b) => b - a));
    const { date } = all[0].m;
    expect(movesIn(d, "2016-07-01", date, "signed").some(x => x.m.date === date)).toBe(false);
    expect(movesIn(d, date, "2026-12-31", "signed").some(x => x.m.date === date)).toBe(true);
  });
});
