// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { TestDatabase } from "./support/database.ts";

const AN = { sub: "user-an", roles: ["calendar.nguoi-dung"] };
const BINH = { sub: "user-binh", roles: ["calendar.nguoi-dung"] };
const SAVE = "SELECT save_month_note($1, $2)";
const READ = "SELECT to_char(month, 'YYYY-MM-DD') AS month, content FROM month_notes ORDER BY month";

let db: TestDatabase;

before(async () => {
  db = await TestDatabase.create();
});

after(async () => {
  await db.drop();
});

test("each month keeps one note for each user, saved again in place", async () => {
  await db.as(AN, SAVE, ["2026-12-01", "  Nộp báo cáo năm trước ngày 20  "]);
  await db.as(AN, SAVE, ["2027-01-01", "Chuẩn bị Tết"]);
  await db.as(AN, SAVE, ["2026-12-01", "Nộp báo cáo năm trước ngày 18"]);
  await db.as(BINH, SAVE, ["2026-12-01", "Ghi chú của Bình"]);
  assert.deepEqual(await db.as(AN, READ), [
    { month: "2026-12-01", content: "Nộp báo cáo năm trước ngày 18" },
    { month: "2027-01-01", content: "Chuẩn bị Tết" },
  ]);
  assert.deepEqual(await db.as(BINH, READ), [{ month: "2026-12-01", content: "Ghi chú của Bình" }]);
});

test("saving an empty note removes the note of that month only for the caller", async () => {
  await db.as(AN, SAVE, ["2027-01-01", "   "]);
  assert.deepEqual(await db.as(AN, READ), [{ month: "2026-12-01", content: "Nộp báo cáo năm trước ngày 18" }]);
  await db.as(BINH, SAVE, ["2026-12-01", ""]);
  assert.deepEqual(await db.as(BINH, READ), []);
  assert.equal((await db.as(AN, READ)).length, 1);
});

test("a note belongs to the first day of a month and has at most 2000 characters", async () => {
  await assert.rejects(db.as(AN, SAVE, ["2026-12-15", "Giữa tháng"]), /month_note_month/);
  await assert.rejects(db.as(AN, SAVE, ["2026-12-01", "x".repeat(2001)]), /month_note_content/);
});

test("other users cannot change or remove a note", async () => {
  assert.deepEqual(await db.as(BINH, "UPDATE month_notes SET content = 'Sửa' WHERE owner = 'user-an' RETURNING month"), []);
  assert.deepEqual(await db.as(BINH, "DELETE FROM month_notes WHERE owner = 'user-an' RETURNING month"), []);
  await assert.rejects(db.as(BINH, "INSERT INTO month_notes (owner, month, content) VALUES ('user-an', '2027-02-01', 'Giả mạo')"), /permission denied/);
  assert.equal((await db.as(AN, READ)).length, 1);
});
