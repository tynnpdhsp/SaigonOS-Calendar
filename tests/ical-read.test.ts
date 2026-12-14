// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { dayRange, findCategory, type ImportEvent, importChunks, importRows, PROBLEMS, readCalendar, REMARKS } from "../web/src/ical/read.ts";

const FILES = new URL("files/", import.meta.url);
const SINGLE = {
  series_uid: null,
  all_day: false,
  time_unknown: false,
  place: null,
  note: null,
  reminders: [],
  categories: [],
  repeat: null,
  repeat_every: 1,
  repeat_weekdays: null,
  repeat_count: null,
  repeat_until: null,
  skipped: [],
  changed: [],
  remarks: [],
};

function calendar(...events: string[][]): string {
  return ["BEGIN:VCALENDAR", "VERSION:2.0", ...events.flatMap((lines) => ["BEGIN:VEVENT", ...lines, "END:VEVENT"]), "END:VCALENDAR"].join("\r\n");
}

function only(...lines: string[]): ImportEvent {
  const file = readCalendar(calendar(lines));
  assert.deepEqual(file.problems, []);
  assert.equal(file.events.length, 1);
  return file.events[0]!;
}

test("a file exported from Google Calendar is read with its series, changed times, reminders and time zones", () => {
  const file = readCalendar(readFileSync(new URL("google.ics", FILES)));
  assert.equal(file.name, "Lịch công việc");
  assert.deepEqual(file.events, [
    {
      ...SINGLE,
      uid: "5o2hq1u8fk0b8m1g3r7c6d9e4a@google.com",
      title: "Họp giao ban khoa",
      starts_at: "2026-12-14T14:00:00+07:00",
      ends_at: "2026-12-14T15:00:00+07:00",
      place: "Phòng họp 2, tầng 3",
      note: "Nội dung\nBáo cáo tiến độ tuần của các bộ môn\nBiên bản (https://example.com/bien-ban)",
      reminders: [30],
      repeat: "week",
      repeat_weekdays: [1, 3],
      repeat_until: "2027-01-31",
      skipped: ["2026-12-23"],
      changed: [
        {
          replaces: "2026-12-21",
          title: "Họp giao ban khoa (dời sang thứ Ba)",
          all_day: false,
          time_unknown: false,
          starts_at: "2026-12-22T09:00:00+07:00",
          ends_at: "2026-12-22T10:00:00+07:00",
          place: "Phòng họp 2, tầng 3",
          note: null,
          reminders: [],
          categories: [],
        },
      ],
    },
    {
      ...SINGLE,
      uid: "2b7c9d1e3f5a8b0c@google.com",
      title: "Đi công tác tỉnh X",
      all_day: true,
      starts_at: "2026-12-24T00:00:00+07:00",
      ends_at: "2026-12-26T00:00:00+07:00",
      reminders: [900],
    },
    {
      ...SINGLE,
      uid: "7f1e2d3c4b5a6978@google.com",
      title: "Khám sức khỏe định kỳ",
      starts_at: "2026-12-18T08:30:00+07:00",
      ends_at: "2026-12-18T10:00:00+07:00",
      place: "Trạm y tế phường",
      note: "Nhịn ăn sáng trước khi lấy máu.\nMang theo thẻ bảo hiểm y tế và kết quả khám năm trước.",
    },
    {
      ...SINGLE,
      uid: "3c4d5e6f7a8b9c0d@google.com",
      title: "Tập thể dục buổi sáng",
      starts_at: "2027-01-04T06:00:00+07:00",
      ends_at: "2027-01-04T06:30:00+07:00",
      repeat: "day",
      repeat_count: 5,
      skipped: ["2027-01-06"],
    },
    {
      ...SINGLE,
      uid: "4d5e6f7a8b9c0d1e@google.com",
      title: "Sinh hoạt chi đoàn",
      starts_at: "2027-01-11T08:00:00+07:00",
      ends_at: "2027-01-11T09:00:00+07:00",
      remarks: [REMARKS.rule],
    },
    {
      ...SINGLE,
      uid: "5e6f7a8b9c0d1e2f@google.com",
      title: "Sinh nhật mẹ",
      all_day: true,
      starts_at: "1968-05-15T00:00:00+07:00",
      ends_at: "1968-05-16T00:00:00+07:00",
      repeat: "year",
    },
    {
      ...SINGLE,
      uid: "6f7a8b9c0d1e2f3a@google.com",
      title: "Gọi điện cho con",
      starts_at: "2027-01-06T09:00:00+07:00",
      ends_at: "2027-01-06T10:00:00+07:00",
      repeat: "week",
      repeat_weekdays: [3],
      repeat_count: 10,
    },
  ]);
  assert.deepEqual(file.problems, [
    { title: "Sự kiện thiếu giờ", reason: PROBLEMS.noStart },
    { title: "Buổi họp đã hủy", reason: PROBLEMS.cancelled },
  ]);
  assert.deepEqual(dayRange(file.events), { first: "1968-05-15", last: "2027-01-11" });
});

test("a file exported from Outlook is read with Windows time zones, categories and its own time zone definitions", () => {
  const file = readCalendar(readFileSync(new URL("outlook.ics", FILES)));
  assert.equal(file.name, "Lịch");
  const outlook = (code: string) => `040000008200E00074C5B7101A82E00800000000${code}`;
  assert.deepEqual(file.events, [
    {
      ...SINGLE,
      uid: outlook("A0B1C2D3E4F5D901000000000000000010000000F1E2D3C4B5A69788"),
      title: "Nộp báo cáo tháng",
      starts_at: "2027-01-15T09:00:00+07:00",
      ends_at: "2027-01-15T11:00:00+07:00",
      place: "Văn phòng khoa",
      note: "Tổng hợp số liệu tháng.\nGửi phòng Kế hoạch trước 16 giờ.",
      reminders: [15],
      categories: ["Công việc"],
      repeat: "month",
      repeat_count: 6,
    },
    {
      ...SINGLE,
      uid: outlook("B0C1D2E3F4A5D901000000000000000010000000A1B2C3D4E5F60718"),
      title: "Đón ông bà lên chơi",
      all_day: true,
      starts_at: "2027-02-08T00:00:00+07:00",
      ends_at: "2027-02-09T00:00:00+07:00",
      reminders: [1080],
      categories: ["Gia đình", "Ngày lễ"],
    },
    {
      ...SINGLE,
      uid: outlook("C0D1E2F3A4B5D901000000000000000010000000B2C3D4E5F6071829"),
      title: "Đưa con đi học",
      starts_at: "2027-01-04T07:30:00+07:00",
      ends_at: "2027-01-04T08:00:00+07:00",
      reminders: [10],
      repeat: "week",
      repeat_weekdays: [1, 2, 3, 4, 5],
      repeat_until: "2027-02-26",
    },
    {
      ...SINGLE,
      uid: outlook("D0E1F2A3B4C5D901000000000000000010000000C3D4E5F607182930"),
      title: "Ngày Quốc tế Phụ nữ",
      all_day: true,
      starts_at: "2027-03-08T00:00:00+07:00",
      ends_at: "2027-03-09T00:00:00+07:00",
      repeat: "year",
    },
    {
      ...SINGLE,
      uid: outlook("E0F1A2B3C4D5D901000000000000000010000000D4E5F60718293A41"),
      title: "Họp trực tuyến với đối tác",
      starts_at: "2027-01-20T06:00:00+07:00",
      ends_at: "2027-01-20T07:00:00+07:00",
    },
    {
      ...SINGLE,
      uid: outlook("F0A1B2C3D4E5D901000000000000000010000000E5F60718293A4B52"),
      title: "Lớp yoga",
      starts_at: "2027-01-24T14:00:00+07:00",
      ends_at: "2027-01-24T15:30:00+07:00",
      remarks: [REMARKS.rule],
    },
    {
      ...SINGLE,
      uid: outlook("B2C3D4E5F6A7D9010000000000000000100000000718293A4B5C6D74"),
      title: "Thi chứng chỉ ngoại ngữ",
      starts_at: "2027-02-27T08:00:00+07:00",
      ends_at: "2027-02-27T11:30:00+07:00",
      place: "Trung tâm ngoại ngữ",
      reminders: [5, 10, 15, 30, 60],
      remarks: [REMARKS.reminders, REMARKS.tooManyReminders],
    },
  ]);
  assert.deepEqual(file.problems, [{ title: "Sự kiện múi giờ lạ", reason: "Không nhận ra múi giờ Mars Standard Time" }]);
});

test("the end of a series becomes the last day the series can start on", () => {
  const timed = (rule: string) => only("UID:a", "DTSTART;TZID=Asia/Ho_Chi_Minh:20270104T140000", "DTEND;TZID=Asia/Ho_Chi_Minh:20270104T150000", `RRULE:${rule}`);
  assert.equal(timed("FREQ=DAILY;UNTIL=20270110T070000Z").repeat_until, "2027-01-10");
  assert.equal(timed("FREQ=DAILY;UNTIL=20270110T065959Z").repeat_until, "2027-01-09");
  assert.equal(timed("FREQ=DAILY;UNTIL=20270110").repeat_until, "2027-01-10");
  assert.equal(timed("FREQ=DAILY;UNTIL=20270110T235959").repeat_until, "2027-01-10");
  assert.equal(timed("FREQ=DAILY;UNTIL=21500101T000000Z").repeat_until, null);
  assert.deepEqual(timed("FREQ=DAILY;UNTIL=20270101T000000Z"), { ...timed("FREQ=DAILY;COUNT=1"), remarks: [] });
  assert.equal(timed("FREQ=DAILY;COUNT=1").repeat, null);
  assert.deepEqual(timed("FREQ=WEEKLY;INTERVAL=3;BYDAY=FR,MO").repeat_weekdays, [1, 5]);
  assert.equal(timed("FREQ=WEEKLY;INTERVAL=3;BYDAY=FR,MO").repeat_every, 3);
});

test("a rule the app cannot keep is imported as its first time with a remark", () => {
  const rules = [
    "FREQ=MONTHLY;BYMONTHDAY=-1",
    "FREQ=MONTHLY;BYMONTHDAY=4,18",
    "FREQ=YEARLY;BYMONTH=1,7",
    "FREQ=WEEKLY;INTERVAL=2;BYDAY=SU,MO;WKST=SU",
    "FREQ=DAILY;INTERVAL=2;BYDAY=MO,TU",
    "FREQ=HOURLY;INTERVAL=4",
    "FREQ=DAILY;COUNT=1000",
    "FREQ=DAILY;INTERVAL=100",
    "FREQ=DAILY;COUNT=3;UNTIL=20270110T000000Z",
    "FREQ=MONTHLY;BYDAY=-1FR",
    "FREQ=YEARLY;BYWEEKNO=20",
    "RSCALE=CHINESE;FREQ=YEARLY",
  ];
  for (const rule of rules) {
    const event = only("UID:b", "DTSTART;TZID=Asia/Ho_Chi_Minh:20270104T140000", "DTEND;TZID=Asia/Ho_Chi_Minh:20270104T150000", `RRULE:${rule}`, "EXDATE:20270105T070000Z");
    assert.equal(event.repeat, null, rule);
    assert.deepEqual(event.skipped, [], rule);
    assert.deepEqual(event.remarks, [REMARKS.rule], rule);
  }
  const weekdays = only("UID:c", "DTSTART;VALUE=DATE:20270104", "RRULE:FREQ=DAILY;BYDAY=MO,TU,WE,TH,FR");
  assert.deepEqual([weekdays.repeat, weekdays.repeat_weekdays], ["week", [1, 2, 3, 4, 5]]);
  const sunday = only("UID:d", "DTSTART;VALUE=DATE:20270103", "RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=SU;WKST=SU");
  assert.deepEqual([sunday.repeat, sunday.repeat_every, sunday.repeat_weekdays], ["week", 2, [7]]);
  const extra = only("UID:e", "DTSTART;VALUE=DATE:20270104", "RRULE:FREQ=WEEKLY", "RDATE;VALUE=DATE:20270120");
  assert.deepEqual([extra.repeat_weekdays, extra.remarks], [[1], [REMARKS.extraDays]]);
});

test("a weekly series whose first day is not one of its weekdays starts on the next chosen weekday", () => {
  const event = only("UID:f", "DTSTART;TZID=Asia/Ho_Chi_Minh:20270102T080000", "DTEND;TZID=Asia/Ho_Chi_Minh:20270102T090000", "RRULE:FREQ=WEEKLY;BYDAY=MO,WE");
  assert.deepEqual([event.starts_at, event.ends_at], ["2027-01-04T08:00:00+07:00", "2027-01-04T09:00:00+07:00"]);
});

test("reminders count before the start, also when the file counts from the end or gives a moment", () => {
  const timed = (...alarms: string[]) =>
    only(
      "UID:g",
      "DTSTART:20270104T010000Z",
      "DURATION:PT1H30M",
      ...alarms.flatMap((trigger) => ["BEGIN:VALARM", "ACTION:DISPLAY", trigger, "END:VALARM"]),
    );
  assert.deepEqual(timed("TRIGGER;RELATED=END:-PT2H").reminders, [30]);
  assert.deepEqual(timed("TRIGGER;VALUE=DATE-TIME:20270103T010000Z").reminders, [1440]);
  assert.deepEqual(timed("TRIGGER:PT0S", "TRIGGER:-PT0M").reminders, [0]);
  assert.deepEqual(timed("TRIGGER:PT5M").remarks, [REMARKS.reminders]);
  assert.equal(timed("TRIGGER:-PT1H").ends_at, "2027-01-04T09:30:00+07:00");
  const allDay = only("UID:h", "DTSTART;VALUE=DATE:20270104", "BEGIN:VALARM", "TRIGGER:PT7H", "END:VALARM", "BEGIN:VALARM", "ACTION:NONE", "TRIGGER:-PT1H", "END:VALARM");
  assert.deepEqual([allDay.reminders, allDay.ends_at], [[-420], "2027-01-05T00:00:00+07:00"]);
});

test("texts are cleaned to fit the rules of the app", () => {
  const event = only(
    "UID:i\\,1",
    "DTSTART;TZID=Asia/Ho_Chi_Minh:20270104T080000",
    `SUMMARY:  Họp\\n  tổ \u0007chuyên môn ${"x".repeat(220)}`,
    "LOCATION:Tầng 3\\nPhòng 305",
    "DESCRIPTION:\\n\\n\\nDòng 1\\n\\n\\n\\nDòng 2   \\n",
  );
  assert.equal(event.uid, "i,1");
  assert.equal(Array.from(event.title).length, 200);
  assert.ok(event.title.startsWith("Họp tổ chuyên môn xxx"));
  assert.equal(event.place, "Tầng 3, Phòng 305");
  assert.equal(event.note, "Dòng 1\n\nDòng 2");
  assert.equal(event.ends_at, "2027-01-04T09:00:00+07:00");
  assert.equal(only("UID:j", "DTSTART:20270104T080000").title, "Không có tiêu đề");
  assert.equal(only("UID:k", "DTSTART:20270104T080000", "SUMMARY:Họp tổ").title, "Họp tổ");
});

test("an old date such as a birthday from the year of birth is read as it is", () => {
  const birthday = only("UID:cu", "DTSTART;VALUE=DATE:19600515", "RRULE:FREQ=YEARLY", "SUMMARY:Sinh nhật bố");
  assert.deepEqual([birthday.starts_at, birthday.repeat, birthday.remarks], ["1960-05-15T00:00:00+07:00", "year", []]);
  assert.equal(only("UID:cu2", "DTSTART;TZID=Asia/Ho_Chi_Minh:19700104T080000").starts_at, "1970-01-04T08:00:00+07:00");
});

test("an event of unknown time from the app comes back as an event of unknown time", () => {
  const event = only("UID:l", "DTSTART;VALUE=DATE:20270104", "DTEND;VALUE=DATE:20270105", "X-SAIGONOS-TIME-UNKNOWN:TRUE");
  assert.deepEqual([event.all_day, event.time_unknown], [true, true]);
  assert.equal(only("UID:m", "DTSTART;VALUE=DATE:20270104", "DTEND;VALUE=DATE:20270106", "X-SAIGONOS-TIME-UNKNOWN:TRUE").time_unknown, false);
  assert.equal(only("UID:n", "DTSTART:20270104T080000", "X-SAIGONOS-TIME-UNKNOWN:TRUE").time_unknown, false);
  assert.equal(only("UID:o", "DTSTART;VALUE=DATE:20270104", "X-SAIGONOS-SERIES:ab12").series_uid, "ab12");
});

test("broken events are listed with a reason and the rest are read", () => {
  const file = readCalendar(
    calendar(
      ["UID:p1", "SUMMARY:Bản cũ", "SEQUENCE:1", "DTSTART:20270104T080000"],
      ["UID:p1", "SUMMARY:Bản mới", "SEQUENCE:2", "DTSTART:20270104T090000"],
      ["UID:p2", "SUMMARY:Ngày sai", "DTSTART;VALUE=DATE:20270230"],
      ["UID:p3", "SUMMARY:Quá dài", "DTSTART;VALUE=DATE:20270101", "DTEND;VALUE=DATE:20280105"],
      [`UID:${"u".repeat(1001)}`, "SUMMARY:Mã quá dài", "DTSTART:20270104T080000"],
      ["UID:p5", "SUMMARY:Lần sửa riêng", "RECURRENCE-ID:20270111T080000", "DTSTART:20270112T080000"],
      ["SUMMARY:Không có mã", "DTSTART:20270115T080000"],
    ),
  );
  assert.deepEqual(file.problems, [
    { title: "Bản cũ", reason: PROBLEMS.duplicate },
    { title: "Ngày sai", reason: PROBLEMS.badStart },
    { title: "Quá dài", reason: PROBLEMS.tooLong },
    { title: "Mã quá dài", reason: PROBLEMS.longUid },
  ]);
  assert.deepEqual(
    file.events.map((event) => [event.uid, event.title, event.starts_at]),
    [
      ["p1", "Bản mới", "2027-01-04T09:00:00+07:00"],
      ["p5-20270111", "Lần sửa riêng", "2027-01-12T08:00:00+07:00"],
      [file.events[2]!.uid, "Không có mã", "2027-01-15T08:00:00+07:00"],
    ],
  );
  assert.match(file.events[2]!.uid, /^khong-ma-[0-9a-f]{16}$/);
  assert.equal(readCalendar(calendar(["SUMMARY:Không có mã", "DTSTART:20270115T080000"])).events[0]!.uid, file.events[2]!.uid);
  assert.throws(() => readCalendar("Tiêu đề,Ngày\nHọp,2027-01-04"), /không phải lịch/);
});

test("events go to the category with the same name, the rest to the chosen category, in parts the server accepts", () => {
  const file = readCalendar(
    calendar(
      ["UID:q1", "DTSTART:20270104T080000", "CATEGORIES:Việc nhà,CÔNG VIỆC"],
      ["UID:q1", "RECURRENCE-ID:20270105T080000", "DTSTART:20270105T100000", "CATEGORIES:Gia đình"],
      ["UID:q1", "RECURRENCE-ID:20270106T080000", "DTSTART:20270106T100000"],
      ["UID:q2", "DTSTART:20270104T080000", "RRULE:FREQ=DAILY;COUNT=3"],
    ),
  );
  const categories = [
    { id: 1, name: "Công việc", color: "#047857", reminders: [15], all_day_reminders: [] },
    { id: 3, name: "Gia đình", color: "#b45309", reminders: [15], all_day_reminders: [] },
    { id: 4, name: "Ghi chú", color: "#475569", reminders: [], all_day_reminders: [] },
  ];
  assert.deepEqual([findCategory(["Không có", " gia đình "], categories), findCategory(["Không có"], categories)], [3, undefined]);
  const rows = importRows(file.events, categories, 4);
  assert.deepEqual(
    rows.map((row) => [row.uid, row.category_id, row.changed.map((change) => change.category_id)]),
    [
      ["q1", 1, [3, 1]],
      ["q2", 4, []],
    ],
  );
  assert.equal("categories" in rows[0]!, false);
  assert.equal("remarks" in rows[0]!, false);
  const many = Array.from({ length: 450 }, (_, index) => ({ ...rows[1]!, uid: `r${index}` }));
  assert.deepEqual(importChunks(many).map((chunk) => chunk.length), [200, 200, 50]);
  const heavy = many.slice(0, 10).map((row) => ({ ...row, note: "ồ".repeat(4000) }));
  assert.deepEqual(importChunks(heavy, 200, 40_000).map((chunk) => chunk.length), [3, 3, 3, 1]);
});
