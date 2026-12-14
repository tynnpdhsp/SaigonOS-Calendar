// SPDX-License-Identifier: Apache-2.0
import type { Repeat } from "../model/types.ts";
import { addDays, dayKey, parseDay, weekday } from "../utils/dates.ts";
import { allDayValue } from "../utils/repeat.ts";
import { plain } from "../utils/text.ts";
import type { ToolSpec } from "./agent.ts";
import { lunarToDay } from "./days.ts";

export const FORM_TOOL = "dien_form";
export const TITLE_LIMIT = 200;
export const PLACE_LIMIT = 300;
export const NOTE_LIMIT = 4000;
const DAY_MINUTES = 1440;
const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_PATTERN = /^([01]?\d|2[0-3]):([0-5]\d)$/;

export type Timing = "timed" | "all_day" | "unknown";

const TIMINGS: Readonly<Record<string, Timing>> = Object.freeze({ co_gio: "timed", ca_ngay: "all_day", chua_ro_gio: "unknown" });
const REPEATS: Readonly<Record<string, Repeat | null>> = Object.freeze({
  khong: null,
  hang_ngay: "day",
  hang_tuan: "week",
  hang_thang: "month",
  hang_nam: "year",
  hang_thang_am: "lunar-month",
  hang_nam_am: "lunar-year",
});
const WEEKDAY_KEYS = ["thu_hai", "thu_ba", "thu_tu", "thu_nam", "thu_sau", "thu_bay", "chu_nhat"];

export interface FormFill {
  title: string;
  categoryId: number | null;
  timing: Timing;
  startDay: string;
  startTime: string | null;
  endDay: string;
  endTime: string | null;
  repeat: Repeat | null;
  repeatEvery: number;
  repeatWeekdays: number[] | null;
  repeatCount: number | null;
  repeatUntil: string | null;
  reminders: number[] | null;
  place: string | null;
  note: string | null;
  remarks: string[];
}

export interface FormContext {
  today: string;
  categories: { id: number; name: string }[];
}

export type FormCheck = { fill: FormFill; errors: [] } | { fill: null; errors: string[] };

export function formTool(categories: string[]): ToolSpec {
  return {
    type: "function",
    function: {
      name: FORM_TOOL,
      description: "Điền form thêm sự kiện. Người dùng xem lại form rồi tự bấm lưu.",
      parameters: {
        type: "object",
        properties: {
          ten: { type: "string", description: "Tên sự kiện ngắn gọn, tối đa 200 ký tự" },
          danh_muc: { type: "string", ...(categories.length > 0 ? { enum: categories } : {}), description: "Danh mục hợp với sự kiện" },
          kieu_gio: {
            type: "string",
            enum: Object.keys(TIMINGS),
            description: "co_gio khi biết giờ bắt đầu, ca_ngay cho sự kiện diễn ra cả ngày, chua_ro_gio cho việc trong một ngày mà chưa biết giờ",
          },
          ngay: { type: "string", description: "Ngày bắt đầu theo dương lịch, dạng YYYY-MM-DD. Bỏ trống khi nguồn cho ngày âm lịch" },
          ngay_am: {
            type: "object",
            description: "Ngày bắt đầu theo âm lịch, chỉ dùng khi nguồn ghi rõ âm lịch. Ứng dụng tự đổi sang dương lịch",
            properties: {
              ngay: { type: "integer", minimum: 1, maximum: 30 },
              thang: { type: "integer", minimum: 1, maximum: 12 },
              nhuan: { type: "boolean", description: "true khi nguồn ghi tháng nhuận" },
              nam: { type: "integer", description: "Năm âm lịch. Bỏ trống khi nguồn không nói năm, ứng dụng chọn lần gần nhất từ hôm nay" },
            },
            required: ["ngay", "thang"],
            additionalProperties: false,
          },
          gio_bat_dau: { type: "string", description: "Giờ bắt đầu dạng HH:MM theo 24 giờ, chỉ dùng với co_gio" },
          gio_ket_thuc: { type: "string", description: "Giờ kết thúc dạng HH:MM. Bỏ trống khi nguồn không ghi" },
          so_ngay: { type: "integer", minimum: 1, maximum: 366, description: "Số ngày sự kiện kéo dài, tính cả ngày bắt đầu. Mặc định là 1" },
          lap_lai: { type: "string", enum: Object.keys(REPEATS), description: "Kiểu lặp lại. Mặc định là khong" },
          lap_moi: { type: "integer", minimum: 1, maximum: 99, description: "Cứ mấy ngày, tuần, tháng hoặc năm thì lặp một lần. Mặc định là 1" },
          cac_thu: { type: "array", items: { type: "string", enum: WEEKDAY_KEYS }, description: "Các thứ trong tuần, chỉ dùng với hang_tuan" },
          so_lan: { type: "integer", minimum: 2, maximum: 999, description: "Lặp bao nhiêu lần thì dừng" },
          lap_den: { type: "string", description: "Lặp đến hết ngày này, dạng YYYY-MM-DD" },
          nhac_truoc_phut: {
            type: "array",
            maxItems: 5,
            items: { type: "integer", minimum: 0, maximum: 10080 },
            description: "Nhắc trước giờ bắt đầu bao nhiêu phút, chỉ dùng với co_gio khi nguồn yêu cầu nhắc",
          },
          nhac_luc: {
            type: "array",
            maxItems: 5,
            items: {
              type: "object",
              properties: {
                truoc_ngay: { type: "integer", minimum: 0, maximum: 7, description: "0 là cùng ngày, 1 là ngày hôm trước" },
                gio: { type: "string", description: "Giờ nhắc dạng HH:MM" },
              },
              required: ["truoc_ngay", "gio"],
              additionalProperties: false,
            },
            description: "Nhắc vào giờ nào của ngày đó hoặc của mấy ngày trước, chỉ dùng với ca_ngay và chua_ro_gio khi nguồn yêu cầu nhắc",
          },
          dia_diem: { type: "string", description: "Địa điểm, tối đa 300 ký tự" },
          ghi_chu: { type: "string", description: "Ghi chú, tối đa 4000 ký tự" },
        },
        required: ["ten", "kieu_gio"],
        additionalProperties: false,
      },
    },
  };
}

function given(value: unknown): boolean {
  return value !== undefined && value !== null && value !== "";
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function capital(value: string): string {
  return value.charAt(0).toLocaleUpperCase("vi-VN") + value.slice(1);
}

function whole(value: unknown, low: number, high: number): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= low && value <= high ? value : null;
}

export function dayOf(value: unknown): string | null {
  const match = DAY_PATTERN.exec(text(value));
  if (!match) {
    return null;
  }
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const key = dayKey(year, month, day);
  const back = parseDay(addDays(key, 0));
  return year >= 1900 && year <= 2100 && back.month === month && back.day === day ? key : null;
}

export function minuteOf(value: unknown): number | null {
  const match = TIME_PATTERN.exec(text(value));
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

function clock(minute: number): string {
  return `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
}

function startDay(args: Record<string, unknown>, today: string, errors: string[], remarks: string[]): string | null {
  const solar = given(args.ngay);
  const lunar = args.ngay_am !== null && typeof args.ngay_am === "object" && !Array.isArray(args.ngay_am) ? (args.ngay_am as Record<string, unknown>) : null;
  if (solar && lunar) {
    errors.push("Chỉ ghi một trong hai ô ngay hoặc ngay_am.");
    return null;
  }
  if (solar) {
    const day = dayOf(args.ngay);
    if (!day) {
      errors.push(`Ngày ${String(args.ngay)} không hợp lệ. Hãy ghi ngày dương lịch có thật dạng YYYY-MM-DD.`);
    }
    return day;
  }
  if (!lunar) {
    errors.push("Thiếu ngày bắt đầu. Hãy ghi ngay theo dương lịch hoặc ngay_am theo âm lịch.");
    return null;
  }
  const day = whole(lunar.ngay, 1, 30);
  const month = whole(lunar.thang, 1, 12);
  const year = given(lunar.nam) ? whole(lunar.nam, 1900, 2100) : undefined;
  if (day === null || month === null || year === null) {
    errors.push("ngay_am cần ngày từ 1 đến 30, tháng từ 1 đến 12 và năm âm lịch từ 1900 đến 2100 nếu có.");
    return null;
  }
  const leap = lunar.nhuan === true;
  const found = lunarToDay({ day, month, leap, ...(year === undefined ? {} : { year }) }, today);
  const named = `ngày ${day} tháng ${month}${leap ? " nhuận" : ""} âm lịch`;
  if (!found) {
    errors.push(year === undefined ? `Không có ${named} trong ba năm tới.` : `Năm ${year} không có ${named}.`);
    return null;
  }
  if (found.shortened) {
    remarks.push(`Tháng ${month}${leap ? " nhuận" : ""} âm lịch của năm đó chỉ có 29 ngày nên sự kiện được đặt vào ngày 29.`);
  }
  return found.day;
}

function weekdaysOf(value: unknown, first: string, errors: string[]): number[] {
  if (!Array.isArray(value) || value.length === 0) {
    return [weekday(first) + 1];
  }
  const days = value.map((item) => WEEKDAY_KEYS.indexOf(String(item)) + 1);
  if (days.includes(0)) {
    errors.push(`cac_thu chỉ gồm ${WEEKDAY_KEYS.join(", ")}.`);
  }
  return [...new Set(days.filter((day) => day > 0))].sort((a, b) => a - b);
}

function remindersOf(args: Record<string, unknown>, timing: Timing, errors: string[]): number[] | null {
  if (timing === "timed") {
    if (!Array.isArray(args.nhac_truoc_phut)) {
      return null;
    }
    const values = args.nhac_truoc_phut.map((item) => whole(item, 0, 10080));
    if (values.includes(null) || values.length > 5) {
      errors.push("nhac_truoc_phut gồm tối đa 5 số nguyên từ 0 đến 10080.");
      return null;
    }
    return [...new Set(values as number[])].sort((a, b) => a - b);
  }
  if (!Array.isArray(args.nhac_luc)) {
    return null;
  }
  const values = args.nhac_luc.map((item) => {
    const entry = (item ?? {}) as Record<string, unknown>;
    const days = whole(entry.truoc_ngay, 0, 7);
    const minute = minuteOf(entry.gio);
    return days === null || minute === null ? null : allDayValue(days, minute);
  });
  if (values.includes(null) || values.length > 5) {
    errors.push("nhac_luc gồm tối đa 5 mốc, mỗi mốc có truoc_ngay từ 0 đến 7 và gio dạng HH:MM.");
    return null;
  }
  return [...new Set(values as number[])].sort((a, b) => a - b);
}

export function readForm(args: Record<string, unknown>, context: FormContext): FormCheck {
  const errors: string[] = [];
  const remarks: string[] = [];
  const title = capital(text(args.ten));
  if (!title) {
    errors.push("Thiếu tên sự kiện.");
  } else if (title.length > TITLE_LIMIT) {
    errors.push(`Tên sự kiện dài ${title.length} ký tự. Hãy rút gọn còn tối đa ${TITLE_LIMIT} ký tự.`);
  }
  const timing = TIMINGS[String(args.kieu_gio)];
  if (!timing) {
    errors.push("kieu_gio phải là co_gio, ca_ngay hoặc chua_ro_gio.");
  }
  const first = startDay(args, context.today, errors, remarks);
  const span = given(args.so_ngay) ? whole(args.so_ngay, 1, 366) : 1;
  if (span === null) {
    errors.push("so_ngay phải là số nguyên từ 1 đến 366.");
  }
  let startTime: string | null = null;
  let endTime: string | null = null;
  let last = first;
  if (first && timing && span) {
    if (timing === "timed") {
      const begins = minuteOf(args.gio_bat_dau);
      const ends = given(args.gio_ket_thuc) ? minuteOf(args.gio_ket_thuc) : undefined;
      if (begins === null) {
        errors.push("Sự kiện co_gio cần gio_bat_dau dạng HH:MM.");
      } else if (ends === null) {
        errors.push("gio_ket_thuc phải có dạng HH:MM.");
      } else if (ends === undefined && span > 1) {
        errors.push("Sự kiện có giờ kéo dài nhiều ngày cần gio_ket_thuc. Nếu không biết giờ kết thúc thì dùng ca_ngay.");
      } else {
        const finish = ends === undefined ? begins + 60 : (span - 1) * DAY_MINUTES + ends;
        if (finish <= begins) {
          errors.push("Giờ kết thúc phải sau giờ bắt đầu. Sự kiện qua nửa đêm thì so_ngay là 2.");
        } else {
          startTime = clock(begins);
          endTime = clock(finish % DAY_MINUTES);
          last = addDays(first, Math.floor(finish / DAY_MINUTES));
        }
      }
    } else if (timing === "unknown" && span > 1) {
      errors.push("chua_ro_gio chỉ dùng cho việc trong một ngày. Sự kiện nhiều ngày thì dùng ca_ngay.");
    } else {
      last = addDays(first, span - 1);
    }
  }
  const repeatKey = given(args.lap_lai) ? String(args.lap_lai) : "khong";
  const repeat = REPEATS[repeatKey];
  if (repeat === undefined) {
    errors.push(`lap_lai chỉ nhận ${Object.keys(REPEATS).join(", ")}.`);
  }
  const every = given(args.lap_moi) ? whole(args.lap_moi, 1, 99) : 1;
  if (every === null) {
    errors.push("lap_moi phải là số nguyên từ 1 đến 99.");
  }
  const count = given(args.so_lan) ? whole(args.so_lan, 2, 999) : null;
  if (given(args.so_lan) && count === null) {
    errors.push("so_lan phải là số nguyên từ 2 đến 999.");
  }
  const until = given(args.lap_den) ? dayOf(args.lap_den) : null;
  if (given(args.lap_den) && until === null) {
    errors.push(`Ngày lap_den ${String(args.lap_den)} không hợp lệ. Hãy ghi dạng YYYY-MM-DD.`);
  }
  if (count !== null && until !== null) {
    errors.push("Chỉ ghi một trong hai ô so_lan hoặc lap_den.");
  }
  if (repeat && first && until !== null && until < first) {
    errors.push("lap_den phải từ ngày bắt đầu trở đi.");
  }
  const weekdays = repeat === "week" && first ? weekdaysOf(args.cac_thu, first, errors) : null;
  const reminders = timing ? remindersOf(args, timing, errors) : null;
  if (errors.length > 0 || !first || !last || !timing || repeat === undefined || every === null) {
    return { fill: null, errors };
  }
  const wanted = plain(text(args.danh_muc));
  const category = context.categories.find((item) => wanted !== "" && plain(item.name) === wanted);
  const place = capital(text(args.dia_diem).slice(0, PLACE_LIMIT));
  const note = text(args.ghi_chu).slice(0, NOTE_LIMIT);
  return {
    fill: {
      title,
      categoryId: category?.id ?? null,
      timing,
      startDay: first,
      startTime,
      endDay: last,
      endTime,
      repeat,
      repeatEvery: repeat ? every : 1,
      repeatWeekdays: weekdays,
      repeatCount: repeat ? count : null,
      repeatUntil: repeat ? until : null,
      reminders,
      place: place || null,
      note: note || null,
      remarks,
    },
    errors: [],
  };
}

export function formSession(context: FormContext) {
  let filled: FormFill | null = null;
  return {
    async execute(name: string, args: Record<string, unknown>): Promise<unknown> {
      if (name !== FORM_TOOL) {
        throw new Error(`Không có công cụ ${name}`);
      }
      const checked = readForm(args, context);
      if (checked.fill === null) {
        return { loi: checked.errors, huong_dan: `Sửa các lỗi trên rồi gọi lại ${FORM_TOOL} với đủ các ô.` };
      }
      filled = checked.fill;
      return { da_dien: true };
    },
    finished: () => filled !== null,
    filled: () => filled,
  };
}
