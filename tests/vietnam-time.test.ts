// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { sqlFiles, TestDatabase } from "./support/database.ts";

const AN = { sub: "user-an", roles: ["calendar.nguoi-dung"] };
const SHOWN = `SELECT to_char(starts_at AT TIME ZONE INTERVAL '07:00', 'YYYY-MM-DD HH24:MI') || ' ' || title AS line
    FROM occurrences($1, $2)`;
const ADD = `INSERT INTO events (category_id, title, all_day, starts_at, ends_at, repeat, repeat_weekdays, repeat_until)
    VALUES ((SELECT id FROM categories ORDER BY id LIMIT 1), $1, $2, $3, $4, $5, $6, $7) RETURNING id`;

let db: TestDatabase;

before(async () => {
  db = await TestDatabase.create();
  await db.as(AN, "SELECT prepare_calendar()");
});

after(async () => {
  await db.drop();
});

async function shown(target: TestDatabase, from: string, to: string): Promise<string[]> {
  return (await target.as(AN, SHOWN, [`${from} 00:00+07`, `${to} 00:00+07`])).map((row) => String(row.line));
}

test("an all-day event before 13/6/1975 is saved, such as a birthday counted from the year of birth", async () => {
  await db.as(AN, ADD, ["Sinh nhật bố", true, "1960-05-15 00:00+07", "1960-05-16 00:00+07", "year", null, null]);
  assert.deepEqual(await shown(db, "1960-05-01", "1960-06-01"), ["1960-05-15 00:00 Sinh nhật bố"]);
  assert.deepEqual(await shown(db, "2027-05-01", "2027-06-01"), ["2027-05-15 00:00 Sinh nhật bố"]);
});

test("a series that started before 13/6/1975 keeps its time of day", async () => {
  await db.as(AN, ADD, ["Kỷ niệm ngày cưới", false, "1970-03-10 08:00+07", "1970-03-10 09:00+07", "year", null, null]);
  assert.deepEqual(await shown(db, "2027-03-01", "2027-04-01"), ["2027-03-10 08:00 Kỷ niệm ngày cưới"]);
  assert.match(String((await db.owner("SELECT when_text('1970-03-10 08:00+07', '1970-03-10 09:00+07', false, false, NULL) AS text"))[0]!.text), /08:00–09:00/);
});

test("weekdays and the last day of a series follow Vietnam time", async () => {
  await db.as(AN, ADD, ["Trực đêm", false, "1970-01-05 23:30+07", "1970-01-06 00:30+07", "week", [1], "1970-01-19"]);
  assert.deepEqual(await shown(db, "1970-01-01", "1970-02-01"), [
    "1970-01-05 23:30 Trực đêm",
    "1970-01-12 23:30 Trực đêm",
    "1970-01-19 23:30 Trực đêm",
  ]);
});

test("updating from 0.5.0 keeps the times of every event and accepts old dates afterwards", async () => {
  const old = await TestDatabase.create("0013_import.sql");
  try {
    await old.as(AN, "SELECT prepare_calendar()");
    await old.as(AN, ADD, ["Họp tổ", false, "2027-01-04 08:00+07", "2027-01-04 09:00+07", "week", [1, 3], "2027-01-20"]);
    await old.as(AN, ADD, ["Về quê", true, "2027-01-08 00:00+07", "2027-01-10 00:00+07", null, null, null]);
    await assert.rejects(old.as(AN, ADD, ["Sinh nhật bố", true, "1960-05-15 00:00+07", "1960-05-16 00:00+07", "year", null, null]), /event_all_day/);
    const before = await shown(old, "2027-01-01", "2027-02-01");
    for (const file of sqlFiles().filter((url) => /\/0014_/.test(url.pathname))) {
      await old.apply(file);
    }
    assert.deepEqual(await shown(old, "2027-01-01", "2027-02-01"), before);
    assert.equal(before.length, 7);
    await old.as(AN, ADD, ["Sinh nhật bố", true, "1960-05-15 00:00+07", "1960-05-16 00:00+07", "year", null, null]);
    assert.deepEqual(await shown(old, "2027-05-15", "2027-05-16"), ["2027-05-15 00:00 Sinh nhật bố"]);
  } finally {
    await old.drop();
  }
});
