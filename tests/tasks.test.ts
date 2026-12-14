// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { type Caller, type Row, TestDatabase } from "./support/database.ts";

const AN = { sub: "user-an", roles: ["calendar.nguoi-dung"] };
const BINH = { sub: "user-binh", roles: ["calendar.nguoi-dung"] };
const ADD = `INSERT INTO tasks (category_id, title, due_date, due_time, note, reminders,
        repeat, repeat_every, repeat_weekdays, repeat_count, repeat_until, repeat_start)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING id`;
const SHOW = "SELECT due_date::text AS due, done_at IS NOT NULL AS done FROM tasks WHERE id = $1";

interface Task {
  category?: number;
  due?: string | null;
  time?: string | null;
  note?: string | null;
  reminders?: (number | null)[];
  repeat?: string | null;
  every?: number;
  weekdays?: number[] | null;
  count?: number | null;
  until?: string | null;
  start?: string | null;
}

let db: TestDatabase;
let work: number;
let family: number;
let binhWork: number;

async function category(caller: Caller, name: string): Promise<number> {
  const [row] = await db.as(caller, "SELECT id FROM categories WHERE name = $1", [name]);
  return Number(row!.id);
}

async function add(caller: Caller, title: string, task: Task = {}): Promise<number> {
  const [row] = await db.as(caller, ADD, [
    task.category ?? (caller === BINH ? binhWork : work),
    title,
    task.due ?? null,
    task.time ?? null,
    task.note ?? null,
    task.reminders ?? [],
    task.repeat ?? null,
    task.every ?? 1,
    task.weekdays ?? null,
    task.count ?? null,
    task.until ?? null,
    task.start ?? null,
  ]);
  return Number(row!.id);
}

async function complete(caller: Caller, id: number, due: string | null): Promise<Row[]> {
  return db.as(caller, "SELECT id, task_id, due_date::text AS due, due_time::text AS time FROM complete_task($1, $2)", [id, due]);
}

async function reopen(caller: Caller, completion: unknown): Promise<Row> {
  const [row] = await db.as(caller, "SELECT due_date::text AS due, done_at IS NOT NULL AS done FROM reopen_task($1)", [completion]);
  return row!;
}

async function show(caller: Caller, id: number): Promise<Row> {
  const [row] = await db.as(caller, SHOW, [id]);
  return row!;
}

async function dues(caller: Caller, id: number): Promise<string[]> {
  const rows = await db.as(caller, "SELECT due_date::text AS due FROM task_completions WHERE task_id = $1 ORDER BY id", [id]);
  return rows.map((row) => String(row.due));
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

test("a task without a due date keeps its title and note for its owner only", async () => {
  const id = await add(AN, "Đọc tài liệu tập huấn", { note: "Chương 3 và chương 4" });
  const [task] = await db.as(AN, "SELECT owner, title, note, due_date, due_time, reminders FROM tasks WHERE id = $1", [id]);
  assert.deepEqual(task, { owner: "user-an", title: "Đọc tài liệu tập huấn", note: "Chương 3 và chương 4", due_date: null, due_time: null, reminders: [] });
  assert.deepEqual(await db.as(BINH, "SELECT id FROM tasks"), []);
  assert.deepEqual(await db.as(BINH, "UPDATE tasks SET title = 'Đổi' WHERE id = $1 RETURNING id", [id]), []);
  assert.deepEqual(await db.as(BINH, "DELETE FROM tasks WHERE id = $1 RETURNING id", [id]), []);
  assert.equal((await db.as(AN, "SELECT title FROM tasks WHERE id = $1", [id]))[0]!.title, "Đọc tài liệu tập huấn");
});

test("a due date may come with a time of day, and a time needs a date", async () => {
  const id = await add(AN, "Nộp báo cáo quý", { due: "2026-12-18", time: "17:00" });
  assert.deepEqual(await db.as(AN, "SELECT due_date::text AS due, due_time::text AS time FROM tasks WHERE id = $1", [id]), [
    { due: "2026-12-18", time: "17:00:00" },
  ]);
  await assert.rejects(add(AN, "Chỉ có giờ", { time: "17:00" }), /task_due"/);
  await assert.rejects(add(AN, "Có giây", { due: "2026-12-18", time: "17:00:30" }), /task_due_time/);
  await assert.rejects(add(AN, "Quá xa", { due: "1899-12-31" }), /task_due_date/);
});

test("titles and notes are checked", async () => {
  await assert.rejects(add(AN, " Nộp báo cáo"), /task_title/);
  await assert.rejects(add(AN, ""), /task_title/);
  await assert.rejects(add(AN, "Nộp báo cáo", { note: "   " }), /task_note/);
  await add(AN, "Nộp báo cáo", { note: "Dòng 1\nDòng 2" });
});

test("reminders follow the kind of the due date and are kept in order without repeats", async () => {
  await assert.rejects(add(AN, "Không có hạn", { reminders: [15] }), /task_reminders/);
  const day = await add(AN, "Hạn theo ngày", { due: "2026-12-18", reminders: [1020, -420, -420] });
  assert.deepEqual(await db.as(AN, "SELECT reminders FROM tasks WHERE id = $1", [day]), [{ reminders: [-420, 1020] }]);
  await assert.rejects(add(AN, "Quá nửa đêm", { due: "2026-12-18", reminders: [-1440] }), /task_reminders/);
  await assert.rejects(add(AN, "Quá một tuần", { due: "2026-12-18", reminders: [10081] }), /task_reminders/);
  const timed = await add(AN, "Hạn có giờ", { due: "2026-12-18", time: "17:00", reminders: [15, 0, 15] });
  assert.deepEqual(await db.as(AN, "SELECT reminders FROM tasks WHERE id = $1", [timed]), [{ reminders: [0, 15] }]);
  await assert.rejects(add(AN, "Sau giờ hạn", { due: "2026-12-18", time: "17:00", reminders: [-5] }), /task_reminders/);
  await assert.rejects(add(AN, "Quá năm mốc", { due: "2026-12-18", time: "17:00", reminders: [0, 5, 10, 15, 30, 60] }), /task_reminders/);
  await assert.rejects(add(AN, "Mốc trống", { due: "2026-12-18", time: "17:00", reminders: [null] }), /task_reminders/);
  await assert.rejects(db.as(AN, "UPDATE tasks SET due_date = NULL, due_time = NULL WHERE id = $1", [timed]), /task_reminders/);
});

test("a task goes only into a category of its owner and keeps that category from being deleted", async () => {
  await assert.rejects(add(AN, "Lấn sang danh mục khác", { category: binhWork }), /task_category/);
  const id = await add(AN, "Mua quà sinh nhật", { category: family });
  await assert.rejects(db.as(AN, "UPDATE tasks SET category_id = $1 WHERE id = $2", [binhWork, id]), /task_category/);
  await assert.rejects(db.as(AN, "DELETE FROM categories WHERE id = $1", [family]), /task_category/);
  await db.as(AN, "UPDATE tasks SET category_id = $1 WHERE id = $2", [work, id]);
  await db.as(AN, "DELETE FROM categories WHERE id = $1", [family]);
});

test("the owner, the timestamps and the done mark of a task come from the database", async () => {
  await assert.rejects(db.as(AN, "INSERT INTO tasks (owner, category_id, title) VALUES ('user-binh', $1, 'Giả mạo')", [work]), /permission denied/);
  const id = await add(AN, "Gọi điện cho phòng Tổ chức", { due: "2026-12-16" });
  await assert.rejects(db.as(AN, "UPDATE tasks SET done_at = now() WHERE id = $1", [id]), /permission denied/);
  await assert.rejects(db.as(AN, "UPDATE tasks SET created_at = now() WHERE id = $1", [id]), /permission denied/);
  await assert.rejects(db.as(AN, "INSERT INTO task_completions (task_id, due_date) VALUES ($1, '2026-12-16')", [id]), /permission denied/);
  const [before] = await db.as(AN, "SELECT updated_at FROM tasks WHERE id = $1", [id]);
  await db.as(AN, "UPDATE tasks SET due_date = '2026-12-17' WHERE id = $1", [id]);
  const [after] = await db.as(AN, "SELECT updated_at FROM tasks WHERE id = $1", [id]);
  assert.ok((after!.updated_at as Date) > (before!.updated_at as Date));
});

test("marking a task done records it once, only for its owner, and can be undone", async () => {
  const id = await add(AN, "Ký hợp đồng thuê xe", { due: "2026-12-18", time: "17:00" });
  const [done] = await complete(AN, id, "2026-12-18");
  const { id: completion, ...kept } = done!;
  assert.ok(completion);
  assert.deepEqual(kept, { task_id: String(id), due: "2026-12-18", time: "17:00:00" });
  assert.deepEqual(await show(AN, id), { due: "2026-12-18", done: true });
  assert.deepEqual(await complete(AN, id, "2026-12-18"), []);
  assert.deepEqual(await dues(AN, id), ["2026-12-18"]);
  await assert.rejects(complete(BINH, id, "2026-12-18"), /Không tìm thấy việc/);
  await assert.rejects(reopen(BINH, done!.id), /Không tìm thấy lần đánh dấu xong này/);
  assert.deepEqual(await db.as(BINH, "SELECT id FROM task_completions"), []);
  assert.deepEqual(await reopen(AN, done!.id), { due: "2026-12-18", done: false });
  assert.deepEqual(await dues(AN, id), []);
  await assert.rejects(reopen(AN, done!.id), /Không tìm thấy lần đánh dấu xong này/);
  assert.deepEqual(await complete(AN, id, "2026-12-19"), []);
  const loose = await add(AN, "Dọn tủ hồ sơ");
  assert.equal((await complete(AN, loose, null)).length, 1);
  assert.deepEqual(await show(AN, loose), { due: null, done: true });
});

test("a monthly task moves to the same day of the next month when it is done, also when it is done late", async () => {
  const id = await add(AN, "Báo cáo tháng", { due: "2026-11-25", repeat: "month" });
  const [first] = await complete(AN, id, "2026-11-25");
  assert.deepEqual(await show(AN, id), { due: "2026-12-25", done: false });
  const [second] = await complete(AN, id, "2026-12-25");
  assert.deepEqual(await show(AN, id), { due: "2027-01-25", done: false });
  assert.deepEqual(await dues(AN, id), ["2026-11-25", "2026-12-25"]);
  await assert.rejects(reopen(AN, first!.id), /lần xong gần nhất/);
  assert.deepEqual(await reopen(AN, second!.id), { due: "2026-12-25", done: false });
  assert.deepEqual(await reopen(AN, first!.id), { due: "2026-11-25", done: false });
  assert.deepEqual(await dues(AN, id), []);
});

test("a weekly task on chosen weekdays moves to the next chosen weekday", async () => {
  const id = await add(AN, "Gửi lịch công tác tuần", { due: "2026-12-14", repeat: "week", weekdays: [4, 1, 4] });
  assert.deepEqual(await db.as(AN, "SELECT repeat_weekdays, repeat_start::text AS start FROM tasks WHERE id = $1", [id]), [
    { repeat_weekdays: [1, 4], start: "2026-12-14" },
  ]);
  await complete(AN, id, "2026-12-14");
  assert.deepEqual(await show(AN, id), { due: "2026-12-17", done: false });
  await complete(AN, id, "2026-12-17");
  assert.deepEqual(await show(AN, id), { due: "2026-12-21", done: false });
  await assert.rejects(add(AN, "Sai thứ", { due: "2026-12-15", repeat: "week", weekdays: [1] }), /task_weekday/);
});

test("a series that ends after a number of times or on a day is done after its last time", async () => {
  const counted = await add(AN, "Nộp bài tập", { due: "2026-12-01", repeat: "day", count: 2 });
  await complete(AN, counted, "2026-12-01");
  const [last] = await complete(AN, counted, "2026-12-02");
  assert.deepEqual(await show(AN, counted), { due: "2026-12-02", done: true });
  assert.deepEqual(await reopen(AN, last!.id), { due: "2026-12-02", done: false });
  const dated = await add(AN, "Điểm danh", { due: "2026-12-01", repeat: "day", every: 2, until: "2026-12-04" });
  await complete(AN, dated, "2026-12-01");
  assert.deepEqual(await show(AN, dated), { due: "2026-12-03", done: false });
  await complete(AN, dated, "2026-12-03");
  assert.deepEqual(await show(AN, dated), { due: "2026-12-03", done: true });
});

test("a lunar monthly task keeps its day of the lunar month when it moves on", async () => {
  const id = await add(AN, "Chuẩn bị đồ cúng", { due: "2025-07-24", repeat: "lunar-month" });
  const seen = [];
  for (const due of ["2025-07-24", "2025-08-22", "2025-09-21"]) {
    await complete(AN, id, due);
    seen.push((await show(AN, id)).due);
  }
  assert.deepEqual(seen, ["2025-08-22", "2025-09-21", "2025-10-20"]);
});

test("changing the due date and the start of a series restarts it, changing the due date only keeps the series", async () => {
  const id = await add(AN, "Họp chi bộ", { due: "2026-12-25", repeat: "month" });
  await db.as(AN, "UPDATE tasks SET due_date = '2027-01-10', repeat_start = '2027-01-10' WHERE id = $1", [id]);
  await complete(AN, id, "2027-01-10");
  assert.deepEqual(await show(AN, id), { due: "2027-02-10", done: false });
  await db.as(AN, "UPDATE tasks SET due_date = '2027-02-12' WHERE id = $1", [id]);
  await complete(AN, id, "2027-02-12");
  assert.deepEqual(await show(AN, id), { due: "2027-03-10", done: false });
  await db.as(AN, "UPDATE tasks SET repeat = NULL WHERE id = $1", [id]);
  assert.deepEqual(await db.as(AN, "SELECT repeat_start, repeat_last FROM tasks WHERE id = $1", [id]), [{ repeat_start: null, repeat_last: null }]);
});

test("rules that do not make sense are refused", async () => {
  await assert.rejects(add(AN, "Lặp mà không có hạn", { repeat: "day" }), /task_rule/);
  await assert.rejects(add(AN, "Thiếu thứ", { due: "2026-12-14", repeat: "week" }), /task_rule/);
  await assert.rejects(add(AN, "Thừa thứ", { due: "2026-12-14", repeat: "day", weekdays: [1] }), /task_rule/);
  await assert.rejects(add(AN, "Hai kiểu kết thúc", { due: "2026-12-14", repeat: "day", count: 3, until: "2026-12-31" }), /task_rule/);
  await assert.rejects(add(AN, "Kết thúc trước", { due: "2026-12-14", repeat: "day", until: "2026-12-13" }), /task_repeat_until/);
  await assert.rejects(add(AN, "Hạn trước ngày bắt đầu", { due: "2026-12-10", repeat: "day", start: "2026-12-12" }), /task_rule/);
  await assert.rejects(add(AN, "Không lặp", { due: "2026-12-14", repeat: "day", every: 0 }), /task_repeat_every/);
  await assert.rejects(add(AN, "Một lần", { due: "2026-12-14", repeat: "day", count: 1 }), /task_repeat_count/);
  await assert.rejects(add(AN, "Hai tuần", { due: "2026-12-14", repeat: "fortnight" }), /task_repeat"/);
  await assert.rejects(add(AN, "Không lặp mà có ngày kết thúc", { due: "2026-12-14", until: "2026-12-31" }), /task_rule/);
});

test("deleting a task deletes its done history", async () => {
  const id = await add(AN, "Gửi số liệu tháng", { due: "2026-12-10", repeat: "month" });
  await complete(AN, id, "2026-12-10");
  await db.as(AN, "DELETE FROM tasks WHERE id = $1", [id]);
  assert.deepEqual(await db.superuser("SELECT id FROM calendar.task_completions WHERE task_id = $1", [id]), []);
});
