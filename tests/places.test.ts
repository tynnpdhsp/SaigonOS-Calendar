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

test("each user keeps a private list of places with an optional address", async () => {
  await db.as(AN, "INSERT INTO places (name, address) VALUES ('Phòng họp tầng 3', 'Số 1 đường A, phường B')");
  await db.as(AN, "INSERT INTO places (name) VALUES ('Nhà văn hóa khu phố')");
  await db.as(BINH, "INSERT INTO places (name) VALUES ('Trường THCS X')");
  const mine = await db.as(AN, "SELECT owner, name, address FROM places ORDER BY id");
  assert.deepEqual(mine, [
    { owner: "user-an", name: "Phòng họp tầng 3", address: "Số 1 đường A, phường B" },
    { owner: "user-an", name: "Nhà văn hóa khu phố", address: null },
  ]);
  assert.deepEqual(await db.as(BINH, "SELECT name FROM places"), [{ name: "Trường THCS X" }]);
  assert.deepEqual(await db.as(BINH, "UPDATE places SET name = 'Đổi tên' WHERE owner = 'user-an' RETURNING id"), []);
  assert.deepEqual(await db.as(BINH, "DELETE FROM places WHERE owner = 'user-an' RETURNING id"), []);
  await assert.rejects(db.as(BINH, "INSERT INTO places (owner, name) VALUES ('user-an', 'Giả mạo')"), /permission denied/);
});

test("place names are unique for each user and trimmed", async () => {
  await assert.rejects(db.as(AN, "INSERT INTO places (name) VALUES ('phòng họp tầng 3')"), /place_names/);
  await db.as(BINH, "INSERT INTO places (name) VALUES ('Phòng họp tầng 3')");
  await assert.rejects(db.as(AN, "INSERT INTO places (name) VALUES ('Hội trường ')"), /place_name/);
  await assert.rejects(db.as(AN, "INSERT INTO places (name, address) VALUES ('Hội trường', '')"), /place_address/);
});
