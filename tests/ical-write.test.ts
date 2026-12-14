// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { test } from "node:test";
import { importRows, readCalendar } from "../web/src/ical/read.ts";
import { type ExportEvent, type ExportInput, lunarWindow, writeCalendar } from "../web/src/ical/write.ts";

const CATEGORIES = [
  { id: 1, name: "Công việc", color: "#047857", reminders: [15], all_day_reminders: [] },
  { id: 3, name: "Gia đình", color: "#b45309", reminders: [15], all_day_reminders: [] },
];
const STAMP = Date.parse("2026-12-14T03:00:00Z");
const HEAD = [
  "BEGIN:VCALENDAR",
  "VERSION:2.0",
  "PRODID:-//SaigonOS//SaigonOS Calendar//VI",
  "CALSCALE:GREGORIAN",
  "X-WR-CALNAME:Lịch của Thảo",
  "X-WR-TIMEZONE:Asia/Ho_Chi_Minh",
  "BEGIN:VTIMEZONE",
  "TZID:Asia/Ho_Chi_Minh",
  "BEGIN:STANDARD",
  "DTSTART:19700101T000000",
  "TZOFFSETFROM:+0700",
  "TZOFFSETTO:+0700",
  "TZNAME:+07",
  "END:STANDARD",
  "END:VTIMEZONE",
];

function event(fields: Partial<ExportEvent> & Pick<ExportEvent, "id" | "uid" | "title" | "starts_at" | "ends_at">): ExportEvent {
  return {
    category_id: 1,
    all_day: false,
    place: null,
    note: null,
    repeat: null,
    repeat_every: 1,
    repeat_weekdays: null,
    repeat_count: null,
    repeat_until: null,
    repeat_last: null,
    series_id: null,
    replaces: null,
    reminders: [],
    time_unknown: false,
    ...fields,
  };
}

const MEETING = event({
  id: 1,
  uid: "hop-to",
  title: "Họp tổ, chuyên môn",
  starts_at: "2027-01-04T01:00:00+00:00",
  ends_at: "2027-01-04T02:30:00+00:00",
  place: "Phòng 2",
  note: "Dòng 1\nDòng 2",
  reminders: [15, 1440],
});
const VACCINE = event({
  id: 2,
  uid: "tiem-phong",
  category_id: 3,
  title: "Đưa con đi tiêm phòng",
  all_day: true,
  time_unknown: true,
  starts_at: "2027-01-05T17:00:00+00:00",
  ends_at: "2027-01-06T17:00:00+00:00",
  reminders: [-420],
});
const SERIES = event({
  id: 3,
  uid: "giao-ban",
  title: "Giao ban",
  starts_at: "2027-01-04T07:30:00+07:00",
  ends_at: "2027-01-04T08:00:00+07:00",
  repeat: "week",
  repeat_weekdays: [1, 3],
  repeat_count: 6,
  repeat_last: "2027-01-18",
});
const MOVED = event({
  id: 4,
  uid: "giao-ban-doi",
  title: "Giao ban dời sang thứ Ba",
  starts_at: "2027-01-12T14:00:00+07:00",
  ends_at: "2027-01-12T14:30:00+07:00",
  series_id: 3,
  replaces: "2027-01-11",
});
const SKIPPED = [
  { event_id: 3, day: "2027-01-06" },
  { event_id: 3, day: "2027-01-11" },
];

function input(events: ExportEvent[], extra: Partial<ExportInput> = {}): ExportInput {
  return { name: "Lịch của Thảo", events, skipped: SKIPPED, categories: CATEGORIES, lunarDays: new Map(), stamp: STAMP, ...extra };
}

test("the file keeps times in the Vietnam time zone, the rule, the deleted time, the changed time and the reminders", () => {
  const text = writeCalendar(input([MEETING, VACCINE, MOVED, SERIES]));
  assert.ok(text.endsWith("END:VCALENDAR\r\n"));
  assert.deepEqual(text.split("\r\n"), [
    ...HEAD,
    "BEGIN:VEVENT",
    "UID:giao-ban",
    "DTSTAMP:20261214T030000Z",
    "DTSTART;TZID=Asia/Ho_Chi_Minh:20270104T073000",
    "DTEND;TZID=Asia/Ho_Chi_Minh:20270104T080000",
    "RRULE:FREQ=WEEKLY;BYDAY=MO,WE;COUNT=6",
    "EXDATE;TZID=Asia/Ho_Chi_Minh:20270106T073000",
    "SUMMARY:Giao ban",
    "CATEGORIES:Công việc",
    "END:VEVENT",
    "BEGIN:VEVENT",
    "UID:giao-ban",
    "DTSTAMP:20261214T030000Z",
    "DTSTART;TZID=Asia/Ho_Chi_Minh:20270112T140000",
    "DTEND;TZID=Asia/Ho_Chi_Minh:20270112T143000",
    "RECURRENCE-ID;TZID=Asia/Ho_Chi_Minh:20270111T073000",
    "SUMMARY:Giao ban dời sang thứ Ba",
    "CATEGORIES:Công việc",
    "END:VEVENT",
    "BEGIN:VEVENT",
    "UID:hop-to",
    "DTSTAMP:20261214T030000Z",
    "DTSTART;TZID=Asia/Ho_Chi_Minh:20270104T080000",
    "DTEND;TZID=Asia/Ho_Chi_Minh:20270104T093000",
    "SUMMARY:Họp tổ\\, chuyên môn",
    "LOCATION:Phòng 2",
    "DESCRIPTION:Dòng 1\\nDòng 2",
    "CATEGORIES:Công việc",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "DESCRIPTION:Họp tổ\\, chuyên môn",
    "TRIGGER:-PT15M",
    "END:VALARM",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "DESCRIPTION:Họp tổ\\, chuyên môn",
    "TRIGGER:-P1D",
    "END:VALARM",
    "END:VEVENT",
    "BEGIN:VEVENT",
    "UID:tiem-phong",
    "DTSTAMP:20261214T030000Z",
    "DTSTART;VALUE=DATE:20270106",
    "DTEND;VALUE=DATE:20270107",
    "SUMMARY:Đưa con đi tiêm phòng",
    "CATEGORIES:Gia đình",
    "X-SAIGONOS-TIME-UNKNOWN:TRUE",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "DESCRIPTION:Đưa con đi tiêm phòng",
    "TRIGGER:PT7H",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]);
});

test("a file written by the app is read back into the same events", () => {
  const file = readCalendar(writeCalendar(input([MEETING, VACCINE, MOVED, SERIES])));
  assert.deepEqual(file.problems, []);
  const rows = importRows(file.events, CATEGORIES, 1);
  assert.deepEqual(rows, [
    {
      uid: "giao-ban",
      series_uid: null,
      category_id: 1,
      title: "Giao ban",
      all_day: false,
      time_unknown: false,
      starts_at: "2027-01-04T07:30:00+07:00",
      ends_at: "2027-01-04T08:00:00+07:00",
      place: null,
      note: null,
      reminders: [],
      repeat: "week",
      repeat_every: 1,
      repeat_weekdays: [1, 3],
      repeat_count: 6,
      repeat_until: null,
      skipped: ["2027-01-06"],
      changed: [
        {
          replaces: "2027-01-11",
          title: "Giao ban dời sang thứ Ba",
          all_day: false,
          time_unknown: false,
          starts_at: "2027-01-12T14:00:00+07:00",
          ends_at: "2027-01-12T14:30:00+07:00",
          place: null,
          note: null,
          reminders: [],
          category_id: 1,
        },
      ],
    },
    {
      uid: "hop-to",
      series_uid: null,
      category_id: 1,
      title: "Họp tổ, chuyên môn",
      all_day: false,
      time_unknown: false,
      starts_at: "2027-01-04T08:00:00+07:00",
      ends_at: "2027-01-04T09:30:00+07:00",
      place: "Phòng 2",
      note: "Dòng 1\nDòng 2",
      reminders: [15, 1440],
      repeat: null,
      repeat_every: 1,
      repeat_weekdays: null,
      repeat_count: null,
      repeat_until: null,
      skipped: [],
      changed: [],
    },
    {
      uid: "tiem-phong",
      series_uid: null,
      category_id: 3,
      title: "Đưa con đi tiêm phòng",
      all_day: true,
      time_unknown: true,
      starts_at: "2027-01-06T00:00:00+07:00",
      ends_at: "2027-01-07T00:00:00+07:00",
      place: null,
      note: null,
      reminders: [-420],
      repeat: null,
      repeat_every: 1,
      repeat_weekdays: null,
      repeat_count: null,
      repeat_until: null,
      skipped: [],
      changed: [],
    },
  ]);
});

test("a lunar series becomes one event per time, linked to the series so that importing it again adds nothing", () => {
  const anniversary = event({
    id: 5,
    uid: "gio-ong",
    category_id: 3,
    title: "Giỗ ông nội",
    all_day: true,
    starts_at: "2027-05-20T00:00:00+07:00",
    ends_at: "2027-05-21T00:00:00+07:00",
    repeat: "lunar-year",
    reminders: [900],
  });
  const fullMoon = event({ id: 7, uid: "ram", title: "Cúng rằm", starts_at: "2027-01-22T19:00:00+07:00", ends_at: "2027-01-22T20:00:00+07:00", repeat: "lunar-month" });
  const movedAnniversary = event({
    id: 6,
    uid: "gio-ong-doi",
    category_id: 3,
    title: "Giỗ ông nội (làm sớm một ngày)",
    all_day: true,
    starts_at: "2028-05-07T00:00:00+07:00",
    ends_at: "2028-05-08T00:00:00+07:00",
    series_id: 5,
    replaces: "2028-05-08",
  });
  const lunarDays = new Map([
    [5, ["2027-05-20", "2028-05-08", "2029-05-27"]],
    [7, ["2027-01-22", "2027-02-21"]],
  ]);
  const text = writeCalendar(input([anniversary, fullMoon, movedAnniversary], { skipped: [{ event_id: 5, day: "2028-05-08" }], lunarDays }));
  assert.doesNotMatch(text, /RRULE|RECURRENCE-ID/);
  const file = readCalendar(text);
  assert.deepEqual(
    file.events.map((item) => [item.uid, item.series_uid, item.title, item.starts_at, item.reminders]),
    [
      ["ram-20270122", "ram", "Cúng rằm", "2027-01-22T19:00:00+07:00", []],
      ["ram-20270221", "ram", "Cúng rằm", "2027-02-21T19:00:00+07:00", []],
      ["gio-ong-20270520", "gio-ong", "Giỗ ông nội", "2027-05-20T00:00:00+07:00", [900]],
      ["gio-ong-20290527", "gio-ong", "Giỗ ông nội", "2029-05-27T00:00:00+07:00", [900]],
      ["gio-ong-doi", null, "Giỗ ông nội (làm sớm một ngày)", "2028-05-07T00:00:00+07:00", []],
    ],
  );
});

test("choosing only some categories keeps every time of an exported series correct", () => {
  const seriesOnly = readCalendar(writeCalendar(input([SERIES]))).events;
  assert.deepEqual(seriesOnly.map((item) => [item.uid, item.skipped, item.changed.length]), [["giao-ban", ["2027-01-06", "2027-01-11"], 0]]);
  const changeOnly = readCalendar(writeCalendar(input([MOVED]))).events;
  assert.deepEqual(changeOnly.map((item) => [item.uid, item.repeat, item.starts_at]), [["giao-ban-doi", null, "2027-01-12T14:00:00+07:00"]]);
});

test("the end of a series is written as the last moment of its last day", () => {
  const timed = event({
    id: 8,
    uid: "truc",
    title: "Trực cơ quan",
    starts_at: "2027-01-04T07:00:00+07:00",
    ends_at: "2027-01-04T11:00:00+07:00",
    repeat: "week",
    repeat_every: 2,
    repeat_weekdays: [1],
    repeat_until: "2027-01-31",
  });
  const allDay = event({ id: 9, uid: "nop", title: "Nộp báo cáo", all_day: true, starts_at: "2027-01-05T00:00:00+07:00", ends_at: "2027-01-06T00:00:00+07:00", repeat: "month", repeat_until: "2027-06-30" });
  const text = writeCalendar(input([timed, allDay], { skipped: [] }));
  assert.match(text, /\r\nRRULE:FREQ=WEEKLY;INTERVAL=2;WKST=MO;BYDAY=MO;UNTIL=20270131T165959Z\r\n/);
  assert.match(text, /\r\nRRULE:FREQ=MONTHLY;UNTIL=20270630\r\n/);
  assert.deepEqual(
    readCalendar(text).events.map((item) => [item.uid, item.repeat_every, item.repeat_until]),
    [
      ["truc", 2, "2027-01-31"],
      ["nop", 1, "2027-06-30"],
    ],
  );
});

test("long texts are folded at 75 bytes and read back whole", () => {
  const long = event({
    id: 10,
    uid: "dai",
    title: "Hội nghị tổng kết năm học và triển khai nhiệm vụ năm học mới của toàn trường",
    starts_at: "2027-01-04T07:00:00+07:00",
    ends_at: "2027-01-04T11:00:00+07:00",
    note: "Thành phần: Ban giám hiệu, trưởng các khoa, phòng, ban; đại diện công đoàn và đoàn thanh niên.",
  });
  const text = writeCalendar(input([long], { skipped: [] }));
  for (const line of text.split("\r\n")) {
    assert.ok(new TextEncoder().encode(line).length <= 75, line);
  }
  const [read] = readCalendar(text).events;
  assert.deepEqual([read!.title, read!.note], [long.title, long.note]);
});

test("lunar times are written for the next 10 years of a yearly series and the next 2 years of a monthly series", () => {
  const yearly = { starts_at: "2020-03-01T00:00:00+07:00", repeat: "lunar-year" as const, repeat_last: null };
  assert.deepEqual(lunarWindow(yearly, "2026-12-14"), { from: "2026-12-14", to: "2036-12-14" });
  assert.deepEqual(lunarWindow(yearly, "2028-02-29"), { from: "2028-02-29", to: "2038-02-28" });
  assert.deepEqual(lunarWindow({ starts_at: "2027-02-01T00:00:00+07:00", repeat: "lunar-month", repeat_last: null }, "2026-12-14"), { from: "2027-02-01", to: "2028-12-14" });
  assert.deepEqual(lunarWindow({ starts_at: "2026-02-01T00:00:00+07:00", repeat: "lunar-month", repeat_last: "2027-06-30" }, "2026-12-14"), { from: "2026-12-14", to: "2027-06-30" });
  assert.equal(lunarWindow({ starts_at: "2025-02-01T00:00:00+07:00", repeat: "lunar-month", repeat_last: "2026-06-30" }, "2026-12-14"), null);
  assert.equal(lunarWindow({ starts_at: "2025-02-01T00:00:00+07:00", repeat: "year", repeat_last: null }, "2026-12-14"), null);
});
