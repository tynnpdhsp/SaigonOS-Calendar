// SPDX-License-Identifier: Apache-2.0
import type { Repeat } from "../../web/src/model/types.ts";
import { addDays, dayKey, longDate, parseDay, shiftMonth, shortDate, vnInstant } from "../../web/src/utils/dates.ts";
import { lunarOf } from "../../web/src/utils/lunarText.ts";
import { allDayValue, firstOn } from "../../web/src/utils/repeat.ts";

export const EMAIL_DOMAIN = "example.com";

export interface Account {
  username: string;
  family: string;
  given: string;
  title: string;
  roles: string[];
}

export interface SampleRule {
  kind: Repeat;
  every: number;
  weekdays: number[] | null;
  count: number | null;
  until: string | null;
}

export interface SampleEvent {
  category: string;
  title: string;
  allDay: boolean;
  start: string;
  end: string;
  place: string | null;
  note: string | null;
  repeat: SampleRule | null;
  reminders: number[];
  timeUnknown: boolean;
}

export interface SampleTask {
  category: string;
  title: string;
  due: string | null;
  time: string | null;
  note: string | null;
  repeat: SampleRule | null;
  reminders: number[];
  done: string[];
}

export interface SampleMove {
  series: string;
  day: string;
  event: SampleEvent;
}

export interface SampleSettings {
  morning: string | null;
  weekStart: 1 | 7;
}

export interface SampleFile {
  name: string;
  type: string;
  content: string;
}

export interface SampleAttachment {
  title: string;
  files: SampleFile[];
}

export interface SampleBanner {
  month: number;
  file: string;
  focus: number;
}

export interface Calendar {
  account: Account;
  categories: [string, string][];
  places: [string, string | null][];
  events: SampleEvent[];
  skips: [string, string][];
  moves: SampleMove[];
  notes: [string, string][];
  tasks: SampleTask[];
  settings: SampleSettings;
  attachments: SampleAttachment[];
  banner: SampleBanner | null;
}

export interface Plan {
  today: string;
  months: string[];
  calendars: Calendar[];
  cases: string[];
}

export const ACCOUNTS: Account[] = [
  { username: "nthuong", family: "Nguyễn", given: "Thu Hương", title: "Người dùng", roles: ["calendar.nguoi-dung"] },
  { username: "pmquang", family: "Phạm", given: "Minh Quang", title: "Quản trị viên", roles: ["calendar.nguoi-dung", "calendar.quan-tri"] },
];

const DEFAULT_CATEGORIES: [string, string][] = [
  ["Công việc", "#047857"],
  ["Cá nhân", "#0e7490"],
  ["Gia đình", "#b45309"],
  ["Ghi chú", "#475569"],
];

const OFFICE = "Trụ sở cơ quan, số 1 đường A, tỉnh X";
const LONG_TITLE = "Hội nghị trực tuyến toàn quốc về ứng dụng công nghệ thông tin trong cải cách thủ tục hành chính";

interface Month {
  year: number;
  month: number;
}

function monthText({ year, month }: Month): string {
  return `${month}/${year}`;
}

function timed(category: string, title: string, day: string, from: string, to: string, place: string | null = null, note: string | null = null, endDay = day): SampleEvent {
  return { category, title, allDay: false, start: vnInstant(day, from), end: vnInstant(endDay, to), place, note, repeat: null, reminders: [], timeUnknown: false };
}

function allDay(category: string, title: string, first: string, last: string, place: string | null = null, note: string | null = null): SampleEvent {
  return { category, title, allDay: true, start: vnInstant(first), end: vnInstant(addDays(last, 1)), place, note, repeat: null, reminders: [], timeUnknown: false };
}

function unknown(category: string, title: string, day: string, place: string | null = null): SampleEvent {
  return { ...allDay(category, title, day, day, place), timeUnknown: true };
}

function every(event: SampleEvent, kind: Repeat, rule: Partial<SampleRule> = {}): SampleEvent {
  return { ...event, repeat: { kind, every: 1, weekdays: null, count: null, until: null, ...rule } };
}

function remind(event: SampleEvent, ...reminders: number[]): SampleEvent {
  return { ...event, reminders };
}

function job(category: string, title: string, due: string | null, time: string | null = null, extra: Partial<SampleTask> = {}): SampleTask {
  return { category, title, due, time, note: null, repeat: null, reminders: [], done: [], ...extra };
}

function passed(first: string, today: string, next: (day: string) => string): string[] {
  const days: string[] = [];
  for (let day = first; day < today; day = next(day)) {
    days.push(day);
  }
  return days;
}

function lunarDayFrom(start: string, lunarDay: number): string {
  for (let offset = 0; offset < 31; offset += 1) {
    const key = addDays(start, offset);
    if (lunarOf(key).day === lunarDay) {
      return key;
    }
  }
  return start;
}

export function buildPlan(today: string): Plan {
  const current = parseDay(today);
  const previous = shiftMonth(current.year, current.month, -1);
  const next = shiftMonth(current.year, current.month, 1);
  const on = (day: number) => dayKey(current.year, current.month, day);
  const before = (day: number) => dayKey(previous.year, previous.month, day);
  const after = (day: number) => dayKey(next.year, next.month, day);
  const last = addDays(after(1), -1);
  const meeting = (day: string) => remind(timed("Công việc", "Họp giao ban tuần", day, "07:30", "08:00", "Phòng họp tầng 3"), 15);
  const skipped = firstOn(on(8), [1]);
  const weekly = firstOn(addDays(today, -21), [5]);
  const monday = firstOn(addDays(today, -14), [1]);
  const moved = firstOn(on(19), [1]);

  const thuong: Calendar = {
    account: ACCOUNTS[0]!,
    categories: [...DEFAULT_CATEGORIES, ["Học tập", "#3f6212"]],
    places: [
      ["Phòng họp tầng 3", OFFICE],
      ["Hội trường A", OFFICE],
      ["Trung tâm Hội nghị tỉnh", "Số 5 đường B, tỉnh X"],
      ["Bệnh viện Đa khoa tỉnh", "Số 10 đường C, tỉnh X"],
      ["Sở Tài chính", "Số 8 đường D, tỉnh X"],
      ["Trường tiểu học của con", null],
      ["Nhà ngoại", "Xã Y, tỉnh X"],
      ["Câu lạc bộ tiếng Anh", "Số 20 đường E, tỉnh X"],
    ],
    events: [
      timed("Công việc", "Họp giao ban đầu tháng", before(2), "08:00", "09:30", "Phòng họp tầng 3"),
      timed("Học tập", "Học tiếng Anh", before(10), "19:30", "21:00", "Câu lạc bộ tiếng Anh"),
      allDay("Cá nhân", "Sinh nhật bạn thân", before(18), before(18)),
      allDay("Gia đình", "Du lịch cùng gia đình", before(21), before(22), "Khu du lịch biển, tỉnh X"),
      remind(timed("Công việc", "Họp giao ban đầu tháng", on(2), "08:00", "09:30", "Phòng họp tầng 3"), 15),
      timed("Học tập", "Học tiếng Anh", on(3), "19:30", "21:00", "Câu lạc bộ tiếng Anh"),
      remind(every(allDay("Gia đình", "Sinh nhật mẹ", on(5), on(5), null, "Đặt bánh kem trước một ngày."), "year"), allDayValue(1, 17 * 60)),
      allDay("Công việc", "Tập huấn chuyển đổi số", on(8), on(12), "Trung tâm Hội nghị tỉnh"),
      remind(
        timed("Công việc", "Làm việc với Sở Tài chính", on(10), "14:00", "16:00", "Sở Tài chính", "Mang theo hồ sơ dự toán và biên bản họp tháng trước."),
        30,
        1440,
      ),
      timed("Gia đình", "Đi siêu thị", on(13), "08:00", "09:00"),
      timed("Gia đình", "Ăn tối cùng gia đình", on(14), "18:30", "20:00"),
      remind(timed("Công việc", "Họp Hội đồng thi đua", on(15), "08:30", "11:00", "Phòng họp tầng 3"), 15),
      timed("Công việc", "Gọi điện cho nhà cung cấp", on(15), "13:30", "14:00"),
      remind(timed("Cá nhân", "Khám sức khỏe định kỳ", on(15), "15:00", "16:30", "Bệnh viện Đa khoa tỉnh"), 60, 1440),
      timed("Gia đình", "Đón con", on(15), "17:00", "17:30", "Trường tiểu học của con"),
      timed("Học tập", "Học tiếng Anh", on(15), "19:30", "21:00", "Câu lạc bộ tiếng Anh"),
      timed("Công việc", "Đi công tác", on(16), "06:00", "20:00", null, "Xe đón lúc 05:45 tại trụ sở cơ quan.", on(17)),
      remind(unknown("Công việc", "Họp chi bộ", on(17), "Phòng họp tầng 3"), allDayValue(0, 7 * 60)),
      allDay("Cá nhân", "Nghỉ phép về quê", on(18), on(20), "Nhà ngoại"),
      unknown("Gia đình", "Đưa con đi tiêm phòng", on(19)),
      allDay("Gia đình", "Đám cưới em họ", on(20), on(21), "Nhà ngoại"),
      timed("Công việc", LONG_TITLE, on(22), "09:00", "11:30", "Hội trường A"),
      allDay("Công việc", "Chuẩn bị báo cáo tổng kết", addDays(last, -1), after(2)),
      remind(timed("Công việc", "Gửi kế hoạch cho phòng Tổ chức", today, "10:00", "10:30"), 15),
      timed("Công việc", "Họp triển khai kế hoạch", after(4), "08:00", "11:00", "Phòng họp tầng 3"),
      timed("Học tập", "Học tiếng Anh", after(5), "19:30", "21:00", "Câu lạc bộ tiếng Anh"),
      remind(timed("Gia đình", "Họp phụ huynh", after(9), "08:00", "10:00", "Trường tiểu học của con"), 1440),
      allDay("Gia đình", "Về quê thăm ông bà", after(16), after(18), "Nhà ngoại"),
      every(meeting(firstOn(before(1), [1])), "week", { weekdays: [1] }),
      remind(every(timed("Gia đình", "Thắp hương ngày rằm", lunarDayFrom(before(1), 15), "18:00", "18:30"), "lunar-month"), 30),
      remind(every(allDay("Gia đình", "Giỗ ông nội", on(24), on(24), "Nhà ngoại"), "lunar-year"), allDayValue(1, 20 * 60), allDayValue(0, 6 * 60)),
      remind(
        every(timed("Học tập", "Lớp kỹ năng mềm", firstOn(on(2), [3]), "18:00", "19:30", "Câu lạc bộ tiếng Anh"), "week", { weekdays: [3], count: 6 }),
        60,
      ),
    ],
    tasks: [
      job("Công việc", "Nộp báo cáo kết quả tập huấn", addDays(today, -2)),
      job("Công việc", "Gửi số liệu thống kê cho phòng Tổng hợp", today, "16:00", { reminders: [60] }),
      job("Công việc", "Ký xác nhận bảng chấm công", today),
      job("Công việc", "Nộp hồ sơ thi đua cuối năm", addDays(today, 3), "17:00", {
        note: "Gồm báo cáo thành tích, bản đăng ký thi đua và ý kiến của phòng.",
        reminders: [60, 1440],
      }),
      job("Gia đình", "Đóng học phí cho con", addDays(today, 5), null, { reminders: [allDayValue(1, 8 * 60)] }),
      job("Cá nhân", "Gia hạn hộ chiếu", addDays(today, 40), null, { reminders: [allDayValue(7, 8 * 60)] }),
      job("Học tập", "Đọc tài liệu bồi dưỡng kiến thức quốc phòng", null),
      job("Công việc", "Sắp xếp lại tủ hồ sơ", null),
      job("Công việc", "Gửi lịch công tác tuần", weekly, "16:00", {
        reminders: [60],
        repeat: { kind: "week", every: 1, weekdays: [5], count: null, until: null },
        done: passed(weekly, today, (day) => addDays(day, 7)),
      }),
      job("Công việc", "Nộp báo cáo tháng", before(25), null, {
        reminders: [allDayValue(1, 17 * 60)],
        repeat: { kind: "month", every: 1, weekdays: null, count: null, until: null },
        done: [before(25), on(25)].filter((day) => day < today),
      }),
      job("Công việc", "Nộp phiếu đánh giá, xếp loại công chức", addDays(today, -4), null, { done: [addDays(today, -4)] }),
      job("Cá nhân", "Gửi hồ sơ khám sức khỏe định kỳ", addDays(today, -6), null, { done: [addDays(today, -6)] }),
    ],
    skips: [["Họp giao ban tuần", skipped]],
    moves: [{ series: "Họp giao ban tuần", day: moved, event: { ...meeting(addDays(moved, 1)), start: vnInstant(addDays(moved, 1), "14:00"), end: vnInstant(addDays(moved, 1), "14:30"), note: "Dời sang chiều thứ Ba." } }],
    notes: [
      [on(1), "Hoàn thành báo cáo tổng kết trước ngày 25.\nĐăng ký khám sức khỏe cho cả nhà.\nMua quà sinh nhật cho mẹ."],
      [after(1), "Đăng ký lớp học bơi cho con."],
    ],
    settings: { morning: "06:30", weekStart: 1 },
    attachments: [
      {
        title: "Làm việc với Sở Tài chính",
        files: [
          {
            name: "Nội dung cần trao đổi.txt",
            type: "text/plain",
            content: "Nội dung làm việc với Sở Tài chính\n\n1. Dự toán kinh phí chuyển đổi số năm sau.\n2. Thời hạn nộp hồ sơ đề nghị cấp kinh phí.\n3. Mẫu biểu báo cáo quyết toán.\n",
          },
          {
            name: "Dự toán kinh phí.csv",
            type: "text/csv",
            content: "\ufeffNội dung,Số tiền (đồng)\nMua sắm thiết bị,120000000\nTập huấn,35000000\nThuê phần mềm,48000000\n",
          },
        ],
      },
      {
        title: "Họp phụ huynh",
        files: [
          {
            name: "Giấy mời họp phụ huynh.txt",
            type: "text/plain",
            content: `Kính mời quý phụ huynh dự họp phụ huynh học sinh lớp 3A.\nThời gian: 08:00, ${longDate(after(9)).replace("Thứ", "thứ")}.\nĐịa điểm: phòng học lớp 3A.\n`,
          },
        ],
      },
    ],
    banner: { month: current.month, file: current.month === 7 ? "06.webp" : "07.webp", focus: 60 },
  };

  const quang: Calendar = {
    account: ACCOUNTS[1]!,
    categories: DEFAULT_CATEGORIES,
    places: [
      ["Phòng họp tầng 3", OFFICE],
      ["Hội trường A", OFFICE],
      ["Phòng tiếp công dân", OFFICE],
      ["Sân bóng cơ quan", OFFICE],
      ["Trung tâm Hội nghị tỉnh", "Số 5 đường B, tỉnh X"],
      ["Bệnh viện Đa khoa tỉnh", "Số 10 đường C, tỉnh X"],
      ["Nhà nội", "Xã Z, tỉnh X"],
    ],
    events: [
      timed("Công việc", "Hội nghị sơ kết quý", before(5), "08:00", "11:00", "Hội trường A"),
      allDay("Công việc", "Kiểm tra cơ sở tại tỉnh X", before(12), before(13)),
      timed("Cá nhân", "Liên hoan cơ quan", before(20), "18:00", "21:00"),
      timed("Công việc", "Họp giao ban đầu tháng", on(2), "08:00", "09:30", "Phòng họp tầng 3"),
      allDay("Công việc", "Hội nghị cán bộ, công chức", on(4), on(5), "Hội trường A"),
      timed("Công việc", "Duyệt kế hoạch công tác năm sau", on(7), "14:00", "16:30", "Phòng họp tầng 3", "Đọc trước dự thảo do các phòng gửi."),
      remind(every(allDay("Gia đình", "Sinh nhật vợ", on(8), on(8), null, "Đặt hoa và bàn ăn tối."), "year"), allDayValue(1, 17 * 60)),
      remind(timed("Công việc", "Làm việc với đoàn kiểm tra", on(9), "09:00", "11:00", "Phòng họp tầng 3"), 30),
      timed("Công việc", "Rà soát lịch nghỉ lễ, tết năm sau", on(10), "14:00", "16:00", null, "Đối chiếu với thông báo của Bộ Nội vụ trên trang Lịch nghỉ lễ, tết."),
      remind(every(allDay("Gia đình", "Giỗ bà nội", on(11), on(11), "Nhà nội"), "lunar-year"), allDayValue(1, 20 * 60)),
      remind(timed("Công việc", "Họp Hội đồng thi đua", on(15), "08:30", "10:30", "Phòng họp tầng 3"), 15),
      timed("Công việc", "Ký duyệt hồ sơ", on(15), "10:30", "11:30"),
      timed("Công việc", "Gặp trưởng các phòng", on(15), "14:00", "15:00", "Phòng họp tầng 3"),
      timed("Gia đình", "Đón con", on(15), "17:00", "17:30"),
      allDay("Công việc", "Đi công tác tỉnh X", on(16), on(18), null, "Xe đón lúc 06:00 tại trụ sở cơ quan."),
      timed("Cá nhân", "Đá bóng với đồng nghiệp", on(19), "16:00", "18:00", "Sân bóng cơ quan"),
      allDay("Gia đình", "Kỷ niệm ngày cưới", on(20), on(20)),
      remind(timed("Cá nhân", "Khám sức khỏe định kỳ", on(21), "07:00", "08:00", "Bệnh viện Đa khoa tỉnh"), 60, 1440),
      unknown("Công việc", "Gặp gỡ doanh nghiệp", on(22)),
      timed("Cá nhân", "Họp lớp đại học", on(23), "19:00", "21:00"),
      remind(timed("Công việc", "Hội nghị tổng kết năm", on(24), "08:00", "11:30", "Hội trường A"), 1440),
      timed("Công việc", "Họp triển khai nhiệm vụ năm mới", after(4), "08:00", "09:30", "Phòng họp tầng 3"),
      allDay("Công việc", "Tập huấn nghiệp vụ", after(10), after(11), "Trung tâm Hội nghị tỉnh"),
      timed("Gia đình", "Đưa cả nhà về quê", after(18), "07:00", "10:00", "Nhà nội"),
      remind(every(timed("Công việc", "Họp giao ban lãnh đạo", firstOn(before(1), [1]), "08:00", "09:00", "Phòng họp tầng 3"), "week", { weekdays: [1] }), 15),
      every(timed("Công việc", "Tiếp công dân", firstOn(before(1), [4]), "08:00", "11:00", "Phòng tiếp công dân"), "week", { weekdays: [4] }),
      remind(every(timed("Công việc", "Sinh hoạt chi bộ", before(3), "14:00", "16:00", "Phòng họp tầng 3"), "month"), 1440),
      every(timed("Gia đình", "Thắp hương mùng một", lunarDayFrom(before(1), 1), "18:00", "18:30"), "lunar-month"),
    ],
    tasks: [
      job("Công việc", "Phê duyệt danh sách khen thưởng cuối năm", addDays(today, -1)),
      job("Công việc", "Ký duyệt kế hoạch công tác năm sau", addDays(today, 2), "10:00", { reminders: [60] }),
      job("Công việc", "Gửi báo cáo tổng kết năm cho UBND tỉnh X", addDays(today, 10), null, { reminders: [allDayValue(2, 8 * 60)] }),
      job("Công việc", "Duyệt báo cáo tuần của các phòng", monday, "11:00", {
        reminders: [30],
        repeat: { kind: "week", every: 1, weekdays: [1], count: null, until: null },
        done: passed(monday, today, (day) => addDays(day, 7)),
      }),
      job("Công việc", "Chuẩn bị bài phát biểu tại hội nghị tổng kết", null),
      job("Công việc", "Duyệt lịch trực Tết của cơ quan", addDays(today, -3), null, { done: [addDays(today, -3)] }),
    ],
    skips: [],
    moves: [],
    notes: [
      [on(1), "Nhập lịch nghỉ lễ, tết của năm sau khi Bộ Nội vụ công bố."],
      [after(1), "Chuẩn bị báo cáo năm và kế hoạch công tác quý I."],
    ],
    settings: { morning: null, weekStart: 7 },
    attachments: [],
    banner: null,
  };

  const shown = monthText(current);
  return {
    today,
    months: [previous, current, next].map(monthText),
    calendars: [thuong, quang],
    cases: [
      `Ngày ${shortDate(on(15))} có 5 sự kiện có giờ. Ô ngày không đủ chỗ thì hiện dòng "+N mục khác".`,
      `Hai sự kiện cả ngày "Nghỉ phép về quê" và "Đám cưới em họ" chồng lên nhau ngày ${shortDate(on(20))}.`,
      `Sự kiện "Đi công tác" có giờ, kéo qua nửa đêm từ ${shortDate(on(16))} đến ${shortDate(on(17))}.`,
      `Sự kiện "Họp chi bộ" ngày ${shortDate(on(17))} và "Đưa con đi tiêm phòng" ngày ${shortDate(on(19))} chưa rõ giờ.`,
      `Sự kiện "Chuẩn bị báo cáo tổng kết" kéo từ tháng ${shown} sang tháng ${monthText(next)}.`,
      `Sự kiện có tên dài ngày ${shortDate(on(22))} và sự kiện có ghi chú "Làm việc với Sở Tài chính" ngày ${shortDate(on(10))}.`,
      `Hôm nay có sự kiện "Gửi kế hoạch cho phòng Tổ chức".`,
      `Tháng ${shown} có ghi chú cho tháng ba dòng. Danh mục Học tập do người dùng tự thêm.`,
      `Chuỗi "Họp giao ban tuần" lặp mỗi thứ Hai, bỏ lần ngày ${shortDate(skipped)} và dời lần ngày ${shortDate(moved)} sang chiều thứ Ba.`,
      `"Thắp hương ngày rằm" lặp hằng tháng theo âm lịch. "Giỗ ông nội" ngày ${shortDate(on(24))} lặp hằng năm theo âm lịch.`,
      `"Sinh nhật mẹ" lặp hằng năm, "Lớp kỹ năng mềm" lặp mỗi thứ Tư, 6 lần.`,
      "Nhiều sự kiện có mốc nhắc. Tài khoản nthuong nhận tin buổi sáng lúc 06:30.",
      `Sự kiện "Làm việc với Sở Tài chính" có 2 file đính kèm. Sự kiện "Họp phụ huynh" tháng ${monthText(next)} có giấy mời đính kèm.`,
      `Lịch tháng ${shown} dùng ảnh bìa riêng thay cho ảnh bìa mặc định.`,
      `Việc cần làm của nthuong có việc trễ hạn "Nộp báo cáo kết quả tập huấn", hai việc tới hạn hôm nay, việc trong 7 ngày tới, việc hạn sau 40 ngày và hai việc chưa có hạn.`,
      `Việc "Gửi lịch công tác tuần" lặp mỗi thứ Sáu và việc "Nộp báo cáo tháng" lặp ngày 25 hằng tháng đã xong các lần trước. Hai việc khác đã xong trong tuần này.`,
      "Tài khoản pmquang có lịch của một người quản lý, giao ban lãnh đạo mỗi thứ Hai và tiếp công dân mỗi thứ Năm. Tài khoản nhập được lịch nghỉ lễ, tết, lịch tháng bắt đầu tuần từ Chủ Nhật.",
      `Việc cần làm của pmquang có việc trễ hạn, việc lặp mỗi thứ Hai "Duyệt báo cáo tuần của các phòng" và một việc đã xong.`,
    ],
  };
}

function text(value: string | null): string {
  return value === null ? "NULL" : `'${value.replaceAll("'", "''")}'`;
}

function list(values: number[] | null): string {
  return values === null ? "NULL" : `'{${values.join(",")}}'`;
}

function row(event: SampleEvent): string {
  const rule = event.repeat;
  return `(${[
    text(event.category),
    text(event.title),
    event.allDay,
    text(event.start),
    text(event.end),
    text(event.place),
    text(event.note),
    text(rule?.kind ?? null),
    rule?.every ?? 1,
    list(rule?.weekdays ?? null),
    rule?.count ?? "NULL",
    text(rule?.until ?? null),
    list(event.reminders),
    event.timeUnknown,
  ].join(", ")})`;
}

function jobRow(task: SampleTask): string {
  const rule = task.repeat;
  return `(${[
    text(task.category),
    text(task.title),
    text(task.due),
    text(task.time),
    text(task.note),
    list(task.reminders),
    text(rule?.kind ?? null),
    rule?.every ?? 1,
    list(rule?.weekdays ?? null),
    rule?.count ?? "NULL",
    text(rule?.until ?? null),
  ].join(", ")})`;
}

const EVENT_COLUMNS = "category, title, all_day, starts_at, ends_at, place, note, repeat, repeat_every, repeat_weekdays, repeat_count, repeat_until, reminders, time_unknown";
const EVENT_VALUES = `sample.title, sample.all_day, sample.starts_at::timestamptz, sample.ends_at::timestamptz, sample.place, sample.note,
    sample.repeat, sample.repeat_every::smallint, sample.repeat_weekdays::smallint[], sample.repeat_count::smallint, sample.repeat_until::date, sample.reminders::integer[],
    sample.time_unknown`;

export function renderSql(plan: Plan, ids: Map<string, string>): string {
  return plan.calendars
    .map((calendar) => {
      const { username, roles } = calendar.account;
      const claims = JSON.stringify({ sub: ids.get(username), azp: "calendar", preferred_username: username, realm_access: { roles } });
      const categories = calendar.categories
        .map(
          ([name, color]) =>
            `INSERT INTO categories (name, color) SELECT ${text(name)}, ${text(color)} WHERE NOT EXISTS (SELECT FROM categories WHERE lower(name) = lower(${text(name)}));`,
        )
        .join("\n");
      const places = calendar.places.map(([name, address]) => `(${text(name)}, ${text(address)})`).join(",\n    ");
      const events = calendar.events.map(row).join(",\n    ");
      const skips = calendar.skips.length
        ? `INSERT INTO skipped_days (event_id, day)
SELECT series.id, sample.day::date
FROM (VALUES
    ${calendar.skips.map(([title, day]) => `(${text(title)}, ${text(day)})`).join(",\n    ")}
) AS sample (title, day)
JOIN events AS series ON series.title = sample.title AND series.repeat IS NOT NULL;`
        : "";
      const moves = calendar.moves.length
        ? `INSERT INTO events (category_id, title, all_day, starts_at, ends_at, place, note, repeat, repeat_every, repeat_weekdays, repeat_count, repeat_until, reminders, time_unknown, series_id, replaces)
SELECT categories.id, ${EVENT_VALUES}, series.id, sample.day::date
FROM (VALUES
    ${calendar.moves.map((move) => `(${text(move.series)}, ${text(move.day)}, ${row(move.event).slice(1)}`).join(",\n    ")}
) AS sample (series_title, day, ${EVENT_COLUMNS})
JOIN categories ON lower(categories.name) = lower(sample.category)
JOIN events AS series ON series.title = sample.series_title AND series.repeat IS NOT NULL;`
        : "";
      const notes = calendar.notes.map(([month, content]) => `SELECT save_month_note(${text(month)}, ${text(content)});`).join("\n");
      const tasks = calendar.tasks.length
        ? `INSERT INTO tasks (category_id, title, due_date, due_time, note, reminders, repeat, repeat_every, repeat_weekdays, repeat_count, repeat_until)
SELECT categories.id, sample.title, sample.due_date::date, sample.due_time::time, sample.note, sample.reminders::integer[], sample.repeat,
    sample.repeat_every::smallint, sample.repeat_weekdays::smallint[], sample.repeat_count::smallint, sample.repeat_until::date
FROM (VALUES
    ${calendar.tasks.map(jobRow).join(",\n    ")}
) AS sample (category, title, due_date, due_time, note, reminders, repeat, repeat_every, repeat_weekdays, repeat_count, repeat_until)
JOIN categories ON lower(categories.name) = lower(sample.category);`
        : "";
      const done = calendar.tasks
        .flatMap((task) => task.done.map((day) => `SELECT id FROM complete_task((SELECT id FROM tasks WHERE title = ${text(task.title)}), ${text(day)});`))
        .join("\n");
      const chosen = calendar.settings;
      return `SELECT pg_catalog.set_config('request.jwt.claims', ${text(claims)}, true);
SELECT core.seal_claims();
SET LOCAL ROLE calendar_user;
SET LOCAL search_path = calendar;
DELETE FROM events;
DELETE FROM tasks;
DELETE FROM banners;
DELETE FROM month_notes;
DELETE FROM places;
SET CONSTRAINTS ALL IMMEDIATE;
${categories}
INSERT INTO places (name, address) VALUES
    ${places};
INSERT INTO events (category_id, title, all_day, starts_at, ends_at, place, note, repeat, repeat_every, repeat_weekdays, repeat_count, repeat_until, reminders, time_unknown)
SELECT categories.id, ${EVENT_VALUES}
FROM (VALUES
    ${events}
) AS sample (${EVENT_COLUMNS})
JOIN categories ON lower(categories.name) = lower(sample.category);
${skips}
${moves}
${notes}
${tasks}
${done}
SELECT save_settings(${text(chosen.morning)}, ${chosen.weekStart}::smallint, false);
RESET ROLE;
UPDATE calendar.task_completions AS c
SET done_at = least((c.due_date + coalesce(c.due_time - interval '1 hour', TIME '15:00')) AT TIME ZONE INTERVAL '07:00', now() - interval '1 hour')
WHERE c.owner = ${text(ids.get(username) ?? null)};`;
    })
    .join("\n");
}
