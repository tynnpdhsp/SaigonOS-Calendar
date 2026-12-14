// SPDX-License-Identifier: Apache-2.0
import type { CalendarEvent, Category, Holiday, HolidayKind } from "../model/types.ts";
import { addDays, daysBetween, lastDay, longDate, vnDay, vnTime } from "../utils/dates.ts";
import { repeatText } from "../utils/repeat.ts";
import type { ToolSpec } from "./agent.ts";
import { lunarOf, lunarText, lunarToDay } from "./days.ts";
import { dayOf } from "./form.ts";

export const RANGE_DAYS = 92;
export const HOLIDAY_DAYS = 400;
export const EVENT_LIMIT = 150;
const NOTE_LIMIT = 500;

export interface ReadDeps {
  today: string;
  categories: Category[];
  occurrences(from: string, to: string): Promise<CalendarEvent[]>;
  search(words: string): Promise<CalendarEvent[]>;
  holidays(from: string, to: string): Promise<Holiday[]>;
}

const KINDS: Record<HolidayKind, string> = {
  "nghi-le": "ngày lễ được nghỉ",
  "le-lon": "ngày lễ lớn",
  "ky-niem": "ngày kỷ niệm",
  "truyen-thong": "lễ, tết truyền thống",
  nghi: "ngày nghỉ đã công bố",
  "lam-bu": "ngày làm bù",
};

const range = {
  type: "object",
  properties: {
    tu_ngay: { type: "string", description: "Ngày đầu, dạng YYYY-MM-DD" },
    den_ngay: { type: "string", description: "Ngày cuối, tính cả ngày này, dạng YYYY-MM-DD" },
  },
  required: ["tu_ngay", "den_ngay"],
  additionalProperties: false,
};

export const READ_TOOLS: ToolSpec[] = [
  {
    type: "function",
    function: {
      name: "lich_trong_khoang",
      description: `Các sự kiện của người hỏi từ ngày đầu đến hết ngày cuối, kể cả từng lần của sự kiện lặp lại, xếp theo thời gian. Tối đa ${RANGE_DAYS} ngày một lần gọi.`,
      parameters: range,
    },
  },
  {
    type: "function",
    function: {
      name: "tim_su_kien",
      description: "Tìm sự kiện của người hỏi theo từ khóa trong tên, địa điểm và ghi chú, không cần gõ dấu. Sự kiện lặp lại chỉ có một dòng kèm quy tắc lặp và lần đầu.",
      parameters: {
        type: "object",
        properties: { tu_khoa: { type: "string", description: "Từ khóa, ví dụ hop chi bo" } },
        required: ["tu_khoa"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "ngay_le",
      description: `Ngày lễ, ngày kỷ niệm, lễ tết truyền thống, ngày nghỉ và ngày làm bù đã công bố từ ngày đầu đến hết ngày cuối. Tối đa ${HOLIDAY_DAYS} ngày một lần gọi.`,
      parameters: range,
    },
  },
  {
    type: "function",
    function: {
      name: "doi_ngay",
      description: "Đổi ngày dương lịch sang âm lịch, hoặc ngày âm lịch sang dương lịch. Ghi một trong hai ô duong hoặc am.",
      parameters: {
        type: "object",
        properties: {
          duong: { type: "string", description: "Ngày dương lịch dạng YYYY-MM-DD" },
          am: {
            type: "object",
            properties: {
              ngay: { type: "integer", minimum: 1, maximum: 30 },
              thang: { type: "integer", minimum: 1, maximum: 12 },
              nhuan: { type: "boolean" },
              nam: { type: "integer", description: "Năm âm lịch. Bỏ trống thì lấy lần gần nhất từ hôm nay" },
            },
            required: ["ngay", "thang"],
            additionalProperties: false,
          },
        },
        additionalProperties: false,
      },
    },
  },
];

function period(args: Record<string, unknown>, longest: number): { from: string; to: string } {
  const from = dayOf(args.tu_ngay);
  const to = dayOf(args.den_ngay);
  if (!from || !to) {
    throw new Error("tu_ngay và den_ngay phải là ngày dương lịch có thật dạng YYYY-MM-DD");
  }
  if (to < from) {
    throw new Error("den_ngay phải từ tu_ngay trở đi");
  }
  if (daysBetween(from, to) + 1 > longest) {
    throw new Error(`Mỗi lần gọi đọc tối đa ${longest} ngày. Hãy chia thành nhiều khoảng ngắn hơn`);
  }
  return { from, to };
}

function inSentence(key: string): string {
  return longDate(key).replace(/^Thứ/, "thứ");
}

export function timeText(event: CalendarEvent): string {
  const first = vnDay(event.starts_at);
  if (event.time_unknown) {
    return "chưa rõ giờ";
  }
  if (event.all_day) {
    const last = lastDay(event.ends_at);
    return last === first ? "cả ngày" : `cả ngày, đến hết ${inSentence(last)}`;
  }
  const last = vnDay(event.ends_at);
  const span = `${vnTime(event.starts_at)}–${vnTime(event.ends_at)}`;
  return last === first ? span : `từ ${vnTime(event.starts_at)} đến ${vnTime(event.ends_at)} ${inSentence(last)}`;
}

function eventLine(event: CalendarEvent, categories: Category[], series: boolean): Record<string, string> {
  const first = vnDay(event.starts_at);
  const line: Record<string, string> = {
    [series && event.repeat ? "lan_dau" : "ngay"]: longDate(first),
    gio: timeText(event),
    ten: event.title,
    danh_muc: categories.find((category) => category.id === event.category_id)?.name ?? "",
  };
  if (event.place) {
    line.dia_diem = event.place;
  }
  if (event.note) {
    line.ghi_chu = event.note.length > NOTE_LIMIT ? `${event.note.slice(0, NOTE_LIMIT)}…` : event.note;
  }
  if (event.repeat) {
    line.lap_lai = repeatText(event, first);
  }
  return line;
}

function holidayLine(holiday: Holiday): Record<string, unknown> {
  return { ngay: longDate(holiday.day), ten: holiday.name, loai: KINDS[holiday.kind], nghi: holiday.day_off };
}

function convert(args: Record<string, unknown>, today: string): Record<string, string> {
  const solar = args.duong;
  const lunar = args.am !== null && typeof args.am === "object" ? (args.am as Record<string, unknown>) : null;
  if ((solar === undefined) === (lunar === null)) {
    throw new Error("Ghi một trong hai ô duong hoặc am");
  }
  if (lunar === null) {
    const day = dayOf(solar);
    if (!day) {
      throw new Error("duong phải là ngày dương lịch có thật dạng YYYY-MM-DD, từ năm 1900 đến năm 2100");
    }
    return { duong: longDate(day), am: lunarText(lunarOf(day)) };
  }
  const [day, month, year] = [lunar.ngay, lunar.thang, lunar.nam];
  if (!Number.isInteger(day) || !Number.isInteger(month) || (year !== undefined && !Number.isInteger(year))) {
    throw new Error("am cần ngay, thang và nam là số nguyên");
  }
  const leap = lunar.nhuan === true;
  const wish = { day: day as number, month: month as number, leap, ...(year === undefined ? {} : { year: year as number }) };
  const found = lunarToDay(wish, today);
  if (!found) {
    throw new Error(`Không có ngày ${String(day)} tháng ${String(month)}${leap ? " nhuận" : ""} âm lịch${year === undefined ? " trong ba năm tới" : ` năm ${String(year)}`}`);
  }
  const result = { duong: longDate(found.day), am: lunarText(lunarOf(found.day)) };
  return found.shortened ? { ...result, ghi_chu: "Tháng âm lịch này chỉ có 29 ngày nên lấy ngày 29" } : result;
}

export function readExecutor(deps: ReadDeps): (name: string, args: Record<string, unknown>) => Promise<unknown> {
  return async (name, args) => {
    switch (name) {
      case "lich_trong_khoang": {
        const { from, to } = period(args, RANGE_DAYS);
        const found = await deps.occurrences(from, addDays(to, 1));
        const lines = found.slice(0, EVENT_LIMIT).map((event) => eventLine(event, deps.categories, false));
        return {
          tu_ngay: longDate(from),
          den_ngay: longDate(to),
          su_kien: lines,
          ...(found.length > EVENT_LIMIT ? { con_nua: `Còn ${found.length - EVENT_LIMIT} sự kiện nữa, hãy đọc khoảng ngắn hơn` } : {}),
        };
      }
      case "tim_su_kien": {
        const words = String(args.tu_khoa ?? "").trim();
        if (!words) {
          throw new Error("Thiếu từ khóa");
        }
        return (await deps.search(words.slice(0, 200))).map((event) => eventLine(event, deps.categories, true));
      }
      case "ngay_le": {
        const { from, to } = period(args, HOLIDAY_DAYS);
        return (await deps.holidays(from, to)).map(holidayLine);
      }
      case "doi_ngay":
        return convert(args, deps.today);
      default:
        throw new Error(`Không có công cụ ${name}`);
    }
  };
}
