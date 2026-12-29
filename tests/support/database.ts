// SPDX-License-Identifier: Apache-2.0
import { randomBytes } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import pg from "pg";

const SERVER_URL = process.env.CALENDAR_TEST_DATABASE_URL ?? "postgres://postgres:postgres@127.0.0.1:55432/postgres";
const ROOT = new URL("../../", import.meta.url);
const ROLES = readFileSync(new URL("tests/support/roles.sql", ROOT), "utf8");
const CORE = readFileSync(new URL("tests/support/core.sql", ROOT), "utf8");
const ROLES_LOCK = 7254;

const SECURE_APP = `
DO $$
DECLARE
    routine record;
BEGIN
    FOR routine IN
        SELECT p.oid::regprocedure AS name,
            pg_catalog.has_function_privilege('calendar_user', p.oid, 'EXECUTE') AS callable
        FROM pg_catalog.pg_proc AS p
        JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
        WHERE n.nspname = 'calendar' AND p.prokind IN ('f', 'p') AND NOT p.prosecdef
    LOOP
        EXECUTE format('ALTER ROUTINE %s SECURITY DEFINER', routine.name);
        EXECUTE format('ALTER ROUTINE %s OWNER TO calendar_user', routine.name);
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM calendar_user', routine.name);
        EXECUTE format('GRANT EXECUTE ON ROUTINE %s TO calendar', routine.name);
        IF routine.callable THEN
            EXECUTE format('GRANT EXECUTE ON ROUTINE %s TO calendar_user', routine.name);
        END IF;
    END LOOP;
END
$$`;

export interface Caller {
  sub: string;
  roles: string[];
  email?: string;
  verified?: boolean;
  username?: string;
}

export type Row = Record<string, unknown>;

export function sqlFiles(): URL[] {
  const folder = new URL("database/", ROOT);
  if (!existsSync(folder)) {
    return [];
  }
  return readdirSync(folder)
    .filter((name) => name.endsWith(".sql"))
    .sort()
    .map((name) => new URL(name, folder));
}

export class TestDatabase {
  readonly name: string;
  readonly url: string;
  readonly client: pg.Client;

  private constructor(name: string, url: string, client: pg.Client) {
    this.name = name;
    this.url = url;
    this.client = client;
  }

  static async create(last?: string): Promise<TestDatabase> {
    const name = `calendar_test_${randomBytes(6).toString("hex")}`;
    const server = new pg.Client({ connectionString: SERVER_URL });
    await server.connect();
    try {
      await server.query("SELECT pg_advisory_lock($1)", [ROLES_LOCK]);
      try {
        await server.query(ROLES);
      } finally {
        await server.query("SELECT pg_advisory_unlock($1)", [ROLES_LOCK]);
      }
      await server.query(`CREATE DATABASE ${name}`);
      await server.query(`ALTER DATABASE ${name} SET timezone TO 'Asia/Ho_Chi_Minh'`);
    } finally {
      await server.end();
    }
    const url = new URL(SERVER_URL);
    url.pathname = `/${name}`;
    const client = new pg.Client({ connectionString: url.toString() });
    await client.connect();
    const database = new TestDatabase(name, url.toString(), client);
    await client.query(CORE);
    for (const file of sqlFiles()) {
      if (last !== undefined && file.pathname.split("/").pop()! > last) {
        break;
      }
      await database.apply(file);
    }
    return database;
  }

  async apply(file: URL): Promise<void> {
    await this.client.query("BEGIN");
    try {
      await this.client.query("SET LOCAL ROLE calendar");
      await this.client.query("SET LOCAL search_path = calendar");
      await this.client.query(readFileSync(file, "utf8"));
      await this.client.query("RESET ROLE");
      await this.client.query(SECURE_APP);
      await this.client.query("COMMIT");
    } catch (error) {
      await this.client.query("ROLLBACK");
      throw new Error(`${file.pathname.split("/").pop()}: ${(error as Error).message}`, { cause: error });
    }
  }

  async as(caller: Caller | null, text: string, values: unknown[] = []): Promise<Row[]> {
    const mail = caller?.email === undefined ? {} : { email: caller.email, email_verified: caller.verified ?? true };
    const name = caller?.username === undefined ? {} : { preferred_username: caller.username };
    const claims = caller && { sub: caller.sub, azp: "calendar", realm_access: { roles: caller.roles }, ...mail, ...name };
    return this.run("calendar_user", claims, text, values);
  }

  async workflow(text: string, values: unknown[] = []): Promise<Row[]> {
    return this.run("workflow", { role: "workflow", azp: "calendar" }, text, values);
  }

  async owner(text: string, values: unknown[] = []): Promise<Row[]> {
    return this.run("calendar", null, text, values);
  }

  async superuser(text: string, values: unknown[] = []): Promise<Row[]> {
    return this.run(null, null, text, values);
  }

  async drop(): Promise<void> {
    await this.client.end();
    const server = new pg.Client({ connectionString: SERVER_URL });
    await server.connect();
    try {
      await server.query(`DROP DATABASE IF EXISTS ${this.name} WITH (FORCE)`);
    } finally {
      await server.end();
    }
  }

  private async run(role: string | null, claims: object | null, text: string, values: unknown[]): Promise<Row[]> {
    await this.client.query("BEGIN");
    try {
      if (claims !== null) {
        await this.client.query("SELECT set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
      }
      if (role !== null) {
        await this.client.query(`SET LOCAL ROLE ${role}`);
      }
      await this.client.query("SET LOCAL search_path = calendar");
      const result = await this.client.query(text, values);
      await this.client.query("COMMIT");
      return result.rows as Row[];
    } catch (error) {
      await this.client.query("ROLLBACK");
      throw error;
    }
  }
}
