// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

interface Rule {
  methods?: string[];
  paths?: string[];
  roles: string[];
}

interface Manifest {
  name: string;
  version: string;
  processes?: string;
  search?: { table: string; columns: string[] }[];
  services?: { name: string; url: string; key: string; header: string; prefix?: string; calls: { method: string; path: string }[]; limit?: number }[];
  roles: { name: string; description: string }[];
  access: Rule[];
}

function readJson<T>(file: string): T {
  return JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), "utf8")) as T;
}

const manifest = readJson<Manifest>("saigonos-app.json");
const pkg = readJson<{ version: string }>("package.json");
const ROLES = ["calendar.nguoi-dung", "calendar.quan-tri"];

test("manifest names the app calendar with the package version", () => {
  assert.equal(manifest.name, "calendar");
  assert.equal(manifest.version, pkg.version);
});

test("manifest declares the user role and the admin role", () => {
  assert.deepEqual(
    manifest.roles.map((role) => role.name),
    ROLES,
  );
});

test("only the admin role writes the days off through the api", () => {
  const writes = manifest.access.find((rule) => rule.paths?.includes("/days_off"));
  assert.deepEqual(writes, { methods: ["POST", "PATCH", "PUT", "DELETE"], paths: ["/days_off"], roles: ["calendar.quan-tri"] });
});

test("only the admin role turns the assistant on or off and chooses its model through the api", () => {
  const rule = manifest.access.find((item) => item.paths?.includes("/rpc/set_agent"));
  assert.deepEqual(rule, { methods: ["POST"], paths: ["/rpc/set_agent"], roles: ["calendar.quan-tri"] });
});

test("the AI service goes to OpenRouter with a key of the app, only for model calls and the key status", () => {
  assert.deepEqual(manifest.services, [
    {
      name: "ai",
      url: "https://openrouter.ai/api/v1",
      key: "CALENDAR_AI_KEY",
      header: "Authorization",
      prefix: "Bearer ",
      calls: [
        { method: "POST", path: "/chat/completions" },
        { method: "GET", path: "/key" },
      ],
      limit: 30,
    },
  ]);
});

test("the core searches the events by title, place and note, and the tasks by title and note", () => {
  assert.deepEqual(manifest.search, [
    { table: "events", columns: ["title", "place", "note"] },
    { table: "tasks", columns: ["title", "note"] },
  ]);
});

test("every api call needs one of the roles of the app", () => {
  const gate = manifest.access.find((rule) => !rule.methods && !rule.paths);
  assert.deepEqual(gate?.roles, ROLES);
  for (const rule of manifest.access) {
    assert.ok(rule.roles.every((role) => ROLES.includes(role)), JSON.stringify(rule));
  }
});

test("the reminder process runs at the start of every minute and calls the reminder step of the app", () => {
  assert.equal(manifest.processes, "processes");
  const file = new URL("../processes/reminders.bpmn", import.meta.url);
  assert.ok(existsSync(file));
  const bpmn = readFileSync(file, "utf8");
  assert.match(bpmn, /<bpmn:timeCycle>0 \* \* \* \* \?<\/bpmn:timeCycle>/);
  assert.match(bpmn, /<operaton:property name="function" value="calendar\.send_reminders" \/>/);
  assert.match(bpmn, /operaton:historyTimeToLive="P1D"/);
});
