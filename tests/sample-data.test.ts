// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { ACCOUNTS, buildPlan, renderSql } from "../scripts/sample/plan.ts";
import { lastDay, vnDay } from "../web/src/utils/dates.ts";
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

test("the sample is written for each account, again on a second run, and nobody sees the other's calendar", async () => {
  const plan = buildPlan("2026-12-13");
  const ids = new Map(ACCOUNTS.map((account) => [account.username, `sub-${account.username}`]));
  const sql = renderSql(plan, ids);
  await db.superuser(sql);
  await db.superuser(sql);
  for (const calendar of plan.calendars) {
    const me = caller(calendar.account.username);
    const [counts] = await db.as(
      me,
      `SELECT (SELECT count(*)::int FROM events) AS events, (SELECT count(*)::int FROM places) AS places,
              (SELECT count(*)::int FROM categories) AS categories, (SELECT count(*)::int FROM month_notes) AS notes`,
    );
    assert.deepEqual(counts, {
      events: calendar.events.length,
      places: calendar.places.length,
      categories: calendar.categories.length,
      notes: calendar.notes.length,
    });
  }
  const [busy] = await db.as(caller("nthuong"), "SELECT count(*)::int AS count FROM events WHERE starts_at::date = '2026-12-15' AND NOT all_day");
  assert.equal(busy!.count, 5);
  const [note] = await db.as(caller("pmquang"), "SELECT content FROM month_notes WHERE month = '2026-12-01'");
  assert.match(String(note!.content), /lịch nghỉ lễ, tết/);
});
