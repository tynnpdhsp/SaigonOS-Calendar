// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  allDayParts,
  allDayValue,
  DAYS_BEFORE,
  firstOn,
  reminderText,
  repeatLabel,
  repeatText,
  type Rule,
  weekdayOrder,
} from "../web/src/utils/repeat.ts";

const NBSP = "\u00a0";
const ONCE: Rule = { repeat: null, repeat_every: 1, repeat_weekdays: null, repeat_count: null, repeat_until: null };

function spaced(text: string): string {
  return text.replaceAll(NBSP, " ");
}

test("a rule is told in one short line with its end", () => {
  const cases: [Rule, string, string][] = [
    [ONCE, "2026-12-14", ""],
    [{ ...ONCE, repeat: "week", repeat_weekdays: [3, 1] }, "2026-12-14", "Hằng tuần vào thứ Hai, thứ Tư"],
    [{ ...ONCE, repeat: "week", repeat_weekdays: [1, 3], repeat_until: "2026-12-30" }, "2026-12-14", "Hằng tuần vào thứ Hai, thứ Tư, đến hết ngày 30/12/2026"],
    [{ ...ONCE, repeat: "week", repeat_every: 2, repeat_weekdays: [7] }, "2026-12-20", "2 tuần một lần vào Chủ Nhật"],
    [{ ...ONCE, repeat: "day", repeat_every: 2, repeat_count: 5 }, "2026-12-14", "2 ngày một lần, 5 lần"],
    [{ ...ONCE, repeat: "month" }, "2027-01-31", "Hằng tháng vào ngày 31, tháng không có ngày 31 thì bỏ qua"],
    [{ ...ONCE, repeat: "month" }, "2027-01-15", "Hằng tháng vào ngày 15"],
    [{ ...ONCE, repeat: "year" }, "2028-02-29", "Hằng năm vào ngày 29/02, chỉ năm nhuận"],
    [{ ...ONCE, repeat: "lunar-month" }, "2025-07-24", "Hằng tháng âm lịch vào ngày 30, tháng thiếu lùi về ngày 29"],
    [{ ...ONCE, repeat: "lunar-month" }, "2026-12-23", "Hằng tháng âm lịch vào ngày 15"],
    [{ ...ONCE, repeat: "lunar-year" }, "2026-04-26", "Hằng năm vào ngày 10/3 âm lịch"],
  ];
  for (const [rule, first, expected] of cases) {
    assert.equal(spaced(repeatText(rule, first)), expected, `${rule.repeat} ${first}`);
  }
  assert.ok(repeatText({ ...ONCE, repeat: "month" }, "2027-01-15").includes(`ngày${NBSP}15`));
});

test("a weekly series starts on the first chosen weekday from the start day", () => {
  assert.equal(firstOn("2026-12-13", [1, 3]), "2026-12-14");
  assert.equal(firstOn("2026-12-15", [1, 3]), "2026-12-16");
  assert.equal(firstOn("2026-12-16", [1, 3]), "2026-12-16");
  assert.equal(firstOn("2026-12-17", [1]), "2026-12-21");
});

test("the weekdays follow the first day of the week", () => {
  assert.deepEqual(weekdayOrder(1), [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(weekdayOrder(7), [7, 1, 2, 3, 4, 5, 6]);
});

test("reminder times are told before the start or at a time of the day", () => {
  const timed: [number, string][] = [
    [0, "Lúc bắt đầu"],
    [15, "Trước giờ bắt đầu 15 phút"],
    [90, "Trước giờ bắt đầu 90 phút"],
    [60, "Trước giờ bắt đầu 1 giờ"],
    [120, "Trước giờ bắt đầu 2 giờ"],
    [1440, "Trước giờ bắt đầu 1 ngày"],
    [10080, "Trước giờ bắt đầu 1 tuần"],
  ];
  for (const [value, expected] of timed) {
    assert.equal(spaced(reminderText(value, false)), expected);
  }
  const allDay: [number, string][] = [
    [-420, "Lúc 07:00 cùng ngày"],
    [0, "Lúc 00:00 cùng ngày"],
    [420, "Lúc 17:00 ngày hôm trước"],
    [allDayValue(2, 1200), "Lúc 20:00 trước 2 ngày"],
    [allDayValue(7, 420), "Lúc 07:00 trước 1 tuần"],
  ];
  for (const [value, expected] of allDay) {
    assert.equal(spaced(reminderText(value, true)), expected);
  }
  assert.equal(spaced(reminderText(0, false, "hạn")), "Đúng giờ hạn");
  assert.equal(spaced(reminderText(60, false, "hạn")), "Trước giờ hạn 1 giờ");
  assert.equal(spaced(reminderText(-420, true, "hạn")), "Lúc 07:00 cùng ngày");
});

test("an all-day reminder keeps its day and time when stored as minutes", () => {
  for (const days of DAYS_BEFORE) {
    for (let minute = 0; minute < 1440; minute += 5) {
      assert.deepEqual(allDayParts(allDayValue(days, minute)), { days, minute });
    }
  }
});

test("the short label of a rule needs no start day", () => {
  assert.equal(repeatLabel(ONCE), "");
  assert.equal(spaced(repeatLabel({ ...ONCE, repeat: "week", repeat_weekdays: [3, 1] })), "Hằng tuần vào thứ Hai, thứ Tư");
  assert.equal(spaced(repeatLabel({ ...ONCE, repeat: "day", repeat_every: 3 })), "3 ngày một lần");
  assert.equal(spaced(repeatLabel({ ...ONCE, repeat: "month" })), "Hằng tháng");
  assert.equal(spaced(repeatLabel({ ...ONCE, repeat: "lunar-month" })), "Hằng tháng âm lịch");
  assert.equal(spaced(repeatLabel({ ...ONCE, repeat: "lunar-year" })), "Hằng năm theo âm lịch");
  assert.equal(spaced(repeatLabel({ ...ONCE, repeat: "year", repeat_every: 2 })), "2 năm một lần");
});
