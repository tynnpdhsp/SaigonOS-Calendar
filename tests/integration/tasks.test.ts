// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { api, type Person, type Reply, TemporaryUsers } from "./support/stack.ts";

interface Task {
  id: number;
  repeat_start: string | null;
}

interface Completion {
  id: number;
  due_date: string | null;
}

const users = new TemporaryUsers();
let owner: Person;
let other: Person;

function rows<T>(reply: Reply, status = 200): T[] {
  assert.equal(reply.status, status, reply.body);
  return reply.json() as T[];
}

before(async () => {
  owner = await users.create("viec", ["calendar.nguoi-dung"]);
  other = await users.create("viec-khac", ["calendar.nguoi-dung"]);
  for (const person of [owner, other]) {
    assert.equal((await api("POST", "/rpc/prepare_calendar", person.token, {})).status, 204);
  }
});

after(async () => {
  await users.removeAll();
});

async function category(person: Person, name: string): Promise<number> {
  const [found] = rows<{ id: number }>(await api("GET", `/categories?select=id&name=eq.${encodeURIComponent(name)}`, person.token));
  return found!.id;
}

async function add(person: Person, task: Record<string, unknown>, name = "Công việc"): Promise<Task> {
  const [created] = rows<Task>(await api("POST", "/tasks", person.token, { category_id: await category(person, name), ...task }), 201);
  return created!;
}

async function state(person: Person, id: number): Promise<unknown[]> {
  return rows(await api("GET", `/tasks?select=due_date,done_at&id=eq.${id}`, person.token));
}

test("a task with only a due date belongs to its owner, and a done monthly task moves to the next month", async () => {
  const task = await add(owner, { title: "Nộp báo cáo tháng", due_date: "2027-01-25", repeat: "month" });
  assert.equal(task.repeat_start, "2027-01-25");
  assert.deepEqual(rows(await api("GET", "/tasks?select=id", other.token)), []);
  assert.deepEqual(rows(await api("PATCH", `/tasks?id=eq.${task.id}`, other.token, { title: "Đổi tên" })), []);
  const refused = await api("POST", "/rpc/complete_task", other.token, { task_id: task.id, due_date: "2027-01-25" });
  assert.equal(refused.status, 409, refused.body);
  assert.match(refused.body, /Không tìm thấy việc/);

  const [done] = rows<Completion>(await api("POST", "/rpc/complete_task", owner.token, { task_id: task.id, due_date: "2027-01-25" }));
  assert.equal(done!.due_date, "2027-01-25");
  assert.deepEqual(rows(await api("POST", "/rpc/complete_task", owner.token, { task_id: task.id, due_date: "2027-01-25" })), []);
  assert.deepEqual(await state(owner, task.id), [{ due_date: "2027-02-25", done_at: null }]);
  assert.deepEqual(rows(await api("GET", "/task_completions?select=due_date,task:tasks(title)", owner.token)), [
    { due_date: "2027-01-25", task: { title: "Nộp báo cáo tháng" } },
  ]);
  assert.deepEqual(rows(await api("GET", "/task_completions?select=id", other.token)), []);
  const strange = await api("POST", "/rpc/reopen_task", other.token, { completion_id: done!.id });
  assert.equal(strange.status, 409, strange.body);

  const reopened = await api("POST", "/rpc/reopen_task", owner.token, { completion_id: done!.id });
  assert.equal(reopened.status, 200, reopened.body);
  assert.deepEqual(await state(owner, task.id), [{ due_date: "2027-01-25", done_at: null }]);
  assert.deepEqual(rows(await api("GET", "/task_completions?select=id", owner.token)), []);
});

test("a category that still has tasks cannot be deleted", async () => {
  await add(owner, { title: "Mua quà sinh nhật cho con", due_date: "2027-02-10" }, "Gia đình");
  const refused = await api("DELETE", `/categories?id=eq.${await category(owner, "Gia đình")}`, owner.token);
  assert.equal(refused.status, 409, refused.body);
  assert.match(refused.body, /task_category/);
});

test("words typed without accents find the tasks of the caller only", async () => {
  await add(owner, { title: "Nộp báo cáo quý", note: "Gửi phòng Kế hoạch tài chính" });
  await add(owner, { title: "Mua văn phòng phẩm" });
  await add(other, { title: "Nộp báo cáo quý của phòng" });
  const found = async (person: Person, words: string) => {
    const query = new URLSearchParams({ q: words, select: "title" });
    return rows<{ title: string }>(await api("GET", `/rpc/search_tasks?${query}`, person.token)).map((row) => row.title);
  };
  assert.deepEqual(await found(owner, "nop bao cao quy"), ["Nộp báo cáo quý"]);
  assert.deepEqual(await found(owner, "ke hoach tai chinh"), ["Nộp báo cáo quý"]);
  assert.deepEqual(await found(other, "nop bao cao"), ["Nộp báo cáo quý của phòng"]);
});
