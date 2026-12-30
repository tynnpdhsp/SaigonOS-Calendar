// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { COMPLETION_FIELDS, TASK_FIELDS } from "../../web/src/utils/tasks.ts";
import { api, BASE, ENV, login, type Person, read, type Reply, send, TemporaryUsers } from "./support/stack.ts";

const MODEL = "deepseek/deepseek-v4.1-flash-1017";
const SETTINGS = "/agent_settings?select=enabled,model";
const CALL = {
  feature: "assistant",
  model: MODEL,
  provider: "Fireworks",
  prompt_tokens: 900,
  completion_tokens: 120,
  cost: 0.0002,
  duration_ms: 1800,
  tools: ["lich_trong_khoang"],
  status: "ok",
  error: null,
};

const users = new TemporaryUsers();
let user: Person;
let other: Person;
let admin: Person;

before(async () => {
  user = await users.create("tro-ly", ["calendar.nguoi-dung"]);
  other = await users.create("nguoi-khac", ["calendar.nguoi-dung"]);
  admin = await users.create("quan-tri", ["calendar.nguoi-dung", "calendar.quan-tri"]);
});

after(async () => {
  await users.removeAll();
});

async function fresh(person: Person): Promise<string> {
  person.token = await login(person.username, person.password);
  return person.token;
}

async function service(person: Person, method: string, path: string, json?: unknown): Promise<Reply> {
  return read(await send(method, `${BASE}/core/ext/calendar/ai/${path}`, { token: await fresh(person), json }));
}

async function calls(person: Person, id: number): Promise<number> {
  const reply = await api("GET", `/agent_calls?id=eq.${id}&select=id`, await fresh(person));
  assert.equal(reply.status, 200, reply.body);
  return (reply.json() as unknown[]).length;
}

test(
  "without a key the AI service answers 503 and the rest of the app keeps working",
  { skip: ENV.CALENDAR_AI_KEY ? "file .env của máy này có khóa CALENDAR_AI_KEY" : false },
  async () => {
    const key = await service(user, "GET", "key");
    assert.equal(key.status, 503, key.body);
    assert.match(key.body, /CALENDAR_AI_KEY/);
    const chat = await service(user, "POST", "chat/completions", { model: MODEL, messages: [{ role: "user", content: "Xin chào" }] });
    assert.equal(chat.status, 503, chat.body);
    const settings = await api("GET", SETTINGS, user.token);
    assert.equal(settings.status, 200, settings.body);
    assert.equal((await api("POST", "/rpc/prepare_calendar", user.token, {})).status, 204);
    const categories = await api("GET", "/categories?select=name&order=id", user.token);
    assert.equal(categories.status, 200, categories.body);
    assert.equal((categories.json() as unknown[]).length, 4);
  },
);

test("every read of the assistant passes the firewall of SaigonOS", async () => {
  const token = await fresh(user);
  for (const path of [
    "/attachments?event_id=in.(1,2,3)&select=event_id,name&order=event_id,ordinal",
    "/month_notes?select=month,content&month=gte.2026-12-01&month=lte.2027-02-01&order=month",
    "/places?select=id,name,address&order=name",
    `/tasks?select=${TASK_FIELDS}&done_at=is.null&order=due_date.nullslast,due_time.nullslast,id`,
    `/task_completions?select=${COMPLETION_FIELDS}&due_date=gte.2026-12-14&due_date=lte.2026-12-20&order=id`,
    `/task_completions?select=${COMPLETION_FIELDS}&done_at=gte.2026-11-15T03:00:00.000Z&order=done_at.desc,id.desc`,
    `/rpc/search_tasks?${new URLSearchParams({ q: "nop bao cao", select: TASK_FIELDS, limit: "50" })}`,
  ]) {
    const reply = await api("GET", path, token);
    assert.equal(reply.status, 200, `${path}: ${reply.body}`);
  }
});

test("only an admin turns the assistant off or changes its model, and no free model is accepted", async () => {
  const [saved] = (await api("GET", SETTINGS, await fresh(admin))).json() as { enabled: boolean; model: string }[];
  try {
    const refused = await api("POST", "/rpc/set_agent", await fresh(user), { enabled: false, model: MODEL });
    assert.equal(refused.status, 403, refused.body);
    const off = await api("POST", "/rpc/set_agent", await fresh(admin), { enabled: false, model: MODEL });
    assert.equal(off.status, 200, off.body);
    assert.deepEqual((await api("GET", SETTINGS, await fresh(user))).json(), [{ enabled: false, model: MODEL }]);
    const free = await api("POST", "/rpc/set_agent", await fresh(admin), { enabled: true, model: "meta-llama/llama-3.3-70b-instruct:free" });
    assert.equal(free.status, 400, free.body);
    assert.match(free.body, /miễn phí/);
  } finally {
    const restored = await api("POST", "/rpc/set_agent", await fresh(admin), saved!);
    assert.equal(restored.status, 200, restored.body);
  }
});

test("each model call is logged for its caller, an admin sees every call and nobody edits or forges the log", async () => {
  const recorded = await api("POST", "/rpc/record_agent_call", await fresh(user), CALL);
  assert.equal(recorded.status, 200, recorded.body);
  const id = Number(recorded.json());
  assert.equal(await calls(user, id), 1);
  assert.equal(await calls(other, id), 0);
  assert.equal(await calls(admin, id), 1);
  const changed = await api("PATCH", `/agent_calls?id=eq.${id}`, await fresh(admin), { cost: 0 });
  assert.equal(changed.status, 403, changed.body);
  const removed = await api("DELETE", `/agent_calls?id=eq.${id}`, await fresh(user));
  assert.equal(removed.status, 403, removed.body);
  const forged = await api("POST", "/agent_calls", await fresh(other), { ...CALL, caller: user.id, username: user.username });
  assert.equal(forged.status, 403, forged.body);
  const month = new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);
  const usage = async (person: Person) =>
    ((await api("GET", `/rpc/agent_usage?month=${month}&feature=eq.assistant`, await fresh(person))).json() as { calls: number }[])[0]?.calls ?? 0;
  assert.equal(await usage(user), 1);
  assert.equal(await usage(other), 0);
  assert.ok((await usage(admin)) >= 1);
});

test("a question asked with thinking on is logged and counted as its own feature", async () => {
  const recorded = await api("POST", "/rpc/record_agent_call", await fresh(user), { ...CALL, feature: "thinking" });
  assert.equal(recorded.status, 200, recorded.body);
  const month = new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);
  const usage = (await api("GET", `/rpc/agent_usage?month=${month}&feature=eq.thinking`, await fresh(user))).json() as { calls: number }[];
  assert.equal(usage[0]?.calls, 1);
});
