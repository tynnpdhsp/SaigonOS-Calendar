// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import { lunarTableSql, OUTPUT } from "../scripts/lunar-table.ts";
import { FIRST_YEAR, fromJulianDay, julianDay, LAST_YEAR, lunarYear, toLunar } from "../web/src/utils/lunar.ts";
import { TestDatabase } from "./support/database.ts";

const USER = { sub: "user-an", roles: ["calendar.nguoi-dung"] };

let db: TestDatabase;

before(async () => {
  db = await TestDatabase.create();
});

after(async () => {
  await db.drop();
});

test("the lunar month file is what the lunar calendar code gives", () => {
  assert.equal(readFileSync(OUTPUT, "utf8"), lunarTableSql());
});

test("the tables hold every lunar month from 1900 to 2100 and the Thanh minh days", async () => {
  let months = 0;
  for (let year = FIRST_YEAR; year <= LAST_YEAR; year += 1) {
    months += lunarYear(year).length;
  }
  const [row] = await db.as(
    USER,
    `SELECT (SELECT count(*)::int FROM lunar_months) AS months, (SELECT count(*)::int FROM solar_terms WHERE longitude = 15) AS terms,
        (SELECT min(starts_on)::text FROM lunar_months) AS first`,
  );
  assert.deepEqual(row, { months, terms: LAST_YEAR - FIRST_YEAR + 1, first: "1900-01-31" });
});

test("lunar_date gives the same lunar day as the code for every day of 2026 and 2027", async () => {
  const rows = await db.as(
    USER,
    `SELECT d::date::text AS solar, l.year, l.month, l.day, l.leap
     FROM generate_series('2026-01-01'::date, '2027-12-31'::date, interval '1 day') AS d, lunar_date(d::date) AS l
     ORDER BY d`,
  );
  assert.equal(rows.length, 730);
  for (const row of rows) {
    const [year, month, date] = String(row.solar).split("-").map(Number) as [number, number, number];
    assert.deepEqual({ year: row.year, month: row.month, day: row.day, leap: row.leap }, toLunar({ year, month, day: date }), String(row.solar));
  }
});

test("solar_date turns a lunar date into its solar day and gives nothing for an impossible date", async () => {
  const [row] = await db.as(
    USER,
    `SELECT solar_date(2026, 1, 1)::text AS tet, solar_date(2026, 3, 10)::text AS hung_kings, solar_date(2025, 6, 1, true)::text AS leap,
        solar_date(2026, 6, 1, true) AS no_leap, solar_date(2026, 12, 30) AS no_day, solar_date(2101, 1, 1) AS too_late,
        (SELECT count(*)::int FROM lunar_date('1900-01-30')) AS too_early`,
  );
  assert.deepEqual(row, { tet: "2026-02-17", hung_kings: "2026-04-26", leap: "2025-07-25", no_leap: null, no_day: null, too_late: null, too_early: 0 });
  const last = lunarYear(LAST_YEAR).at(-1)!;
  const end = fromJulianDay(last.start + last.length - 1);
  const [edge] = await db.as(USER, "SELECT l.year, l.month, l.day FROM lunar_date($1::date) AS l", [`${end.year}-${end.month}-${end.day}`]);
  assert.deepEqual(edge, { year: LAST_YEAR, month: 12, day: last.length });
  assert.equal(julianDay(end.year, end.month, end.day) + 1, lunarYear(LAST_YEAR + 1)[0]!.start);
});

test("users read the lunar tables but cannot change them", async () => {
  await assert.rejects(db.as(USER, "DELETE FROM lunar_months"), /permission denied/);
  await assert.rejects(db.as(USER, "UPDATE solar_terms SET longitude = 0"), /permission denied/);
  await assert.rejects(db.as(USER, "INSERT INTO solar_terms (day, longitude) VALUES ('2200-04-05', 15)"), /permission denied/);
});
