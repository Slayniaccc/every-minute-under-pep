import { beforeAll, describe, expect, test } from "vitest";
import { loadData } from "../src/lib/data";
import { ageOn, arrival, departure, fee, feeSize, moveDate, movesIn, moveText, shortArrival } from "../src/lib/profiles";
import type { Data, Move, Profile } from "../src/lib/types";
import { serveFiles } from "./files";

const signed: Move = { date: "2010-07-24", type: "signed", club: "Lazio", gbp: 23.86 };
const loan: Move = { date: "2012-01-05", type: "loan", club: "Roma" };
const left: Move = { date: "2017-07-22", type: "left", club: "Roma", gbp: 5 };
const early: Move = { date: "2010", type: "signed", club: "Lazio" }; // before Pep, only the year is known
const academy: Move = { date: "", type: "academy", club: "" };
const player = (...moves: Move[]): Profile =>
  ({ position: "left-back", born: "1985-11-10", place: "Belgrade", nation: "Serbia", moves });

test("fees", () => {
  expect(fee(signed)).toBe("£23.9 million");
  expect(fee(signed, true)).toBe("£23.9m");
  expect(fee(left)).toBe("£5 million");
  expect(fee(left, true)).toBe("£5m");
  expect(fee(loan)).toBe("");
  expect(fee({ ...left, gbp: 0.35 })).toBe("£0.35 million"); // not 0.3 or 0.4
  expect(feeSize(signed)).toBeGreaterThan(feeSize(left));
  expect(feeSize(loan)).toBe(0);
});

test("age changes on the birthday", () => {
  expect(ageOn("1985-11-10", "2016-11-09")).toBe(30);
  expect(ageOn("1985-11-10", "2016-11-10")).toBe(31);
  expect(ageOn("1985-11-10", "2017-01-01")).toBe(31);
});

test("moves in words", () => {
  expect(moveText(signed)).toBe("Signed from Lazio for about £23.9 million");
  expect(moveText({ ...signed, gbp: undefined })).toBe("Signed from Lazio");
  expect(moveText({ ...loan, type: "borrowed" })).toBe("Arrived on loan from Roma");
  expect(moveText(loan)).toBe("Went on loan to Roma");
  expect(moveText(left)).toBe("Left for Roma for about £5 million");
  expect(moveText({ ...left, club: "" })).toBe("Left City");
  expect(moveText(academy)).toBe("Came through City’s academy");
  expect(moveDate(signed)).toBe("24 Jul 2010");
  expect(moveDate(early)).toBe("2010");
  expect(moveDate(academy)).toBe("Before");
});

test("arriving and leaving", () => {
  expect(arrival(player(signed, loan))).toBe(signed);
  expect(shortArrival(player(signed))).toBe("Lazio, 2010");
  expect(shortArrival(player(early))).toBe("Lazio, 2010");
  expect(shortArrival(player(academy))).toBe("Academy");
  expect(departure(player(signed, loan))).toBeNull();
  expect(departure(player(signed, left))).toBe(left);
  expect(departure(player(signed, left, signed))).toBeNull(); // he came back
});

describe("the real profiles", () => {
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
      const dates = p.moves.map(m => m.date);
      expect(dates).toEqual(dates.toSorted());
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
