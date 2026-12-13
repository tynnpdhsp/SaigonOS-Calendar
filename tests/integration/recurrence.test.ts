// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { api, type Person, TemporaryUsers } from "./support/stack.ts";

interface Shown {
  title: string;
  starts_at: string;
}

const users = new TemporaryUsers();
let owner: Person;
let other: Person;

before(async () => {
  owner = await users.create("lap", ["calendar.nguoi-dung"]);
  other = await users.create("khac", ["calendar.nguoi-dung"]);
  for (const person of [owner, other]) {
    assert.equal((await api("POST", "/rpc/prepare_calendar", person.token, {})).status, 204);
  }
});

after(async () => {
  await users.removeAll();
});

async function shown(person: Person): Promise<string[]> {
  const query = new URLSearchParams({
    from_at: "2027-03-01T00:00:00+07:00",
    to_at: "2027-04-01T00:00:00+07:00",
    select: "title,starts_at",
  });
  const reply = await api("GET", `/rpc/occurrences?${query}`, person.token);
  assert.equal(reply.status, 200, reply.body);
  return (reply.json() as Shown[]).map((row) => `${new Date(row.starts_at).toISOString()} ${row.title}`);
}

test("a series is listed, one time is deleted and one time is changed through the api", async () => {
  const [category] = (await api("GET", "/categories?select=id&name=eq.Công việc", owner.token)).json() as { id: number }[];
  const created = await api("POST", "/events", owner.token, {
    category_id: category!.id,
    title: "Giao ban",
    starts_at: "2027-03-01T08:00:00+07:00",
    ends_at: "2027-03-01T09:00:00+07:00",
    repeat: "week",
    repeat_weekdays: [1, 3],
    repeat_count: 6,
  });
  assert.equal(created.status, 201, created.body);
  const [series] = created.json() as { id: number; repeat_last: string }[];
  assert.equal(series!.repeat_last, "2027-03-17");
  const skipped = await api("POST", "/skipped_days", owner.token, { event_id: series!.id, day: "2027-03-03" });
  assert.equal(skipped.status, 201, skipped.body);
  const moved = await api("POST", "/events", owner.token, {
    category_id: category!.id,
    title: "Giao ban dời sang thứ Ba",
    starts_at: "2027-03-09T14:00:00+07:00",
    ends_at: "2027-03-09T15:00:00+07:00",
    series_id: series!.id,
    replaces: "2027-03-08",
  });
  assert.equal(moved.status, 201, moved.body);
  assert.deepEqual(await shown(owner), [
    "2027-03-01T01:00:00.000Z Giao ban",
    "2027-03-09T07:00:00.000Z Giao ban dời sang thứ Ba",
    "2027-03-10T01:00:00.000Z Giao ban",
    "2027-03-15T01:00:00.000Z Giao ban",
    "2027-03-17T01:00:00.000Z Giao ban",
  ]);

  assert.deepEqual(await shown(other), []);
  const intruder = await api("POST", "/skipped_days", other.token, { event_id: series!.id, day: "2027-03-10" });
  assert.ok(intruder.status >= 400, intruder.body);
  assert.equal((await shown(owner)).length, 5);

  assert.equal((await api("DELETE", `/events?id=eq.${series!.id}`, owner.token)).status, 200);
  assert.deepEqual(await shown(owner), []);
});
