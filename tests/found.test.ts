// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { test } from "node:test";
import type { CalendarEvent } from "../web/src/model/types.ts";
import { splitFound } from "../web/src/utils/found.ts";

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

test("search results are split into upcoming events from the soonest and past events from the latest", () => {
  const now = Date.parse("2026-12-14T10:00:00+07:00");
  const found = splitFound(
    [
      event(1, "2026-12-20T08:00:00+07:00", "2026-12-20T09:00:00+07:00"),
      event(2, "2026-11-02T08:00:00+07:00", "2026-11-02T09:00:00+07:00"),
      event(3, "2026-12-14T09:00:00+07:00", "2026-12-14T11:00:00+07:00"),
      event(4, "2026-12-02T08:00:00+07:00", "2026-12-02T09:00:00+07:00"),
      event(5, "2026-11-02T07:30:00+07:00", "2026-11-02T08:00:00+07:00", { repeat: "week", repeat_weekdays: [1] }),
      event(6, "2026-10-05T07:30:00+07:00", "2026-10-05T08:00:00+07:00", { repeat: "week", repeat_weekdays: [1], repeat_last: "2026-12-07" }),
      event(7, "2026-10-01T07:30:00+07:00", "2026-10-01T08:00:00+07:00", { repeat: "day", repeat_last: "2026-12-14" }),
    ],
    now,
  );
  assert.deepEqual(
    found.upcoming.map((item) => item.id),
    [7, 5, 3, 1],
  );
  assert.deepEqual(
    found.past.map((item) => item.id),
    [4, 2, 6],
  );
});
