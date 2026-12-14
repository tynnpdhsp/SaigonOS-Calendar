// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { test } from "node:test";
import type { CalendarEvent } from "../web/src/model/types.ts";
import { foundTime, seriesText, whenText } from "../web/src/utils/details.ts";
import { reminderLines } from "../web/src/utils/repeat.ts";

const NBSP = " ";

function event(starts_at: string, ends_at: string, change: Partial<CalendarEvent> = {}): CalendarEvent {
  return {
    id: 1,
    category_id: 1,
    title: "Sự kiện",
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

function spaced(text: string): string {
  return text.replaceAll(NBSP, " ");
}

test("the time of an event is told with its days", () => {
  assert.equal(whenText(event("2026-12-14T08:00:00+07:00", "2026-12-14T09:30:00+07:00")), `Thứ Hai, 14/12/2026,${NBSP}08:00–09:30`);
  assert.equal(whenText(event("2026-12-13T20:00:00+07:00", "2026-12-14T08:00:00+07:00")), `Từ 20:00 Chủ Nhật, 13/12/2026 đến 08:00${NBSP}thứ${NBSP}Hai,${NBSP}14/12/2026`);
  assert.equal(spaced(whenText(event("2026-12-14T22:00:00+07:00", "2026-12-15T00:00:00+07:00"))), "Thứ Hai, 14/12/2026, 22:00–00:00");
  assert.equal(whenText(event("2026-12-14T00:00:00+07:00", "2026-12-15T00:00:00+07:00", { all_day: true })), `Thứ Hai, 14/12/2026,${NBSP}cả${NBSP}ngày`);
  assert.equal(
    whenText(event("2026-12-14T00:00:00+07:00", "2026-12-17T00:00:00+07:00", { all_day: true })),
    `Từ thứ Hai, 14/12/2026 đến hết thứ${NBSP}Tư,${NBSP}16/12/2026`,
  );
  assert.equal(
    spaced(whenText(event("2026-12-17T00:00:00+07:00", "2026-12-18T00:00:00+07:00", { all_day: true, time_unknown: true }))),
    "Thứ Năm, 17/12/2026, chưa rõ giờ",
  );
});

test("a series is told with its rule and its end", () => {
  const weekly = { repeat: "week" as const, repeat_weekdays: [1, 3] };
  assert.equal(seriesText(event("2026-12-14T08:00:00+07:00", "2026-12-14T09:00:00+07:00")), "");
  assert.equal(spaced(seriesText(event("2026-12-14T08:00:00+07:00", "2026-12-14T09:00:00+07:00", weekly))), "Hằng tuần vào thứ Hai, thứ Tư");
  assert.equal(
    spaced(seriesText(event("2026-12-14T08:00:00+07:00", "2026-12-14T09:00:00+07:00", { ...weekly, repeat_until: "2026-12-30", repeat_last: "2026-12-30" }))),
    "Hằng tuần vào thứ Hai, thứ Tư, đến hết ngày 30/12/2026",
  );
  assert.equal(
    spaced(seriesText(event("2026-12-14T08:00:00+07:00", "2026-12-14T09:00:00+07:00", { ...weekly, repeat_count: 5, repeat_last: "2026-12-28" }))),
    "Hằng tuần vào thứ Hai, thứ Tư, 5 lần, lần cuối ngày 28/12/2026",
  );
});

test("the reminders are listed one per line or said to be none", () => {
  assert.deepEqual(reminderLines([], false), ["Không nhắc"]);
  assert.deepEqual(reminderLines([0, 15, 1440], false).map(spaced), ["Lúc bắt đầu", "Trước giờ bắt đầu 15 phút", "Trước giờ bắt đầu 1 ngày"]);
  assert.deepEqual(reminderLines([-420, 240], true).map(spaced), ["Lúc 07:00 cùng ngày", "Lúc 20:00 ngày hôm trước"]);
});

test("a search result tells the time of a single event or the rule and the first time of a series", () => {
  assert.deepEqual(foundTime(event("2026-12-14T08:00:00+07:00", "2026-12-14T09:30:00+07:00")).map(spaced), ["Thứ Hai, 14/12/2026, 08:00–09:30"]);
  const weekly = { repeat: "week" as const, repeat_weekdays: [1] };
  assert.deepEqual(foundTime(event("2026-12-14T08:00:00+07:00", "2026-12-14T09:00:00+07:00", weekly)).map(spaced), [
    "Hằng tuần vào thứ Hai",
    "Từ ngày 14/12/2026, 08:00–09:00",
  ]);
  assert.deepEqual(
    foundTime(event("2026-12-14T00:00:00+07:00", "2026-12-15T00:00:00+07:00", { ...weekly, all_day: true, time_unknown: true })).map(spaced),
    ["Hằng tuần vào thứ Hai", "Từ ngày 14/12/2026, chưa rõ giờ"],
  );
  assert.deepEqual(
    foundTime(event("2026-12-14T00:00:00+07:00", "2026-12-16T00:00:00+07:00", { ...weekly, all_day: true })).map(spaced),
    ["Hằng tuần vào thứ Hai", "Từ ngày 14/12/2026, cả ngày, đến hết ngày 15/12/2026"],
  );
});
