// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { TestDatabase } from "./support/database.ts";

const ROOT = new URL("../", import.meta.url);
const LICENCE_LINE = `<!-- ${["SPDX", "License", "Identifier"].join("-")}: Apache-2.0 -->`;
const PAGES = [
  ...readdirSync(ROOT).filter((name) => name.endsWith(".md")),
  ...readdirSync(new URL("docs/", ROOT), { recursive: true })
    .map(String)
    .filter((name) => name.endsWith(".md"))
    .map((name) => `docs/${name}`),
];

function read(page: string): string {
  return readFileSync(new URL(page, ROOT), "utf8");
}

function anchors(page: string): string[] {
  return read(page)
    .split("\n")
    .filter((line) => /^#{1,6} /.test(line))
    .map((line) =>
      line
        .replace(/^#+ /, "")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s_-]/gu, "")
        .replace(/\s/g, "-"),
    );
}

function tableRows(page: string): string[][] {
  return read(page)
    .split("\n")
    .filter((line) => line.startsWith("| ") && !line.startsWith("|---"))
    .map((line) => line.split("|").slice(1, -1).map((cell) => cell.trim()));
}

test("every page starts with the licence line and a title", () => {
  for (const page of PAGES) {
    const [first, second] = read(page).split("\n");
    assert.equal(first, LICENCE_LINE, page);
    assert.match(second ?? "", /^# \S/, page);
  }
});

test("links between pages point to files of the repo", () => {
  for (const page of PAGES) {
    for (const [, target] of read(page).matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^(https?:|mailto:|#)/.test(target!)) {
        continue;
      }
      const [file, anchor] = target!.split("#") as [string, string | undefined];
      const url = new URL(file, new URL(page, ROOT));
      assert.ok(existsSync(url), `${page} trỏ tới ${target} không có trong repo`);
      if (anchor !== undefined && file.endsWith(".md")) {
        const linked = url.pathname.slice(new URL(ROOT).pathname.length);
        assert.ok(anchors(decodeURI(linked)).includes(decodeURIComponent(anchor)), `${page} trỏ tới mục ${target} không có trong trang`);
      }
    }
  }
});

test("every page ends with a single newline", () => {
  for (const page of PAGES) {
    const text = read(page);
    assert.ok(text.endsWith("\n") && !text.endsWith("\n\n"), page);
  }
});

test("the holidays page lists every holiday and every day off of the database with its basis", async () => {
  const db = await TestDatabase.create();
  try {
    const rows = tableRows("docs/holidays.md");
    const holidays = await db.superuser("SELECT name, basis FROM calendar.holidays");
    for (const holiday of holidays) {
      assert.ok(rows.some((cells) => cells[1] === holiday.name && cells[5] === holiday.basis), String(holiday.name));
    }
    const days = await db.superuser("SELECT to_char(day, 'DD/MM/YYYY') AS day, off, label, basis FROM calendar.days_off");
    for (const day of days) {
      const kind = day.off ? "Nghỉ" : "Làm bù";
      assert.ok(rows.some((cells) => cells[0] === day.day && cells[1] === kind && cells[2] === day.label && cells[3] === day.basis), String(day.day));
    }
    assert.equal(rows.filter((cells) => cells.length === 6 && cells[0] !== "Ngày").length, holidays.length);
    assert.equal(rows.filter((cells) => cells.length === 4 && cells[0] !== "Ngày").length, days.length);
  } finally {
    await db.drop();
  }
});

test("the dependency list names each package version once", () => {
  const rows = tableRows("DEPENDENCIES.md").filter((cells) => cells[1] !== "Phiên bản");
  const keys = rows.map((cells) => `${cells[0]} ${cells[1]}`);
  assert.ok(keys.length > 0);
  assert.deepEqual(
    keys.filter((key, index) => keys.indexOf(key) !== index),
    [],
  );
});
