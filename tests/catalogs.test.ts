// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { test } from "node:test";
import { CATEGORY_COLORS } from "../web/src/model/colors.ts";
import { SEASONS } from "../web/src/model/seasons.ts";
import { matches, plain } from "../web/src/utils/text.ts";

function luminance(color: string): number {
  const [r, g, b] = [1, 3, 5].map((index) => {
    const value = Number.parseInt(color.slice(index, index + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(one: string, other: string): number {
  const [light, dark] = [luminance(one), luminance(other)].sort((a, b) => b - a);
  return (light! + 0.05) / (dark! + 0.05);
}

test("every category colour is readable as a bar with white text and as a time on every cell background", () => {
  const backgrounds = ["#ffffff", "#f1f5f9", "#f8fafc", ...Object.values(SEASONS).map((palette) => palette.tint)];
  for (const color of CATEGORY_COLORS) {
    assert.match(color.value, /^#[0-9a-f]{6}$/);
    for (const background of backgrounds) {
      assert.ok(contrast(color.value, background) >= 4.5, `${color.name} on ${background}`);
    }
  }
});

test("the default categories use colours of the palette and no two colours repeat", () => {
  const values = CATEGORY_COLORS.map((color) => color.value);
  assert.equal(new Set(values).size, values.length);
  for (const color of ["#047857", "#0e7490", "#b45309", "#475569"]) {
    assert.ok(values.includes(color), color);
  }
});

test("search ignores Vietnamese marks and letter case", () => {
  assert.equal(plain(" Phòng họp Đông "), "phong hop dong");
  assert.ok(matches("phong hop", "Phòng họp tầng 3"));
  assert.ok(matches("da khoa", "Bệnh viện", "Đường số 1, Đa khoa tỉnh"));
  assert.ok(matches("", "Bất kỳ"));
  assert.equal(matches("hội trường", "Phòng họp", null), false);
});
