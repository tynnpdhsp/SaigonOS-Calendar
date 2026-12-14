// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import type { Category } from "../web/src/model/types.ts";
import { importChunks, type ImportRow, importRows, readCalendar } from "../web/src/ical/read.ts";
import { type ExportEvent, lunarWindow, writeCalendar } from "../web/src/ical/write.ts";
import { type Caller, TestDatabase } from "./support/database.ts";

const AN = { sub: "user-an", roles: ["calendar.nguoi-dung"] };
const BINH = { sub: "user-binh", roles: ["calendar.nguoi-dung"] };
const TODAY = "2026-12-14";
const SHOWN = `SELECT to_char(starts_at, 'YYYY-MM-DD HH24:MI') || ' ' || to_char(ends_at, 'YYYY-MM-DD HH24:MI') || ' ' || title AS line
    FROM occurrences($1, $2)`;

interface Result {
  added: number;
  existing: number;
  failed: unknown[];
}

let db: TestDatabase;

before(async () => {
  db = await TestDatabase.create();
  await db.as(AN, "SELECT prepare_calendar()");
  await db.as(BINH, "SELECT prepare_calendar()");
});

after(async () => {
  await db.drop();
});

async function categories(caller: Caller): Promise<Category[]> {
  return (await db.as(caller, "SELECT id::int AS id, name, color, reminders, all_day_reminders FROM categories ORDER BY id")) as unknown as Category[];
}

async function load(caller: Caller, rows: ImportRow[]): Promise<Result> {
  const total: Result = { added: 0, existing: 0, failed: [] };
  for (const chunk of importChunks(rows)) {
    const [row] = await db.as(caller, "SELECT import_events($1::jsonb) AS result", [JSON.stringify(chunk)]);
    const result = row!.result as Result;
    total.added += result.added;
    total.existing += result.existing;
    total.failed.push(...result.failed);
  }
  return total;
}

async function shown(caller: Caller, from: string, to: string): Promise<string[]> {
  return (await db.as(caller, SHOWN, [`${from} 00:00+07`, `${to} 00:00+07`])).map((row) => String(row.line));
}

async function exported(caller: Caller): Promise<string> {
  const events = (await db.as(caller, "SELECT to_jsonb(e) AS row FROM events AS e ORDER BY id")).map((row) => row.row as ExportEvent);
  const skipped = (await db.as(caller, "SELECT event_id::int AS event_id, day::text AS day FROM skipped_days")) as { event_id: number; day: string }[];
  const lunarDays = new Map<number, string[]>();
  for (const event of events) {
    const window = lunarWindow(event, TODAY);
    if (window) {
      const days = await db.as(caller, "SELECT day::text AS day FROM repeat_days($1, $2, $3, NULL, $4, $5, $6) AS day", [
        event.starts_at.slice(0, 10),
        event.repeat,
        event.repeat_every,
        event.repeat_last,
        window.from,
        window.to,
      ]);
      lunarDays.set(event.id, days.map((row) => String(row.day)));
    }
  }
  return writeCalendar({ name: "Lịch của An", events, skipped, categories: await categories(caller), lunarDays, stamp: Date.parse("2026-12-14T03:00:00Z") });
}

test("the Google Calendar and Outlook sample files import without any error", async () => {
  const mine = await categories(AN);
  const fallback = mine.find((category) => category.name === "Ghi chú")!.id;
  for (const name of ["files/google.ics", "files/outlook.ics", "../scripts/sample/files/lich-google.ics"]) {
    const file = readCalendar(readFileSync(new URL(name, import.meta.url)));
    const result = await load(AN, importRows(file.events, mine, fallback));
    assert.deepEqual(result, { added: file.events.length, existing: 0, failed: [] }, name);
  }
  assert.deepEqual(await shown(AN, "2026-12-14", "2026-12-28"), [
    "2026-12-14 14:00 2026-12-14 15:00 Họp giao ban khoa",
    "2026-12-16 14:00 2026-12-16 15:00 Họp giao ban khoa",
    "2026-12-18 08:30 2026-12-18 10:00 Khám sức khỏe định kỳ",
    "2026-12-22 09:00 2026-12-22 10:00 Họp giao ban khoa (dời sang thứ Ba)",
    "2026-12-24 00:00 2026-12-26 00:00 Đi công tác tỉnh X",
  ]);
  const week = await shown(AN, "2027-01-04", "2027-01-11");
  assert.equal(week.filter((line) => line.endsWith(" Tập thể dục buổi sáng")).length, 4);
  assert.equal(week.filter((line) => line.endsWith(" Đưa con đi học")).length, 5);
  assert.deepEqual(await db.as(AN, "SELECT c.name FROM events AS e JOIN categories AS c ON c.id = e.category_id WHERE e.title = 'Đón ông bà lên chơi'"), [{ name: "Gia đình" }]);
  assert.deepEqual(await shown(AN, "2027-05-15", "2027-05-16"), [
    "2027-05-15 00:00 2027-05-16 00:00 Sinh nhật mẹ",
    "2027-05-15 09:00 2027-05-15 11:00 Nộp báo cáo tháng",
  ]);
});

test("a file exported by the app gives another person the same calendar, and importing it again adds nothing", async () => {
  await db.as(
    AN,
    `INSERT INTO events (category_id, title, all_day, starts_at, ends_at, repeat, reminders)
     VALUES ((SELECT id FROM categories WHERE name = 'Gia đình'), 'Giỗ ông nội', true, '2027-05-20 00:00+07', '2027-05-21 00:00+07', 'lunar-year', '{900}'),
         ((SELECT id FROM categories WHERE name = 'Cá nhân'), 'Đi lễ chùa', false, '2027-01-07 18:00+07', '2027-01-07 19:30+07', 'lunar-month', '{}')`,
  );
  await db.as(
    AN,
    `INSERT INTO events (category_id, title, all_day, time_unknown, starts_at, ends_at)
     VALUES ((SELECT id FROM categories WHERE name = 'Gia đình'), 'Đưa con đi tiêm phòng', true, true, '2027-01-19 00:00+07', '2027-01-20 00:00+07')`,
  );
  const text = await exported(AN);
  const file = readCalendar(text);
  assert.deepEqual(file.problems, []);
  const theirs = await categories(BINH);
  const rows = importRows(file.events, theirs, theirs[0]!.id);
  const result = await load(BINH, rows);
  assert.deepEqual(result.failed, []);
  assert.equal(result.added, rows.length);
  for (const [from, to] of [
    ["2026-12-01", "2027-03-01"],
    ["2027-03-01", "2027-06-01"],
    ["2027-06-01", "2028-12-01"],
  ] as const) {
    assert.deepEqual(await shown(BINH, from, to), await shown(AN, from, to), `${from} – ${to}`);
  }
  assert.deepEqual(
    await db.as(BINH, "SELECT time_unknown, c.name FROM events AS e JOIN categories AS c ON c.id = e.category_id WHERE e.title = 'Đưa con đi tiêm phòng'"),
    [{ time_unknown: true, name: "Gia đình" }],
  );
  const mine = await categories(AN);
  const again = await load(AN, importRows(file.events, mine, mine[0]!.id));
  assert.deepEqual(again, { added: 0, existing: rows.length, failed: [] });
});
