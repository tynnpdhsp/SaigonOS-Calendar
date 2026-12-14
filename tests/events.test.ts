// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { type Caller, TestDatabase } from "./support/database.ts";

const AN = { sub: "user-an", roles: ["calendar.nguoi-dung"] };
const BINH = { sub: "user-binh", roles: ["calendar.nguoi-dung"] };
const ADD = `INSERT INTO events (category_id, title, all_day, starts_at, ends_at, place, note)
    VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`;

let db: TestDatabase;
let work: number;
let family: number;
let binhWork: number;

async function category(caller: Caller, name: string): Promise<number> {
  const [row] = await db.as(caller, "SELECT id FROM categories WHERE name = $1", [name]);
  return Number(row!.id);
}

async function add(caller: Caller, values: unknown[]): Promise<number> {
  const [row] = await db.as(caller, ADD, values);
  return Number(row!.id);
}

before(async () => {
  db = await TestDatabase.create();
  await db.as(AN, "SELECT prepare_calendar()");
  await db.as(BINH, "SELECT prepare_calendar()");
  work = await category(AN, "Công việc");
  family = await category(AN, "Gia đình");
  binhWork = await category(BINH, "Công việc");
});

after(async () => {
  await db.drop();
});

test("a timed event keeps its times, place and note for its owner only", async () => {
  const id = await add(AN, [work, "Họp giao ban", false, "2026-12-14 08:00+07", "2026-12-14 09:30+07", "Phòng họp tầng 3", "Mang báo cáo tuần"]);
  const [event] = await db.as(AN, "SELECT owner, title, to_char(starts_at, 'YYYY-MM-DD HH24:MI') AS starts, place, note FROM events WHERE id = $1", [id]);
  assert.deepEqual(event, { owner: "user-an", title: "Họp giao ban", starts: "2026-12-14 08:00", place: "Phòng họp tầng 3", note: "Mang báo cáo tuần" });
  assert.deepEqual(await db.as(BINH, "SELECT id FROM events"), []);
  assert.deepEqual(await db.as(BINH, "UPDATE events SET title = 'Đổi' WHERE id = $1 RETURNING id", [id]), []);
  assert.deepEqual(await db.as(BINH, "DELETE FROM events WHERE id = $1 RETURNING id", [id]), []);
  assert.equal((await db.as(AN, "SELECT title FROM events WHERE id = $1", [id]))[0]!.title, "Họp giao ban");
});

test("an event goes only into a category of its owner", async () => {
  await assert.rejects(add(AN, [binhWork, "Lấn sang danh mục khác", false, "2026-12-15 08:00+07", "2026-12-15 09:00+07", null, null]), /event_category/);
  const id = await add(AN, [work, "Đổi danh mục", false, "2026-12-15 08:00+07", "2026-12-15 09:00+07", null, null]);
  await assert.rejects(db.as(AN, "UPDATE events SET category_id = $1 WHERE id = $2", [binhWork, id]), /event_category/);
  await db.as(AN, "UPDATE events SET category_id = $1 WHERE id = $2", [family, id]);
});

test("the owner and the timestamps of an event come from the database", async () => {
  await assert.rejects(
    db.as(AN, "INSERT INTO events (owner, category_id, title, starts_at, ends_at) VALUES ('user-binh', $1, 'Giả mạo', now(), now() + interval '1 hour')", [work]),
    /permission denied/,
  );
  const id = await add(AN, [work, "Sửa giờ", false, "2026-12-16 14:00+07", "2026-12-16 15:00+07", null, null]);
  await assert.rejects(db.as(AN, "UPDATE events SET created_at = now() WHERE id = $1", [id]), /permission denied/);
  const [before] = await db.as(AN, "SELECT updated_at FROM events WHERE id = $1", [id]);
  await db.as(AN, "UPDATE events SET starts_at = '2026-12-16 14:30+07' WHERE id = $1", [id]);
  const [after] = await db.as(AN, "SELECT updated_at FROM events WHERE id = $1", [id]);
  assert.ok((after!.updated_at as Date) > (before!.updated_at as Date));
});

test("an all-day event runs from midnight to midnight in Vietnam time and may last several days", async () => {
  const id = await add(AN, [family, "Về quê", true, "2026-12-24 00:00+07", "2026-12-27 00:00+07", null, null]);
  const [event] = await db.as(AN, "SELECT (ends_at - starts_at) AS days FROM events WHERE id = $1", [id]);
  assert.equal((event!.days as { days: number }).days, 3);
  await assert.rejects(add(AN, [family, "Sai giờ", true, "2026-12-24 07:00+07", "2026-12-25 00:00+07", null, null]), /event_all_day/);
  await assert.rejects(add(AN, [family, "Nửa đêm giờ UTC", true, "2026-12-24 00:00+00", "2026-12-25 00:00+00", null, null]), /event_all_day/);
});

test("an event of unknown time is one whole day and keeps that mark on every time of its series", async () => {
  const unknown = `INSERT INTO events (category_id, title, all_day, time_unknown, starts_at, ends_at, repeat, repeat_weekdays)
      VALUES ($1, $2, $3, true, $4, $5, $6, $7) RETURNING id`;
  await db.as(AN, unknown, [work, "Họp chi bộ", true, "2026-12-17 00:00+07", "2026-12-18 00:00+07", null, null]);
  await db.as(AN, unknown, [work, "Sinh hoạt chi đoàn", true, "2026-12-07 00:00+07", "2026-12-08 00:00+07", "week", [1]]);
  await assert.rejects(db.as(AN, unknown, [work, "Có giờ", false, "2026-12-17 08:00+07", "2026-12-17 09:00+07", null, null]), /event_time_unknown/);
  await assert.rejects(db.as(AN, unknown, [work, "Hai ngày", true, "2026-12-17 00:00+07", "2026-12-19 00:00+07", null, null]), /event_time_unknown/);
  const rows = await db.as(
    AN,
    "SELECT title, to_char(starts_at, 'DD/MM') AS day, time_unknown FROM occurrences('2026-12-14 00:00+07', '2026-12-22 00:00+07') WHERE all_day",
  );
  assert.deepEqual(rows, [
    { title: "Sinh hoạt chi đoàn", day: "14/12", time_unknown: true },
    { title: "Họp chi bộ", day: "17/12", time_unknown: true },
    { title: "Sinh hoạt chi đoàn", day: "21/12", time_unknown: true },
  ]);
  const [timed] = await db.as(AN, "SELECT time_unknown FROM events WHERE title = 'Họp giao ban'");
  assert.equal(timed!.time_unknown, false);
});

test("an event ends after it starts and lasts at most 366 days", async () => {
  await assert.rejects(add(AN, [work, "Ngược giờ", false, "2026-12-17 10:00+07", "2026-12-17 09:00+07", null, null]), /event_period/);
  await assert.rejects(add(AN, [work, "Không có thời lượng", false, "2026-12-17 10:00+07", "2026-12-17 10:00+07", null, null]), /event_period/);
  await assert.rejects(add(AN, [work, "Quá dài", true, "2026-01-01 00:00+07", "2027-01-03 00:00+07", null, null]), /event_period/);
  await add(AN, [work, "Cả năm 2028", true, "2028-01-01 00:00+07", "2029-01-01 00:00+07", null, null]);
});

test("titles, places and notes are checked", async () => {
  await assert.rejects(add(AN, [work, " Họp", false, "2026-12-18 08:00+07", "2026-12-18 09:00+07", null, null]), /event_title/);
  await assert.rejects(add(AN, [work, "", false, "2026-12-18 08:00+07", "2026-12-18 09:00+07", null, null]), /event_title/);
  await assert.rejects(add(AN, [work, "Họp", false, "2026-12-18 08:00+07", "2026-12-18 09:00+07", "", null]), /event_place/);
  await assert.rejects(add(AN, [work, "Họp", false, "2026-12-18 08:00+07", "2026-12-18 09:00+07", null, "   "]), /event_note/);
  await add(AN, [work, "Họp", false, "2026-12-18 08:00+07", "2026-12-18 09:00+07", null, "Dòng 1\nDòng 2"]);
});

test("a category that still has events cannot be deleted", async () => {
  await assert.rejects(db.as(AN, "DELETE FROM categories WHERE id = $1", [family]), /event_category/);
  await db.as(AN, "UPDATE events SET category_id = $1 WHERE category_id = $2", [work, family]);
  await db.as(AN, "DELETE FROM categories WHERE id = $1", [family]);
});

test("the events shown on a month grid are those that overlap its days", async () => {
  const user = { sub: "user-chi", roles: ["calendar.nguoi-dung"] };
  await db.as(user, "SELECT prepare_calendar()");
  const own = await category(user, "Cá nhân");
  await add(user, [own, "Kết thúc trước lưới", true, "2026-11-29 00:00+07", "2026-11-30 00:00+07", null, null]);
  await add(user, [own, "Bắt đầu trước lưới", true, "2026-11-28 00:00+07", "2026-12-02 00:00+07", null, null]);
  await add(user, [own, "Trong lưới", false, "2026-12-31 20:00+07", "2027-01-01 01:00+07", null, null]);
  await add(user, [own, "Ngày cuối của lưới", false, "2027-01-10 23:00+07", "2027-01-10 23:30+07", null, null]);
  await add(user, [own, "Sau lưới", false, "2027-01-11 00:00+07", "2027-01-11 01:00+07", null, null]);
  const rows = await db.as(user, "SELECT title FROM events WHERE starts_at < $2 AND ends_at > $1 ORDER BY starts_at", [
    "2026-11-30 00:00+07",
    "2027-01-11 00:00+07",
  ]);
  assert.deepEqual(
    rows.map((row) => row.title),
    ["Bắt đầu trước lưới", "Trong lưới", "Ngày cuối của lưới"],
  );
});
