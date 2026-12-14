// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { type Caller, type Row, TestDatabase } from "./support/database.ts";

interface Task {
  due?: string | null;
  time?: string | null;
  reminders?: number[];
  repeat?: string;
  weekdays?: number[];
}

let db: TestDatabase;

async function person(name: string, email?: string): Promise<Caller> {
  const caller: Caller = { sub: `user-${name}`, roles: ["calendar.nguoi-dung"], ...(email === undefined ? {} : { email }) };
  await db.as(caller, "SELECT prepare_calendar()");
  return caller;
}

async function add(caller: Caller, title: string, task: Task = {}): Promise<number> {
  const [row] = await db.as(
    caller,
    `INSERT INTO tasks (category_id, title, due_date, due_time, reminders, repeat, repeat_weekdays)
     VALUES ((SELECT id FROM categories ORDER BY id LIMIT 1), $1, $2, $3, $4, $5, $6) RETURNING id`,
    [title, task.due ?? null, task.time ?? null, task.reminders ?? [], task.repeat ?? null, task.weekdays ?? null],
  );
  return Number(row!.id);
}

async function event(caller: Caller, title: string, starts: string, ends: string): Promise<void> {
  await db.as(caller, "INSERT INTO events (category_id, title, starts_at, ends_at) VALUES ((SELECT id FROM categories ORDER BY id LIMIT 1), $1, $2, $3)", [
    title,
    starts,
    ends,
  ]);
}

async function run(from: string, to: string): Promise<unknown> {
  const [row] = await db.owner("SELECT send_reminders_at($1, $2) AS result", [from, to]);
  return row!.result;
}

async function sent(caller: Caller): Promise<Row[]> {
  return db.superuser("SELECT channel, dedup_key, title, body, link, personal FROM core.sent WHERE recipient = $1 ORDER BY id", [caller.sub]);
}

async function morning(caller: Caller): Promise<string[]> {
  const rows = (await sent(caller)).filter((row) => String(row.dedup_key).startsWith("sang:"));
  return String(rows.at(-1)!.body).split("\n");
}

before(async () => {
  db = await TestDatabase.create();
});

after(async () => {
  await db.drop();
});

test("a task with a due time is reminded before that time and the message tells the due", async () => {
  const an = await person("an");
  const id = await add(an, "Nộp báo cáo quý", { due: "2030-01-11", time: "17:00", reminders: [60, 1440] });
  assert.deepEqual(await run("2030-01-10 16:59:00+07", "2030-01-10 17:00:00+07"), { reminders: 1, mornings: 0 });
  assert.deepEqual(await run("2030-01-11 15:59:00+07", "2030-01-11 16:00:00+07"), { reminders: 1, mornings: 0 });
  assert.deepEqual(await sent(an), [
    {
      channel: "notify",
      dedup_key: `viec:${id}:20300111T1000:1440`,
      title: "Nhắc việc: Nộp báo cáo quý",
      body: "Hạn: 17:00 ngày mai, thứ Sáu, 11/01/2030.",
      link: `/apps/calendar/tasks?viec=${id}`,
      personal: true,
    },
    {
      channel: "notify",
      dedup_key: `viec:${id}:20300111T1000:60`,
      title: "Nhắc việc: Nộp báo cáo quý",
      body: "Hạn: 17:00 hôm nay, thứ Sáu, 11/01/2030.",
      link: `/apps/calendar/tasks?viec=${id}`,
      personal: true,
    },
  ]);
});

test("a task with a due date only is reminded at the chosen time of that day or of the days before", async () => {
  const binh = await person("binh");
  const id = await add(binh, "Gửi số liệu tháng", { due: "2030-01-12", reminders: [-420, 1020] });
  assert.deepEqual(await run("2030-01-11 06:59:00+07", "2030-01-11 07:00:00+07"), { reminders: 1, mornings: 0 });
  assert.deepEqual(await run("2030-01-12 06:59:00+07", "2030-01-12 07:00:00+07"), { reminders: 1, mornings: 0 });
  assert.deepEqual(
    (await sent(binh)).map((row) => [row.dedup_key, row.body]),
    [
      [`viec:${id}:20300111T1700:1020`, "Hạn: ngày mai, thứ Bảy, 12/01/2030."],
      [`viec:${id}:20300111T1700:-420`, "Hạn: hôm nay, thứ Bảy, 12/01/2030."],
    ],
  );
});

test("a done task, a task moved to another day and a deleted task get no old reminder", async () => {
  const chi = await person("chi");
  const done = await add(chi, "Đã làm xong", { due: "2030-01-15", time: "17:00", reminders: [60] });
  const moved = await add(chi, "Đã dời hạn", { due: "2030-01-15", time: "17:00", reminders: [60] });
  const dropped = await add(chi, "Đã xóa", { due: "2030-01-15", time: "17:00", reminders: [60] });
  await db.as(chi, "SELECT * FROM complete_task($1, '2030-01-15')", [done]);
  await db.as(chi, "UPDATE tasks SET due_date = '2030-01-16' WHERE id = $1", [moved]);
  await db.as(chi, "DELETE FROM tasks WHERE id = $1", [dropped]);
  assert.deepEqual(await run("2030-01-15 15:59:00+07", "2030-01-15 16:00:00+07"), { reminders: 0, mornings: 0 });
  assert.deepEqual(await run("2030-01-16 15:59:00+07", "2030-01-16 16:00:00+07"), { reminders: 1, mornings: 0 });
  assert.deepEqual(
    (await sent(chi)).map((row) => row.title),
    ["Nhắc việc: Đã dời hạn"],
  );
});

test("a repeating task is reminded for its open time only and moves on when it is done", async () => {
  const dung = await person("dung");
  const id = await add(dung, "Gửi lịch công tác tuần", { due: "2030-01-14", time: "09:00", reminders: [30], repeat: "week", weekdays: [1] });
  assert.deepEqual(await run("2030-01-14 08:29:00+07", "2030-01-14 08:30:00+07"), { reminders: 1, mornings: 0 });
  assert.deepEqual(await run("2030-01-21 08:29:00+07", "2030-01-21 08:30:00+07"), { reminders: 0, mornings: 0 });
  await db.as(dung, "SELECT * FROM complete_task($1, '2030-01-14')", [id]);
  assert.deepEqual(await run("2030-01-21 08:29:00+07", "2030-01-21 08:30:00+07"), { reminders: 1, mornings: 0 });
  assert.deepEqual(
    (await sent(dung)).map((row) => row.dedup_key),
    [`viec:${id}:20300114T0200:30`, `viec:${id}:20300121T0200:30`],
  );
});

test("a reminder whose time had passed when the task was saved is not sent", async () => {
  const em = await person("em");
  const soon = `(now() + interval '10 minutes') AT TIME ZONE INTERVAL '07:00'`;
  for (const [title, minutes] of [
    ["Mốc nhắc đã qua", 20],
    ["Mốc nhắc sắp tới", 5],
  ] as const) {
    await db.as(
      em,
      `INSERT INTO tasks (category_id, title, due_date, due_time, reminders)
       VALUES ((SELECT id FROM categories ORDER BY id LIMIT 1), $1, (${soon})::date, date_trunc('minute', ${soon})::time, ARRAY[$2::integer])`,
      [title, minutes],
    );
  }
  const [window] = await db.superuser("SELECT (now() - interval '30 minutes')::text AS from_at, (now() + interval '6 minutes')::text AS to_at");
  assert.deepEqual(await run(String(window!.from_at), String(window!.to_at)), { reminders: 1, mornings: 0 });
  assert.deepEqual(
    (await sent(em)).map((row) => row.title),
    ["Nhắc việc: Mốc nhắc sắp tới"],
  );
});

test("an email copy of a task reminder goes out when the owner turned email reminders on", async () => {
  const gia = await person("gia", "gia@example.com");
  await db.as(gia, "SELECT save_settings(NULL, 1::smallint, true)");
  await add(gia, "Gia hạn hộ chiếu", { due: "2030-01-16", reminders: [-480] });
  assert.deepEqual(await run("2030-01-16 07:59:00+07", "2030-01-16 08:00:00+07"), { reminders: 1, mornings: 0 });
  assert.deepEqual(
    (await sent({ sub: "gia@example.com", roles: [] })).map((row) => [row.channel, row.title, row.body]),
    [["email", "Nhắc việc: Gia hạn hộ chiếu", "Hạn: hôm nay, thứ Tư, 16/01/2030."]],
  );
});

test("the morning message lists the tasks due that day and the late tasks after the events", async () => {
  const vy = await person("vy");
  await db.as(vy, "SELECT save_settings('06:30', 1::smallint, false)");
  await event(vy, "Họp giao ban", "2030-03-12 08:00+07", "2030-03-12 09:00+07");
  await add(vy, "Gửi số liệu tháng", { due: "2030-03-12" });
  await add(vy, "Nộp báo cáo quý", { due: "2030-03-12", time: "17:00" });
  await add(vy, "Ký hợp đồng thuê xe", { due: "2030-03-08" });
  await add(vy, "Trả sách thư viện", { due: "2029-12-20", time: "10:00" });
  const done = await add(vy, "Việc đã xong", { due: "2030-03-12" });
  await db.as(vy, "SELECT * FROM complete_task($1, '2030-03-12')", [done]);
  await add(vy, "Việc chưa có hạn");
  await add(vy, "Việc của ngày mai", { due: "2030-03-13" });
  assert.deepEqual(await run("2030-03-12 06:29:00+07", "2030-03-12 06:30:00+07"), { reminders: 0, mornings: 1 });
  assert.deepEqual((await morning(vy)).slice(1), [
    "08:00–09:00: Họp giao ban",
    "Hạn 17:00: Nộp báo cáo quý",
    "Hạn hôm nay: Gửi số liệu tháng",
    "Trễ hạn từ 20/12/2029: Trả sách thư viện",
    "Trễ hạn từ 08/03: Ký hợp đồng thuê xe",
  ]);
  const xuan = await person("xuan");
  await db.as(xuan, "SELECT save_settings('06:30', 1::smallint, false)");
  await add(xuan, "Nộp hồ sơ thi đua", { due: "2030-03-11" });
  await run("2030-03-12 06:29:00+07", "2030-03-12 06:30:00+07");
  assert.deepEqual((await morning(xuan)).slice(1), ["Chưa có sự kiện", "Trễ hạn từ 11/03: Nộp hồ sơ thi đua"]);
});

test("a long morning message is cut and tells how many tasks were left out", async () => {
  const son = await person("son");
  await db.as(son, "SELECT save_settings('06:00', 1::smallint, false)");
  const long = "có tên rất dài để kiểm tra việc cắt bớt nội dung của tin buổi sáng ".repeat(2).trim();
  for (let index = 1; index <= 30; index += 1) {
    await event(son, `Sự kiện số ${index} ${long}`, "2030-03-04 07:00+07", "2030-03-04 08:00+07");
  }
  for (let index = 1; index <= 3; index += 1) {
    await add(son, `Việc số ${index} ${long}`, { due: "2030-03-04" });
  }
  await run("2030-03-04 05:59:00+07", "2030-03-04 06:00:00+07");
  const lines = await morning(son);
  assert.ok(lines.join("\n").length <= 2000, String(lines.join("\n").length));
  assert.match(lines.at(-2)!, /^Và \d+ sự kiện khác$/);
  assert.equal(lines.at(-1), "Và 3 việc khác");
});
