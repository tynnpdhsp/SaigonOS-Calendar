// SPDX-License-Identifier: Apache-2.0
import { spawnSync } from "node:child_process";
import { randomInt } from "node:crypto";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { shortDate } from "../web/src/utils/dates.ts";
import { addFiles } from "./sample/live.ts";
import { type Account, ACCOUNTS, buildPlan, EMAIL_DOMAIN, type Plan, renderSql } from "./sample/plan.ts";

const REALM = "saigonos";
const BANNERS = new URL("../web/public/banners/", import.meta.url);
const USAGE = `Cách dùng: npm run sample-data -- [--home THƯ_MỤC] [--today YYYY-MM-DD]

Tạo hai tài khoản Keycloak mẫu và lịch của họ trong tháng trước, tháng này và tháng sau.
File đính kèm và ảnh bìa mẫu được tải lên qua lõi bằng tài khoản nthuong.
Lệnh chạy trên máy chủ đang chạy SaigonOS, sau khi đã cài đặt ứng dụng bằng saigonos apply.

  --home   Thư mục làm việc của SaigonOS, mặc định là biến SAIGONOS_HOME hoặc ~/saigonos
  --today  Ngày dùng để xếp lịch, mặc định là ngày hiện tại theo giờ Việt Nam`;

class Failure extends Error {}

function fail(message: string): never {
  throw new Failure(message);
}

interface User {
  id: string;
  email?: string;
}

function readEnv(home: string): Record<string, string> {
  let text: string;
  try {
    text = readFileSync(join(home, ".env"), "utf8");
  } catch {
    fail(`Không đọc được file .env trong thư mục làm việc ${home}. Hãy chạy saigonos init trước, hoặc chỉ đúng thư mục bằng --home.`);
  }
  return Object.fromEntries(
    text
      .split("\n")
      .filter((line) => line.includes("=") && !line.startsWith("#"))
      .map((line) => [line.slice(0, line.indexOf("=")).trim(), line.slice(line.indexOf("=") + 1).trim()]),
  );
}

function psql(home: string, sql: string): string[][] {
  const result = spawnSync(
    "docker",
    ["compose", "exec", "-T", "postgres", "psql", "-X", "-q", "-v", "ON_ERROR_STOP=1", "-At", "-F", "\t", "-U", "postgres", "-d", "saigonos"],
    { cwd: home, input: sql, encoding: "utf8", maxBuffer: 16 * 1024 * 1024 },
  );
  if (result.error) {
    fail(`Không chạy được lệnh docker compose: ${result.error.message}`);
  }
  if (result.status !== 0) {
    fail(`Lệnh psql trong service postgres báo lỗi:\n${result.stderr.trim()}`);
  }
  return result.stdout
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => line.split("\t"));
}

function password(): string {
  const alphabet = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (;;) {
    const groups = Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => alphabet[randomInt(alphabet.length)]).join(""));
    const value = groups.join("-");
    if (/[a-z]/.test(value) && /[A-Z]/.test(value) && /[0-9]/.test(value)) {
      return value;
    }
  }
}

function validDay(day: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && new Date(`${day}T00:00:00Z`).toISOString().startsWith(day);
}

class Keycloak {
  private readonly base: string;
  private readonly secret: string;
  private token = "";
  private expires = 0;

  constructor(port: string, secret: string) {
    this.base = `http://localhost:${port}/auth`;
    this.secret = secret;
  }

  private async login(): Promise<string> {
    if (Date.now() < this.expires) {
      return this.token;
    }
    let response: Response;
    try {
      response = await fetch(`${this.base}/realms/master/protocol/openid-connect/token`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ grant_type: "password", client_id: "admin-cli", username: "admin", password: this.secret }),
      });
    } catch (error) {
      fail(`Không kết nối được tới Keycloak tại ${this.base}: ${(error as Error).message}`);
    }
    if (!response.ok) {
      fail(`Keycloak từ chối tài khoản quản trị admin, mã ${response.status}. Hãy kiểm tra KEYCLOAK_ADMIN_PASSWORD trong file .env.`);
    }
    const body = (await response.json()) as { access_token: string; expires_in: number };
    this.token = body.access_token;
    this.expires = Date.now() + (body.expires_in - 15) * 1000;
    return this.token;
  }

  async call(method: string, path: string, body?: unknown): Promise<Response> {
    const response = await fetch(`${this.base}/admin/realms/${REALM}${path}`, {
      method,
      headers: { Authorization: `Bearer ${await this.login()}`, ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok && response.status !== 404) {
      fail(`Keycloak trả lời ${method} ${path} bằng mã ${response.status}: ${(await response.text()).slice(0, 300)}`);
    }
    return response;
  }
}

function representation(person: Account): Record<string, unknown> {
  return {
    username: person.username,
    enabled: true,
    firstName: person.given,
    lastName: person.family,
    email: `${person.username}@${EMAIL_DOMAIN}`,
    emailVerified: true,
  };
}

function table(rows: string[][]): string {
  const widths = rows[0]!.map((_, column) => Math.max(...rows.map((row) => row[column]!.length)));
  return rows.map((row) => row.map((cell, column) => cell.padEnd(widths[column]!)).join("  ").trimEnd()).join("\n");
}

function summary(plan: Plan, passwords: Map<string, string>): string {
  const [user, admin] = plan.calendars;
  return [
    `Đã tạo dữ liệu mẫu theo ngày ${shortDate(plan.today)}.`,
    `- Tài khoản ${user!.account.username} có ${user!.categories.length} danh mục, ${user!.places.length} địa điểm thường dùng, ${user!.events.length} sự kiện từ tháng ${plan.months[0]} đến tháng ${plan.months[2]}, ${user!.tasks.length} việc cần làm và ghi chú cho ${user!.notes.length} tháng.`,
    `- Tài khoản ${admin!.account.username} là quản trị viên, có ${admin!.events.length} sự kiện, ${admin!.tasks.length} việc cần làm và ghi chú cho tháng ${plan.months[1]}.`,
    "",
    `Các trường hợp có trong lịch tháng ${plan.months[1]} của tài khoản ${user!.account.username}:`,
    ...plan.cases.map((item) => `- ${item}`),
    "",
    "Tài khoản đăng nhập. Mật khẩu chỉ hiện một lần ở đây:",
    table([
      ["Tài khoản", "Mật khẩu", "Họ và tên", "Vai trò", "Role"],
      ...ACCOUNTS.map((person) => [
        person.username,
        passwords.get(person.username)!,
        `${person.family} ${person.given}`,
        person.title,
        person.roles.join(", "),
      ]),
    ]),
  ].join("\n");
}

async function main(): Promise<void> {
  const { values } = parseArgs({ options: { home: { type: "string" }, today: { type: "string" }, help: { type: "boolean", short: "h" } } });
  if (values.help) {
    console.log(USAGE);
    return;
  }
  const home = resolve(values.home ?? process.env.SAIGONOS_HOME ?? join(homedir(), "saigonos"));
  const env = readEnv(home);
  if (values.today !== undefined && !validDay(values.today)) {
    fail(`Ngày ${values.today} không hợp lệ. Hãy ghi theo dạng YYYY-MM-DD, ví dụ 2026-12-13.`);
  }
  const [state] = psql(home, "SELECT (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date, to_regnamespace('calendar') IS NOT NULL;");
  if (state?.[1] !== "t") {
    fail("Chưa cài đặt ứng dụng calendar. Hãy chạy lệnh saigonos apply trong thư mục của ứng dụng trước.");
  }
  const plan = buildPlan(values.today ?? state[0]!);

  const keycloak = new Keycloak(env.SAIGONOS_KEYCLOAK_PORT ?? "", env.KEYCLOAK_ADMIN_PASSWORD ?? "");
  const roles = new Map<string, unknown>();
  for (const name of new Set(ACCOUNTS.flatMap((person) => person.roles))) {
    const response = await keycloak.call("GET", `/roles/${encodeURIComponent(name)}`);
    if (response.status === 404) {
      fail(`Keycloak chưa có realm role ${name}. Hãy chạy lệnh saigonos apply trong thư mục của ứng dụng trước.`);
    }
    roles.set(name, await response.json());
  }
  const existing = new Map<string, User>();
  for (const person of ACCOUNTS) {
    const response = await keycloak.call("GET", `/users?exact=true&username=${encodeURIComponent(person.username)}`);
    const [user] = (await response.json()) as User[];
    if (user) {
      existing.set(person.username, user);
    }
  }
  const foreign = [...existing].filter(([username, user]) => user.email !== `${username}@${EMAIL_DOMAIN}`).map(([username]) => username);
  if (foreign.length > 0) {
    fail(`Keycloak đã có tài khoản ${foreign.join(", ")} không do lệnh này tạo. Lệnh dừng và không thay đổi gì.`);
  }

  const created: string[] = [];
  const ids = new Map<string, string>();
  const passwords = new Map<string, string>();
  try {
    for (const person of ACCOUNTS) {
      const secret = password();
      let id = existing.get(person.username)?.id;
      if (id) {
        await keycloak.call("PUT", `/users/${id}`, representation(person));
        await keycloak.call("PUT", `/users/${id}/reset-password`, { type: "password", value: secret, temporary: false });
      } else {
        const response = await keycloak.call("POST", "/users", {
          ...representation(person),
          credentials: [{ type: "password", value: secret, temporary: false }],
        });
        id = response.headers.get("Location")?.split("/").pop();
        if (!id) {
          fail(`Keycloak không trả về mã của tài khoản ${person.username}.`);
        }
        created.push(id);
      }
      await keycloak.call(
        "POST",
        `/users/${id}/role-mappings/realm`,
        person.roles.map((name) => roles.get(name)),
      );
      ids.set(person.username, id);
      passwords.set(person.username, secret);
    }
    psql(home, `BEGIN;\n${renderSql(plan, ids)}\nCOMMIT;\n`);
  } catch (error) {
    for (const id of created) {
      await keycloak.call("DELETE", `/users/${id}`).catch(() => undefined);
    }
    throw error;
  }
  const [user] = plan.calendars;
  let warning = "";
  try {
    await addFiles(env.SAIGONOS_URL ?? "", user!, passwords.get(user!.account.username)!, BANNERS);
  } catch (error) {
    warning = `\n\nChưa tải được file mẫu lên lõi: ${(error as Error).message}. Lịch đã được tạo. Hãy chạy lại lệnh để thử lại.`;
  }
  console.log(summary(plan, passwords) + warning);
  if (warning) {
    process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Failure ? error.message : error);
  process.exitCode = 1;
});
