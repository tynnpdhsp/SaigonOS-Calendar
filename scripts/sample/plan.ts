// SPDX-License-Identifier: Apache-2.0
import { addDays, dayKey, parseDay, shiftMonth, shortDate, vnInstant } from "../../web/src/utils/dates.ts";

export const EMAIL_DOMAIN = "example.com";

export interface Account {
  username: string;
  family: string;
  given: string;
  title: string;
  roles: string[];
}

export interface SampleEvent {
  category: string;
  title: string;
  allDay: boolean;
  start: string;
  end: string;
  place: string | null;
  note: string | null;
}

export interface Calendar {
  account: Account;
  categories: [string, string][];
  places: [string, string | null][];
  events: SampleEvent[];
  notes: [string, string][];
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
  return { category, title, allDay: false, start: vnInstant(day, from), end: vnInstant(endDay, to), place, note };
}

function allDay(category: string, title: string, first: string, last: string, place: string | null = null, note: string | null = null): SampleEvent {
  return { category, title, allDay: true, start: vnInstant(first), end: vnInstant(addDays(last, 1)), place, note };
}

export function buildPlan(today: string): Plan {
  const current = parseDay(today);
  const previous = shiftMonth(current.year, current.month, -1);
  const next = shiftMonth(current.year, current.month, 1);
  const on = (day: number) => dayKey(current.year, current.month, day);
  const before = (day: number) => dayKey(previous.year, previous.month, day);
  const after = (day: number) => dayKey(next.year, next.month, day);
  const last = addDays(after(1), -1);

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
      timed("Công việc", "Họp giao ban đầu tháng", on(2), "08:00", "09:30", "Phòng họp tầng 3"),
      timed("Học tập", "Học tiếng Anh", on(3), "19:30", "21:00", "Câu lạc bộ tiếng Anh"),
      allDay("Gia đình", "Sinh nhật mẹ", on(5), on(5), null, "Đặt bánh kem trước một ngày."),
      allDay("Công việc", "Tập huấn chuyển đổi số", on(8), on(12), "Trung tâm Hội nghị tỉnh"),
      timed("Công việc", "Làm việc với Sở Tài chính", on(10), "14:00", "16:00", "Sở Tài chính", "Mang theo hồ sơ dự toán và biên bản họp tháng trước."),
      timed("Gia đình", "Đi siêu thị", on(13), "08:00", "09:00"),
      timed("Gia đình", "Ăn tối cùng gia đình", on(14), "18:30", "20:00"),
      timed("Công việc", "Họp Hội đồng thi đua", on(15), "08:30", "11:00", "Phòng họp tầng 3"),
      timed("Công việc", "Gọi điện cho nhà cung cấp", on(15), "13:30", "14:00"),
      timed("Cá nhân", "Khám sức khỏe định kỳ", on(15), "15:00", "16:30", "Bệnh viện Đa khoa tỉnh"),
      timed("Gia đình", "Đón con", on(15), "17:00", "17:30", "Trường tiểu học của con"),
      timed("Học tập", "Học tiếng Anh", on(15), "19:30", "21:00", "Câu lạc bộ tiếng Anh"),
      timed("Công việc", "Đi công tác", on(16), "06:00", "20:00", null, "Xe đón lúc 05:45 tại trụ sở cơ quan.", on(17)),
      allDay("Cá nhân", "Nghỉ phép về quê", on(18), on(20), "Nhà ngoại"),
      allDay("Gia đình", "Đám cưới em họ", on(20), on(21), "Nhà ngoại"),
      timed("Công việc", LONG_TITLE, on(22), "09:00", "11:30", "Hội trường A"),
      allDay("Ghi chú", "Hạn nộp báo cáo tháng", on(25), on(25)),
      allDay("Công việc", "Chuẩn bị báo cáo tổng kết", addDays(last, -1), after(2)),
      timed("Công việc", "Gửi kế hoạch cho phòng Tổ chức", today, "10:00", "10:30"),
      timed("Công việc", "Họp triển khai kế hoạch", after(4), "08:00", "11:00", "Phòng họp tầng 3"),
      timed("Học tập", "Học tiếng Anh", after(5), "19:30", "21:00", "Câu lạc bộ tiếng Anh"),
      timed("Gia đình", "Họp phụ huynh", after(9), "08:00", "10:00", "Trường tiểu học của con"),
      allDay("Gia đình", "Về quê thăm ông bà", after(16), after(18), "Nhà ngoại"),
    ],
    notes: [
      [on(1), "Hoàn thành báo cáo tổng kết trước ngày 25.\nĐăng ký khám sức khỏe cho cả nhà.\nMua quà sinh nhật cho mẹ."],
      [after(1), "Đăng ký lớp học bơi cho con."],
    ],
  };

  const quang: Calendar = {
    account: ACCOUNTS[1]!,
    categories: DEFAULT_CATEGORIES,
    places: [
      ["Phòng họp tầng 3", OFFICE],
      ["Sân bóng cơ quan", OFFICE],
    ],
    events: [
      timed("Công việc", "Họp giao ban đầu tháng", on(2), "08:00", "09:30", "Phòng họp tầng 3"),
      timed("Công việc", "Rà soát lịch nghỉ lễ, tết năm sau", on(10), "14:00", "16:00", null, "Đối chiếu với thông báo của Bộ Nội vụ trên trang Lịch nghỉ lễ, tết."),
      timed("Cá nhân", "Đá bóng với đồng nghiệp", on(19), "16:00", "18:00", "Sân bóng cơ quan"),
      allDay("Gia đình", "Kỷ niệm ngày cưới", on(20), on(20)),
    ],
    notes: [[on(1), "Nhập lịch nghỉ lễ, tết của năm sau khi Bộ Nội vụ công bố."]],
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
      `Sự kiện "Chuẩn bị báo cáo tổng kết" kéo từ tháng ${shown} sang tháng ${monthText(next)}.`,
      `Sự kiện có tên dài ngày ${shortDate(on(22))} và sự kiện có ghi chú "Làm việc với Sở Tài chính" ngày ${shortDate(on(10))}.`,
      `Hôm nay có sự kiện "Gửi kế hoạch cho phòng Tổ chức".`,
      `Tháng ${shown} có ghi chú cho tháng ba dòng. Danh mục Học tập do người dùng tự thêm.`,
      "Tài khoản pmquang nhập được lịch nghỉ lễ, tết trên trang Lịch nghỉ lễ, tết.",
    ],
  };
}

function text(value: string | null): string {
  return value === null ? "NULL" : `'${value.replaceAll("'", "''")}'`;
}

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
      const events = calendar.events
        .map((event) => `(${[event.category, event.title].map(text).join(", ")}, ${event.allDay}, ${text(event.start)}, ${text(event.end)}, ${text(event.place)}, ${text(event.note)})`)
        .join(",\n    ");
      const notes = calendar.notes.map(([month, content]) => `SELECT save_month_note(${text(month)}, ${text(content)});`).join("\n");
      return `SELECT pg_catalog.set_config('request.jwt.claims', ${text(claims)}, true);
SELECT core.seal_claims();
SET LOCAL ROLE calendar_user;
SET LOCAL search_path = calendar;
DELETE FROM events;
DELETE FROM month_notes;
DELETE FROM places;
${categories}
INSERT INTO places (name, address) VALUES
    ${places};
INSERT INTO events (category_id, title, all_day, starts_at, ends_at, place, note)
SELECT categories.id, sample.title, sample.all_day, sample.starts_at::timestamptz, sample.ends_at::timestamptz, sample.place, sample.note
FROM (VALUES
    ${events}
) AS sample (category, title, all_day, starts_at, ends_at, place, note)
JOIN categories ON lower(categories.name) = lower(sample.category);
${notes}
RESET ROLE;`;
    })
    .join("\n");
}
