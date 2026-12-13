// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { TestDatabase } from "./support/database.ts";

let db: TestDatabase;

before(async () => {
  db = await TestDatabase.create();
});

after(async () => {
  await db.drop();
});

test("api calls see the caller's claims like the core does", async () => {
  const rows = await db.as(
    { sub: "user-1", roles: ["calendar.nguoi-dung"] },
    "SELECT core.uid() AS uid, core.has_role('calendar.nguoi-dung') AS user, core.has_role('calendar.quan-tri') AS admin, current_user AS role",
  );
  assert.deepEqual(rows, [{ uid: "user-1", user: true, admin: false, role: "calendar_user" }]);
});

test("calls without a token have no user", async () => {
  const rows = await db.as(null, "SELECT core.uid() AS uid, core.has_role('calendar.nguoi-dung') AS user");
  assert.deepEqual(rows, [{ uid: null, user: false }]);
});

test("the api role cannot change the claims of a call, like in the core", async () => {
  await assert.rejects(
    db.as({ sub: "user-1", roles: [] }, "SELECT set_config('request.jwt.claims', '{\"sub\":\"user-2\"}', true)"),
    /permission denied for function set_config/,
  );
});
