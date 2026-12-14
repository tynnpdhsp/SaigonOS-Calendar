// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { type Caller, TestDatabase } from "./support/database.ts";

const AN = { sub: "user-an", roles: ["calendar.nguoi-dung"] };
const BINH = { sub: "user-binh", roles: ["calendar.nguoi-dung"] };
const SAVE = "SELECT save_banner($1, $2, $3)";
const LIST = "SELECT month, file_id::text AS file, focus FROM banners ORDER BY month";

let db: TestDatabase;

before(async () => {
  db = await TestDatabase.create();
});

after(async () => {
  await db.drop();
});

async function stored(owner: Caller, name: string, type = "image/webp", status = "clean"): Promise<string> {
  const [row] = await db.superuser("INSERT INTO core.files (owner, name, type, size, status) VALUES ($1, $2, $3, 4096, $4) RETURNING id::text AS id", [
    owner.sub,
    name,
    type,
    status,
  ]);
  return String(row!.id);
}

test("each month keeps one banner for each user, saved again in place", async () => {
  const garden = await stored(AN, "Vườn nhà.webp");
  const beach = await stored(AN, "Biển.jpg", "image/jpeg");
  const river = await stored(BINH, "Sông.png", "image/png");
  await db.as(AN, SAVE, [12, garden, 50]);
  await db.as(AN, SAVE, [6, beach, 20]);
  await db.as(AN, SAVE, [12, beach, 75]);
  await db.as(BINH, SAVE, [12, river, 0]);
  assert.deepEqual(await db.as(AN, LIST), [
    { month: 6, file: beach, focus: 20 },
    { month: 12, file: beach, focus: 75 },
  ]);
  assert.deepEqual(await db.as(BINH, LIST), [{ month: 12, file: river, focus: 0 }]);
  await db.as(AN, "DELETE FROM banners WHERE month = 6");
  assert.deepEqual(await db.as(AN, LIST), [{ month: 12, file: beach, focus: 75 }]);
});

test("a banner is a clean JPEG, PNG or WebP image of the caller", async () => {
  const document = await stored(AN, "Giấy mời.pdf", "application/pdf");
  const waiting = await stored(AN, "Đang quét.webp", "image/webp", "pending_scan");
  const infected = await stored(AN, "Có virus.png", "image/png", "infected");
  const foreign = await stored(BINH, "Ảnh của Bình.webp");
  await assert.rejects(db.as(AN, SAVE, [1, document, 50]), /Ảnh bìa phải là ảnh JPEG, PNG hoặc WebP/);
  await assert.rejects(db.as(AN, SAVE, [1, waiting, 50]), /File Đang quét\.webp chưa quét mã độc xong/);
  await assert.rejects(db.as(AN, SAVE, [1, infected, 50]), /File Có virus\.png có mã độc nên không dùng được/);
  await assert.rejects(db.as(AN, SAVE, [1, foreign, 50]), /Không tìm thấy file đã chọn/);
  const [current] = await db.as(AN, "SELECT file_id::text AS file FROM banners WHERE month = 12");
  await assert.rejects(db.as(AN, "UPDATE banners SET file_id = $1 WHERE month = 12", [document]), /JPEG, PNG hoặc WebP/);
  assert.deepEqual(await db.as(AN, "SELECT file_id::text AS file FROM banners WHERE month = 12"), [current]);
});

test("month is from 1 to 12 and the focus from 0 to 100", async () => {
  const photo = await stored(AN, "Ảnh.webp");
  await assert.rejects(db.as(AN, SAVE, [13, photo, 50]), /banner_month/);
  await assert.rejects(db.as(AN, SAVE, [0, photo, 50]), /banner_month/);
  await assert.rejects(db.as(AN, SAVE, [3, photo, 101]), /banner_focus/);
  await assert.rejects(db.as(AN, SAVE, [3, photo, -1]), /banner_focus/);
});

test("other users cannot read, change or remove a banner", async () => {
  const theirs = await stored(BINH, "Ảnh khác.webp");
  assert.deepEqual(await db.as(BINH, "SELECT * FROM banners WHERE owner = 'user-an'"), []);
  assert.deepEqual(await db.as(BINH, "UPDATE banners SET focus = 10 WHERE owner = 'user-an' RETURNING month"), []);
  assert.deepEqual(await db.as(BINH, "DELETE FROM banners WHERE owner = 'user-an' RETURNING month"), []);
  await assert.rejects(db.as(BINH, "INSERT INTO banners (owner, month, file_id) VALUES ('user-an', 2, $1)", [theirs]), /permission denied/);
  assert.equal((await db.as(AN, LIST)).length, 1);
});
