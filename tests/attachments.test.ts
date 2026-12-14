// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { type Caller, TestDatabase } from "./support/database.ts";

const AN = { sub: "user-an", roles: ["calendar.nguoi-dung"] };
const BINH = { sub: "user-binh", roles: ["calendar.nguoi-dung"] };
const SAVE = "SELECT file_id::text AS file, ordinal, name, type, size::int AS size FROM save_attachments($1, $2)";
const LIST = "SELECT file_id::text AS file, ordinal, name FROM attachments WHERE event_id = $1 ORDER BY ordinal";

let db: TestDatabase;

before(async () => {
  db = await TestDatabase.create();
  await db.as(AN, "SELECT prepare_calendar()");
  await db.as(BINH, "SELECT prepare_calendar()");
});

after(async () => {
  await db.drop();
});

async function stored(owner: Caller, name: string, status = "clean", type = "application/pdf"): Promise<string> {
  const [row] = await db.superuser("INSERT INTO core.files (owner, name, type, size, status) VALUES ($1, $2, $3, 2048, $4) RETURNING id::text AS id", [
    owner.sub,
    name,
    type,
    status,
  ]);
  return String(row!.id);
}

async function event(caller: Caller, title: string, repeat: string | null = null): Promise<number> {
  const [row] = await db.as(
    caller,
    `INSERT INTO events (category_id, title, starts_at, ends_at, repeat)
     VALUES ((SELECT id FROM categories ORDER BY id LIMIT 1), $1, '2026-12-17 08:00+07', '2026-12-17 09:00+07', $2) RETURNING id`,
    [title, repeat],
  );
  return Number(row!.id);
}

test("saving attachments copies name, type and size from the core and keeps the chosen order", async () => {
  const meeting = await event(AN, "Họp phụ huynh");
  const invitation = await stored(AN, "Giấy mời.pdf");
  const list = await stored(AN, "Danh sách lớp.xlsx", "clean", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  assert.deepEqual(await db.as(AN, SAVE, [meeting, [list, invitation, list]]), [
    { file: list, ordinal: 0, name: "Danh sách lớp.xlsx", type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", size: 2048 },
    { file: invitation, ordinal: 1, name: "Giấy mời.pdf", type: "application/pdf", size: 2048 },
  ]);
  await db.as(AN, SAVE, [meeting, [invitation]]);
  assert.deepEqual(await db.as(AN, LIST, [meeting]), [{ file: invitation, ordinal: 0, name: "Giấy mời.pdf" }]);
  await db.as(AN, SAVE, [meeting, []]);
  assert.deepEqual(await db.as(AN, LIST, [meeting]), []);
});

test("a file must belong to the caller and be scanned clean", async () => {
  const meeting = await event(AN, "Họp tổ");
  const waiting = await stored(AN, "Chờ quét.pdf", "pending_scan");
  const empty = await stored(AN, "Chưa tải lên.pdf", "pending_upload");
  const infected = await stored(AN, "Có virus.pdf", "infected");
  const foreign = await stored(BINH, "Của Bình.pdf");
  await assert.rejects(db.as(AN, SAVE, [meeting, [waiting]]), /File Chờ quét\.pdf chưa quét mã độc xong/);
  await assert.rejects(db.as(AN, SAVE, [meeting, [empty]]), /File Chưa tải lên\.pdf chưa quét mã độc xong/);
  await assert.rejects(db.as(AN, SAVE, [meeting, [infected]]), /File Có virus\.pdf có mã độc nên không đính kèm được/);
  await assert.rejects(db.as(AN, SAVE, [meeting, [foreign]]), /Không tìm thấy file đã chọn/);
  await assert.rejects(db.as(AN, SAVE, [meeting, ["00000000-0000-4000-8000-000000000000"]]), /Không tìm thấy file đã chọn/);
  assert.deepEqual(await db.as(AN, LIST, [meeting]), []);
});

test("an event has at most 10 attachments, also when rows are added one by one", async () => {
  const trip = await event(AN, "Đi công tác");
  const files = [];
  for (let index = 0; index < 11; index += 1) {
    files.push(await stored(AN, `Tài liệu ${index + 1}.pdf`));
  }
  await assert.rejects(db.as(AN, SAVE, [trip, files]), /Mỗi sự kiện có tối đa 10 file đính kèm/);
  assert.equal((await db.as(AN, SAVE, [trip, files.slice(0, 10)])).length, 10);
  await assert.rejects(db.as(AN, "INSERT INTO attachments (event_id, file_id) VALUES ($1, $2)", [trip, files[10]]), /tối đa 10 file/);
  assert.equal((await db.as(AN, SAVE, [trip, files.slice(0, 10).reverse()]))[0]!.file, files[9]);
});

test("other users cannot read, add or remove attachments of an event", async () => {
  const meeting = await event(AN, "Họp chi bộ");
  const minutes = await stored(AN, "Biên bản.pdf");
  await db.as(AN, SAVE, [meeting, [minutes]]);
  const theirs = await stored(BINH, "Của Bình 2.pdf");
  assert.deepEqual(await db.as(BINH, "SELECT * FROM attachments"), []);
  await assert.rejects(db.as(BINH, SAVE, [meeting, [theirs]]), /Không tìm thấy sự kiện/);
  await assert.rejects(db.as(BINH, "INSERT INTO attachments (event_id, file_id) VALUES ($1, $2)", [meeting, theirs]), /Không tìm thấy sự kiện/);
  assert.deepEqual(await db.as(BINH, "DELETE FROM attachments WHERE event_id = $1 RETURNING file_id", [meeting]), []);
  await assert.rejects(db.as(BINH, "UPDATE attachments SET ordinal = 3"), /permission denied/);
  await assert.rejects(db.as(AN, "INSERT INTO attachments (event_id, file_id, name) VALUES ($1, $2, 'Đổi tên.pdf')", [meeting, minutes]), /permission denied/);
  assert.deepEqual(await db.as(AN, LIST, [meeting]), [{ file: minutes, ordinal: 0, name: "Biên bản.pdf" }]);
});

test("deleting an event or a series removes their attachments, the files stay in the core", async () => {
  const single = await event(AN, "Khám sức khỏe");
  const series = await event(AN, "Giao ban tuần", "day");
  const result = await stored(AN, "Kết quả.pdf");
  const agenda = await stored(AN, "Chương trình.pdf");
  await db.as(AN, SAVE, [single, [result]]);
  await db.as(AN, SAVE, [series, [agenda]]);
  const [detached] = await db.as(
    AN,
    `INSERT INTO events (category_id, title, starts_at, ends_at, series_id, replaces)
     SELECT category_id, title, '2026-12-18 09:00+07', '2026-12-18 10:00+07', id, '2026-12-18' FROM events WHERE id = $1 RETURNING id`,
    [series],
  );
  await db.as(AN, SAVE, [detached!.id, [agenda]]);
  await db.as(AN, "DELETE FROM events WHERE id = ANY ($1)", [[single, series]]);
  assert.deepEqual(await db.as(AN, "SELECT * FROM attachments WHERE event_id = ANY ($1)", [[single, series, detached!.id]]), []);
  assert.equal((await db.superuser("SELECT count(*)::int AS n FROM core.files WHERE id = ANY ($1)", [[result, agenda]]))[0]!.n, 2);
});
