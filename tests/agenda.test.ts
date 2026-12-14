// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { test } from "node:test";
import type { CalendarEvent } from "../web/src/model/types.ts";
import { agendaDays } from "../web/src/utils/agenda.ts";
import { dayItems } from "../web/src/utils/items.ts";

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

test("the upcoming list keeps only the days with events or holidays and lists a long event on each of its days", () => {
  const items = dayItems(
    [{ day: "2026-12-22", name: "Ngày thành lập Quân đội nhân dân Việt Nam", kind: "ky-niem", day_off: false }],
    [
      event(1, "2026-12-18T00:00:00+07:00", "2026-12-20T00:00:00+07:00", true),
      event(2, "2026-12-19T08:00:00+07:00", "2026-12-19T09:00:00+07:00"),
      event(3, "2026-12-15T08:00:00+07:00", "2026-12-15T09:00:00+07:00"),
    ],
  );
  const days = agendaDays(items, "2026-12-16", 7);
  assert.deepEqual(
    days.map((day) => [day.day, day.holidays.map((holiday) => holiday.name).length, day.events.map((item) => item.id)]),
    [
      ["2026-12-18", 0, [1]],
      ["2026-12-19", 0, [1, 2]],
      ["2026-12-22", 1, []],
    ],
  );
  assert.equal(agendaDays(items, "2026-12-14", 7, true).length, 7);
});
