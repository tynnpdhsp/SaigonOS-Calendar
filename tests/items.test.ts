// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { test } from "node:test";
import type { CalendarEvent, Holiday } from "../web/src/model/types.ts";
import { dayItems, dayOff, itemsOn, timeText } from "../web/src/utils/items.ts";

function event(id: number, starts_at: string, ends_at: string, all_day = false): CalendarEvent {
  return {
    id,
    category_id: 1,
    title: `Sự kiện ${id}`,
    all_day,
    starts_at,
    ends_at,
    place: null,
    note: null,
    repeat: null,
    repeat_every: 1,
    repeat_weekdays: null,
    repeat_count: null,
    repeat_until: null,
    repeat_last: null,
    series_id: null,
    replaces: null,
    reminders: [],
    time_unknown: false,
  };
}

const HOLIDAYS: Holiday[] = [
  { day: "2026-09-02", name: "Quốc khánh", kind: "le-lon", day_off: true },
  { day: "2026-09-02", name: "Ngày thử", kind: "ky-niem", day_off: false },
];

test("holidays come first, then bars from the earliest and longest, then timed events by start", () => {
  const items = dayItems(HOLIDAYS, [
    event(1, "2026-09-02T09:00:00+07:00", "2026-09-02T10:00:00+07:00"),
    event(2, "2026-09-01T00:00:00+07:00", "2026-09-02T00:00:00+07:00", true),
    event(3, "2026-09-01T00:00:00+07:00", "2026-09-04T00:00:00+07:00", true),
    event(4, "2026-09-02T07:00:00+07:00", "2026-09-02T08:00:00+07:00"),
    event(5, "2026-09-02T20:00:00+07:00", "2026-09-03T06:00:00+07:00"),
  ]);
  assert.deepEqual(
    items.map((item) => item.key),
    ["h0", "h1", "e3", "e2", "e5", "e4", "e1"],
  );
  assert.deepEqual(
    items.map((item) => item.bar),
    [false, false, true, true, true, false, false],
  );
  assert.deepEqual(
    itemsOn(items, "2026-09-03").map((item) => item.key),
    ["e3", "e5"],
  );
});

test("an event that ends at midnight stays on its own day", () => {
  const [item] = dayItems([], [event(1, "2026-09-02T22:00:00+07:00", "2026-09-03T00:00:00+07:00")]);
  assert.deepEqual([item!.from, item!.to, item!.bar], ["2026-09-02", "2026-09-02", false]);
});

test("a day is off when one of its holidays is a day off", () => {
  const items = dayItems(HOLIDAYS, []);
  assert.equal(dayOff(items, "2026-09-02"), true);
  assert.equal(dayOff(items, "2026-09-03"), false);
});

test("times are told for each day of an event", () => {
  const trip = event(1, "2026-09-01T20:00:00+07:00", "2026-09-03T10:00:00+07:00");
  assert.equal(timeText(trip, "2026-09-01"), "Từ 20:00");
  assert.equal(timeText(trip, "2026-09-02"), "Cả ngày");
  assert.equal(timeText(trip, "2026-09-03"), "Đến 10:00");
  assert.equal(timeText(event(2, "2026-09-02T08:30:00+07:00", "2026-09-02T11:00:00+07:00"), "2026-09-02"), "08:30–11:00");
  assert.equal(timeText(event(3, "2026-09-02T00:00:00+07:00", "2026-09-03T00:00:00+07:00", true), "2026-09-02"), "Cả ngày");
});

test("an event of unknown time is a line of its day, after the bars and before the timed events", () => {
  const unknown = { ...event(2, "2026-09-02T00:00:00+07:00", "2026-09-03T00:00:00+07:00", true), time_unknown: true };
  const items = dayItems([], [event(1, "2026-09-02T07:00:00+07:00", "2026-09-02T08:00:00+07:00"), unknown, event(3, "2026-09-02T00:00:00+07:00", "2026-09-03T00:00:00+07:00", true)]);
  assert.deepEqual(
    items.map((item) => [item.key, item.bar]),
    [
      ["e3", true],
      ["e2", false],
      ["e1", false],
    ],
  );
  assert.equal(timeText(unknown, "2026-09-02"), "Chưa rõ giờ");
});

test("each time of a series is its own item", () => {
  const series = (starts_at: string, ends_at: string) => ({ ...event(7, starts_at, ends_at), repeat: "week" as const, repeat_weekdays: [1, 3] });
  const items = dayItems([], [series("2026-12-14T08:00:00+07:00", "2026-12-14T09:00:00+07:00"), series("2026-12-16T08:00:00+07:00", "2026-12-16T09:00:00+07:00")]);
  assert.deepEqual(
    items.map((item) => item.key),
    ["e7@2026-12-14", "e7@2026-12-16"],
  );
});
