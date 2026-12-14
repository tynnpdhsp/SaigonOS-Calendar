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

before(async () => {
  reminded = await users.create("nhac-viec", ["calendar.nguoi-dung"]);
  assert.equal((await api("POST", "/rpc/prepare_calendar", reminded.token, {})).status, 204);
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

function vietnam(at: number): { date: string; time: string } {
  const shifted = new Date(at + 7 * 60 * MINUTE).toISOString();
  return { date: shifted.slice(0, 10), time: shifted.slice(11, 16) };
}

test("task reminders reach the bell within the minute they are due, once, and not for done or moved tasks", async () => {
  reminded.token = await login(reminded.username, reminded.password);
  const [category] = (await api("GET", "/categories?select=id&name=eq.Công việc", reminded.token)).json() as { id: number }[];
  const add = async (title: string, at: number) => {
    const { date, time } = vietnam(at);
    const reply = await api("POST", "/tasks", reminded.token, { category_id: category!.id, title, due_date: date, due_time: time, reminders: [10] });
    assert.equal(reply.status, 201, reply.body);
    return (reply.json() as { id: number }[])[0]!.id;
  };
  const now = Date.now();
  let due = Math.ceil(now / MINUTE) * MINUTE;
  if (due - now < 20_000) {
    due += MINUTE;
  }
  await add("Đúng phút", due + 10 * MINUTE);
  const done = await add("Việc đã xong", due + 10 * MINUTE);
  const moved = await add("Việc đã dời hạn", due + 10 * MINUTE);
  const finished = await api("POST", "/rpc/complete_task", reminded.token, { task_id: done, due_date: vietnam(due + 10 * MINUTE).date });
  assert.equal(finished.status, 200, finished.body);
  const later = vietnam(due + 70 * MINUTE);
  const shifted = await api("PATCH", `/tasks?id=eq.${moved}`, reminded.token, { due_date: later.date, due_time: later.time });
  assert.equal(shifted.status, 200, shifted.body);

  let found: Notice[] = [];
  while (Date.now() < due + MINUTE && found.length < 1) {
    await sleep(2000);
    found = await notices(reminded);
  }
  assert.deepEqual(
    found.map((notice) => notice.title),
    ["Nhắc việc: Đúng phút"],
  );
  const late = Date.parse(found[0]!.created_at) - due;
  assert.ok(late >= -1000 && late < MINUTE, `lời nhắc tới sau mốc ${late} ms`);
  await sleep(Math.max(0, due + MINUTE + 15_000 - Date.now()));
  assert.deepEqual(
    (await notices(reminded)).map((notice) => notice.title),
    ["Nhắc việc: Đúng phút"],
  );
});
