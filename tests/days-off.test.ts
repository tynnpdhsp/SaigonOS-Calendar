// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { Holiday } from "../web/src/model/types.ts";
import { dayList, daysInRange, offPeriods, periodText } from "../web/src/utils/daysOff.ts";
import { TestDatabase } from "./support/database.ts";

const USER = { sub: "user-an", roles: ["calendar.nguoi-dung"] };

let db: TestDatabase;

before(async () => {
  db = await TestDatabase.create();
});

after(async () => {
  await db.drop();
});

async function periodsOf(year: number): Promise<string[]> {
  const rows = await db.as(USER, "SELECT day::text, name, kind, day_off FROM holidays_between($1, $2)", [
    `${year - 1}-12-01`,
    `${year + 1}-01-31`,
  ]);
  return offPeriods(rows as unknown as Holiday[], year).map((period) => `${period.from} ${period.to} ${period.days} ${period.name}`);
}

function day(day: string, name: string, kind: Holiday["kind"], day_off = true): Holiday {
  return { day, name, kind, day_off };
}

test("the off periods of 2026 and 2027 match the notices of the days off", async () => {
  assert.deepEqual(await periodsOf(2026), [
    "2026-01-01 2026-01-04 4 Tết Dương lịch",
    "2026-02-14 2026-02-22 9 Tết Nguyên đán",
    "2026-04-25 2026-04-27 3 Giỗ Tổ Hùng Vương",
    "2026-04-30 2026-05-03 4 Ngày Giải phóng miền Nam, thống nhất đất nước và Ngày Quốc tế lao động",
    "2026-08-29 2026-09-02 5 Quốc khánh",
    "2026-11-24 2026-11-24 1 Nghỉ nhân Ngày Văn hóa Việt Nam",
  ]);
  assert.deepEqual(await periodsOf(2027), [
    "2027-01-01 2027-01-03 3 Tết Dương lịch",
    "2027-02-04 2027-02-10 7 Tết Nguyên đán",
    "2027-04-16 2027-04-18 3 Giỗ Tổ Hùng Vương",
    "2027-04-30 2027-05-03 4 Ngày Giải phóng miền Nam, thống nhất đất nước và Ngày Quốc tế lao động",
    "2027-07-27 2027-07-27 1 Ngày Tổ quốc tri ân và Ngày Thương binh, liệt sĩ",
    "2027-09-02 2027-09-05 4 Quốc khánh",
    "2027-11-24 2027-11-24 1 Ngày Văn hóa Việt Nam",
  ]);
});

test("a period across the new year belongs to each year that has one of its holidays", () => {
  const holidays = [day("2027-12-31", "Nghỉ hoán đổi dịp Tết Dương lịch", "nghi"), day("2028-01-01", "Tết Dương lịch", "nghi-le")];
  const expected = [{ name: "Tết Dương lịch", from: "2027-12-31", to: "2028-01-02", days: 3 }];
  assert.deepEqual(offPeriods(holidays, 2027), expected);
  assert.deepEqual(offPeriods(holidays, 2028), expected);
  assert.deepEqual(offPeriods(holidays, 2029), []);
  const weekendBefore = [day("2029-01-01", "Tết Dương lịch", "nghi-le")];
  assert.deepEqual(offPeriods(weekendBefore, 2028), []);
  assert.deepEqual(offPeriods(weekendBefore, 2029), [{ name: "Tết Dương lịch", from: "2028-12-30", to: "2029-01-01", days: 3 }]);
});

test("a make-up working day on a weekend ends the period, and a day that is not off splits it", () => {
  const holidays = [
    day("2026-08-31", "Nghỉ hoán đổi dịp Quốc khánh", "nghi"),
    day("2026-09-01", "Nghỉ lễ Quốc khánh", "nghi"),
    day("2026-09-02", "Quốc khánh", "le-lon"),
    day("2026-09-02", "Ngày thử", "ky-niem", false),
  ];
  assert.deepEqual(offPeriods(holidays, 2026), [{ name: "Quốc khánh", from: "2026-08-29", to: "2026-09-02", days: 5 }]);
  assert.deepEqual(offPeriods([day("2026-08-29", "Làm bù", "lam-bu", false), ...holidays], 2026), [
    { name: "Quốc khánh", from: "2026-08-30", to: "2026-09-02", days: 4 },
  ]);
  assert.deepEqual(offPeriods(holidays.filter((holiday) => holiday.day !== "2026-09-01"), 2026), [
    { name: "Nghỉ hoán đổi dịp Quốc khánh", from: "2026-08-29", to: "2026-08-31", days: 3 },
    { name: "Quốc khánh", from: "2026-09-02", to: "2026-09-02", days: 1 },
  ]);
});

test("a range of days leaves out Saturdays and Sundays only when asked", () => {
  assert.deepEqual(daysInRange("2027-02-04", "2027-02-10", true), ["2027-02-04", "2027-02-05", "2027-02-08", "2027-02-09", "2027-02-10"]);
  assert.equal(daysInRange("2027-02-04", "2027-02-10", false).length, 7);
  assert.deepEqual(daysInRange("2026-01-10", "2026-01-11", true), []);
  assert.deepEqual(daysInRange("2026-01-10", "2026-01-09", false), []);
});

test("days and periods keep each weekday with its date, and a period fits the shortest form", () => {
  const kept = (text: string) => text.replaceAll("_", "\u00a0");
  assert.equal(dayList(["2027-02-04"]), kept("thứ_Năm_04/02/2027"));
  assert.equal(dayList(["2027-02-04", "2027-02-05", "2027-02-08"]), kept("thứ_Năm_04/02, thứ_Sáu_05/02 và thứ_Hai_08/02/2027"));
  assert.equal(dayList(["2027-12-31", "2028-01-02"]), kept("thứ_Sáu_31/12/2027 và Chủ_Nhật_02/01/2028"));
  assert.equal(periodText({ name: "Tết", from: "2027-02-04", to: "2027-02-10", days: 7 }), kept("Thứ_Năm_04/02_– Thứ_Tư_10/02/2027"));
  assert.equal(periodText({ name: "Tết", from: "2027-12-31", to: "2028-01-02", days: 3 }), kept("Thứ_Sáu_31/12/2027_– Chủ_Nhật_02/01/2028"));
  assert.equal(periodText({ name: "Văn hóa", from: "2027-11-24", to: "2027-11-24", days: 1 }), kept("Thứ_Tư_24/11/2027"));
});
