// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { TestDatabase } from "./support/database.ts";

const PERSONAL_TABLES = [
  "attachments",
  "banners",
  "categories",
  "events",
  "month_notes",
  "places",
  "settings",
  "skipped_days",
  "task_completions",
  "tasks",
];
const REFERENCE_TABLES = ["holidays", "lunar_months", "solar_terms"];
const STATE_TABLES = ["reminder_runs"];

let db: TestDatabase;

before(async () => {
  db = await TestDatabase.create();
});

after(async () => {
  await db.drop();
});

test("every table has row-level security", async () => {
  const rows = await db.superuser(
    `SELECT c.relname AS name FROM pg_class AS c JOIN pg_namespace AS n ON n.oid = c.relnamespace
     WHERE n.nspname = 'calendar' AND c.relkind = 'r' AND NOT c.relrowsecurity`,
  );
  assert.deepEqual(rows, []);
});

test("personal, reference and state tables stay out of the audit log and every other table writes to it", async () => {
  const rows = await db.superuser(
    `SELECT c.relname AS name, EXISTS (SELECT FROM pg_trigger AS t WHERE t.tgrelid = c.oid AND t.tgname = 'audit') AS audited
     FROM pg_class AS c JOIN pg_namespace AS n ON n.oid = c.relnamespace
     WHERE n.nspname = 'calendar' AND c.relkind = 'r' ORDER BY c.relname`,
  );
  for (const row of rows) {
    const quiet = [...PERSONAL_TABLES, ...REFERENCE_TABLES, ...STATE_TABLES].includes(String(row.name));
    assert.equal(row.audited, !quiet, String(row.name));
  }
});

test("the api role only reads the reference tables", async () => {
  const rows = await db.superuser(
    `SELECT table_name, privilege_type FROM information_schema.role_table_grants
     WHERE grantee = 'calendar_user' AND table_schema = 'calendar' AND table_name = ANY ($1) ORDER BY table_name`,
    [REFERENCE_TABLES],
  );
  assert.deepEqual(
    rows.map((row) => `${row.table_name} ${row.privilege_type}`),
    REFERENCE_TABLES.map((table) => `${table} SELECT`),
  );
});

test("the api role has no privilege on the state tables", async () => {
  const rows = await db.superuser(
    `SELECT table_name, privilege_type FROM information_schema.role_table_grants
     WHERE grantee = 'calendar_user' AND table_schema = 'calendar' AND table_name = ANY ($1)`,
    [STATE_TABLES],
  );
  assert.deepEqual(rows, []);
});

test("the workflow role runs only the reminder step", async () => {
  const rows = await db.superuser(
    `SELECT p.oid::regprocedure::text AS name FROM pg_proc AS p JOIN pg_namespace AS n ON n.oid = p.pronamespace
     WHERE n.nspname = 'calendar' AND has_function_privilege('workflow', p.oid, 'EXECUTE')`,
  );
  assert.deepEqual(rows, [{ name: "send_reminders(jsonb)" }]);
});

test("the api role cannot truncate, reference or add triggers to any table", async () => {
  const rows = await db.superuser(
    `SELECT table_name, privilege_type FROM information_schema.role_table_grants
     WHERE grantee = 'calendar_user' AND table_schema = 'calendar' AND privilege_type IN ('TRUNCATE', 'REFERENCES', 'TRIGGER')`,
  );
  assert.deepEqual(rows, []);
});

test("every function of the app keeps an empty search path", async () => {
  const rows = await db.superuser(
    `SELECT p.proname AS name FROM pg_proc AS p JOIN pg_namespace AS n ON n.oid = p.pronamespace
     WHERE n.nspname = 'calendar' AND NOT coalesce(p.proconfig @> ARRAY['search_path=""'], false)`,
  );
  assert.deepEqual(rows, []);
});

test("the api role can call only the functions that the api needs", async () => {
  const rows = await db.superuser(
    `SELECT p.proname AS name FROM pg_proc AS p JOIN pg_namespace AS n ON n.oid = p.pronamespace
     WHERE n.nspname = 'calendar' AND has_function_privilege('calendar_user', p.oid, 'EXECUTE')
     ORDER BY p.proname`,
  );
  assert.deepEqual(
    rows.map((row) => row.name),
    [
      "agent_usage",
      "complete_task",
      "discard_files",
      "holidays_between",
      "import_events",
      "lunar_date",
      "occurrences",
      "prepare_calendar",
      "record_agent_call",
      "reopen_task",
      "repeat_days",
      "save_attachments",
      "save_banner",
      "save_month_note",
      "save_settings",
      "set_agent",
      "solar_date",
    ],
  );
});

test("calls without a token see no row and change nothing", async () => {
  await db.as({ sub: "user-an", roles: ["calendar.nguoi-dung"] }, "SELECT prepare_calendar()");
  for (const table of PERSONAL_TABLES) {
    assert.deepEqual(await db.as(null, `SELECT * FROM ${table}`), [], table);
  }
  const refused = /row-level security policy|null value in column "owner"/;
  await assert.rejects(db.as(null, "INSERT INTO categories (name, color) VALUES ('Không chủ', '#047857')"), refused);
  await assert.rejects(db.as(null, "SELECT save_month_note('2026-12-01', 'Không chủ')"), refused);
  const [work] = await db.as({ sub: "user-an", roles: ["calendar.nguoi-dung"] }, "SELECT id FROM categories ORDER BY id LIMIT 1");
  await assert.rejects(db.as(null, "INSERT INTO tasks (category_id, title) VALUES ($1, 'Không chủ')", [work!.id]), refused);
  const [task] = await db.as({ sub: "user-an", roles: ["calendar.nguoi-dung"] }, "INSERT INTO tasks (category_id, title) VALUES ($1, 'Việc của An') RETURNING id", [
    work!.id,
  ]);
  await assert.rejects(db.as(null, "SELECT * FROM complete_task($1, NULL)", [task!.id]), /Không tìm thấy việc/);
});
