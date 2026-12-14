// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { test } from "node:test";
import { dayTable, lunarToDay, tableRange } from "../web/src/agent/days.ts";
import { fitSide, joinPages, pagesWithin, readableText, TEXT_LIMIT } from "../web/src/agent/scan.ts";
import type { Holiday } from "../web/src/model/types.ts";

const HOLIDAYS: Holiday[] = [
  { day: "2026-12-22", name: "Ngày thành lập Quân đội nhân dân Việt Nam", kind: "ky-niem", day_off: false },
  { day: "2027-01-01", name: "Tết Dương lịch", kind: "nghi-le", day_off: true },
  { day: "2027-02-06", name: "Tết Nguyên đán", kind: "nghi-le", day_off: true },
  { day: "2027-02-06", name: "Nghỉ Tết Nguyên đán", kind: "nghi", day_off: true },
];

test("the reference table starts with today and lists eight weeks from Monday with lunar days and holidays", () => {
  const lines = dayTable("2026-12-16", HOLIDAYS).split("\n");
  assert.equal(lines[0], "Hôm nay là Thứ Tư, 16/12/2026, ngày 8 tháng 11 năm Bính Ngọ âm lịch.");
  assert.equal(lines[2], "Tuần này, từ 14/12/2026 đến 20/12/2026:");
  assert.equal(lines[3], "- Thứ Hai 14/12/2026, âm lịch 6/11, đã qua");
  assert.equal(lines[5], "- Thứ Tư 16/12/2026, âm lịch 8/11, hôm nay");
  assert.equal(lines[6], "- Thứ Năm 17/12/2026, âm lịch 9/11, ngày mai");
  assert.equal(lines[11], "Tuần sau, từ 21/12/2026 đến 27/12/2026:");
  assert.equal(lines[13], "- Thứ Ba 22/12/2026, âm lịch 14/11, Ngày thành lập Quân đội nhân dân Việt Nam");
  assert.equal(lines[20], "Tuần sau nữa, từ 28/12/2026 đến 03/01/2027:");
  assert.equal(lines[25], "- Thứ Sáu 01/01/2027, âm lịch 24/11, Tết Dương lịch (ngày nghỉ)");
  assert.equal(lines[29], "Tuần từ 04/01/2027 đến 10/01/2027:");
  assert.ok(lines.includes("- Thứ Bảy 06/02/2027, âm lịch 1/1 năm Đinh Mùi, Tết Nguyên đán (ngày nghỉ), Nghỉ Tết Nguyên đán (ngày nghỉ)"));
  assert.equal(lines.filter((line) => line.startsWith("- ")).length, 56);
  assert.equal(lines.at(-1), "- Chủ Nhật 07/02/2027, âm lịch 2/1");
  assert.deepEqual(tableRange("2026-12-16"), { from: "2026-12-14", to: "2027-02-07" });
});

test("a lunar day without a year is the next one from today, today included", () => {
  assert.deepEqual(lunarToDay({ day: 8, month: 11, leap: false }, "2026-12-16"), { day: "2026-12-16", shortened: false });
  assert.deepEqual(lunarToDay({ day: 7, month: 11, leap: false }, "2026-12-16"), { day: "2027-12-04", shortened: false });
  assert.equal(lunarToDay({ day: 1, month: 1, leap: false, year: 2101 }, "2026-12-16"), null);
});

test("a photo is shrunk on its longest side and never enlarged", () => {
  assert.deepEqual(fitSide({ width: 3024, height: 4032 }, 1600), { width: 1200, height: 1600 });
  assert.deepEqual(fitSide({ width: 4032, height: 3024 }, 1600), { width: 1600, height: 1200 });
  assert.deepEqual(fitSide({ width: 800, height: 600 }, 1600), { width: 800, height: 600 });
});

test("only a first page with enough Vietnamese text is sent as text, other PDFs are sent as page images", () => {
  const invitation = "GIẤY MỜI. Sở Khoa học và Công nghệ tỉnh X trân trọng kính mời đồng chí tới dự cuộc họp bàn kế hoạch chuyển đổi số. ".repeat(4);
  const legacyFont = "GiÊy mêi. Së Khoa häc vµ C«ng nghÖ tØnh X tr©n träng kÝnh mêi ®ång chÝ tíi dù cuéc häp. ".repeat(6);
  const signature = "Người ký: Sở Khoa học và Công nghệ. Thời gian ký: 14.12.2026 08:30:12 +07:00";
  assert.equal(readableText([invitation]), true);
  assert.equal(readableText([legacyFont]), false);
  assert.equal(readableText([signature, invitation]), false);
  assert.equal(readableText([]), false);
});

test("text of the pages is tidied and cut to the limit of one request", () => {
  assert.equal(joinPages(["  GIẤY MỜI \n\n\n\nKính   mời ", "", "Trang 2"]), "GIẤY MỜI \n\nKính mời\n\nTrang 2");
  assert.equal(joinPages(["a".repeat(TEXT_LIMIT + 50)]).length, TEXT_LIMIT);
});

test("page images are sent while they fit the size of one request, first pages first", () => {
  assert.equal(pagesWithin([400_000, 400_000], 850_000), 2);
  assert.equal(pagesWithin([600_000, 400_000], 850_000), 1);
  assert.equal(pagesWithin([900_000], 850_000), 0);
});
