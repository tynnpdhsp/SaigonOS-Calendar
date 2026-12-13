// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { api, type Person, TemporaryUsers } from "./support/stack.ts";

const users = new TemporaryUsers();
let user: Person;
let admin: Person;

before(async () => {
  user = await users.create("dung", ["calendar.nguoi-dung"]);
  admin = await users.create("quantri", ["calendar.nguoi-dung", "calendar.quan-tri"]);
});

after(async () => {
  await users.removeAll();
});

test("every user reads the lunar days and the holidays through the api", async () => {
  const lunar = await api("GET", "/rpc/lunar_date?solar=2026-02-17", user.token);
  assert.equal(lunar.status, 200, lunar.body);
  assert.deepEqual(lunar.json(), [{ year: 2026, month: 1, day: 1, leap: false }]);
  const holidays = await api("GET", "/rpc/holidays_between?from_day=2027-02-04&to_day=2027-02-06", user.token);
  assert.equal(holidays.status, 200, holidays.body);
  assert.deepEqual(
    (holidays.json() as { day: string; name: string }[]).map((row) => `${row.day} ${row.name}`),
    ["2027-02-04 Nghỉ Tết Nguyên đán", "2027-02-05 Nghỉ Tết Nguyên đán", "2027-02-05 Giao thừa", "2027-02-06 Tết Nguyên đán"],
  );
});

test("only the admin role adds, changes and removes days off through the api", async () => {
  const day = { day: "2028-01-25", off: true, label: "Nghỉ Tết Nguyên đán", basis: "Thông báo thử của integration test" };
  const refused = await api("POST", "/days_off", user.token, day);
  assert.equal(refused.status, 403, refused.body);
  const added = await api("POST", "/days_off", admin.token, day);
  assert.equal(added.status, 201, added.body);
  const changed = await api("PATCH", "/days_off?day=eq.2028-01-25", admin.token, { label: "Nghỉ Tết Nguyên đán Mậu Thân" });
  assert.equal(changed.status, 200, changed.body);
  const seen = await api("GET", "/days_off?day=eq.2028-01-25", user.token);
  assert.deepEqual((seen.json() as { label: string }[]).map((row) => row.label), ["Nghỉ Tết Nguyên đán Mậu Thân"]);
  const blocked = await api("DELETE", "/days_off?day=eq.2028-01-25", user.token);
  assert.equal(blocked.status, 403, blocked.body);
  const removed = await api("DELETE", "/days_off?day=eq.2028-01-25", admin.token);
  assert.equal(removed.status, 200, removed.body);
  assert.deepEqual((await api("GET", "/days_off?day=eq.2028-01-25", user.token)).json(), []);
});

test("an admin adds several days in one call, a day already listed stops the whole call, and a day moves to another date", async () => {
  const range = "day=gte.2028-02-14&day=lte.2028-02-18";
  const row = (day: string) => ({ day, off: true, label: "Nghỉ thử", basis: "Thông báo thử của integration test" });
  const listed = async () =>
    ((await api("GET", `/days_off?${range}&select=day&order=day`, user.token)).json() as { day: string }[]).map((found) => found.day);
  try {
    const added = await api("POST", "/days_off", admin.token, [row("2028-02-14"), row("2028-02-15")]);
    assert.equal(added.status, 201, added.body);
    const clashed = await api("POST", "/days_off", admin.token, [row("2028-02-16"), row("2028-02-15")]);
    assert.equal(clashed.status, 409, clashed.body);
    assert.deepEqual(await listed(), ["2028-02-14", "2028-02-15"]);
    const moved = await api("PATCH", "/days_off?day=eq.2028-02-15", admin.token, { day: "2028-02-17" });
    assert.equal(moved.status, 200, moved.body);
    assert.deepEqual(await listed(), ["2028-02-14", "2028-02-17"]);
  } finally {
    await api("DELETE", `/days_off?${range}`, admin.token);
  }
});
