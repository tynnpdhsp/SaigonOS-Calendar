// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export const HOME = process.env.SAIGONOS_HOME ?? join(homedir(), "saigonos");
export const ENV = Object.fromEntries(
  readFileSync(join(HOME, ".env"), "utf8")
    .split("\n")
    .filter((line) => line.includes("=") && !line.startsWith("#"))
    .map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1)]),
) as Record<string, string>;
export const BASE = ENV.SAIGONOS_URL!;
export const REALM = "saigonos";
export const APP = "calendar";
export const API = `${BASE}/apps/${APP}/api`;
const ENDPOINT = `${BASE}/auth/realms/${REALM}/protocol/openid-connect`;
const REDIRECT = `${BASE}/apps/${APP}/`;

export interface Reply {
  status: number;
  body: string;
  json: () => unknown;
}

export interface Options {
  token?: string;
  json?: unknown;
  form?: Record<string, string>;
  cookie?: string;
  headers?: Record<string, string>;
}

export async function send(method: string, url: string, options: Options = {}): Promise<Response> {
  const headers: Record<string, string> = { ...options.headers };
  let body: string | undefined;
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  if (options.cookie) {
    headers.Cookie = options.cookie;
  }
  if (options.json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.json);
  }
  if (options.form) {
    headers["Content-Type"] = "application/x-www-form-urlencoded";
    body = new URLSearchParams(options.form).toString();
  }
  return fetch(url, { method, headers, body, redirect: "manual" });
}

export async function read(response: Response): Promise<Reply> {
  const body = await response.text();
  return { status: response.status, body, json: () => JSON.parse(body) };
}

export async function api(method: string, path: string, token: string | undefined, json?: unknown): Promise<Reply> {
  return read(await send(method, `${API}${path}`, { token, json, headers: { Prefer: "return=representation" } }));
}

function cookiesOf(response: Response): string {
  return response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";", 1)[0])
    .join("; ");
}

export async function login(name: string, password: string): Promise<string> {
  const verifier = randomBytes(32).toString("base64url");
  const query = new URLSearchParams({
    client_id: APP,
    redirect_uri: REDIRECT,
    response_type: "code",
    scope: "openid",
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
  });
  const page = await send("GET", `${ENDPOINT}/auth?${query}`);
  const html = await page.text();
  assert.equal(page.status, 200, html.slice(0, 300));
  const action = /action="([^"]+)"/.exec(html)![1]!.replaceAll("&amp;", "&");
  const sent = await send("POST", action, { form: { username: name, password }, cookie: cookiesOf(page) });
  assert.equal(sent.status, 302, (await sent.text()).slice(0, 300));
  const code = new URL(sent.headers.get("Location")!).searchParams.get("code")!;
  const exchanged = await read(
    await send("POST", `${ENDPOINT}/token`, {
      form: { grant_type: "authorization_code", client_id: APP, redirect_uri: REDIRECT, code, code_verifier: verifier },
    }),
  );
  assert.equal(exchanged.status, 200, exchanged.body);
  return (exchanged.json() as { access_token: string }).access_token;
}

export class KeycloakAdmin {
  private token = "";
  private expires = 0;

  private async login(): Promise<string> {
    if (Date.now() < this.expires) {
      return this.token;
    }
    const reply = await read(
      await send("POST", `http://localhost:${ENV.SAIGONOS_KEYCLOAK_PORT}/auth/realms/master/protocol/openid-connect/token`, {
        form: { grant_type: "password", client_id: "admin-cli", username: "admin", password: ENV.KEYCLOAK_ADMIN_PASSWORD! },
      }),
    );
    assert.equal(reply.status, 200, reply.body);
    const body = reply.json() as { access_token: string; expires_in: number };
    this.token = body.access_token;
    this.expires = Date.now() + (body.expires_in - 15) * 1000;
    return this.token;
  }

  async call(method: string, path: string, json?: unknown): Promise<Response> {
    return send(method, `http://localhost:${ENV.SAIGONOS_KEYCLOAK_PORT}/auth/admin/realms/${REALM}${path}`, {
      token: await this.login(),
      json,
    });
  }
}

export interface Person {
  id: string;
  username: string;
  password: string;
  token: string;
}

export class TemporaryUsers {
  private readonly keycloak = new KeycloakAdmin();
  private readonly ids: string[] = [];

  async create(label: string, roles: string[]): Promise<Person> {
    const username = `lich-thu-${label}-${randomBytes(4).toString("hex")}`;
    const password = `Lich-${randomBytes(12).toString("base64url")}-7a`;
    const created = await this.keycloak.call("POST", "/users", {
      username,
      enabled: true,
      firstName: label,
      lastName: "Thử",
      email: `${username}@example.com`,
      emailVerified: true,
      credentials: [{ type: "password", value: password, temporary: false }],
    });
    assert.equal(created.status, 201, await created.text());
    const id = created.headers.get("Location")!.split("/").pop()!;
    this.ids.push(id);
    const found = [];
    for (const role of roles) {
      const reply = await this.keycloak.call("GET", `/roles/${encodeURIComponent(role)}`);
      assert.equal(reply.status, 200, `Keycloak chưa có realm role ${role}`);
      found.push(await reply.json());
    }
    if (found.length > 0) {
      const mapped = await this.keycloak.call("POST", `/users/${id}/role-mappings/realm`, found);
      assert.equal(mapped.status, 204, await mapped.text());
    }
    return { id, username, password, token: await login(username, password) };
  }

  async removeAll(): Promise<void> {
    for (const id of this.ids.splice(0)) {
      await this.keycloak.call("DELETE", `/users/${id}`);
    }
  }
}
