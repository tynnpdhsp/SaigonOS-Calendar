// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addDays,
  dayKey,
  daysBetween,
  lastDay,
  longDate,
  noticeTime,
  parseDay,
  shiftMonth,
  todayKey,
  vnDay,
  vnInstant,
  vnTime,
  weekday,
} from "../web/src/utils/dates.ts";

test("day keys are zero padded and read back", () => {
  assert.equal(dayKey(2027, 9, 2), "2027-09-02");
  assert.deepEqual(parseDay("2027-09-02"), { year: 2027, month: 9, day: 2 });
});

test("adding days crosses months, years and leap days", () => {
  assert.equal(addDays("2028-02-28", 1), "2028-02-29");
  assert.equal(addDays("2027-03-01", -1), "2027-02-28");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(daysBetween("2026-12-31", "2027-03-01"), 60);
});

test("weeks start on Monday", () => {
  assert.equal(weekday("2026-12-14"), 0);
  assert.equal(weekday("2026-12-13"), 6);
  assert.equal(longDate("2026-12-13"), "Chủ Nhật, 13/12/2026");
});

test("instants are read and written in Vietnam time", () => {
  assert.equal(vnDay("2026-12-13T16:59:59+00:00"), "2026-12-13");
  assert.equal(vnDay("2026-12-13T17:00:00+00:00"), "2026-12-14");
  assert.equal(vnTime("2026-12-13T01:30:00+00:00"), "08:30");
  assert.equal(vnInstant("2026-12-14"), "2026-12-14T00:00:00+07:00");
  assert.equal(vnInstant("2026-12-14", "08:30"), "2026-12-14T08:30:00+07:00");
  assert.equal(todayKey(Date.parse("2026-12-31T18:00:00Z")), "2027-01-01");
});

test("the last day of an event excludes an end at midnight", () => {
  assert.equal(lastDay("2026-12-15T00:00:00+07:00"), "2026-12-14");
  assert.equal(lastDay("2026-12-14T17:00:00+00:00"), "2026-12-14");
  assert.equal(lastDay("2026-12-14T10:00:00+07:00"), "2026-12-14");
});

test("months shift across years", () => {
  assert.deepEqual(shiftMonth(2026, 12, 1), { year: 2027, month: 1 });
  assert.deepEqual(shiftMonth(2027, 1, -1), { year: 2026, month: 12 });
  assert.deepEqual(shiftMonth(2026, 5, -17), { year: 2024, month: 12 });
});

test("a notice time is shown in Vietnam time", () => {
  assert.equal(noticeTime("2026-12-14T00:05:00Z"), "07:05\u00a014/12/2026");
  assert.equal(noticeTime("2026-12-31T17:30:00Z"), "00:30\u00a001/01/2027");
});
