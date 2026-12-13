// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { api, BASE, login, type Person, read, send, TemporaryUsers } from "./support/stack.ts";

interface Notice {
  title: string;
  created_at: string;
}

const MINUTE = 60_000;
const users = new TemporaryUsers();
let reminded: Person;
let configured: Person;

before(async () => {
  reminded = await users.create("nhac", ["calendar.nguoi-dung"]);
  configured = await users.create("caidat", ["calendar.nguoi-dung"]);
  for (const person of [reminded, configured]) {
    assert.equal((await api("POST", "/rpc/prepare_calendar", person.token, {})).status, 204);
  }
});

after(async () => {
  await users.removeAll();
});

async function notices(person: Person): Promise<Notice[]> {
  person.token = await login(person.username, person.password);
  const reply = await read(await send("GET", `${BASE}/core/notifications?limit=200`, { token: person.token }));
  assert.equal(reply.status, 200, reply.body);
  return reply.json() as Notice[];
}

test("the settings take the verified email of the account through the api", async () => {
  const saved = await api("POST", "/rpc/save_settings", configured.token, { morning_at: "06:30", week_start: 7, email_reminders: true });
  assert.equal(saved.status, 204, saved.body);
  const reply = await api("GET", "/settings?select=morning_at,week_start,email", configured.token);
  assert.deepEqual(reply.json(), [{ morning_at: "06:30:00", week_start: 7, email: `${configured.username}@example.com` }]);
  const off = await api("POST", "/rpc/save_settings", configured.token, { morning_at: null, week_start: 1, email_reminders: false });
  assert.equal(off.status, 204, off.body);
  assert.deepEqual((await api("GET", "/settings?select=email", reminded.token)).json(), []);
});

test("reminders reach the bell within the minute they are due, once, and not for moved or deleted events", async () => {
  reminded.token = await login(reminded.username, reminded.password);
  const [category] = (await api("GET", "/categories?select=id&name=eq.Công việc", reminded.token)).json() as { id: number }[];
  const add = async (title: string, starts: number, reminders: number[], rule: Record<string, unknown> = {}) => {
    const reply = await api("POST", "/events", reminded.token, {
      category_id: category!.id,
      title,
      starts_at: new Date(starts).toISOString(),
      ends_at: new Date(starts + 30 * MINUTE).toISOString(),
      reminders,
      ...rule,
    });
    assert.equal(reply.status, 201, reply.body);
    return (reply.json() as { id: number }[])[0]!.id;
  };
  const now = Date.now();
  let due = Math.ceil(now / MINUTE) * MINUTE;
  if (due - now < 20_000) {
    due += MINUTE;
  }
  await add("Đúng phút", due + 10 * MINUTE, [10]);
  await add("Chuỗi lặp", due + 5 * MINUTE, [5], { repeat: "day", repeat_count: 3 });
  const moved = await add("Sự kiện đã dời giờ", due + 10 * MINUTE, [10]);
  const dropped = await add("Sự kiện đã xóa", due + 10 * MINUTE, [10]);
  const later = await api("PATCH", `/events?id=eq.${moved}`, reminded.token, {
    starts_at: new Date(due + 70 * MINUTE).toISOString(),
    ends_at: new Date(due + 100 * MINUTE).toISOString(),
  });
  assert.equal(later.status, 200, later.body);
  assert.equal((await api("DELETE", `/events?id=eq.${dropped}`, reminded.token)).status, 200);

  let found: Notice[] = [];
  while (Date.now() < due + MINUTE && found.length < 2) {
    await sleep(2000);
    found = await notices(reminded);
  }
  assert.deepEqual(found.map((notice) => notice.title).sort(), ["Nhắc lịch: Chuỗi lặp", "Nhắc lịch: Đúng phút"]);
  for (const notice of found) {
    const late = Date.parse(notice.created_at) - due;
    assert.ok(late >= -1000 && late < MINUTE, `${notice.title} tới sau mốc ${late} ms`);
  }
  await sleep(Math.max(0, due + MINUTE + 15_000 - Date.now()));
  assert.deepEqual((await notices(reminded)).map((notice) => notice.title).sort(), ["Nhắc lịch: Chuỗi lặp", "Nhắc lịch: Đúng phút"]);
});
