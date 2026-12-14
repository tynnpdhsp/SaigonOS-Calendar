// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { test } from "node:test";
import type { CalendarEvent } from "../web/src/model/types.ts";
import { dayBlocks, inLane, inputOf, laneItems, shiftBy, snap, weekOf } from "../web/src/utils/timeline.ts";

function event(id: number, starts_at: string, ends_at: string, change: Partial<CalendarEvent> = {}): CalendarEvent {
  return {
    id,
    category_id: 1,
    title: `Sự kiện ${id}`,
    all_day: false,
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
    ...change,
  };
}

const at = (time: string, day = "2026-12-14") => `${day}T${time}:00+07:00`;

test("a week starts on the first day chosen in the settings", () => {
  assert.deepEqual(weekOf("2026-12-17", 1), ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"]);
  assert.deepEqual(weekOf("2026-12-17", 7), ["2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19"]);
  assert.equal(weekOf("2026-12-20", 1)[0], "2026-12-14");
  assert.equal(weekOf("2026-12-20", 7)[0], "2026-12-20");
});

test("all-day events, events of unknown time and events of a day or more go to the row above the hours", () => {
  const unknown = event(1, at("00:00"), at("00:00", "2026-12-15"), { all_day: true, time_unknown: true });
  const trip = event(2, at("06:00"), at("20:00", "2026-12-16"));
  const night = event(3, at("20:00"), at("08:00", "2026-12-15"));
  const holiday = event(4, at("00:00"), at("00:00", "2026-12-17"), { all_day: true });
  assert.deepEqual([unknown, trip, night, holiday].map(inLane), [true, true, false, true]);
  assert.deepEqual(
    laneItems([unknown, trip, night, holiday]).map((item) => [item.event.id, item.from, item.to]),
    [
      [2, "2026-12-14", "2026-12-16"],
      [4, "2026-12-14", "2026-12-16"],
      [1, "2026-12-14", "2026-12-14"],
    ],
  );
});

test("overlapping events share the width of the day and the others take the whole width", () => {
  const blocks = dayBlocks(
    [
      event(1, at("08:00"), at("09:30")),
      event(2, at("08:30"), at("09:00")),
      event(3, at("09:00"), at("10:00")),
      event(4, at("11:00"), at("11:10")),
      event(5, at("11:15"), at("12:00")),
      event(6, at("14:00"), at("15:00")),
    ],
    "2026-12-14",
  );
  assert.deepEqual(
    blocks.map((block) => [block.event.id, block.from, block.to, block.column, block.columns]),
    [
      [1, 480, 570, 0, 2],
      [2, 510, 540, 1, 2],
      [3, 540, 600, 1, 2],
      [4, 660, 670, 0, 2],
      [5, 675, 720, 1, 2],
      [6, 840, 900, 0, 1],
    ],
  );
});

test("an event over midnight is cut at the end of the first day and at the start of the next", () => {
  const night = event(1, at("20:00"), at("08:00", "2026-12-15"));
  assert.deepEqual(dayBlocks([night], "2026-12-14").map((block) => [block.from, block.to]), [[1200, 1440]]);
  assert.deepEqual(dayBlocks([night], "2026-12-15").map((block) => [block.from, block.to]), [[0, 480]]);
  assert.deepEqual(dayBlocks([night], "2026-12-16"), []);
});

test("a moved event keeps its start time and its length on the new day", () => {
  const meeting = event(1, at("08:30"), at("10:00"));
  assert.deepEqual(shiftBy(meeting, 3 * 1440), { starts_at: "2026-12-17T01:30:00.000Z", ends_at: "2026-12-17T03:00:00.000Z" });
  assert.deepEqual(shiftBy(meeting, -1440 + 45), { starts_at: "2026-12-13T02:15:00.000Z", ends_at: "2026-12-13T03:45:00.000Z" });
  const allDay = event(2, at("00:00"), at("00:00", "2026-12-16"), { all_day: true });
  assert.deepEqual(shiftBy(allDay, 2 * 1440), { starts_at: "2026-12-15T17:00:00.000Z", ends_at: "2026-12-17T17:00:00.000Z" });
  assert.deepEqual([snap(7), snap(8), snap(-22), snap(52)], [0, 15, -15, 45]);
});

test("the input of a time of a series keeps everything but the database fields", () => {
  const input = inputOf(event(5, at("08:00"), at("09:00"), { repeat: "week", repeat_weekdays: [1], repeat_last: "2027-01-04", series_id: null }));
  assert.equal("id" in input || "repeat_last" in input || "series_id" in input || "replaces" in input, false);
  assert.equal(input.title, "Sự kiện 5");
  assert.equal(input.repeat, "week");
});
