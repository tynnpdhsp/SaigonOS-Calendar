// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { type Caller, TestDatabase } from "./support/database.ts";

const MODEL = "deepseek/deepseek-v4.1-flash-1017";
const AN: Caller = { sub: "user-an", roles: ["calendar.nguoi-dung"], username: "nthuong" };
const BINH: Caller = { sub: "user-binh", roles: ["calendar.nguoi-dung"] };
const ADMIN: Caller = { sub: "user-admin", roles: ["calendar.nguoi-dung", "calendar.quan-tri"], username: "pmquang" };
const CALL = "SELECT record_agent_call($1, $2, 'Fireworks', 900, 120, 0.0002, 1800, '{lich_trong_khoang}', $3, $4) AS id";

let db: TestDatabase;

before(async () => {
  db = await TestDatabase.create();
});

after(async () => {
  await db.drop();
});

async function record(caller: Caller, feature = "assistant", status = "ok", error: string | null = null): Promise<string> {
  const [row] = await db.as(caller, CALL, [feature, MODEL, status, error]);
  return String(row!.id);
}

async function seen(caller: Caller | null): Promise<string[]> {
  return (await db.as(caller, "SELECT id FROM agent_calls ORDER BY id")).map((row) => String(row.id));
}

test("the assistant starts on with the tested model, everyone reads the settings and only an admin changes them", async () => {
  assert.deepEqual(await db.as(AN, "SELECT enabled, model, updated_at FROM agent_settings"), [{ enabled: true, model: MODEL, updated_at: null }]);
  await assert.rejects(db.as(AN, "SELECT set_agent(false, NULL)"), /Chỉ quản trị viên bật, tắt trợ lý AI/);
  await assert.rejects(db.as(AN, "UPDATE agent_settings SET enabled = false"), /permission denied/);
  await db.as(ADMIN, "SELECT set_agent(false, NULL)");
  const [row] = await db.as(BINH, "SELECT enabled, model, updated_at IS NOT NULL AS changed FROM agent_settings");
  assert.deepEqual(row, { enabled: false, model: MODEL, changed: true });
  const [audit] = await db.superuser(
    "SELECT actor, old_row ->> 'enabled' AS before, new_row ->> 'enabled' AS after FROM core.audit_log WHERE table_name = 'agent_settings'",
  );
  assert.deepEqual(audit, { actor: "user-admin", before: "true", after: "false" });
  await db.as(ADMIN, "SELECT set_agent(true, NULL)");
});

test("an admin cannot choose a free model or a malformed model name", async () => {
  await assert.rejects(db.as(ADMIN, "SELECT set_agent(true, 'meta-llama/llama-3.3-70b-instruct:free')"), /miễn phí có đuôi :free/);
  await assert.rejects(db.as(ADMIN, "SELECT set_agent(true, '~deepseek/deepseek-flash-latest')"), /nhà phát triển\/tên model/);
  await assert.rejects(db.as(ADMIN, "SELECT set_agent(true, 'openai gpt')"), /nhà phát triển\/tên model/);
  await db.as(ADMIN, "SELECT set_agent(true, '  openai/gpt-oss-120b ')");
  assert.deepEqual(await db.as(AN, "SELECT enabled, model FROM agent_settings"), [{ enabled: true, model: "openai/gpt-oss-120b" }]);
  await db.as(ADMIN, "SELECT set_agent(NULL, $1)", [MODEL]);
  assert.deepEqual(await db.as(AN, "SELECT enabled, model FROM agent_settings"), [{ enabled: true, model: MODEL }]);
});

test("each model call is logged with the caller's account, callers see their own calls and an admin sees every call", async () => {
  const mine = await record(AN);
  const theirs = await record(BINH, "sentence", "error", "Dịch vụ AI báo lỗi: Provider returned error");
  const [row] = await db.as(AN, "SELECT caller, username, feature, tools, status, error FROM agent_calls WHERE id = $1", [mine]);
  assert.deepEqual(row, { caller: "user-an", username: "nthuong", feature: "assistant", tools: ["lich_trong_khoang"], status: "ok", error: null });
  const [unnamed] = await db.as(BINH, "SELECT username FROM agent_calls WHERE id = $1", [theirs]);
  assert.deepEqual(unnamed, { username: "user-binh" });
  assert.deepEqual(await seen(AN), [mine]);
  assert.deepEqual(await seen(BINH), [theirs]);
  assert.deepEqual((await seen(ADMIN)).filter((id) => id === mine || id === theirs), [mine, theirs]);
  assert.deepEqual(await seen(null), []);
});

test("nobody edits, removes or forges a logged call, not even the owner of the tables", async () => {
  const id = await record(AN);
  await assert.rejects(db.as(AN, "UPDATE agent_calls SET cost = 0 WHERE id = $1", [id]), /permission denied/);
  await assert.rejects(db.as(ADMIN, "DELETE FROM agent_calls WHERE id = $1", [id]), /permission denied/);
  await assert.rejects(
    db.as(BINH, "INSERT INTO agent_calls (caller, username, feature, model, duration_ms, status) VALUES ('user-an', 'nthuong', 'assistant', $1, 1, 'ok')", [
      MODEL,
    ]),
    /permission denied/,
  );
  await assert.rejects(db.owner("UPDATE agent_calls SET cost = 0 WHERE id = $1", [id]), /chỉ cho phép thêm dòng/);
  await assert.rejects(db.owner("DELETE FROM agent_calls WHERE id = $1", [id]), /chỉ cho phép thêm dòng/);
  await assert.rejects(db.as(null, CALL, ["assistant", MODEL, "ok", null]), /Chỉ người đã đăng nhập/);
});

test("a logged call keeps the features, statuses and lengths the screens can show", async () => {
  await assert.rejects(record(AN, "catalog"), /agent_call_feature/);
  assert.ok(await record(AN, "thinking"));
  await assert.rejects(record(AN, "assistant", "error", null), /agent_call_error_status/);
  await assert.rejects(record(AN, "assistant", "ok", "Lỗi"), /agent_call_error_status/);
  const id = await record(AN, "invitation", "error", "x".repeat(800));
  const [row] = await db.as(AN, "SELECT length(error) AS length FROM agent_calls WHERE id = $1", [id]);
  assert.deepEqual(row, { length: 500 });
});

test("the month usage counts calls, errors, tokens and cost per feature by Vietnamese time, within what the caller may see", async () => {
  const insert = `INSERT INTO agent_calls (called_at, caller, username, feature, model, prompt_tokens, completion_tokens, cost, duration_ms, status, error)
    VALUES ($1, $2, $2, $3, '${MODEL}', $4, 50, $5, 900, $6, $7)`;
  const rows: [string, string, string, number, number, string, string | null][] = [
    ["2027-01-31T23:30:00+07:00", "user-an", "sentence", 700, 0.0001, "ok", null],
    ["2027-02-01T00:10:00+07:00", "user-an", "sentence", 800, 0.0002, "ok", null],
    ["2027-02-14T09:00:00+07:00", "user-an", "invitation", 2000, 0.0015, "error", "Dịch vụ AI trả lời quá lâu"],
    ["2027-02-20T10:00:00+07:00", "user-binh", "thinking", 1500, 0.0012, "ok", null],
    ["2027-02-28T23:59:00+07:00", "user-binh", "assistant", 1200, 0.0004, "ok", null],
    ["2027-03-01T00:00:00+07:00", "user-binh", "assistant", 1300, 0.0005, "ok", null],
  ];
  for (const values of rows) {
    await db.superuser(insert, values);
  }
  const usage = async (caller: Caller) =>
    (await db.as(caller, "SELECT feature, calls, errors, prompt_tokens, completion_tokens, cost FROM agent_usage('2027-02-20')")).map((row) =>
      Object.values(row).map(String).join(" "),
    );
  assert.deepEqual(await usage(AN), ["invitation 1 1 2000 50 0.001500", "sentence 1 0 800 50 0.000200"]);
  assert.deepEqual(await usage(ADMIN), [
    "assistant 1 0 1200 50 0.000400",
    "invitation 1 1 2000 50 0.001500",
    "sentence 1 0 800 50 0.000200",
    "thinking 1 0 1500 50 0.001200",
  ]);
});
