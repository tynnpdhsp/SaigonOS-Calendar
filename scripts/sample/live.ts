// SPDX-License-Identifier: Apache-2.0
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import type { Calendar } from "./plan.ts";

const REALM = "saigonos";
const APP = "calendar";
const FRESH = 45_000;
const LONGEST_SCAN = 90_000;
const FORM = { "Content-Type": "application/x-www-form-urlencoded" };

function cookiesOf(response: Response): string {
  return response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";", 1)[0])
    .join("; ");
}

class Session {
  private readonly base: string;
  private readonly username: string;
  private readonly password: string;
  private token = "";
  private signedAt = 0;

  constructor(base: string, username: string, password: string) {
    this.base = base;
    this.username = username;
    this.password = password;
  }

  private async signIn(): Promise<string> {
    const endpoint = `${this.base}/auth/realms/${REALM}/protocol/openid-connect`;
    const redirect = `${this.base}/apps/${APP}/`;
    const verifier = randomBytes(32).toString("base64url");
    const query = new URLSearchParams({
      client_id: APP,
      redirect_uri: redirect,
      response_type: "code",
      scope: "openid",
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
      code_challenge_method: "S256",
    });
    const page = await fetch(`${endpoint}/auth?${query}`, { redirect: "manual" });
    const action = /action="([^"]+)"/.exec(await page.text())?.[1]?.replaceAll("&amp;", "&");
    if (page.status !== 200 || !action) {
      throw new Error(`không mở được trang đăng nhập tại ${endpoint}`);
    }
    const sent = await fetch(action, {
      method: "POST",
      redirect: "manual",
      headers: { ...FORM, Cookie: cookiesOf(page) },
      body: new URLSearchParams({ username: this.username, password: this.password }),
    });
    const location = sent.headers.get("Location");
    const code = sent.status === 302 && location ? new URL(location).searchParams.get("code") : null;
    if (!code) {
      throw new Error(`Keycloak không cho tài khoản ${this.username} đăng nhập, mã ${sent.status}`);
    }
    const exchanged = await fetch(`${endpoint}/token`, {
      method: "POST",
      headers: FORM,
      body: new URLSearchParams({ grant_type: "authorization_code", client_id: APP, redirect_uri: redirect, code, code_verifier: verifier }),
    });
    if (!exchanged.ok) {
      throw new Error(`Keycloak không cấp access token cho tài khoản ${this.username}, mã ${exchanged.status}`);
    }
    return ((await exchanged.json()) as { access_token: string }).access_token;
  }

  private async bearer(): Promise<string> {
    if (Date.now() - this.signedAt > FRESH) {
      this.token = await this.signIn();
      this.signedAt = Date.now();
    }
    return this.token;
  }

  async call<T>(method: string, path: string, json?: unknown, content?: Uint8Array<ArrayBuffer>): Promise<T> {
    const headers: Record<string, string> = { Authorization: `Bearer ${await this.bearer()}` };
    let body: string | Uint8Array<ArrayBuffer> | undefined;
    if (content) {
      headers["Content-Type"] = "application/octet-stream";
      body = content;
    } else if (json !== undefined) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(json);
    }
    const url = path.startsWith("http") ? path : `${this.base}${path}`;
    const response = await fetch(url, { method, headers, body });
    const text = await response.text();
    if (!response.ok) {
      throw new Error(`${method} ${new URL(url).pathname} trả về mã ${response.status}: ${text.slice(0, 200)}`);
    }
    return (text ? JSON.parse(text) : undefined) as T;
  }

  async upload(name: string, type: string, content: Uint8Array<ArrayBuffer>): Promise<string> {
    const declared = await this.call<{ id: string; upload_url: string }>("POST", "/core/files", { name, type, size: content.length });
    await this.call("PUT", declared.upload_url, undefined, content);
    const started = Date.now();
    for (;;) {
      const { status } = await this.call<{ status: string }>("GET", `/core/files/${declared.id}`);
      if (status === "clean") {
        return declared.id;
      }
      if (status === "infected") {
        throw new Error(`ClamAV coi file ${name} là mã độc`);
      }
      if (Date.now() - started > LONGEST_SCAN) {
        throw new Error(`ClamAV chưa quét xong file ${name} sau 90 giây`);
      }
      await sleep(1000);
    }
  }
}

export async function addFiles(base: string, calendar: Calendar, password: string, banners: URL): Promise<number> {
  const session = new Session(base, calendar.account.username, password);
  let count = 0;
  for (const attachment of calendar.attachments) {
    const query = new URLSearchParams({ select: "id", title: `eq.${attachment.title}`, series_id: "is.null" });
    const [event] = await session.call<{ id: number }[]>("GET", `/apps/${APP}/api/events?${query}`);
    if (!event) {
      throw new Error(`không tìm thấy sự kiện ${attachment.title}`);
    }
    const files: string[] = [];
    for (const file of attachment.files) {
      files.push(await session.upload(file.name, file.type, new TextEncoder().encode(file.content)));
      count += 1;
    }
    await session.call("POST", `/apps/${APP}/api/rpc/save_attachments`, { event_id: event.id, files });
  }
  const banner = calendar.banner;
  if (banner) {
    const content = new Uint8Array(readFileSync(new URL(banner.file, banners)));
    const id = await session.upload(`anh-bia-thang-${banner.month}.webp`, "image/webp", content);
    await session.call("POST", `/apps/${APP}/api/rpc/save_banner`, { month: banner.month, file_id: id, focus: banner.focus });
  }
  return count;
}
