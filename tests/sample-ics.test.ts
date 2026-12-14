// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { PROBLEMS, readCalendar, REMARKS } from "../web/src/ical/read.ts";

test("the sample Google Calendar file has the cases listed on the sample data page", () => {
  const file = readCalendar(readFileSync(new URL("../scripts/sample/files/lich-google.ics", import.meta.url)));
  assert.equal(file.name, "Lịch gia đình");
  assert.deepEqual(
    file.events.map((event) => event.title),
    ["Đưa con đi bơi", "Đóng tiền điện", "Sinh nhật bố", "Du lịch cùng gia đình", "Khám răng định kỳ", "Gọi video với anh trai", "Họp tổ dân phố", "Uống thuốc theo đơn"],
  );
  assert.deepEqual(file.problems, [{ title: "Họp lớp cấp ba", reason: PROBLEMS.cancelled }]);
  const [swim, power, birthday, trip, dentist, call, street, medicine] = file.events;
  assert.deepEqual([swim!.repeat, swim!.repeat_weekdays, swim!.skipped, swim!.changed.map((change) => [change.replaces, change.starts_at])], [
    "week",
    [2, 4],
    ["2027-02-09"],
    [["2027-01-21", "2027-01-22T17:30:00+07:00"]],
  ]);
  assert.deepEqual([power!.repeat, power!.all_day, power!.reminders], ["month", true, [900]]);
  assert.deepEqual([birthday!.starts_at, birthday!.repeat, birthday!.reminders], ["1962-03-12T00:00:00+07:00", "year", [-420]]);
  assert.deepEqual([trip!.starts_at, trip!.ends_at, trip!.place], ["2027-02-20T00:00:00+07:00", "2027-02-23T00:00:00+07:00", "Tỉnh X"]);
  assert.deepEqual([dentist!.starts_at, dentist!.reminders], ["2027-01-16T09:00:00+07:00", [60, 1440]]);
  assert.deepEqual([call!.starts_at, call!.note], ["2027-01-25T09:00:00+07:00", "Nội dung\nBàn chuyện về quê ăn Tết\nĐường dẫn cuộc gọi (https://meet.example.com/abc-defg-hij)"]);
  assert.deepEqual([street!.repeat, street!.remarks], [null, [REMARKS.rule]]);
  assert.deepEqual([medicine!.repeat, medicine!.repeat_count, medicine!.reminders], ["day", 7, [0]]);
});
