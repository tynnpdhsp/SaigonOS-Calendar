// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { existsSync } from "node:fs";
import { ACCOUNTS, buildPlan, renderSql } from "../scripts/sample/plan.ts";
import { bannerFile, BANNERS } from "../web/src/model/banners.ts";
import { addDays, lastDay, parseDay, vnDay, weekday } from "../web/src/utils/dates.ts";
import { fileType, MAX_ATTACHMENTS } from "../web/src/utils/files.ts";
import { lunarOf } from "../web/src/utils/lunarText.ts";
import { TestDatabase } from "./support/database.ts";

const DAYS = ["2026-12-13", "2027-01-31", "2027-02-01", "2028-02-29", "2027-07-15"];

let db: TestDatabase;

before(async () => {
  db = await TestDatabase.create();
});

after(async () => {
  await db.drop();
});

function caller(username: string) {
  const account = ACCOUNTS.find((item) => item.username === username)!;
  return { sub: `sub-${username}`, roles: account.roles };
}

test("the sample month has every case of the month view, whatever the day the command runs", () => {
  for (const today of DAYS) {
    const plan = buildPlan(today);
    const month = today.slice(0, 7);
    const events = plan.calendars[0]!.events;
    const inMonth = events.filter((event) => vnDay(event.start).startsWith(month));
    const perDay = new Map<string, number>();
    for (const event of inMonth.filter((item) => !item.allDay)) {
      perDay.set(vnDay(event.start), (perDay.get(vnDay(event.start)) ?? 0) + 1);
    }
    assert.ok(Math.max(...perDay.values()) >= 5, `${today} busy day`);
    const bars = inMonth.filter((event) => event.allDay && lastDay(event.end) > vnDay(event.start));
    assert.ok(
      bars.some((one) => bars.some((other) => one !== other && vnDay(one.start) <= lastDay(other.end) && vnDay(other.start) <= lastDay(one.end))),
      `${today} overlapping bars`,
    );
    assert.ok(events.some((event) => !event.allDay && vnDay(event.end) > vnDay(event.start)), `${today} past midnight`);
    assert.ok(events.some((event) => vnDay(event.start).startsWith(month) && !lastDay(event.end).startsWith(month)), `${today} into next month`);
    assert.ok(events.some((event) => vnDay(event.start) === today), `${today} today`);
    const [[series, skipped]] = plan.calendars[0]!.skips as [[string, string]];
    const [move] = plan.calendars[0]!.moves;
    assert.ok(events.some((event) => event.title === series && event.repeat?.kind === "week"), `${today} weekly series`);
    assert.ok(weekday(skipped) === 0 && parseDay(skipped).day >= 8 && parseDay(skipped).day <= 14, `${today} skipped Monday`);
    assert.ok(weekday(move!.day) === 0 && parseDay(move!.day).day >= 19 && parseDay(move!.day).day <= 25, `${today} moved Monday`);
    assert.equal(vnDay(move!.event.start), addDays(move!.day, 1), `${today} moved to Tuesday`);
    const full = events.find((event) => event.repeat?.kind === "lunar-month")!;
    assert.equal(lunarOf(vnDay(full.start)).day, 15, `${today} full moon`);
    assert.deepEqual(plan.months.length, 3);
    for (const calendar of plan.calendars) {
      const used = new Set(calendar.events.map((event) => event.category));
      assert.deepEqual([...used].filter((name) => !calendar.categories.some(([category]) => category === name)), [], `${today} categories`);
      for (const event of calendar.events) {
        const length = Date.parse(event.end) - Date.parse(event.start);
        assert.ok(length > 0 && length <= 366 * 86_400_000 && event.title.length <= 200, `${today} ${event.title}`);
      }
    }
  }
});

test("sample files belong to one event each and the sample banner is another free photo of the repo", () => {
  for (const today of DAYS) {
    const plan = buildPlan(today);
    for (const calendar of plan.calendars) {
      for (const attachment of calendar.attachments) {
        assert.equal(calendar.events.filter((event) => event.title === attachment.title).length, 1, `${today} ${attachment.title}`);
        assert.ok(attachment.files.length > 0 && attachment.files.length <= MAX_ATTACHMENTS);
        for (const file of attachment.files) {
          assert.equal(fileType(file.name), file.type, file.name);
        }
      }
    }
    const banner = plan.calendars[0]!.banner!;
    assert.equal(banner.month, parseDay(today).month);
    assert.notEqual(`banners/${banner.file}`, bannerFile(banner.month));
    assert.equal(BANNERS[Number(banner.file.slice(0, 2)) - 1]!.license, "CC0-1.0");
    assert.ok(existsSync(new URL(`../web/public/banners/${banner.file}`, import.meta.url)));
    assert.equal(plan.calendars[1]!.banner, null);
  }
});

test("the sample has late, today, coming, later, undated, done and repeating tasks, whatever the day the command runs", () => {
  for (const today of DAYS) {
    for (const calendar of buildPlan(today).calendars) {
      const tasks = calendar.tasks;
      const open = tasks.filter((task) => task.done.length === 0);
      const label = `${today} ${calendar.account.username}`;
      assert.ok(open.some((task) => task.due !== null && task.due < today), `${label} late`);
      assert.ok(open.some((task) => task.due !== null && task.due > today && task.due <= addDays(today, 7)), `${label} coming`);
      assert.ok(open.some((task) => task.due === null), `${label} undated`);
      assert.ok(tasks.some((task) => !task.repeat && task.done.length === 1 && task.done[0] === task.due && task.due! < today), `${label} done`);
      assert.ok(tasks.some((task) => task.repeat?.kind === "week" && task.done.length >= 1 && task.done.every((day) => day < today)), `${label} weekly`);
      assert.deepEqual([...new Set(tasks.map((task) => task.category))].filter((name) => !calendar.categories.some(([category]) => category === name)), [], label);
    }
    const thuong = buildPlan(today).calendars[0]!.tasks;
    assert.ok(thuong.some((task) => task.due === today && task.time !== null) && thuong.some((task) => task.due === today && task.time === null), `${today} today`);
    assert.ok(thuong.some((task) => task.due !== null && task.due > addDays(today, 7)), `${today} later`);
  }
});

test("the sample is written for each account, again on a second run, and nobody sees the other's calendar", async () => {
  const plan = buildPlan("2026-12-13");
  const ids = new Map(ACCOUNTS.map((account) => [account.username, `sub-${account.username}`]));
  const sql = renderSql(plan, ids);
  await db.superuser(sql);
  await db.superuser(`INSERT INTO core.files (owner, name, type, size, status, app)
    VALUES ('sub-nthuong', 'Danh sách.csv', 'text/csv', 2048, 'clean', 'calendar'), ('sub-nthuong', 'Ảnh bìa.webp', 'image/webp', 2048, 'clean', 'calendar')`);
  await db.as(caller("nthuong"), "SELECT save_attachments((SELECT min(id) FROM events), ARRAY(SELECT id FROM core.files WHERE type = 'text/csv'))");
  await db.as(caller("nthuong"), "SELECT save_banner(12::smallint, (SELECT id FROM core.files WHERE type = 'image/webp'), 50::smallint)");
  await db.superuser(sql);
  assert.deepEqual(await db.superuser("SELECT name FROM core.files"), []);
  for (const calendar of plan.calendars) {
    const me = caller(calendar.account.username);
    const [counts] = await db.as(
      me,
      `SELECT (SELECT count(*)::int FROM events) AS events, (SELECT count(*)::int FROM places) AS places,
              (SELECT count(*)::int FROM categories) AS categories, (SELECT count(*)::int FROM month_notes) AS notes`,
    );
    assert.deepEqual(counts, {
      events: calendar.events.length + calendar.moves.length,
      places: calendar.places.length,
      categories: calendar.categories.length,
      notes: calendar.notes.length,
    });
  }
  const [busy] = await db.as(caller("nthuong"), "SELECT count(*)::int AS count FROM events WHERE starts_at::date = '2026-12-15' AND NOT all_day");
  assert.equal(busy!.count, 5);
  const [note] = await db.as(caller("pmquang"), "SELECT content FROM month_notes WHERE month = '2026-12-01'");
  assert.match(String(note!.content), /lịch nghỉ lễ, tết/);
  const meetings = await db.as(
    caller("nthuong"),
    "SELECT to_char(starts_at, 'YYYY-MM-DD HH24:MI') AS starts FROM occurrences('2026-12-01', '2027-01-01') WHERE title = 'Họp giao ban tuần'",
  );
  assert.deepEqual(
    meetings.map((row) => row.starts),
    ["2026-12-07 07:30", "2026-12-22 14:00", "2026-12-28 07:30"],
  );
  const [fullMoon] = await db.as(
    caller("nthuong"),
    "SELECT to_char(starts_at, 'YYYY-MM-DD HH24:MI') AS starts FROM occurrences('2026-12-01', '2027-01-01') WHERE title = 'Thắp hương ngày rằm'",
  );
  assert.equal(fullMoon!.starts, "2026-12-23 18:00");
  assert.deepEqual(await db.as(caller("nthuong"), "SELECT morning_at::text, week_start FROM settings"), [{ morning_at: "06:30:00", week_start: 1 }]);
  assert.deepEqual(await db.as(caller("pmquang"), "SELECT morning_at, week_start FROM settings"), [{ morning_at: null, week_start: 7 }]);
  for (const calendar of plan.calendars) {
    const [counts] = await db.as(
      caller(calendar.account.username),
      "SELECT (SELECT count(*)::int FROM tasks) AS tasks, (SELECT count(*)::int FROM task_completions WHERE done_at < now()) AS done",
    );
    assert.deepEqual(counts, { tasks: calendar.tasks.length, done: calendar.tasks.reduce((sum, task) => sum + task.done.length, 0) });
  }
  assert.deepEqual(
    await db.as(caller("nthuong"), "SELECT title, due_date::text AS due FROM tasks WHERE repeat IS NOT NULL ORDER BY title"),
    [
      { title: "Gửi lịch công tác tuần", due: "2026-12-18" },
      { title: "Nộp báo cáo tháng", due: "2026-12-25" },
    ],
  );
  assert.deepEqual(await db.as(caller("pmquang"), "SELECT title FROM tasks WHERE title LIKE 'Gửi lịch%'"), []);
});
