// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { test } from "node:test";
import { contentLine, contentLines, escapeText, fold, parseComponents, parseLine, splitText, unescapeText } from "../web/src/ical/text.ts";

const encoder = new TextEncoder();

test("folded lines are joined again, also when a fold splits one Vietnamese letter in two", () => {
  const letter = encoder.encode("ọ");
  const bytes = new Uint8Array([
    0xef,
    0xbb,
    0xbf,
    ...encoder.encode("SUMMARY:H"),
    letter[0]!,
    13,
    10,
    32,
    ...letter.subarray(1),
    ...encoder.encode("p tổ\r\n\tchuyên môn\nEND:VEVENT\n\n"),
  ]);
  assert.deepEqual(contentLines(bytes), ["SUMMARY:Họp tổchuyên môn", "END:VEVENT"]);
  assert.deepEqual(contentLines("A:1\r\n B\rC:2"), ["A:1B", "C:2"]);
});

test("a content line keeps quoted parameter values whole", () => {
  assert.deepEqual(parseLine('DTSTART;TZID="(UTC+07:00) Bangkok, Hanoi, Jakarta":20270124T140000'), {
    name: "DTSTART",
    params: { TZID: ["(UTC+07:00) Bangkok, Hanoi, Jakarta"] },
    value: "20270124T140000",
  });
  assert.deepEqual(parseLine("attendee;cn=An;ROLE=REQ-PARTICIPANT;DELEGATED-TO=\"mailto:a@x\",\"mailto:b@x\":mailto:an@example.com"), {
    name: "ATTENDEE",
    params: { CN: ["An"], ROLE: ["REQ-PARTICIPANT"], "DELEGATED-TO": ["mailto:a@x", "mailto:b@x"] },
    value: "mailto:an@example.com",
  });
  assert.deepEqual(parseLine("X-NAME;LABEL=Ph^'ong^n2:giá trị: có dấu hai chấm"), {
    name: "X-NAME",
    params: { LABEL: ['Ph"ong\n2'] },
    value: "giá trị: có dấu hai chấm",
  });
  assert.equal(parseLine("không có dấu hai chấm"), null);
  assert.equal(parseLine(":thiếu tên"), null);
});

test("components nest and a stray END closes only what is open", () => {
  const [calendar] = parseComponents(["BEGIN:VCALENDAR", "VERSION:2.0", "BEGIN:VEVENT", "SUMMARY:A", "BEGIN:VALARM", "TRIGGER:-PT5M", "END:VALARM", "END:VTODO", "END:VEVENT", "END:VCALENDAR"]);
  assert.equal(calendar!.name, "VCALENDAR");
  assert.equal(calendar!.children[0]!.name, "VEVENT");
  assert.equal(calendar!.children[0]!.children[0]!.props[0]!.value, "-PT5M");
});

test("text values are escaped and read back the same way", () => {
  const text = "Phòng 2, tầng 3; mang\\theo\nbiên bản";
  assert.equal(escapeText(text), "Phòng 2\\, tầng 3\\; mang\\\\theo\\nbiên bản");
  assert.equal(unescapeText(escapeText(text)), text);
  assert.equal(unescapeText("Dòng 1\\NDòng 2\\:"), "Dòng 1\nDòng 2:");
  assert.deepEqual(splitText("Công việc,Gia đình\\, họ hàng,"), ["Công việc", "Gia đình, họ hàng", ""]);
});

test("long lines are folded at 75 bytes without cutting a letter", () => {
  const line = contentLine("SUMMARY", "Họp tổng kết năm học và triển khai nhiệm vụ năm học mới của toàn trường");
  const folded = fold(line).split("\r\n");
  assert.ok(folded.length > 1);
  for (const [index, part] of folded.entries()) {
    assert.ok(encoder.encode(part).length <= 75, part);
    assert.equal(part.startsWith(" "), index > 0);
  }
  assert.deepEqual(contentLines(fold(line)), [line]);
  assert.equal(contentLine("DTSTART", "20270124T140000", { TZID: "Giờ: Hà Nội" }), 'DTSTART;TZID="Giờ: Hà Nội":20270124T140000');
});
