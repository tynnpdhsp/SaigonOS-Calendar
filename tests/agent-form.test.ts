// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { test } from "node:test";
import { type FormContext, type FormFill, formTool, readForm } from "../web/src/agent/form.ts";
import { allDayValue } from "../web/src/utils/repeat.ts";

const CONTEXT: FormContext = {
  today: "2026-12-14",
  categories: [
    { id: 3, name: "Công việc" },
    { id: 4, name: "Cá nhân" },
    { id: 5, name: "Gia đình" },
  ],
};

function filled(args: Record<string, unknown>, context = CONTEXT): FormFill {
  const checked = readForm(args, context);
  assert.deepEqual(checked.errors, []);
  return checked.fill!;
}

function refused(args: Record<string, unknown>): string {
  const checked = readForm(args, CONTEXT);
  assert.equal(checked.fill, null);
  return checked.errors.join(" ");
}

test("the sentence of the done check fills the name, the day, the time and the place", () => {
  const fill = filled({ ten: "Họp chi bộ", danh_muc: "Công việc", kieu_gio: "co_gio", ngay: "2026-12-24", gio_bat_dau: "14:00", dia_diem: "Phòng họp 2" });
  assert.deepEqual(fill, {
    title: "Họp chi bộ",
    categoryId: 3,
    timing: "timed",
    startDay: "2026-12-24",
    startTime: "14:00",
    endDay: "2026-12-24",
    endTime: "15:00",
    repeat: null,
    repeatEvery: 1,
    repeatWeekdays: null,
    repeatCount: null,
    repeatUntil: null,
    reminders: null,
    place: "Phòng họp 2",
    note: null,
    remarks: [],
  });
});

test("a lunar day becomes the next solar day computed by the app, and a yearly lunar repeat is kept", () => {
  const fill = filled({ ten: "Giỗ ông nội", danh_muc: "gia dinh", kieu_gio: "ca_ngay", ngay_am: { ngay: 10, thang: 3 }, lap_lai: "hang_nam_am" });
  assert.equal(fill.startDay, "2027-04-16");
  assert.equal(fill.endDay, "2027-04-16");
  assert.equal(fill.categoryId, 5);
  assert.equal(fill.repeat, "lunar-year");
  assert.equal(filled({ ten: "Giỗ ông nội", kieu_gio: "ca_ngay", ngay_am: { ngay: 6, thang: 11 } }).startDay, "2026-12-14");
  assert.equal(filled({ ten: "Cúng rằm", kieu_gio: "ca_ngay", ngay_am: { ngay: 15, thang: 11, nam: 2027 } }).startDay, "2027-12-12");
});

test("a lunar day 30 in a short month falls back to day 29 and the user is told", () => {
  const fill = filled({ ten: "Cúng tất niên", kieu_gio: "ca_ngay", ngay_am: { ngay: 30, thang: 12 } });
  assert.equal(fill.startDay, "2027-02-05");
  assert.deepEqual(fill.remarks, ["Tháng 12 âm lịch của năm đó chỉ có 29 ngày nên sự kiện được đặt vào ngày 29."]);
});

test("a leap month is used only when the source says so, and a missing one goes back to the model", () => {
  assert.equal(filled({ ten: "Cúng rằm", kieu_gio: "ca_ngay", ngay_am: { ngay: 15, thang: 5, nhuan: true } }).startDay, "2028-07-07");
  assert.equal(filled({ ten: "Cúng rằm", kieu_gio: "ca_ngay", ngay_am: { ngay: 15, thang: 5 } }).startDay, "2027-06-19");
  assert.match(refused({ ten: "Cúng rằm", kieu_gio: "ca_ngay", ngay_am: { ngay: 15, thang: 4, nhuan: true } }), /Không có ngày 15 tháng 4 nhuận âm lịch trong ba năm tới/);
  assert.match(refused({ ten: "Cúng rằm", kieu_gio: "ca_ngay", ngay_am: { ngay: 15, thang: 4, nhuan: true, nam: 2027 } }), /Năm 2027 không có ngày 15 tháng 4 nhuận âm lịch/);
});

test("weekly repeats keep the chosen weekdays, and an empty choice takes the weekday of the first day", () => {
  const fill = filled({ ten: "Học tiếng Anh", kieu_gio: "co_gio", ngay: "2026-12-14", gio_bat_dau: "19:00", gio_ket_thuc: "20:30", lap_lai: "hang_tuan", cac_thu: ["thu_tu", "thu_hai", "thu_tu"], so_lan: 20 });
  assert.deepEqual([fill.repeat, fill.repeatWeekdays, fill.repeatCount, fill.repeatUntil, fill.endTime], ["week", [1, 3], 20, null, "20:30"]);
  assert.deepEqual(filled({ ten: "Chạy bộ", kieu_gio: "chua_ro_gio", ngay: "2026-12-19", lap_lai: "hang_tuan" }).repeatWeekdays, [6]);
  const until = filled({ ten: "Trực cơ quan", kieu_gio: "ca_ngay", ngay: "2027-01-04", lap_lai: "hang_thang", lap_moi: 2, lap_den: "2027-12-31" });
  assert.deepEqual([until.repeat, until.repeatEvery, until.repeatUntil, until.repeatWeekdays], ["month", 2, "2027-12-31", null]);
});

test("events over several days and over midnight end on the right day", () => {
  const trip = filled({ ten: "Đi công tác Hà Nội", kieu_gio: "ca_ngay", ngay: "2027-01-20", so_ngay: 3 });
  assert.deepEqual([trip.startDay, trip.endDay, trip.startTime, trip.endTime], ["2027-01-20", "2027-01-22", null, null]);
  const night = filled({ ten: "Trực đêm", kieu_gio: "co_gio", ngay: "2026-12-31", gio_bat_dau: "22:00", gio_ket_thuc: "06:00", so_ngay: 2 });
  assert.deepEqual([night.startDay, night.startTime, night.endDay, night.endTime], ["2026-12-31", "22:00", "2027-01-01", "06:00"]);
  const late = filled({ ten: "Xem bắn pháo hoa", kieu_gio: "co_gio", ngay: "2026-12-31", gio_bat_dau: "23:30" });
  assert.deepEqual([late.endDay, late.endTime], ["2027-01-01", "00:30"]);
  const course = filled({ ten: "Tập huấn", kieu_gio: "co_gio", ngay: "2027-03-08", gio_bat_dau: "08:00", gio_ket_thuc: "17:00", so_ngay: 3 });
  assert.deepEqual([course.endDay, course.endTime], ["2027-03-10", "17:00"]);
});

test("reminders are read only when the source asks for them, in the form the event needs", () => {
  assert.deepEqual(filled({ ten: "Khám răng", kieu_gio: "co_gio", ngay: "2026-12-18", gio_bat_dau: "09:00", nhac_truoc_phut: [60, 15, 60] }).reminders, [15, 60]);
  assert.deepEqual(filled({ ten: "Sinh nhật vợ", kieu_gio: "ca_ngay", ngay: "2027-05-20", nhac_luc: [{ truoc_ngay: 1, gio: "20:00" }] }).reminders, [allDayValue(1, 20 * 60)]);
  assert.equal(filled({ ten: "Sinh nhật vợ", kieu_gio: "ca_ngay", ngay: "2027-05-20", nhac_truoc_phut: [30] }).reminders, null);
  assert.match(refused({ ten: "Khám răng", kieu_gio: "co_gio", ngay: "2026-12-18", gio_bat_dau: "09:00", nhac_truoc_phut: [20000] }), /nhac_truoc_phut/);
});

test("wrong answers of the model go back to it with what to fix", () => {
  assert.match(refused({ kieu_gio: "co_gio", ngay: "2026-12-24", gio_bat_dau: "14:00" }), /Thiếu tên sự kiện/);
  assert.match(refused({ ten: "x".repeat(201), kieu_gio: "ca_ngay", ngay: "2026-12-24" }), /rút gọn còn tối đa 200 ký tự/);
  assert.match(refused({ ten: "Họp", kieu_gio: "buoi_chieu", ngay: "2026-12-24" }), /kieu_gio phải là co_gio, ca_ngay hoặc chua_ro_gio/);
  assert.match(refused({ ten: "Họp", kieu_gio: "ca_ngay" }), /Thiếu ngày bắt đầu/);
  assert.match(refused({ ten: "Họp", kieu_gio: "ca_ngay", ngay: "2027-02-29" }), /2027-02-29 không hợp lệ/);
  assert.match(refused({ ten: "Họp", kieu_gio: "ca_ngay", ngay: "24/12/2026" }), /dạng YYYY-MM-DD/);
  assert.match(refused({ ten: "Họp", kieu_gio: "ca_ngay", ngay: "2026-12-24", ngay_am: { ngay: 15, thang: 11 } }), /Chỉ ghi một trong hai ô ngay hoặc ngay_am/);
  assert.match(refused({ ten: "Họp", kieu_gio: "co_gio", ngay: "2026-12-24" }), /cần gio_bat_dau/);
  assert.match(refused({ ten: "Họp", kieu_gio: "co_gio", ngay: "2026-12-24", gio_bat_dau: "14h" }), /cần gio_bat_dau dạng HH:MM/);
  assert.match(refused({ ten: "Họp", kieu_gio: "co_gio", ngay: "2026-12-24", gio_bat_dau: "14:00", gio_ket_thuc: "13:00" }), /qua nửa đêm thì so_ngay là 2/);
  assert.match(refused({ ten: "Đi công tác", kieu_gio: "co_gio", ngay: "2026-12-24", gio_bat_dau: "08:00", so_ngay: 3 }), /cần gio_ket_thuc/);
  assert.match(refused({ ten: "Đi khám", kieu_gio: "chua_ro_gio", ngay: "2026-12-24", so_ngay: 2 }), /chua_ro_gio chỉ dùng cho việc trong một ngày/);
  assert.match(refused({ ten: "Họp", kieu_gio: "ca_ngay", ngay: "2026-12-24", lap_lai: "hang_tuan", cac_thu: ["thu_8"] }), /cac_thu chỉ gồm/);
  assert.match(refused({ ten: "Họp", kieu_gio: "ca_ngay", ngay: "2026-12-24", lap_lai: "hang_quy" }), /lap_lai chỉ nhận/);
  assert.match(refused({ ten: "Họp", kieu_gio: "ca_ngay", ngay: "2026-12-24", lap_lai: "hang_thang", so_lan: 5, lap_den: "2027-06-30" }), /so_lan hoặc lap_den/);
  assert.match(refused({ ten: "Họp", kieu_gio: "ca_ngay", ngay: "2026-12-24", lap_lai: "hang_thang", lap_den: "2026-12-01" }), /lap_den phải từ ngày bắt đầu trở đi/);
});

test("an unknown category is left to the form, and place and note are trimmed to what the form takes", () => {
  const fill = filled({ ten: " Họp lớp ", danh_muc: "Bạn bè", kieu_gio: "ca_ngay", ngay: "2027-01-30", dia_diem: `  ${"a".repeat(320)}`, ghi_chu: "b".repeat(4100) });
  assert.equal(fill.title, "Họp lớp");
  assert.equal(fill.categoryId, null);
  assert.equal(fill.place?.length, 300);
  assert.equal(fill.note?.length, 4000);
});

test("the name and the place start with a capital letter even when the sentence does not", () => {
  const fill = filled({ ten: "họp chi bộ", kieu_gio: "co_gio", ngay: "2026-12-24", gio_bat_dau: "14:00", dia_diem: "đình làng" });
  assert.deepEqual([fill.title, fill.place], ["Họp chi bộ", "Đình làng"]);
});

test("the form tool offers only the categories of the user", () => {
  const spec = formTool(["Công việc", "Gia đình"]);
  const properties = spec.function.parameters.properties as Record<string, { enum?: string[] }>;
  assert.equal(spec.function.name, "dien_form");
  assert.deepEqual(properties.danh_muc!.enum, ["Công việc", "Gia đình"]);
  assert.deepEqual(properties.kieu_gio!.enum, ["co_gio", "ca_ngay", "chua_ro_gio"]);
  assert.equal("enum" in (formTool([]).function.parameters.properties as Record<string, object>).danh_muc!, false);
});
