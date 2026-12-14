// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { api, type Person, TemporaryUsers } from "./support/stack.ts";

const users = new TemporaryUsers();
let owner: Person;
let other: Person;

before(async () => {
  owner = await users.create("tim", ["calendar.nguoi-dung"]);
  other = await users.create("nguoi-khac", ["calendar.nguoi-dung"]);
  for (const person of [owner, other]) {
    assert.equal((await api("POST", "/rpc/prepare_calendar", person.token, {})).status, 204);
  }
});

after(async () => {
  await users.removeAll();
});

async function family(person: Person): Promise<number> {
  const [category] = (await api("GET", "/categories?select=id&name=eq.Gia đình", person.token)).json() as { id: number }[];
  return category!.id;
}

async function add(person: Person, event: Record<string, unknown>): Promise<number> {
  const reply = await api("POST", "/events", person.token, { category_id: await family(person), ...event });
  assert.equal(reply.status, 201, reply.body);
  return (reply.json() as { id: number }[])[0]!.id;
}

async function found(person: Person, words: string): Promise<string[]> {
  const query = new URLSearchParams({ q: words, select: "title" });
  const reply = await api("GET", `/rpc/search_events?${query}`, person.token);
  assert.equal(reply.status, 200, reply.body);
  return (reply.json() as { title: string }[]).map((row) => row.title);
}

test("words typed without accents find the events of the caller only", async () => {
  const time = { starts_at: "2027-03-12T08:00:00+07:00", ends_at: "2027-03-12T10:00:00+07:00" };
  await add(owner, { ...time, title: "Họp phụ huynh", place: "Trường tiểu học của con" });
  await add(owner, { ...time, title: "Mua quà sinh nhật", note: "Hỏi ý kiến phụ huynh của bạn cùng lớp" });
  await add(other, { ...time, title: "Họp phụ huynh lớp 5" });
  assert.deepEqual(await found(owner, "hop phu huynh"), ["Họp phụ huynh"]);
  assert.deepEqual(await found(owner, "truong tieu hoc"), ["Họp phụ huynh"]);
  assert.deepEqual((await found(owner, "phu huynh")).sort(), ["Họp phụ huynh", "Mua quà sinh nhật"]);
  assert.deepEqual(await found(owner, "phu huynh -hop"), ["Mua quà sinh nhật"]);
  assert.deepEqual(await found(other, "hop phu huynh"), ["Họp phụ huynh lớp 5"]);
});
