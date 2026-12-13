// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { test } from "node:test";
import { SEASONS, seasonOf } from "../web/src/model/seasons.ts";
import { lunarLong, lunarMonths, lunarOf, lunarShort } from "../web/src/utils/lunarText.ts";

function luminance(color: string): number {
  const [r, g, b] = [1, 3, 5].map((index) => {
    const value = Number.parseInt(color.slice(index, index + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(text: string, background: string): number {
  const [light, dark] = [luminance(text), luminance(background)].sort((a, b) => b - a);
  return (light! + 0.05) / (dark! + 0.05);
}

test("each month belongs to the season of the month view", () => {
  assert.deepEqual(
    Array.from({ length: 12 }, (_, index) => seasonOf(index + 1)),
    ["dong", "xuan", "xuan", "xuan", "ha", "ha", "ha", "thu", "thu", "thu", "dong", "dong"],
  );
});

test("every season keeps text readable at a contrast of at least 4.5 to 1", () => {
  for (const [name, palette] of Object.entries(SEASONS)) {
    for (const background of ["#ffffff", palette.tint]) {
      assert.ok(contrast(palette.title, background) >= 4.5, `${name} title on ${background}`);
      assert.ok(contrast("#5b6b81", background) >= 4.5, `${name} lunar day on ${background}`);
      assert.ok(contrast("#646b78", background) >= 4.5, `${name} other month on ${background}`);
      assert.ok(contrast("#b91c1c", background) >= 4.5, `${name} day off on ${background}`);
    }
    assert.ok(contrast("#ffffff", palette.title) >= 4.5, `${name} today`);
    assert.ok(contrast("#1f2937", palette.head) >= 4.5, `${name} weekday names`);
  }
});

test("lunar days show the month on the first day and in full in the day details", () => {
  assert.equal(lunarShort(lunarOf("2026-12-13"), false), "5");
  assert.equal(lunarShort(lunarOf("2026-12-09"), true), "1/11");
  assert.equal(lunarLong(lunarOf("2027-02-06")), "Ngày 1 tháng 1 năm Đinh Mùi");
});

test("the month title names the lunar months it covers, a month or a year name never split over two lines", () => {
  const kept = (text: string) => text.replaceAll("_", "\u00a0");
  assert.equal(lunarMonths(2026, 12), kept("Âm lịch: tháng_10 – tháng_11 năm_Bính_Ngọ"));
  assert.equal(lunarMonths(2027, 2), kept("Âm lịch: tháng_12 năm_Bính_Ngọ – tháng_1 năm_Đinh_Mùi"));
});
