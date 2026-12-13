// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { type Caller, TestDatabase } from "./support/database.ts";

const AN = { sub: "user-an", roles: ["calendar.nguoi-dung"] };
const BINH = { sub: "user-binh", roles: ["calendar.nguoi-dung"] };
const ADD = `INSERT INTO events (category_id, title, all_day, starts_at, ends_at, repeat, repeat_every, repeat_weekdays, repeat_count, repeat_until)
    VALUES ($1, $2, $3, $4, $5, $6, coalesce($7, 1), $8, $9, $10) RETURNING id, repeat_last::text AS last`;
const SHOWN = `SELECT id, title, to_char(starts_at, 'YYYY-MM-DD HH24:MI') AS starts, to_char(ends_at, 'YYYY-MM-DD HH24:MI') AS ends, series_id
    FROM occurrences($1, $2)`;

interface Rule {
  repeat: string;
  every?: number;
  weekdays?: number[];
  count?: number;
  until?: string;
}

interface Added {
  id: number;
  last: string | null;
}

let db: TestDatabase;
let work: number;

async function days(first: string, rule: Rule, from: string, to: string): Promise<string[]> {
  const rows = await db.as(AN, "SELECT day::text FROM repeat_days($1, $2, $3, $4, $5, $6, $7) AS day", [
    first,
    rule.repeat,
    rule.every ?? 1,
    rule.weekdays ?? null,
    rule.until ?? null,
    from,
    to,
  ]);
  return rows.map((row) => String(row.day));
}

async function add(caller: Caller, title: string, starts: string, ends: string, rule?: Rule, allDay = false): Promise<Added> {
  const [category] = await db.as(caller, "SELECT id FROM categories ORDER BY id LIMIT 1");
  const [row] = await db.as(caller, ADD, [
    category!.id,
    title,
    allDay,
    starts,
    ends,
    rule?.repeat ?? null,
    rule?.every ?? null,
    rule?.weekdays ?? null,
    rule?.count ?? null,
    rule?.until ?? null,
  ]);
  return { id: Number(row!.id), last: row!.last as string | null };
}

async function shown(caller: Caller, from: string, to: string): Promise<string[]> {
  const rows = await db.as(caller, SHOWN, [from, to]);
  return rows.map((row) => `${row.starts} ${row.title}${row.series_id === null ? "" : " (tách)"}`);
}

before(async () => {
  db = await TestDatabase.create();
  await db.as(AN, "SELECT prepare_calendar()");
  await db.as(BINH, "SELECT prepare_calendar()");
  const [row] = await db.as(AN, "SELECT id FROM categories ORDER BY id LIMIT 1");
  work = Number(row!.id);
});

after(async () => {
  await db.drop();
});

test("a weekly rule repeats on every chosen weekday until the last day", async () => {
  assert.deepEqual(await days("2026-12-14", { repeat: "week", weekdays: [1, 3], until: "2026-12-30" }, "2026-12-01", "2027-01-31"), [
    "2026-12-14",
    "2026-12-16",
    "2026-12-21",
    "2026-12-23",
    "2026-12-28",
    "2026-12-30",
  ]);
});

test("a rule every two weeks skips the weeks between", async () => {
  assert.deepEqual(await days("2026-12-15", { repeat: "week", every: 2, weekdays: [2, 4] }, "2026-12-01", "2027-01-17"), [
    "2026-12-15",
    "2026-12-17",
    "2026-12-29",
    "2026-12-31",
    "2027-01-12",
    "2027-01-14",
  ]);
  assert.deepEqual(await days("2026-12-15", { repeat: "week", every: 2, weekdays: [2, 4] }, "2027-01-13", "2027-01-31"), ["2027-01-14", "2027-01-26", "2027-01-28"]);
});

test("a daily rule lists only the days inside the asked range", async () => {
  assert.deepEqual(await days("2026-12-01", { repeat: "day", every: 3 }, "2026-12-05", "2026-12-15"), ["2026-12-07", "2026-12-10", "2026-12-13"]);
  assert.deepEqual(await days("2026-12-20", { repeat: "day" }, "2026-12-01", "2026-12-19"), []);
});

test("a monthly rule on day 31 skips the months without that day, as RFC 5545 says", async () => {
  assert.deepEqual(await days("2027-01-31", { repeat: "month" }, "2027-01-01", "2027-08-31"), [
    "2027-01-31",
    "2027-03-31",
    "2027-05-31",
    "2027-07-31",
    "2027-08-31",
  ]);
  assert.deepEqual(await days("2026-11-15", { repeat: "month", every: 3 }, "2027-01-01", "2027-12-31"), ["2027-02-15", "2027-05-15", "2027-08-15", "2027-11-15"]);
});

test("a yearly rule on 29 February comes only in leap years", async () => {
  assert.deepEqual(await days("2028-02-29", { repeat: "year" }, "2028-01-01", "2036-12-31"), ["2028-02-29", "2032-02-29", "2036-02-29"]);
});

test("a lunar monthly rule on day 30 falls back to day 29 in short months and includes the leap month", async () => {
  assert.deepEqual(await days("2025-07-24", { repeat: "lunar-month" }, "2025-07-01", "2025-10-31"), [
    "2025-07-24",
    "2025-08-22",
    "2025-09-21",
    "2025-10-20",
  ]);
  assert.deepEqual(await days("2026-12-09", { repeat: "lunar-month", every: 2 }, "2026-12-01", "2027-04-30"), ["2026-12-09", "2027-02-06", "2027-04-07"]);
  assert.deepEqual(await days("2026-12-09", { repeat: "lunar-month", every: 2 }, "2027-03-01", "2027-06-30"), ["2027-04-07", "2027-06-05"]);
});

test("a lunar yearly rule stays in the ordinary month, also in years with a leap month of that number", async () => {
  assert.deepEqual(await days("2024-07-20", { repeat: "lunar-year" }, "2024-01-01", "2027-12-31"), ["2024-07-20", "2025-07-09", "2026-07-28", "2027-07-18"]);
  assert.deepEqual(await days("2025-08-08", { repeat: "lunar-year" }, "2025-01-01", "2027-12-31"), ["2025-08-08", "2026-07-28", "2027-07-18"]);
  assert.deepEqual(await days("2026-05-16", { repeat: "lunar-year" }, "2026-01-01", "2027-12-31"), ["2026-05-16", "2027-05-05"]);
});

test("a rule that ends after a number of times keeps the day of its last time", async () => {
  const weekly = await add(AN, "Học tiếng Anh", "2026-12-14 18:00+07", "2026-12-14 19:30+07", { repeat: "week", weekdays: [3, 1], count: 5 });
  assert.equal(weekly.last, "2026-12-28");
  assert.deepEqual(await db.as(AN, "SELECT repeat_weekdays FROM events WHERE id = $1", [weekly.id]), [{ repeat_weekdays: [1, 3] }]);
  const monthly = await add(AN, "Nộp báo cáo tháng", "2027-01-31 08:00+07", "2027-01-31 09:00+07", { repeat: "month", count: 4 });
  assert.equal(monthly.last, "2027-07-31");
  const until = await add(AN, "Trực tuần", "2026-12-14 07:00+07", "2026-12-14 08:00+07", { repeat: "week", weekdays: [1], until: "2027-01-04" });
  assert.equal(until.last, "2027-01-04");
  await db.as(AN, "UPDATE events SET repeat_count = 3, repeat_until = NULL WHERE id = $1", [until.id]);
  assert.deepEqual(await db.as(AN, "SELECT repeat_last::text AS last FROM events WHERE id = $1", [until.id]), [{ last: "2026-12-28" }]);
  await db.as(AN, "UPDATE events SET repeat = NULL, repeat_weekdays = NULL, repeat_count = NULL WHERE id = $1", [until.id]);
  assert.deepEqual(await db.as(AN, "SELECT repeat_last FROM events WHERE id = $1", [until.id]), [{ repeat_last: null }]);
  await assert.rejects(db.as(AN, "UPDATE events SET repeat_last = '2030-01-01' WHERE id = $1", [weekly.id]), /permission denied/);
});

test("every time of a series keeps the time of day and the length of the first one", async () => {
  const user = { sub: "user-chi", roles: ["calendar.nguoi-dung"] };
  await db.as(user, "SELECT prepare_calendar()");
  await add(user, "Giao ban", "2026-12-14 08:00+07", "2026-12-14 09:30+07", { repeat: "week", weekdays: [1, 3], until: "2026-12-23" });
  await add(user, "Một lần", "2026-12-15 14:00+07", "2026-12-15 15:00+07");
  const rows = await db.as(user, SHOWN, ["2026-11-30 00:00+07", "2027-01-11 00:00+07"]);
  assert.deepEqual(
    rows.map((row) => `${row.starts} ${row.ends} ${row.title}`),
    [
      "2026-12-14 08:00 2026-12-14 09:30 Giao ban",
      "2026-12-15 14:00 2026-12-15 15:00 Một lần",
      "2026-12-16 08:00 2026-12-16 09:30 Giao ban",
      "2026-12-21 08:00 2026-12-21 09:30 Giao ban",
      "2026-12-23 08:00 2026-12-23 09:30 Giao ban",
    ],
  );
  assert.equal(new Set(rows.filter((row) => row.title === "Giao ban").map((row) => row.id)).size, 1);
  assert.deepEqual(await shown(user, "2026-12-16 09:30+07", "2026-12-21 08:00+07"), []);
});

test("a time that starts before the asked range and runs into it is listed", async () => {
  const user = { sub: "user-dung", roles: ["calendar.nguoi-dung"] };
  await db.as(user, "SELECT prepare_calendar()");
  await add(user, "Về quê cuối tuần", "2026-12-19 00:00+07", "2026-12-21 00:00+07", { repeat: "week", weekdays: [6] }, true);
  assert.deepEqual(await shown(user, "2026-12-27 00:00+07", "2027-01-04 00:00+07"), ["2026-12-26 00:00 Về quê cuối tuần", "2027-01-02 00:00 Về quê cuối tuần"]);
});

test("deleting one time hides only that day and the day must belong to the series", async () => {
  const user = { sub: "user-giang", roles: ["calendar.nguoi-dung"] };
  await db.as(user, "SELECT prepare_calendar()");
  const series = await add(user, "Tập thể dục", "2026-12-14 06:00+07", "2026-12-14 06:45+07", { repeat: "day", every: 2, count: 4 });
  const single = await add(user, "Khám sức khỏe", "2026-12-15 09:00+07", "2026-12-15 10:00+07");
  await db.as(user, "INSERT INTO skipped_days (event_id, day) VALUES ($1, '2026-12-16')", [series.id]);
  assert.deepEqual(await shown(user, "2026-12-01 00:00+07", "2027-01-01 00:00+07"), [
    "2026-12-14 06:00 Tập thể dục",
    "2026-12-15 09:00 Khám sức khỏe",
    "2026-12-18 06:00 Tập thể dục",
    "2026-12-20 06:00 Tập thể dục",
  ]);
  await assert.rejects(db.as(user, "INSERT INTO skipped_days (event_id, day) VALUES ($1, '2026-12-17')", [series.id]), /không có lần nào vào ngày 17\/12\/2026/);
  await assert.rejects(db.as(user, "INSERT INTO skipped_days (event_id, day) VALUES ($1, '2026-12-22')", [series.id]), /không có lần nào vào ngày 22\/12\/2026/);
  await assert.rejects(db.as(user, "INSERT INTO skipped_days (event_id, day) VALUES ($1, '2026-12-15')", [single.id]), /không có lần nào/);
});

test("changing one time moves it into its own event and the series skips that day", async () => {
  const user = { sub: "user-ha", roles: ["calendar.nguoi-dung"] };
  await db.as(user, "SELECT prepare_calendar()");
  const series = await add(user, "Họp tổ", "2026-12-14 14:00+07", "2026-12-14 15:00+07", { repeat: "week", weekdays: [1], count: 3 });
  const [category] = await db.as(user, "SELECT id FROM categories ORDER BY id LIMIT 1");
  const [moved] = await db.as(
    user,
    `INSERT INTO events (category_id, title, starts_at, ends_at, series_id, replaces)
     VALUES ($1, 'Họp tổ dời sang thứ Ba', '2026-12-22 14:00+07', '2026-12-22 15:00+07', $2, '2026-12-21') RETURNING id`,
    [category!.id, series.id],
  );
  const month = ["2026-12-01 00:00+07", "2027-01-01 00:00+07"] as const;
  assert.deepEqual(await shown(user, ...month), ["2026-12-14 14:00 Họp tổ", "2026-12-22 14:00 Họp tổ dời sang thứ Ba (tách)", "2026-12-28 14:00 Họp tổ"]);
  await db.as(user, "DELETE FROM events WHERE id = $1", [moved!.id]);
  assert.deepEqual(await shown(user, ...month), ["2026-12-14 14:00 Họp tổ", "2026-12-28 14:00 Họp tổ"]);
  await db.as(
    user,
    `INSERT INTO events (category_id, title, starts_at, ends_at, series_id, replaces)
     VALUES ($1, 'Họp tổ lần cuối', '2026-12-29 14:00+07', '2026-12-29 15:00+07', $2, '2026-12-28')`,
    [category!.id, series.id],
  );
  await assert.rejects(
    db.as(
      user,
      `INSERT INTO events (category_id, title, starts_at, ends_at, series_id, replaces)
       VALUES ($1, 'Không có lần này', '2026-12-16 14:00+07', '2026-12-16 15:00+07', $2, '2026-12-15')`,
      [category!.id, series.id],
    ),
    /không có lần nào vào ngày 15\/12\/2026/,
  );
  await db.as(user, "DELETE FROM events WHERE id = $1", [series.id]);
  assert.deepEqual(await shown(user, ...month), []);
  assert.deepEqual(await db.as(user, "SELECT * FROM skipped_days"), []);
});

test("rules that do not make sense are refused", async () => {
  const refuse = (rule: Rule, pattern: RegExp, starts = "2026-12-14 08:00+07") =>
    assert.rejects(add(AN, "Sai quy tắc", starts, "2026-12-14 09:00+07", rule), pattern);
  await refuse({ repeat: "week" }, /event_rule/);
  await refuse({ repeat: "day", weekdays: [1] }, /event_rule/);
  await refuse({ repeat: "week", weekdays: [2, 3] }, /event_weekday/);
  await refuse({ repeat: "week", weekdays: [8] }, /event_repeat_weekdays/);
  await refuse({ repeat: "day", count: 3, until: "2026-12-31" }, /event_rule/);
  await refuse({ repeat: "day", until: "2026-12-13" }, /event_repeat_until/);
  await refuse({ repeat: "day", every: 0 }, /event_repeat_every/);
  await refuse({ repeat: "day", count: 1 }, /event_repeat_count/);
  await refuse({ repeat: "fortnight" }, /event_repeat/);
  await assert.rejects(add(AN, "Âm lịch quá xa", "1890-01-01 08:00+07", "1890-01-01 09:00+07", { repeat: "lunar-year" }), /từ năm 1900 đến năm 2100/);
  await assert.rejects(
    db.as(AN, "INSERT INTO events (category_id, title, starts_at, ends_at, replaces) VALUES ($1, 'Thiếu chuỗi', now(), now() + interval '1 hour', '2026-12-14')", [work]),
    /event_replaces/,
  );
  const series = await add(AN, "Chuỗi gốc", "2026-12-14 08:00+07", "2026-12-14 09:00+07", { repeat: "day" });
  await assert.rejects(
    db.as(
      AN,
      `INSERT INTO events (category_id, title, starts_at, ends_at, series_id, replaces, repeat)
       VALUES ($1, 'Lần tách lại lặp', '2026-12-15 08:00+07', '2026-12-15 09:00+07', $2, '2026-12-15', 'day')`,
      [work, series.id],
    ),
    /event_rule/,
  );
});

test("one user cannot see, skip or move the times of a series of another user", async () => {
  const series = await add(AN, "Lịch riêng của An", "2026-12-14 20:00+07", "2026-12-14 21:00+07", { repeat: "day", count: 5 });
  assert.deepEqual(await shown(BINH, "2026-12-01 00:00+07", "2027-01-01 00:00+07"), []);
  await assert.rejects(db.as(BINH, "INSERT INTO skipped_days (event_id, day) VALUES ($1, '2026-12-15')", [series.id]), /không có lần nào|violates/);
  const [own] = await db.as(BINH, "SELECT id FROM categories ORDER BY id LIMIT 1");
  await assert.rejects(
    db.as(
      BINH,
      `INSERT INTO events (category_id, title, starts_at, ends_at, series_id, replaces)
       VALUES ($1, 'Lấy lần của người khác', '2026-12-15 20:00+07', '2026-12-15 21:00+07', $2, '2026-12-15')`,
      [own!.id, series.id],
    ),
    /event_series/,
  );
  assert.equal((await shown(AN, "2026-12-15 00:00+07", "2026-12-16 00:00+07")).filter((line) => line.includes("Lịch riêng của An")).length, 1);
});
