// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, dayKey, weekday } from "../web/src/utils/dates.ts";
import { fitWeek, GRID_CELLS, monthDays, monthWeeks, placeWeek } from "../web/src/utils/month.ts";

const WEEK = Array.from({ length: 7 }, (_, index) => addDays("2026-12-14", index));

test("the grid starts on the Monday before the first day and holds 37 cells", () => {
  const days = monthDays(2027, 9);
  assert.equal(days.length, GRID_CELLS);
  assert.equal(days[0]!.key, "2027-08-30");
  assert.equal(days[2]!.key, "2027-09-01");
  assert.equal(days.at(-1)!.key, "2027-10-05");
  assert.deepEqual(
    days.filter((day) => !day.inMonth).map((day) => day.day),
    [30, 31, 1, 2, 3, 4, 5],
  );
});

test("every day of every month from 1900 to 2100 fits in the grid", () => {
  for (let year = 1900; year <= 2100; year += 1) {
    for (let month = 1; month <= 12; month += 1) {
      const days = monthDays(year, month);
      const inside = days.filter((day) => day.inMonth);
      const length = new Date(Date.UTC(year, month, 0)).getUTCDate();
      assert.equal(inside.length, length, `${month}/${year}`);
      assert.equal(inside[0]!.key, dayKey(year, month, 1));
      assert.equal(weekday(days[0]!.key), 0);
    }
  }
});

test("the grid can start on Sunday and still holds every day of every month", () => {
  const days = monthDays(2027, 9, 7);
  assert.equal(days.length, GRID_CELLS);
  assert.equal(days[0]!.key, "2027-08-29");
  assert.equal(days[3]!.key, "2027-09-01");
  for (let year = 1900; year <= 2100; year += 1) {
    for (let month = 1; month <= 12; month += 1) {
      const grid = monthDays(year, month, 7);
      assert.equal(grid.filter((day) => day.inMonth).length, new Date(Date.UTC(year, month, 0)).getUTCDate(), `${month}/${year}`);
      assert.equal(weekday(grid[0]!.key), 6);
    }
  }
  assert.deepEqual(
    monthWeeks(2026, 3, 7).map((week) => week.length),
    [7, 7, 7, 7, 7, 2],
  );
});

test("a 31-day month that starts on Sunday uses the last two cells", () => {
  const weeks = monthWeeks(2026, 3);
  assert.deepEqual(
    weeks.map((week) => week.length),
    [7, 7, 7, 7, 7, 2],
  );
  assert.deepEqual(
    weeks.at(-1)!.map((day) => day.key),
    ["2026-03-30", "2026-03-31"],
  );
});

test("items of a week take the lowest lane that is free on all their days", () => {
  const items = [
    { name: "a", from: "2026-12-14", to: "2026-12-16" },
    { name: "b", from: "2026-12-15", to: "2026-12-17" },
    { name: "c", from: "2026-12-17", to: "2026-12-17" },
    { name: "d", from: "2026-12-12", to: "2026-12-15" },
    { name: "e", from: "2026-12-21", to: "2026-12-22" },
  ];
  const placed = placeWeek(WEEK, items).map((entry) => [entry.item.name, entry.lane, entry.first, entry.last]);
  assert.deepEqual(placed, [
    ["a", 0, 0, 2],
    ["b", 1, 1, 3],
    ["c", 0, 3, 3],
    ["d", 2, 0, 1],
  ]);
});

test("a full day hides its last lanes behind a count of the hidden items", () => {
  const items = [
    { name: "holiday", from: "2026-12-14", to: "2026-12-14" },
    { name: "trip", from: "2026-12-14", to: "2026-12-16" },
    { name: "call", from: "2026-12-14", to: "2026-12-14" },
    { name: "visit", from: "2026-12-15", to: "2026-12-15" },
  ];
  const placed = placeWeek(WEEK, items);
  const all = fitWeek(WEEK, placed, 3);
  assert.deepEqual(all.hidden, [0, 0, 0, 0, 0, 0, 0]);
  assert.equal(all.segments.length, 4);

  const { segments, hidden } = fitWeek(WEEK, placed, 2);
  assert.deepEqual(hidden, [2, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(
    segments.map((entry) => [entry.item.name, entry.lane, entry.first, entry.last, entry.before, entry.after]),
    [
      ["holiday", 0, 0, 0, false, false],
      ["trip", 1, 1, 2, true, false],
      ["visit", 0, 1, 1, false, false],
    ],
  );
});

test("items that cross the week edges are marked on both sides", () => {
  const items = [{ name: "trip", from: "2026-12-10", to: "2026-12-24" }];
  const { segments } = fitWeek(WEEK, placeWeek(WEEK, items), 4);
  assert.deepEqual(
    segments.map((entry) => [entry.first, entry.last, entry.before, entry.after]),
    [[0, 6, true, true]],
  );
});
