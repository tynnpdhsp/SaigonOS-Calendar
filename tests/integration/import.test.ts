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
  owner = await users.create("nhap", ["calendar.nguoi-dung"]);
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

test("imported events reach only the owner's calendar and a second import adds nothing", async () => {
  const [category] = (await api("GET", "/categories?select=id&name=eq.Công việc", owner.token)).json() as { id: number }[];
  const events = [
    {
      uid: "hoi-nghi@example.com",
      category_id: category!.id,
      title: "Hội nghị tổng kết",
      starts_at: "2027-03-02T08:00:00+07:00",
      ends_at: "2027-03-02T11:00:00+07:00",
      place: "Hội trường A",
      reminders: [30],
    },
    {
      uid: "giao-ban@example.com",
      category_id: category!.id,
      title: "Giao ban",
      starts_at: "2027-03-01T08:00:00+07:00",
      ends_at: "2027-03-01T09:00:00+07:00",
      repeat: "week",
      repeat_weekdays: [1],
      repeat_count: 4,
      skipped: ["2027-03-15"],
      changed: [
        {
          category_id: category!.id,
          title: "Giao ban dời sang thứ Ba",
          replaces: "2027-03-08",
          starts_at: "2027-03-09T14:00:00+07:00",
          ends_at: "2027-03-09T15:00:00+07:00",
        },
      ],
    },
  ];
  const first = await api("POST", "/rpc/import_events", owner.token, { events });
  assert.equal(first.status, 200, first.body);
  assert.deepEqual(first.json(), { added: 2, existing: 0, failed: [] });
  assert.deepEqual(await shown(owner), [
    "2027-03-01T01:00:00.000Z Giao ban",
    "2027-03-02T01:00:00.000Z Hội nghị tổng kết",
    "2027-03-09T07:00:00.000Z Giao ban dời sang thứ Ba",
    "2027-03-22T01:00:00.000Z Giao ban",
  ]);
  assert.deepEqual(await shown(other), []);

  const again = await api("POST", "/rpc/import_events", owner.token, { events });
  assert.equal(again.status, 200, again.body);
  assert.deepEqual(again.json(), { added: 0, existing: 2, failed: [] });
  assert.equal((await shown(owner)).length, 4);

  const intruder = await api("POST", "/rpc/import_events", other.token, { events: [events[0]] });
  assert.equal(intruder.status, 200, intruder.body);
  assert.deepEqual(
    (intruder.json() as { failed: { uid: string; constraint: string }[] }).failed.map((item) => [item.uid, item.constraint]),
    [["hoi-nghi@example.com", "event_category"]],
  );
  const seen = await api("GET", "/events?select=title&uid=eq.hoi-nghi@example.com", other.token);
  assert.equal(seen.status, 200, seen.body);
  assert.deepEqual(seen.json(), []);
});

test("one call takes at most 200 events", async () => {
  const [category] = (await api("GET", "/categories?select=id&name=eq.Cá nhân", owner.token)).json() as { id: number }[];
  const events = Array.from({ length: 201 }, (_, index) => ({
    uid: `nhieu-${index}@example.com`,
    category_id: category!.id,
    title: "Nhắc uống nước",
    starts_at: "2027-03-20T09:00:00+07:00",
    ends_at: "2027-03-20T09:15:00+07:00",
  }));
  const reply = await api("POST", "/rpc/import_events", owner.token, { events });
  assert.equal(reply.status, 400, reply.body);
  assert.match(reply.body, /tối đa 200 sự kiện/);
});
