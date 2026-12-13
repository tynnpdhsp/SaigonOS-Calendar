// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { TestDatabase } from "./support/database.ts";

const AN = { sub: "user-an", roles: ["calendar.nguoi-dung"] };
const BINH = { sub: "user-binh", roles: ["calendar.nguoi-dung"] };

let db: TestDatabase;

before(async () => {
  db = await TestDatabase.create();
});

after(async () => {
  await db.drop();
});

async function names(caller: typeof AN): Promise<unknown[]> {
  return (await db.as(caller, "SELECT name FROM categories ORDER BY id")).map((row) => row.name);
}

test("a new user gets four default categories once", async () => {
  await db.as(AN, "SELECT prepare_calendar()");
  await db.as(AN, "SELECT prepare_calendar()");
  assert.deepEqual(await names(AN), ["Công việc", "Cá nhân", "Gia đình", "Ghi chú"]);
  const rows = await db.as(AN, "SELECT owner, color FROM categories ORDER BY id");
  assert.deepEqual(rows, [
    { owner: "user-an", color: "#047857" },
    { owner: "user-an", color: "#0e7490" },
    { owner: "user-an", color: "#b45309" },
    { owner: "user-an", color: "#475569" },
  ]);
});

test("calls without a token get no category", async () => {
  await db.as(null, "SELECT prepare_calendar()");
  const [row] = await db.superuser("SELECT count(*)::int AS count FROM calendar.categories WHERE owner IS NULL");
  assert.equal(row!.count, 0);
});

test("each user sees and changes only their own categories", async () => {
  await db.as(BINH, "SELECT prepare_calendar()");
  await db.as(BINH, "INSERT INTO categories (name, color) VALUES ('Sinh nhật', '#be123c')");
  assert.deepEqual(await names(BINH), ["Công việc", "Cá nhân", "Gia đình", "Ghi chú", "Sinh nhật"]);
  assert.deepEqual(await names(AN), ["Công việc", "Cá nhân", "Gia đình", "Ghi chú"]);
  const changed = await db.as(AN, "UPDATE categories SET name = 'Của An' WHERE name = 'Sinh nhật' RETURNING id");
  assert.deepEqual(changed, []);
  const removed = await db.as(AN, "DELETE FROM categories WHERE name = 'Sinh nhật' RETURNING id");
  assert.deepEqual(removed, []);
  assert.deepEqual(await names(BINH), ["Công việc", "Cá nhân", "Gia đình", "Ghi chú", "Sinh nhật"]);
});

test("the owner of a category comes from the token and never changes", async () => {
  await assert.rejects(
    db.as(AN, "INSERT INTO categories (owner, name, color) VALUES ('user-binh', 'Giả mạo', '#047857')"),
    /permission denied/,
  );
  await assert.rejects(db.as(AN, "UPDATE categories SET owner = 'user-binh'"), /permission denied/);
});

test("names are unique for each user without regard to case, colours are hex codes", async () => {
  await assert.rejects(db.as(AN, "INSERT INTO categories (name, color) VALUES ('công việc', '#047857')"), /category_names/);
  await db.as(AN, "INSERT INTO categories (name, color) VALUES ('Sinh nhật', '#be123c')");
  await assert.rejects(db.as(AN, "INSERT INTO categories (name, color) VALUES (' Họp ', '#047857')"), /category_name/);
  await assert.rejects(db.as(AN, "INSERT INTO categories (name, color) VALUES ('Họp', 'green')"), /category_color/);
  await assert.rejects(db.as(AN, "INSERT INTO categories (name, color) VALUES ('Họp', '#04785G')"), /category_color/);
});

test("the last category of a user cannot be deleted", async () => {
  const user = { sub: "user-chi", roles: ["calendar.nguoi-dung"] };
  await db.as(user, "SELECT prepare_calendar()");
  await db.as(user, "DELETE FROM categories WHERE name IN ('Cá nhân', 'Gia đình', 'Ghi chú')");
  await assert.rejects(db.as(user, "DELETE FROM categories"), /Cần giữ lại ít nhất một danh mục/);
  assert.deepEqual(await names(user), ["Công việc"]);
  await db.as(user, "INSERT INTO categories (name, color) VALUES ('Cá nhân', '#0e7490')");
  await assert.rejects(db.as(user, "DELETE FROM categories"), /Cần giữ lại ít nhất một danh mục/);
});
