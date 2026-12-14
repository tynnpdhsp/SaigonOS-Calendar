// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { test } from "node:test";
import { groupReasons, titleList } from "../web/src/utils/reasons.ts";

test("events with the same reason are listed together in the order they come", () => {
  assert.deepEqual(
    groupReasons([
      { title: "Lớp yoga", reason: "Chỉ nhập lần đầu" },
      { title: "Thi chứng chỉ", reason: "Bỏ mốc nhắc" },
      { title: "Sinh hoạt chi đoàn", reason: "Chỉ nhập lần đầu" },
    ]),
    [
      { reason: "Chỉ nhập lần đầu", titles: ["Lớp yoga", "Sinh hoạt chi đoàn"] },
      { reason: "Bỏ mốc nhắc", titles: ["Thi chứng chỉ"] },
    ],
  );
  assert.deepEqual(groupReasons([]), []);
});

test("a long list of names names the first five and counts the rest", () => {
  assert.equal(titleList(["A", "B"]), "A, B");
  assert.equal(titleList(["A", "B", "C", "D", "E", "F", "G"]), "A, B, C, D, E và 2 sự kiện khác");
});
