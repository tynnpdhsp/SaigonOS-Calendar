// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { test } from "node:test";
import type { FormFill } from "../web/src/agent/form.ts";
import type { Category } from "../web/src/model/types.ts";
import { filledForm } from "../web/src/utils/fill.ts";

const CATEGORIES: Category[] = [
  { id: 3, name: "Công việc", color: "#047857", reminders: [15], all_day_reminders: [] },
  { id: 5, name: "Gia đình", color: "#b45309", reminders: [30, 60], all_day_reminders: [-420] },
];

function fill(fields: Partial<FormFill>): FormFill {
  return {
    title: "Họp chi bộ",
    categoryId: null,
    timing: "timed",
    startDay: "2026-12-24",
    startTime: "14:00",
    endDay: "2026-12-24",
    endTime: "15:00",
    repeat: null,
    repeatEvery: 1,
    repeatWeekdays: null,
    repeatCount: null,
    repeatUntil: null,
    reminders: null,
    place: "Phòng họp 2",
    note: null,
    remarks: [],
    ...fields,
  };
}

test("a filled form keeps the category already chosen and takes its reminders when the source asks for none", () => {
  const filled = filledForm(fill({}), CATEGORIES, 5);
  assert.deepEqual(filled, {
    title: "Họp chi bộ",
    category_id: 5,
    timing: "timed",
    start_day: "2026-12-24",
    start_time: "14:00",
    end_day: "2026-12-24",
    end_time: "15:00",
    repeat: "none",
    repeat_every: 1,
    repeat_weekdays: [4],
    ending: "never",
    repeat_count: 10,
    repeat_until: undefined,
    reminders: [30, 60],
    place: "Phòng họp 2",
    note: undefined,
  });
});

test("the category of the model wins, and an all-day event takes the all-day reminders and the usual hours", () => {
  const filled = filledForm(fill({ categoryId: 5, timing: "all_day", startTime: null, endTime: null, endDay: "2026-12-26" }), CATEGORIES, 3);
  assert.deepEqual([filled.category_id, filled.reminders, filled.start_time, filled.end_time, filled.end_day], [5, [-420], "08:00", "09:00", "2026-12-26"]);
  assert.deepEqual(filledForm(fill({ categoryId: null }), CATEGORIES, undefined).category_id, 3);
});

test("repeats and reminders asked by the source are kept as the form needs them", () => {
  const weekly = filledForm(fill({ repeat: "week", repeatWeekdays: [1, 3], repeatCount: 20, reminders: [0] }), CATEGORIES, 3);
  assert.deepEqual([weekly.repeat, weekly.repeat_weekdays, weekly.ending, weekly.repeat_count, weekly.reminders], ["week", [1, 3], "count", 20, [0]]);
  const until = filledForm(fill({ repeat: "lunar-year", repeatUntil: "2030-12-31" }), CATEGORIES, 3);
  assert.deepEqual([until.repeat, until.ending, until.repeat_until], ["lunar-year", "until", "2030-12-31"]);
});
