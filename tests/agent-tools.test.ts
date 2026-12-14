// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { test } from "node:test";
import { READ_TOOLS, readExecutor, type ReadDeps } from "../web/src/agent/tools.ts";
import type { CalendarEvent, Category, Holiday } from "../web/src/model/types.ts";

const CATEGORIES: Category[] = [
  { id: 3, name: "Công việc", color: "#047857", reminders: [15], all_day_reminders: [] },
  { id: 5, name: "Gia đình", color: "#b45309", reminders: [15], all_day_reminders: [] },
];

function event(fields: Partial<CalendarEvent>): CalendarEvent {
  return {
    id: 1,
    category_id: 3,
    title: "Sự kiện",
    all_day: false,
    starts_at: "2026-12-24T07:00:00Z",
    ends_at: "2026-12-24T08:00:00Z",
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

const EVENTS = [
  event({ title: "Họp chi bộ", place: "Phòng họp 2", note: "Mang sổ đảng viên" }),
  event({ id: 2, category_id: 5, title: "Sinh nhật mẹ", all_day: true, starts_at: "2026-12-24T17:00:00Z", ends_at: "2026-12-25T17:00:00Z" }),
  event({ id: 3, title: "Tập huấn", all_day: true, starts_at: "2026-12-27T17:00:00Z", ends_at: "2026-12-30T17:00:00Z" }),
  event({ id: 4, title: "Trực đêm", starts_at: "2026-12-26T15:00:00Z", ends_at: "2026-12-26T23:00:00Z" }),
  event({ id: 5, title: "Đưa con đi tiêm phòng", all_day: true, time_unknown: true, starts_at: "2026-12-25T17:00:00Z", ends_at: "2026-12-26T17:00:00Z" }),
  event({ id: 6, title: "Giao ban", starts_at: "2026-12-21T01:00:00Z", ends_at: "2026-12-21T02:00:00Z", repeat: "week", repeat_weekdays: [1, 3], repeat_count: 10 }),
];

function deps(calls: string[]): ReadDeps {
  return {
    today: "2026-12-14",
    categories: CATEGORIES,
    occurrences: async (from, to) => {
      calls.push(`occurrences ${from} ${to}`);
      return EVENTS;
    },
    search: async (words) => {
      calls.push(`search ${words}`);
      return [EVENTS[5]!];
    },
    holidays: async (from, to) => {
      calls.push(`holidays ${from} ${to}`);
      return [
        { day: "2027-01-01", name: "Tết Dương lịch", kind: "nghi-le", day_off: true },
        { day: "2027-01-09", name: "Ngày truyền thống học sinh, sinh viên Việt Nam", kind: "ky-niem", day_off: false },
      ] satisfies Holiday[];
    },
  };
}

test("the assistant has only reading tools", () => {
  assert.deepEqual(
    READ_TOOLS.map((tool) => tool.function.name),
    ["lich_trong_khoang", "tim_su_kien", "ngay_le", "doi_ngay"],
  );
});

test("events of a range include the last day and read as the screens show them", async () => {
  const calls: string[] = [];
  const result = (await readExecutor(deps(calls))("lich_trong_khoang", { tu_ngay: "2026-12-21", den_ngay: "2026-12-27" })) as {
    tu_ngay: string;
    su_kien: Record<string, string>[];
  };
  assert.deepEqual(calls, ["occurrences 2026-12-21 2026-12-28"]);
  assert.equal(result.tu_ngay, "Thứ Hai, 21/12/2026");
  assert.deepEqual(result.su_kien[0], {
    ngay: "Thứ Năm, 24/12/2026",
    gio: "14:00–15:00",
    ten: "Họp chi bộ",
    danh_muc: "Công việc",
    dia_diem: "Phòng họp 2",
    ghi_chu: "Mang sổ đảng viên",
  });
  assert.deepEqual(
    result.su_kien.map((line) => line.gio),
    ["14:00–15:00", "cả ngày", "cả ngày, đến hết thứ Tư, 30/12/2026", "từ 22:00 đến 06:00 Chủ Nhật, 27/12/2026", "chưa rõ giờ", "08:00–09:00"],
  );
  assert.equal(result.su_kien[1]!.danh_muc, "Gia đình");
  assert.equal(result.su_kien[5]!.lap_lai, "Hằng tuần vào thứ Hai, thứ Tư, 10 lần");
});

test("a range is checked before anything is read", async () => {
  const calls: string[] = [];
  const execute = readExecutor(deps(calls));
  await assert.rejects(execute("lich_trong_khoang", { tu_ngay: "2026-01-01", den_ngay: "2026-12-31" }), /tối đa 92 ngày/);
  await assert.rejects(execute("lich_trong_khoang", { tu_ngay: "2026-12-27", den_ngay: "2026-12-21" }), /den_ngay phải từ tu_ngay trở đi/);
  await assert.rejects(execute("ngay_le", { tu_ngay: "2026-13-01", den_ngay: "2027-01-31" }), /ngày dương lịch có thật/);
  await assert.rejects(execute("xoa_su_kien", { id: 1 }), /Không có công cụ xoa_su_kien/);
  assert.deepEqual(calls, []);
});

test("a search returns repeating events once, with their rule and first day", async () => {
  const calls: string[] = [];
  const found = (await readExecutor(deps(calls))("tim_su_kien", { tu_khoa: "  giao ban " })) as Record<string, string>[];
  assert.deepEqual(calls, ["search giao ban"]);
  assert.equal(found[0]!.lan_dau, "Thứ Hai, 21/12/2026");
  assert.match(found[0]!.lap_lai!, /^Hằng tuần/);
  await assert.rejects(readExecutor(deps(calls))("tim_su_kien", { tu_khoa: " " }), /Thiếu từ khóa/);
});

test("holidays come with their kind and whether the day is off", async () => {
  const calls: string[] = [];
  const holidays = await readExecutor(deps(calls))("ngay_le", { tu_ngay: "2026-12-14", den_ngay: "2027-01-31" });
  assert.deepEqual(calls, ["holidays 2026-12-14 2027-01-31"]);
  assert.deepEqual(holidays, [
    { ngay: "Thứ Sáu, 01/01/2027", ten: "Tết Dương lịch", loai: "ngày lễ được nghỉ", nghi: true },
    { ngay: "Thứ Bảy, 09/01/2027", ten: "Ngày truyền thống học sinh, sinh viên Việt Nam", loai: "ngày kỷ niệm", nghi: false },
  ]);
});

test("dates are converted between the solar and the lunar calendar by the app", async () => {
  const execute = readExecutor(deps([]));
  assert.deepEqual(await execute("doi_ngay", { duong: "2027-02-06" }), { duong: "Thứ Bảy, 06/02/2027", am: "ngày 1 tháng 1 năm Đinh Mùi" });
  assert.deepEqual(await execute("doi_ngay", { am: { ngay: 10, thang: 3 } }), { duong: "Thứ Sáu, 16/04/2027", am: "ngày 10 tháng 3 năm Đinh Mùi" });
  assert.deepEqual(await execute("doi_ngay", { am: { ngay: 30, thang: 12, nam: 2026 } }), {
    duong: "Thứ Sáu, 05/02/2027",
    am: "ngày 29 tháng 12 năm Bính Ngọ",
    ghi_chu: "Tháng âm lịch này chỉ có 29 ngày nên lấy ngày 29",
  });
  await assert.rejects(execute("doi_ngay", {}), /một trong hai ô/);
  await assert.rejects(execute("doi_ngay", { duong: "2026-12-14", am: { ngay: 1, thang: 1 } }), /một trong hai ô/);
  await assert.rejects(execute("doi_ngay", { am: { ngay: 15, thang: 4, nhuan: true } }), /trong ba năm tới/);
});
