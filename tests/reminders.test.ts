// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { type Caller, type Row, sqlFiles, TestDatabase } from "./support/database.ts";

const ADD = `INSERT INTO events (category_id, title, all_day, starts_at, ends_at, place, reminders, repeat, repeat_weekdays)
    VALUES ((SELECT id FROM categories ORDER BY id LIMIT 1), $1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`;

interface Options {
  allDay?: boolean;
  place?: string;
  repeat?: string;
  weekdays?: number[];
}

let db: TestDatabase;

async function person(name: string, email?: string, base = db): Promise<Caller> {
  const caller: Caller = { sub: `user-${name}`, roles: ["calendar.nguoi-dung"], ...(email === undefined ? {} : { email }) };
  await base.as(caller, "SELECT prepare_calendar()");
  return caller;
}

async function add(caller: Caller, title: string, starts: string, ends: string, reminders: (number | null)[], options: Options = {}): Promise<number> {
  const [row] = await db.as(caller, ADD, [
    title,
    options.allDay ?? false,
    starts,
    ends,
    options.place ?? null,
    reminders,
    options.repeat ?? null,
    options.weekdays ?? null,
  ]);
  return Number(row!.id);
}

async function run(from: string, to: string): Promise<unknown> {
  const [row] = await db.owner("SELECT send_reminders_at($1, $2) AS result", [from, to]);
  return row!.result;
}

async function sent(recipient: string, base = db): Promise<Row[]> {
  return base.superuser("SELECT channel, dedup_key, title, body, link, personal FROM core.sent WHERE recipient = $1 ORDER BY id", [recipient]);
}

async function keys(recipient: string, base = db): Promise<string[]> {
  return (await sent(recipient, base)).map((row) => String(row.dedup_key));
}

function shifted(minutes: number): string {
  return new Date(Date.now() + minutes * 60_000).toISOString();
}

before(async () => {
  db = await TestDatabase.create();
});

after(async () => {
  await db.drop();
});

test("reminder times are checked and kept in order without repeats", async () => {
  const an = await person("an");
  const timed = await add(an, "Họp", "2030-01-02 08:00+07", "2030-01-02 09:00+07", [15, 0, 15]);
  assert.deepEqual(await db.as(an, "SELECT reminders FROM events WHERE id = $1", [timed]), [{ reminders: [0, 15] }]);
  await assert.rejects(add(an, "Trước 0 phút", "2030-01-02 08:00+07", "2030-01-02 09:00+07", [-5]), /event_reminders/);
  await assert.rejects(add(an, "Quá một tuần", "2030-01-02 08:00+07", "2030-01-02 09:00+07", [10081]), /event_reminders/);
  await assert.rejects(add(an, "Quá năm mốc", "2030-01-02 08:00+07", "2030-01-02 09:00+07", [0, 5, 10, 15, 30, 60]), /event_reminders/);
  await assert.rejects(add(an, "Mốc trống", "2030-01-02 08:00+07", "2030-01-02 09:00+07", [null]), /event_reminders/);
  const allDay = await add(an, "Cả ngày", "2030-01-02 00:00+07", "2030-01-03 00:00+07", [1020, -420], { allDay: true });
  assert.deepEqual(await db.as(an, "SELECT reminders FROM events WHERE id = $1", [allDay]), [{ reminders: [-420, 1020] }]);
  await assert.rejects(add(an, "Quá nửa đêm", "2030-01-02 00:00+07", "2030-01-03 00:00+07", [-1440], { allDay: true }), /event_reminders/);
  const [category] = await db.as(
    an,
    "UPDATE categories SET reminders = '{30,10,10}', all_day_reminders = '{-420}' WHERE name = 'Công việc' RETURNING reminders, all_day_reminders",
  );
  assert.deepEqual(category, { reminders: [10, 30], all_day_reminders: [-420] });
  await assert.rejects(db.as(an, "UPDATE categories SET reminders = '{-1}' WHERE name = 'Công việc'"), /category_reminders/);
  await assert.rejects(db.as(an, "UPDATE categories SET all_day_reminders = '{-1440}' WHERE name = 'Công việc'"), /category_all_day_reminders/);
});

test("new users get a reminder 15 minutes before on the default categories except Ghi chú", async () => {
  const binh = await person("binh");
  assert.deepEqual(await db.as(binh, "SELECT name, reminders, all_day_reminders FROM categories ORDER BY id"), [
    { name: "Công việc", reminders: [15], all_day_reminders: [] },
    { name: "Cá nhân", reminders: [15], all_day_reminders: [] },
    { name: "Gia đình", reminders: [15], all_day_reminders: [] },
    { name: "Ghi chú", reminders: [], all_day_reminders: [] },
  ]);
});

test("settings keep the morning time and the first day of the week and take the email from the token", async () => {
  const chi = await person("chi", "chi@example.com");
  await db.as(chi, "SELECT save_settings('06:30', 7::smallint, true)");
  assert.deepEqual(await db.as(chi, "SELECT morning_at::text, week_start, email_reminders, email FROM settings"), [
    { morning_at: "06:30:00", week_start: 7, email_reminders: true, email: "chi@example.com" },
  ]);
  await db.as(chi, "SELECT save_settings(NULL, 1::smallint, false)");
  assert.deepEqual(await db.as(chi, "SELECT morning_at, week_start, email FROM settings"), [{ morning_at: null, week_start: 1, email: null }]);
  const dung = await person("dung");
  await assert.rejects(db.as(dung, "SELECT save_settings(NULL, 1::smallint, true)"), /chưa có email đã xác minh/);
  const giang = { ...(await person("giang", "giang@example.com")), verified: false };
  await assert.rejects(db.as(giang, "SELECT save_settings(NULL, 1::smallint, true)"), /chưa có email đã xác minh/);
  await assert.rejects(db.as(chi, "SELECT save_settings(NULL, 3::smallint, false)"), /setting_week_start/);
  await assert.rejects(db.as(chi, "SELECT save_settings('06:30:15', 1::smallint, false)"), /setting_morning_at/);
  await assert.rejects(db.as(chi, "UPDATE settings SET email = 'khac@example.com'"), /permission denied/);
  assert.deepEqual(await db.as(dung, "SELECT * FROM settings"), []);
});

test("a reminder goes out in the minute it is due with the time and the place of the event", async () => {
  const ha = await person("ha", "ha@example.com");
  await db.as(ha, "SELECT save_settings(NULL, 1::smallint, true)");
  const id = await add(ha, "Họp giao ban", "2030-01-07 08:00+07", "2030-01-07 09:30+07", [0, 15, 1440], { place: "Phòng họp tầng 3" });
  assert.deepEqual(await run("2030-01-06 07:59:00+07", "2030-01-06 08:00:00+07"), { reminders: 1, mornings: 0 });
  assert.deepEqual(await run("2030-01-07 07:44:00+07", "2030-01-07 07:45:00+07"), { reminders: 1, mornings: 0 });
  assert.deepEqual(await run("2030-01-07 07:45:00+07", "2030-01-07 07:59:00+07"), { reminders: 0, mornings: 0 });
  assert.deepEqual(await run("2030-01-07 07:59:00+07", "2030-01-07 08:00:00+07"), { reminders: 1, mornings: 0 });
  const notice = (minutes: number, day: string) => ({
    channel: "notify",
    dedup_key: `nhac:${id}:20300107T0100:${minutes}`,
    title: "Nhắc lịch: Họp giao ban",
    body: `${day}, thứ Hai, 07/01/2030: 08:00–09:30.\nĐịa điểm: Phòng họp tầng 3.`,
    link: "/apps/calendar/?ngay=2030-01-07",
    personal: true,
  });
  assert.deepEqual(await sent("user-ha"), [notice(1440, "Ngày mai"), notice(15, "Hôm nay"), notice(0, "Hôm nay")]);
  assert.deepEqual(await keys("ha@example.com"), [`nhac:${id}:20300107T0100:1440`, `nhac:${id}:20300107T0100:15`, `nhac:${id}:20300107T0100:0`]);
});

test("the reminder title starts with Nhắc lịch and still fits 200 characters", async () => {
  const minh = await person("ten-dai");
  await add(minh, "Tên rất dài ".repeat(20).slice(0, 200).trim(), "2030-01-15 08:00+07", "2030-01-15 09:00+07", [0]);
  await run("2030-01-15 07:59:00+07", "2030-01-15 08:00:00+07");
  const [notice] = await sent("user-ten-dai");
  assert.ok(String(notice!.title).startsWith("Nhắc lịch: Tên rất dài"));
  assert.equal(String(notice!.title).length, 200);
});

test("a moved or deleted event does not send its old reminder", async () => {
  const khanh = await person("khanh");
  const moved = await add(khanh, "Dời giờ", "2030-01-08 10:00+07", "2030-01-08 11:00+07", [30]);
  const dropped = await add(khanh, "Bị xóa", "2030-01-08 10:00+07", "2030-01-08 11:00+07", [30]);
  await db.as(khanh, "UPDATE events SET starts_at = '2030-01-08 14:00+07', ends_at = '2030-01-08 15:00+07' WHERE id = $1", [moved]);
  await db.as(khanh, "DELETE FROM events WHERE id = $1", [dropped]);
  await run("2030-01-08 09:29:00+07", "2030-01-08 09:31:00+07");
  assert.deepEqual(await keys("user-khanh"), []);
  await run("2030-01-08 13:29:00+07", "2030-01-08 13:31:00+07");
  assert.deepEqual(await keys("user-khanh"), [`nhac:${moved}:20300108T0700:30`]);
});

test("a reminder whose time had passed when the event was saved is not sent", async () => {
  const lam = await person("lam");
  await add(lam, "Đã qua mốc nhắc", shifted(5), shifted(65), [15]);
  const soon = await add(lam, "Sắp bắt đầu", shifted(1), shifted(61), [0]);
  await run(shifted(-20), shifted(2));
  assert.deepEqual(
    (await keys("user-lam")).map((key) => key.split(":")[1]),
    [String(soon)],
  );
});

test("each time of a series gets its reminder and a deleted or moved time follows the change", async () => {
  const minh = await person("minh");
  const series = await add(minh, "Giao ban tuần", "2030-01-07 08:00+07", "2030-01-07 09:00+07", [10], { repeat: "week", weekdays: [1] });
  await db.as(minh, "INSERT INTO skipped_days (event_id, day) VALUES ($1, '2030-01-14')", [series]);
  const [moved] = await db.as(
    minh,
    `INSERT INTO events (category_id, title, starts_at, ends_at, series_id, replaces, reminders)
     VALUES ((SELECT id FROM categories ORDER BY id LIMIT 1), 'Giao ban dời sang thứ Ba', '2030-01-22 14:00+07', '2030-01-22 15:00+07', $1, '2030-01-21', '{10}')
     RETURNING id`,
    [series],
  );
  assert.deepEqual(await db.as(minh, "SELECT DISTINCT reminders FROM occurrences('2030-01-01', '2030-02-01')"), [{ reminders: [10] }]);
  for (const day of ["07", "14", "21", "28"]) {
    await run(`2030-01-${day} 07:49:00+07`, `2030-01-${day} 07:50:00+07`);
  }
  await run("2030-01-22 13:49:00+07", "2030-01-22 13:50:00+07");
  assert.deepEqual(await keys("user-minh"), [
    `nhac:${series}:20300107T0100:10`,
    `nhac:${series}:20300128T0100:10`,
    `nhac:${moved!.id}:20300122T0700:10`,
  ]);
});

test("all-day and multi-day events are told with their days", async () => {
  const nga = await person("nga");
  await add(nga, "Kiểm tra định kỳ", "2030-01-09 00:00+07", "2030-01-10 00:00+07", [-420, 420], { allDay: true });
  await add(nga, "Đi công tác", "2030-01-10 00:00+07", "2030-01-13 00:00+07", [-420], { allDay: true });
  await add(nga, "Trực đêm", "2030-01-13 20:00+07", "2030-01-14 08:00+07", [60]);
  await run("2030-01-08 16:59:00+07", "2030-01-08 17:00:00+07");
  await run("2030-01-09 06:59:00+07", "2030-01-09 07:00:00+07");
  await run("2030-01-10 06:59:00+07", "2030-01-10 07:00:00+07");
  await run("2030-01-13 18:59:00+07", "2030-01-13 19:00:00+07");
  assert.deepEqual(
    (await sent("user-nga")).map((row) => row.body),
    [
      "Ngày mai, thứ Tư, 09/01/2030: cả ngày.",
      "Hôm nay, thứ Tư, 09/01/2030: cả ngày.",
      "Hôm nay, thứ Năm, 10/01/2030: cả ngày, đến hết thứ Bảy, 12/01/2030.",
      "Hôm nay, Chủ Nhật, 13/01/2030: từ 20:00 đến 08:00 thứ Hai, 14/01/2030.",
    ],
  );
});

test("an event of unknown time is told as chưa rõ giờ in its reminder and in the morning message", async () => {
  const tam = await person("tam");
  await db.as(tam, "SELECT save_settings('06:00', 1::smallint, false)");
  await db.as(
    tam,
    `INSERT INTO events (category_id, title, all_day, time_unknown, starts_at, ends_at, reminders)
     VALUES ((SELECT id FROM categories ORDER BY id LIMIT 1), 'Họp chi bộ', true, true, '2030-03-05 00:00+07', '2030-03-06 00:00+07', '{-420}')`,
  );
  await add(tam, "Khám sức khỏe", "2030-03-05 08:00+07", "2030-03-05 09:00+07", []);
  await add(tam, "Trực cơ quan", "2030-03-05 00:00+07", "2030-03-06 00:00+07", [], { allDay: true });
  assert.deepEqual(await run("2030-03-05 05:59:00+07", "2030-03-05 06:00:00+07"), { reminders: 0, mornings: 1 });
  assert.deepEqual(await run("2030-03-05 06:59:00+07", "2030-03-05 07:00:00+07"), { reminders: 1, mornings: 0 });
  const [morning, reminder] = await sent("user-tam");
  assert.deepEqual(String(morning!.body).split("\n").slice(-3), [
    "Cả ngày: Trực cơ quan",
    "Chưa rõ giờ: Họp chi bộ",
    "08:00–09:00: Khám sức khỏe",
  ]);
  assert.equal(reminder!.body, "Hôm nay, thứ Ba, 05/03/2030: chưa rõ giờ.");
});

test("the morning message lists the lunar day, the holidays and the events of the day", async () => {
  const oanh = await person("oanh");
  await db.as(oanh, "SELECT save_settings('06:30', 1::smallint, false)");
  await add(oanh, "Về quê ăn Tết", "2030-01-31 00:00+07", "2030-02-05 00:00+07", [], { allDay: true });
  await add(oanh, "Đón giao thừa", "2030-02-01 22:00+07", "2030-02-02 01:00+07", []);
  await add(oanh, "Tập thể dục", "2030-01-05 06:00+07", "2030-01-05 06:45+07", [], { repeat: "week", weekdays: [6] });
  await add(oanh, "Chúc Tết ông bà", "2030-02-02 08:00+07", "2030-02-02 09:30+07", [], { place: "Nhà ông bà" });
  await add(oanh, "Ngày hôm sau", "2030-02-03 08:00+07", "2030-02-03 09:00+07", []);
  assert.deepEqual(await run("2030-02-02 06:29:00+07", "2030-02-02 06:30:00+07"), { reminders: 0, mornings: 1 });
  assert.deepEqual(await sent("user-oanh"), [
    {
      channel: "notify",
      dedup_key: "sang:2030-02-02",
      title: "Lịch hôm nay, thứ Bảy, 02/02/2030",
      body: [
        "Ngày 1 tháng 1 năm Canh Tuất âm lịch",
        "Tết Nguyên đán (Ngày nghỉ)",
        "Cả ngày: Về quê ăn Tết",
        "Đến 01:00: Đón giao thừa",
        "06:00–06:45: Tập thể dục",
        "08:00–09:30: Chúc Tết ông bà, Nhà ông bà",
      ].join("\n"),
      link: "/apps/calendar/?ngay=2030-02-02",
      personal: true,
    },
  ]);
  const phuong = await person("phuong");
  await db.as(phuong, "SELECT save_settings('07:00', 1::smallint, false)");
  await run("2030-02-04 06:59:00+07", "2030-02-04 07:00:00+07");
  assert.deepEqual(
    (await sent("user-phuong")).map((row) => row.body),
    ["Ngày 3 tháng 1 năm Canh Tuất âm lịch\nChưa có sự kiện"],
  );
  assert.equal((await sent("user-oanh")).length, 1);
});

test("a morning message whose time had passed when the settings were saved waits for the next day", async () => {
  const quan = await person("quan");
  const at = async (minutes: number) =>
    String(
      (await db.superuser("SELECT to_char((now() + make_interval(mins => $1)) AT TIME ZONE 'Asia/Ho_Chi_Minh', 'HH24:MI') AS at", [minutes]))[0]!.at,
    );
  await db.as(quan, "SELECT save_settings($1, 1::smallint, false)", [await at(-5)]);
  await run(shifted(-10), shifted(0));
  assert.deepEqual(await keys("user-quan"), []);
  await db.as(quan, "SELECT save_settings($1, 1::smallint, false)", [await at(1)]);
  await run(shifted(-1), shifted(2));
  assert.equal((await keys("user-quan")).length, 1);
});

test("a long morning message is cut and tells how many events were left out", async () => {
  const son = await person("son");
  await db.as(son, "SELECT save_settings('06:00', 1::smallint, false)");
  const long = "có tên rất dài để kiểm tra việc cắt bớt nội dung của tin buổi sáng ".repeat(2).trim();
  for (let index = 1; index <= 30; index += 1) {
    await add(son, `Sự kiện số ${index} ${long}`, "2030-03-04 07:00+07", "2030-03-04 08:00+07", []);
  }
  await run("2030-03-04 05:59:00+07", "2030-03-04 06:00:00+07");
  const body = String((await sent("user-son"))[0]!.body);
  assert.ok(body.length <= 2000, String(body.length));
  assert.match(body.split("\n").at(-1)!, /^Và \d+ sự kiện khác$/);
});

test("the reminder step starts from its last run, looks back at most 6 hours and never sends twice", async () => {
  const fresh = await TestDatabase.create();
  try {
    const tam = await person("tam", undefined, fresh);
    const [category] = await fresh.as(tam, "SELECT id FROM categories ORDER BY id LIMIT 1");
    const started = (title: string, minutesAgo: number) =>
      fresh.superuser(
        `INSERT INTO calendar.events (owner, category_id, title, starts_at, ends_at, reminders, updated_at)
         VALUES ('user-tam', $1, $2, now() - make_interval(mins => $3), now() + interval '1 hour', '{0}', now() - interval '8 hours')
         RETURNING id`,
        [category!.id, title, minutesAgo],
      );
    await started("Quá 6 giờ", 7 * 60);
    const [late] = await started("Trong 6 giờ", 5 * 60);
    await fresh.superuser("INSERT INTO calendar.reminder_runs (ran_at) VALUES (now() - interval '2 days')");
    const [first] = await fresh.workflow("SELECT send_reminders('{}'::jsonb) AS result");
    assert.deepEqual(first!.result, { reminders: 1, mornings: 0 });
    const [second] = await fresh.workflow("SELECT send_reminders('{}'::jsonb) AS result");
    assert.deepEqual(second!.result, { reminders: 0, mornings: 0 });
    assert.deepEqual(
      (await keys("user-tam", fresh)).map((key) => key.split(":")[1]),
      [String(late!.id)],
    );
    await assert.rejects(fresh.as(tam, "SELECT send_reminders('{}'::jsonb)"), /permission denied/);
  } finally {
    await fresh.drop();
  }
});

test("updating from 0.1.0 gives no reminder to old events and none to Ghi chú", async () => {
  const old = await TestDatabase.create("0007_holidays.sql");
  try {
    const user = await person("cu", undefined, old);
    await old.as(
      user,
      "INSERT INTO events (category_id, title, starts_at, ends_at) VALUES ((SELECT id FROM categories ORDER BY id LIMIT 1), 'Sự kiện cũ', '2026-12-14 08:00+07', '2026-12-14 09:00+07')",
    );
    for (const file of sqlFiles().filter((url) => /\/000[89]_/.test(url.pathname))) {
      await old.apply(file);
    }
    assert.deepEqual(await old.as(user, "SELECT name, reminders FROM categories ORDER BY id"), [
      { name: "Công việc", reminders: [15] },
      { name: "Cá nhân", reminders: [15] },
      { name: "Gia đình", reminders: [15] },
      { name: "Ghi chú", reminders: [] },
    ]);
    assert.deepEqual(await old.as(user, "SELECT title, repeat, reminders FROM events"), [{ title: "Sự kiện cũ", repeat: null, reminders: [] }]);
  } finally {
    await old.drop();
  }
});
