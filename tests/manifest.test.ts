// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

interface Rule {
  methods?: string[];
  paths?: string[];
  roles: string[];
}

interface Manifest {
  name: string;
  version: string;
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

test("every api call needs one of the roles of the app", () => {
  const gate = manifest.access.find((rule) => !rule.methods && !rule.paths);
  assert.deepEqual(gate?.roles, ROLES);
  for (const rule of manifest.access) {
    assert.ok(rule.roles.every((role) => ROLES.includes(role)), JSON.stringify(rule));
  }
});
