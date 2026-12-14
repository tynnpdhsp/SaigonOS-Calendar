// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { api, type Person, TemporaryUsers } from "./support/stack.ts";

const users = new TemporaryUsers();
let an: Person;
let binh: Person;
let stranger: Person;

interface Category {
  id: number;
  owner: string;
  name: string;
}

interface Event {
  id: number;
  owner: string;
  title: string;
}

function rows<T>(reply: { status: number; body: string; json: () => unknown }, status = 200): T[] {
  assert.equal(reply.status, status, reply.body);
  return reply.json() as T[];
}

before(async () => {
  an = await users.create("an", ["calendar.nguoi-dung"]);
  binh = await users.create("binh", ["calendar.nguoi-dung"]);
  stranger = await users.create("khach", []);
});

after(async () => {
  await users.removeAll();
});

test("calls without a token or without a role of the app are refused", async () => {
  const anonymous = await api("GET", "/events", undefined);
  assert.equal(anonymous.status, 401, anonymous.body);
  const outsider = await api("GET", "/events", stranger.token);
  assert.equal(outsider.status, 403, outsider.body);
});

test("a new user gets the default categories through the api", async () => {
  assert.equal((await api("POST", "/rpc/prepare_calendar", an.token, {})).status, 204);
  assert.equal((await api("POST", "/rpc/prepare_calendar", an.token, {})).status, 204);
  const categories = rows<Category>(await api("GET", "/categories?order=id", an.token));
  assert.deepEqual(
    categories.map((category) => [category.owner, category.name]),
    [
      [an.id, "Công việc"],
      [an.id, "Cá nhân"],
      [an.id, "Gia đình"],
      [an.id, "Ghi chú"],
    ],
  );
});

test("one user cannot read, change or delete the data of another user through the api", async () => {
  const [work] = rows<Category>(await api("GET", "/categories?name=eq.Công việc", an.token));
  const [event] = rows<Event>(
    await api("POST", "/events", an.token, {
      category_id: work!.id,
      title: "Họp chi bộ",
      starts_at: "2026-12-21T14:00:00+07:00",
      ends_at: "2026-12-21T16:00:00+07:00",
      place: "Hội trường",
      note: "Chuẩn bị ý kiến đóng góp",
    }),
    201,
  );
  assert.equal(event!.owner, an.id);
  rows(await api("POST", "/places", an.token, { name: "Hội trường", address: "Tầng 2 nhà A" }), 201);
  assert.equal((await api("POST", "/rpc/save_month_note", an.token, { month: "2026-12-01", content: "Tổng kết năm" })).status, 204);

  assert.equal((await api("POST", "/rpc/prepare_calendar", binh.token, {})).status, 204);
  assert.deepEqual(rows(await api("GET", "/events", binh.token)), []);
  assert.deepEqual(rows(await api("GET", `/events?id=eq.${event!.id}`, binh.token)), []);
  assert.deepEqual(rows(await api("GET", "/places", binh.token)), []);
  assert.deepEqual(rows(await api("GET", "/month_notes", binh.token)), []);
  const theirs = rows<Category>(await api("GET", "/categories", binh.token));
  assert.ok(theirs.length === 4 && theirs.every((category) => category.owner === binh.id));

  assert.deepEqual(rows(await api("PATCH", `/events?id=eq.${event!.id}`, binh.token, { title: "Bị sửa" })), []);
  assert.deepEqual(rows(await api("DELETE", `/events?id=eq.${event!.id}`, binh.token)), []);
  assert.deepEqual(rows(await api("PATCH", `/categories?id=eq.${work!.id}`, binh.token, { name: "Bị sửa" })), []);
  assert.deepEqual(rows(await api("DELETE", `/categories?id=eq.${work!.id}`, binh.token)), []);
  assert.deepEqual(rows(await api("PATCH", "/month_notes", binh.token, { content: "Bị sửa" })), []);
  const borrowed = await api("POST", "/events", binh.token, {
    category_id: work!.id,
    title: "Mượn danh mục",
    starts_at: "2026-12-22T08:00:00+07:00",
    ends_at: "2026-12-22T09:00:00+07:00",
  });
  assert.equal(borrowed.status, 409, borrowed.body);
  const forged = await api("POST", "/events", binh.token, {
    owner: an.id,
    category_id: work!.id,
    title: "Giả làm người khác",
    starts_at: "2026-12-22T08:00:00+07:00",
    ends_at: "2026-12-22T09:00:00+07:00",
  });
  assert.equal(forged.status, 403, forged.body);

  const [kept] = rows<Event>(await api("GET", `/events?id=eq.${event!.id}`, an.token));
  assert.equal(kept!.title, "Họp chi bộ");
  assert.equal(rows<Category>(await api("GET", "/categories", an.token)).length, 4);
  assert.deepEqual(
    rows<{ content: string }>(await api("GET", "/month_notes", an.token)).map((note) => note.content),
    ["Tổng kết năm"],
  );
});

test("an event of unknown time is saved through the api as one whole day", async () => {
  const [work] = rows<Category>(await api("GET", "/categories?select=id&name=eq.Công việc", an.token));
  const event = {
    category_id: work!.id,
    title: "Họp chi bộ",
    all_day: true,
    time_unknown: true,
    starts_at: "2027-03-18T00:00:00+07:00",
    ends_at: "2027-03-19T00:00:00+07:00",
  };
  const [saved] = rows<{ all_day: boolean; time_unknown: boolean }>(await api("POST", "/events?select=all_day,time_unknown", an.token, event), 201);
  assert.deepEqual(saved, { all_day: true, time_unknown: true });
  const wrong = await api("POST", "/events", an.token, { ...event, title: "Hai ngày chưa rõ giờ", ends_at: "2027-03-20T00:00:00+07:00" });
  assert.equal(wrong.status, 400, wrong.body);
  assert.match(wrong.body, /event_time_unknown/);
});
