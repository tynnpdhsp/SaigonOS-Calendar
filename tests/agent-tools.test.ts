// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { test } from "node:test";
import { READ_TOOLS, readExecutor, type ReadDeps, RESULT_LIMIT } from "../web/src/agent/tools.ts";
import type { CalendarEvent, Category, Completion, Holiday, Task } from "../web/src/model/types.ts";

const CATEGORIES: Category[] = [
  { id: 3, name: "Công việc", color: "#047857", reminders: [15], all_day_reminders: [] },
  { id: 5, name: "Gia đình", color: "#b45309", reminders: [15], all_day_reminders: [] },
];

const NOW = Date.parse("2026-12-14T03:00:00Z");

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

function task(fields: Partial<Task>): Task {
  return {
    id: 1,
    category_id: 3,
    title: "Việc",
    due_date: null,
    due_time: null,
    note: null,
    reminders: [],
    repeat: null,
    repeat_every: 1,
    repeat_weekdays: null,
    repeat_count: null,
    repeat_until: null,
    repeat_start: null,
    repeat_last: null,
    done_at: null,
    ...fields,
  };
}

const EVENTS = [
  event({ title: "Họp chi bộ", place: "Phòng họp 2", note: "Mang sổ đảng viên", reminders: [15, 1440] }),
  event({ id: 2, category_id: 5, title: "Sinh nhật mẹ", all_day: true, starts_at: "2026-12-24T17:00:00Z", ends_at: "2026-12-25T17:00:00Z" }),
  event({ id: 3, title: "Tập huấn", all_day: true, starts_at: "2026-12-27T17:00:00Z", ends_at: "2026-12-30T17:00:00Z" }),
  event({ id: 4, title: "Trực đêm", starts_at: "2026-12-26T15:00:00Z", ends_at: "2026-12-26T23:00:00Z" }),
  event({ id: 5, title: "Đưa con đi tiêm phòng", all_day: true, time_unknown: true, starts_at: "2026-12-25T17:00:00Z", ends_at: "2026-12-26T17:00:00Z" }),
  event({ id: 6, title: "Giao ban", starts_at: "2026-12-21T01:00:00Z", ends_at: "2026-12-21T02:00:00Z", repeat: "week", repeat_weekdays: [1, 3], repeat_count: 10 }),
];

const TASKS = [
  task({ id: 11, title: "Gửi số liệu tháng", due_date: "2026-12-10" }),
  task({ id: 12, title: "Nộp báo cáo quý", due_date: "2026-12-18", due_time: "17:00:00", note: "Gửi bản ký số", reminders: [60] }),
  task({ id: 13, title: "Gọi điện cho nhà cung cấp", due_date: "2026-12-14", due_time: "09:00:00" }),
  task({ id: 14, category_id: 5, title: "Mua quà Tết" }),
  task({ id: 15, title: "Nộp báo cáo tháng", due_date: "2026-12-25", repeat: "month", repeat_start: "2026-11-25", reminders: [-480] }),
];

const WEEKLY = task({ id: 16, title: "Tổng hợp giao ban", due_date: "2026-12-21", repeat: "week", repeat_weekdays: [1], repeat_start: "2026-12-07" });
const DONE: Completion[] = [{ id: 21, task_id: 16, due_date: "2026-12-14", due_time: null, done_at: "2026-12-14T01:30:00Z", task: WEEKLY }];

function deps(calls: string[], changes: Partial<ReadDeps> = {}): ReadDeps {
  return {
    today: "2026-12-14",
    now: NOW,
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
    openTasks: async () => {
      calls.push("openTasks");
      return TASKS;
    },
    completionsDue: async (from, to) => {
      calls.push(`completionsDue ${from} ${to}`);
      return DONE.filter((item) => item.due_date! >= from && item.due_date! <= to);
    },
    completionsSince: async (instant) => {
      calls.push(`completionsSince ${instant}`);
      return DONE;
    },
    searchTasks: async (words) => {
      calls.push(`searchTasks ${words}`);
      return [TASKS[1]!, task({ id: 17, title: "Nộp hồ sơ thi đua", due_date: "2026-12-11", done_at: "2026-12-11T09:00:00Z" })];
    },
    files: async (ids) => {
      calls.push(`files ${ids.join(",")}`);
      return [
        { event_id: 1, name: "giay-moi-hop.pdf" },
        { event_id: 1, name: "danh-sach.xlsx" },
      ];
    },
    monthNotes: async (from, to) => {
      calls.push(`monthNotes ${from} ${to}`);
      return [{ month: "2026-12-01", content: "Hoàn thành báo cáo tổng kết trước ngày 25." }];
    },
    places: async () => {
      calls.push("places");
      return [
        { id: 1, name: "Phòng họp 2", address: "Tầng 3, nhà A" },
        { id: 2, name: "Hội trường", address: null },
      ];
    },
    ...changes,
  };
}

function plain<T>(value: T): T {
  return JSON.parse(JSON.stringify(value).replaceAll(" ", " ")) as T;
}

type Lines = Record<string, unknown>;

test("the assistant has only reading tools", () => {
  assert.deepEqual(
    READ_TOOLS.map((tool) => tool.function.name),
    ["lich_trong_khoang", "cong_viec", "tim_kiem", "ngay_le", "doi_ngay"],
  );
});

test("events of a range include the last day and read as the screens show them", async () => {
  const calls: string[] = [];
  const result = plain((await readExecutor(deps(calls))("lich_trong_khoang", { tu_ngay: "2026-12-21", den_ngay: "2026-12-27" })) as {
    tu_ngay: string;
    su_kien: Record<string, string>[];
    viec_tre_han?: unknown;
  });
  assert.deepEqual(calls, ["occurrences 2026-12-21 2026-12-28", "openTasks", "completionsDue 2026-12-21 2026-12-27", "monthNotes 2026-12-01 2026-12-01", "files 1,2,3,4,5,6", "places"]);
  assert.equal(result.tu_ngay, "Thứ Hai, 21/12/2026");
  assert.deepEqual(result.su_kien[0], {
    ngay: "Thứ Năm, 24/12/2026",
    gio: "14:00–15:00",
    ten: "Họp chi bộ",
    danh_muc: "Công việc",
    dia_diem: "Phòng họp 2",
    dia_chi: "Tầng 3, nhà A",
    ghi_chu: "Mang sổ đảng viên",
    nhac: "Trước giờ bắt đầu 15 phút; Trước giờ bắt đầu 1 ngày",
    file: "giay-moi-hop.pdf; danh-sach.xlsx",
  });
  assert.deepEqual(
    result.su_kien.map((line) => line.gio),
    ["14:00–15:00", "cả ngày", "cả ngày, đến hết thứ Tư, 30/12/2026", "từ 22:00 đến 06:00 Chủ Nhật, 27/12/2026", "chưa rõ giờ", "08:00–09:00"],
  );
  assert.equal(result.su_kien[1]!.danh_muc, "Gia đình");
  assert.equal(result.su_kien[5]!.lap_lai, "Hằng tuần vào thứ Hai, thứ Tư, 10 lần");
  assert.equal(result.viec_tre_han, undefined);
});

test("a range also has the tasks due in it, done ones included, the late ones when it has today, and the notes of its months", async () => {
  const calls: string[] = [];
  const execute = readExecutor(deps(calls, { occurrences: async () => [] }));
  const result = plain((await execute("lich_trong_khoang", { tu_ngay: "2026-12-14", den_ngay: "2026-12-20" })) as Lines);
  assert.deepEqual(calls, ["openTasks", "completionsDue 2026-12-14 2026-12-20", "monthNotes 2026-12-01 2026-12-01"]);
  assert.deepEqual(result.su_kien, []);
  assert.deepEqual(result.cong_viec, [
    { han: "Thứ Hai, 14/12/2026, 09:00", tinh_trang: "quá giờ hạn hôm nay", ten: "Gọi điện cho nhà cung cấp", danh_muc: "Công việc" },
    { han: "Thứ Hai, 14/12/2026", tinh_trang: "đã xong lúc 08:30 ngày 14/12/2026", ten: "Tổng hợp giao ban", danh_muc: "Công việc", lap_lai: "Hằng tuần vào thứ Hai" },
    {
      han: "Thứ Sáu, 18/12/2026, 17:00",
      tinh_trang: "còn 4 ngày",
      ten: "Nộp báo cáo quý",
      danh_muc: "Công việc",
      ghi_chu: "Gửi bản ký số",
      nhac: "Trước giờ hạn 1 giờ",
    },
  ]);
  assert.deepEqual(result.viec_tre_han, [{ han: "Thứ Năm, 10/12/2026", tinh_trang: "trễ hạn 4 ngày", ten: "Gửi số liệu tháng", danh_muc: "Công việc" }]);
  assert.deepEqual(result.ghi_chu_thang, [{ thang: "12/2026", noi_dung: "Hoàn thành báo cáo tổng kết trước ngày 25." }]);
  const later = plain((await execute("lich_trong_khoang", { tu_ngay: "2026-12-21", den_ngay: "2027-01-03" })) as Lines);
  assert.equal(later.viec_tre_han, undefined);
  assert.deepEqual(later.cong_viec, [
    {
      han: "Thứ Sáu, 25/12/2026",
      tinh_trang: "còn 11 ngày",
      ten: "Nộp báo cáo tháng",
      danh_muc: "Công việc",
      lap_lai: "Hằng tháng vào ngày 25",
      nhac: "Lúc 08:00 cùng ngày",
    },
  ]);
  assert.ok(calls.includes("monthNotes 2026-12-01 2027-01-01"));
});

test("every unfinished task is read in the order of its due, with the ones done in the last 30 days", async () => {
  const calls: string[] = [];
  const result = plain((await readExecutor(deps(calls))("cong_viec", {})) as { chua_xong: Record<string, string>[]; da_xong: Record<string, string>[] });
  assert.deepEqual(calls, ["openTasks", "completionsSince 2026-11-14T03:00:00.000Z"]);
  assert.deepEqual(
    result.chua_xong.map((line) => [line.ten, line.han, line.tinh_trang]),
    [
      ["Gửi số liệu tháng", "Thứ Năm, 10/12/2026", "trễ hạn 4 ngày"],
      ["Gọi điện cho nhà cung cấp", "Thứ Hai, 14/12/2026, 09:00", "quá giờ hạn hôm nay"],
      ["Nộp báo cáo quý", "Thứ Sáu, 18/12/2026, 17:00", "còn 4 ngày"],
      ["Nộp báo cáo tháng", "Thứ Sáu, 25/12/2026", "còn 11 ngày"],
      ["Mua quà Tết", "chưa có hạn", "chưa xong"],
    ],
  );
  assert.equal(result.chua_xong[4]!.danh_muc, "Gia đình");
  assert.deepEqual(result.da_xong.map((line) => line.tinh_trang), ["đã xong lúc 08:30 ngày 14/12/2026"]);
});

test("tomorrow and today read as such, and a task due today without a time is late only after the day", async () => {
  const execute = readExecutor(
    deps([], {
      openTasks: async () => [task({ id: 31, title: "Hôm nay", due_date: "2026-12-14" }), task({ id: 32, title: "Ngày mai", due_date: "2026-12-15", due_time: "08:00:00" })],
      completionsSince: async () => [],
    }),
  );
  const result = (await execute("cong_viec", {})) as { chua_xong: Record<string, string>[] };
  assert.deepEqual(result.chua_xong.map((line) => line.tinh_trang), ["tới hạn hôm nay", "tới hạn ngày mai"]);
});

test("a range is checked before anything is read", async () => {
  const calls: string[] = [];
  const execute = readExecutor(deps(calls));
  await assert.rejects(execute("lich_trong_khoang", { tu_ngay: "2026-01-01", den_ngay: "2026-12-31" }), /tối đa 92 ngày/);
  await assert.rejects(execute("lich_trong_khoang", { tu_ngay: "2026-12-27", den_ngay: "2026-12-21" }), /den_ngay phải từ tu_ngay trở đi/);
  await assert.rejects(execute("ngay_le", { tu_ngay: "2026-13-01", den_ngay: "2027-01-31" }), /ngày dương lịch có thật/);
  await assert.rejects(execute("xoa_su_kien", { id: 1 }), /Không có công cụ xoa_su_kien/);
  await assert.rejects(execute("tim_su_kien", { tu_khoa: "giao ban" }), /Không có công cụ tim_su_kien/);
  assert.deepEqual(calls, []);
});

test("a search finds events and tasks, repeating events once with their rule and first day", async () => {
  const calls: string[] = [];
  const found = plain((await readExecutor(deps(calls))("tim_kiem", { tu_khoa: "  giao ban " })) as { su_kien: Record<string, string>[]; cong_viec: Record<string, string>[] });
  assert.deepEqual(calls, ["search giao ban", "searchTasks giao ban", "files 6"]);
  assert.equal(found.su_kien[0]!.lan_dau, "Thứ Hai, 21/12/2026");
  assert.match(found.su_kien[0]!.lap_lai!, /^Hằng tuần/);
  assert.deepEqual(
    found.cong_viec.map((line) => [line.ten, line.tinh_trang]),
    [
      ["Nộp báo cáo quý", "còn 4 ngày"],
      ["Nộp hồ sơ thi đua", "đã xong lúc 16:00 ngày 11/12/2026"],
    ],
  );
  await assert.rejects(readExecutor(deps(calls))("tim_kiem", { tu_khoa: " " }), /Thiếu từ khóa/);
});

test("a result too long for one call is cut by whole lines and says what is left", async () => {
  const many = Array.from({ length: 160 }, (_, index) => event({ id: 100 + index, title: `Sự kiện ${index + 1}`, note: "Ghi chú dài. ".repeat(250) }));
  const execute = readExecutor(deps([], { occurrences: async () => many, files: async () => [], openTasks: async () => [], completionsDue: async () => [], monthNotes: async () => [] }));
  const result = (await execute("lich_trong_khoang", { tu_ngay: "2026-12-21", den_ngay: "2026-12-27" })) as { su_kien: unknown[]; con_nua: string };
  const size = JSON.stringify(result).length;
  assert.ok(size <= RESULT_LIMIT + 200, String(size));
  assert.ok(result.su_kien.length > 0 && result.su_kien.length < 150);
  assert.equal(result.con_nua, `Còn ${160 - result.su_kien.length} sự kiện chưa gửi. Hãy đọc khoảng ngắn hơn.`);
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
