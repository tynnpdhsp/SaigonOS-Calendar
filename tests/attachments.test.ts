// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import pg from "pg";
import { type Caller, sqlFiles, TestDatabase } from "./support/database.ts";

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

async function stored(owner: Caller, name: string, status = "clean", type = "application/pdf", app: string | null = "calendar"): Promise<string> {
  const [row] = await db.superuser(
    "INSERT INTO core.files (owner, name, type, size, status, app) VALUES ($1, $2, $3, 2048, $4, $5) RETURNING id::text AS id",
    [owner.sub, name, type, status, app],
  );
  return String(row!.id);
}

async function left(...files: string[]): Promise<string[]> {
  const rows = await db.superuser("SELECT id::text AS id FROM core.files WHERE id = ANY ($1)", [files]);
  return files.filter((file) => rows.some((row) => row.id === file));
}

async function detached(series: number, day: string): Promise<number> {
  const [row] = await db.as(
    AN,
    `INSERT INTO events (category_id, title, starts_at, ends_at, series_id, replaces)
     SELECT category_id, title, $2::date + time '09:00', $2::date + time '10:00', id, $2 FROM events WHERE id = $1 RETURNING id`,
    [series, day],
  );
  return Number(row!.id);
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

test("a file taken off an event is deleted, the files kept or moved stay", async () => {
  const meeting = await event(AN, "Họp chuyên môn");
  const agenda = await stored(AN, "Chương trình.pdf");
  const draft = await stored(AN, "Bản nháp.pdf");
  const slides = await stored(AN, "Trình chiếu.pdf");
  await db.as(AN, SAVE, [meeting, [agenda, draft]]);
  await db.as(AN, SAVE, [meeting, [slides, agenda]]);
  assert.deepEqual(await left(agenda, draft, slides), [agenda, slides]);
  assert.deepEqual(await db.as(AN, LIST, [meeting]), [
    { file: slides, ordinal: 0, name: "Trình chiếu.pdf" },
    { file: agenda, ordinal: 1, name: "Chương trình.pdf" },
  ]);
  await db.as(AN, "DELETE FROM attachments WHERE event_id = $1 AND file_id = $2", [meeting, slides]);
  assert.deepEqual(await left(agenda, slides), [agenda]);
});

test("a call that fails keeps the files it was about to delete", async () => {
  const meeting = await event(AN, "Họp giao ban");
  const agenda = await stored(AN, "Nội dung.pdf");
  await db.as(AN, SAVE, [meeting, [agenda]]);
  await assert.rejects(db.as(AN, SAVE, [meeting, ["00000000-0000-4000-8000-000000000000"]]), /Không tìm thấy file đã chọn/);
  assert.deepEqual(await db.as(AN, LIST, [meeting]), [{ file: agenda, ordinal: 0, name: "Nội dung.pdf" }]);
  assert.deepEqual(await left(agenda), [agenda]);
});

test("deleting an event or a series deletes their files", async () => {
  const single = await event(AN, "Khám sức khỏe");
  const series = await event(AN, "Giao ban tuần", "day");
  const result = await stored(AN, "Kết quả.pdf");
  const agenda = await stored(AN, "Chương trình tuần.pdf");
  const extra = await stored(AN, "Riêng ngày 18.pdf");
  await db.as(AN, SAVE, [single, [result]]);
  await db.as(AN, SAVE, [series, [agenda]]);
  const changed = await detached(series, "2026-12-18");
  await db.as(AN, SAVE, [changed, [agenda, extra]]);
  await db.as(AN, "DELETE FROM events WHERE id = ANY ($1)", [[single, series]]);
  assert.deepEqual(await db.as(AN, "SELECT * FROM attachments WHERE event_id = ANY ($1)", [[single, series, changed]]), []);
  assert.deepEqual(await left(result, agenda, extra), []);
});

test("a file shared by a series and a changed occurrence stays until neither uses it", async () => {
  const series = await event(AN, "Giao ban ngày", "day");
  const agenda = await stored(AN, "Mẫu báo cáo.pdf");
  await db.as(AN, SAVE, [series, [agenda]]);
  const changed = await detached(series, "2026-12-21");
  await db.as(AN, SAVE, [changed, [agenda]]);
  await db.as(AN, SAVE, [series, []]);
  assert.deepEqual(await left(agenda), [agenda]);
  assert.deepEqual(await db.as(AN, LIST, [changed]), [{ file: agenda, ordinal: 0, name: "Mẫu báo cáo.pdf" }]);
  await db.as(AN, "DELETE FROM events WHERE id = $1", [changed]);
  assert.deepEqual(await left(agenda), []);
});

test("discarding files skips the ones in use, of another app or of another user", async () => {
  const meeting = await event(AN, "Họp hội đồng");
  const used = await stored(AN, "Đang dùng.pdf");
  const cover = await stored(AN, "Ảnh bìa.webp", "clean", "image/webp");
  const unused = await stored(AN, "Bỏ form.pdf");
  const scanning = await stored(AN, "Đang quét.pdf", "pending_scan");
  const infected = await stored(AN, "Có virus 2.pdf", "infected");
  const elsewhere = await stored(AN, "Của ứng dụng khác.pdf", "clean", "application/pdf", "kpi");
  const older = await stored(AN, "Không ghi ứng dụng.pdf", "clean", "application/pdf", null);
  const theirs = await stored(BINH, "Của Bình 3.pdf");
  await db.as(AN, SAVE, [meeting, [used]]);
  await db.as(AN, "SELECT save_banner(5::smallint, $1, 50::smallint)", [cover]);
  const all = [used, cover, unused, scanning, infected, elsewhere, older, theirs];
  await db.as(AN, "SELECT discard_files($1)", [all]);
  assert.deepEqual(await left(...all), [used, cover, elsewhere, older, theirs]);
  await db.as(AN, "SELECT discard_files($1)", [[]]);
  await db.as(AN, "SELECT discard_files(NULL)");
  assert.deepEqual(await left(...all), [used, cover, elsewhere, older, theirs]);
});

test("a file being deleted cannot be attached at the same time", async () => {
  const from = await event(AN, "Họp buổi sáng");
  const to = await event(AN, "Họp buổi chiều");
  const shared = await stored(AN, "Tài liệu chung.pdf");
  await db.as(AN, SAVE, [from, [shared]]);
  const other = new pg.Client({ connectionString: db.url });
  await other.connect();
  try {
    await other.query("BEGIN");
    await other.query("SELECT set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: AN.sub, azp: "calendar" })]);
    await other.query("SET LOCAL ROLE calendar_user");
    await other.query("DELETE FROM calendar.attachments WHERE event_id = $1", [from]);
    await other.query("SET CONSTRAINTS ALL IMMEDIATE");
    const attaching = assert.rejects(db.as(AN, SAVE, [to, [shared]]), /Không tìm thấy file đã chọn/);
    await other.query("SELECT pg_sleep(0.2)");
    await other.query("COMMIT");
    await attaching;
  } finally {
    await other.end();
  }
  assert.deepEqual(await db.as(AN, LIST, [to]), []);
});

test("upgrading keeps every event, attachment, banner and file", async () => {
  const last = sqlFiles().map((file) => file.pathname.split("/").pop()!);
  const added = last.indexOf("0018_delete_unused_files.sql");
  const older = await TestDatabase.create(last[added - 1]);
  try {
    await older.as(AN, "SELECT prepare_calendar()");
    await older.superuser(`INSERT INTO core.files (owner, name, type, size, status, app) VALUES
      ('user-an', 'Quyết định 1.jpg', 'image/jpeg', 2048, 'clean', 'calendar'),
      ('user-an', 'Quyết định 2.jpg', 'image/jpeg', 2048, 'clean', NULL),
      ('user-an', 'Đã gỡ từ trước.pdf', 'application/pdf', 2048, 'clean', 'calendar')`);
    await older.as(
      AN,
      `INSERT INTO events (category_id, title, starts_at, ends_at)
       SELECT id, 'Nhận quyết định', '2026-12-17 08:00+07', '2026-12-17 09:00+07' FROM categories ORDER BY id LIMIT 1`,
    );
    await older.as(AN, `SELECT save_attachments((SELECT id FROM events), ARRAY(SELECT id FROM core.files WHERE type = 'image/jpeg' ORDER BY name))`);
    await older.as(AN, `SELECT save_banner(12::smallint, (SELECT id FROM core.files WHERE name = 'Quyết định 1.jpg'), 40::smallint)`);
    const state = `SELECT (SELECT jsonb_agg(to_jsonb(f) ORDER BY f.name) FROM core.files AS f) AS files,
      (SELECT jsonb_agg(to_jsonb(e)) FROM calendar.events AS e) AS events,
      (SELECT jsonb_agg(to_jsonb(a) ORDER BY a.ordinal) FROM calendar.attachments AS a) AS attachments,
      (SELECT jsonb_agg(to_jsonb(b)) FROM calendar.banners AS b) AS banners`;
    const [before] = await older.superuser(state);
    for (const file of sqlFiles().slice(added)) {
      await older.apply(file);
    }
    await older.as(AN, "SELECT prepare_calendar()");
    assert.deepEqual(await older.superuser(state), [before]);
    assert.equal((before!.files as unknown[]).length, 3);
    assert.equal((before!.attachments as unknown[]).length, 2);
  } finally {
    await older.drop();
  }
});
