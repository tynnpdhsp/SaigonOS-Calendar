// SPDX-License-Identifier: Apache-2.0
import type { CalendarEvent, Category, Completion, Holiday, HolidayKind, Place, Task } from "../model/types.ts";
import { addDays, daysBetween, lastDay, longDate, vnDay, vnTime } from "../utils/dates.ts";
import { reminderLines, repeatText } from "../utils/repeat.ts";
import { byDue, doneText, dueMoment, isLate, recentSince, shortTime } from "../utils/tasks.ts";
import type { ToolSpec } from "./agent.ts";
import { lunarOf, lunarText, lunarToDay } from "./days.ts";
import { dayOf } from "./form.ts";

export const RANGE_DAYS = 92;
export const HOLIDAY_DAYS = 400;
export const EVENT_LIMIT = 150;
export const TASK_LIMIT = 150;
export const DONE_DAYS = 30;
export const RESULT_LIMIT = 36_000;

export interface ReadDeps {
  today: string;
  now: number;
  categories: Category[];
  occurrences(from: string, to: string): Promise<CalendarEvent[]>;
  search(words: string): Promise<CalendarEvent[]>;
  holidays(from: string, to: string): Promise<Holiday[]>;
  openTasks(): Promise<Task[]>;
  completionsDue(from: string, to: string): Promise<Completion[]>;
  completionsSince(instant: string): Promise<Completion[]>;
  searchTasks(words: string): Promise<Task[]>;
  files(eventIds: number[]): Promise<{ event_id: number; name: string }[]>;
  monthNotes(from: string, to: string): Promise<{ month: string; content: string }[]>;
  places(): Promise<Place[]>;
}

interface Extras {
  files: Map<number, string[]>;
  addresses: Map<string, string>;
}

type Line = Record<string, string>;

const KINDS: Record<HolidayKind, string> = {
  "nghi-le": "ngày lễ được nghỉ",
  "le-lon": "ngày lễ lớn",
  "ky-niem": "ngày kỷ niệm",
  "truyen-thong": "lễ, tết truyền thống",
  nghi: "ngày nghỉ đã công bố",
  "lam-bu": "ngày làm bù",
};

const LABELS: Record<string, string> = {
  su_kien: "sự kiện",
  cong_viec: "việc",
  viec_tre_han: "việc trễ hạn",
  chua_xong: "việc chưa xong",
  da_xong: "việc đã xong",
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
      description: `Lịch của người hỏi từ ngày đầu đến hết ngày cuối, tối đa ${RANGE_DAYS} ngày một lần gọi. su_kien là các sự kiện, kể cả từng lần của sự kiện lặp lại, xếp theo thời gian. cong_viec là các việc có hạn trong khoảng, kể cả lần đã xong. Khoảng có hôm nay thì viec_tre_han là các việc trễ hạn từ trước khoảng mà chưa xong. ghi_chu_thang là ghi chú người hỏi viết cho các tháng trong khoảng.`,
      parameters: range,
    },
  },
  {
    type: "function",
    function: {
      name: "cong_viec",
      description: `Mọi việc chưa xong của người hỏi trong chua_xong, xếp theo hạn: việc trễ hạn đứng đầu, việc chưa có hạn đứng cuối. da_xong là các việc đã xong trong ${DONE_DAYS} ngày qua, mới nhất đứng đầu.`,
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "tim_kiem",
      description:
        "Tìm sự kiện và việc của người hỏi theo từ khóa, không cần gõ dấu. Sự kiện được tìm trong tên, địa điểm và ghi chú. Việc được tìm trong tên và ghi chú, kể cả việc đã xong. Sự kiện lặp lại chỉ có một dòng kèm quy tắc lặp và lần đầu.",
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

function monthOf(key: string): string {
  return `${key.slice(0, 7)}-01`;
}

function placeKey(name: string): string {
  return name.trim().toLocaleLowerCase("vi");
}

function categoryName(categories: Category[], id: number): string {
  return categories.find((category) => category.id === id)?.name ?? "";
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

function eventLine(event: CalendarEvent, categories: Category[], series: boolean, extras: Extras): Line {
  const first = vnDay(event.starts_at);
  const line: Line = {
    [series && event.repeat ? "lan_dau" : "ngay"]: longDate(first),
    gio: timeText(event),
    ten: event.title,
    danh_muc: categoryName(categories, event.category_id),
  };
  if (event.place) {
    line.dia_diem = event.place;
    const address = extras.addresses.get(placeKey(event.place));
    if (address) {
      line.dia_chi = address;
    }
  }
  if (event.note) {
    line.ghi_chu = event.note;
  }
  if (event.repeat) {
    line.lap_lai = repeatText(event, first);
  }
  if (event.reminders.length > 0) {
    line.nhac = reminderLines(event.reminders, event.all_day).join("; ");
  }
  const names = extras.files.get(event.id);
  if (names) {
    line.file = names.join("; ");
  }
  return line;
}

export function dueLine(due: string | null, time: string | null): string {
  const short = shortTime(time);
  return due === null ? "chưa có hạn" : short === null ? longDate(due) : `${longDate(due)}, ${short}`;
}

export function stateText(due: string | null, time: string | null, today: string, now: number): string {
  if (due === null) {
    return "chưa xong";
  }
  const days = daysBetween(today, due);
  if (isLate(due, time, now)) {
    return days < 0 ? `trễ hạn ${-days} ngày` : "quá giờ hạn hôm nay";
  }
  if (days === 0) {
    return "tới hạn hôm nay";
  }
  return days === 1 ? "tới hạn ngày mai" : `còn ${days} ngày`;
}

function taskLine(task: Task, due: string | null, time: string | null, doneAt: string | null, deps: ReadDeps): Line {
  const line: Line = {
    han: dueLine(due, time),
    tinh_trang: doneAt === null ? stateText(due, time, deps.today, deps.now) : `đã xong lúc ${doneText(doneAt)}`,
    ten: task.title,
    danh_muc: categoryName(deps.categories, task.category_id),
  };
  if (task.note) {
    line.ghi_chu = task.note;
  }
  if (task.repeat) {
    line.lap_lai = repeatText(task, task.repeat_start ?? due ?? deps.today);
  }
  if (doneAt === null && task.reminders.length > 0) {
    line.nhac = reminderLines(task.reminders, time === null, "hạn").join("; ");
  }
  return line;
}

function rowLine(task: Task, deps: ReadDeps): Line {
  return taskLine(task, task.due_date, task.due_time, task.done_at, deps);
}

function completionLine(item: Completion, deps: ReadDeps): Line {
  return taskLine(item.task, item.due_date, item.due_time, item.done_at, deps);
}

function fit(result: Record<string, unknown>, order: string[], left: Record<string, number>, hint: string): Record<string, unknown> {
  let size = JSON.stringify(result).length;
  for (const key of order) {
    const list = result[key];
    while (Array.isArray(list) && size > RESULT_LIMIT && list.length > 0) {
      size -= JSON.stringify(list.pop()).length + 1;
      left[key] = (left[key] ?? 0) + 1;
    }
  }
  const parts = order.filter((key) => (left[key] ?? 0) > 0).map((key) => `${left[key]} ${LABELS[key]}`);
  return parts.length > 0 ? { ...result, con_nua: `Còn ${parts.join(" và ")} chưa gửi. ${hint}` } : result;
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
  let saved: Promise<Place[]> | undefined;

  async function extrasOf(events: CalendarEvent[]): Promise<Extras> {
    const ids = [...new Set(events.map((event) => event.id))];
    const [files, places] = await Promise.all([
      ids.length > 0 ? deps.files(ids) : [],
      events.some((event) => event.place) ? (saved ??= deps.places()) : [],
    ]);
    const extras: Extras = { files: new Map(), addresses: new Map() };
    for (const file of files) {
      extras.files.set(file.event_id, [...(extras.files.get(file.event_id) ?? []), file.name]);
    }
    for (const place of places) {
      if (place.address) {
        extras.addresses.set(placeKey(place.name), place.address);
      }
    }
    return extras;
  }

  return async (name, args) => {
    switch (name) {
      case "lich_trong_khoang": {
        const { from, to } = period(args, RANGE_DAYS);
        const [found, open, done, notes] = await Promise.all([
          deps.occurrences(from, addDays(to, 1)),
          deps.openTasks(),
          deps.completionsDue(from, to),
          deps.monthNotes(monthOf(from), monthOf(to)),
        ]);
        const events = found.slice(0, EVENT_LIMIT);
        const extras = await extrasOf(events);
        const due = [
          ...open.filter((task) => task.due_date !== null && task.due_date >= from && task.due_date <= to).map((task) => ({ task, line: rowLine(task, deps) })),
          ...done.map((item) => ({ task: { ...item.task, due_date: item.due_date, due_time: item.due_time }, line: completionLine(item, deps) })),
        ].sort((a, b) => dueMoment(a.task.due_date!, a.task.due_time) - dueMoment(b.task.due_date!, b.task.due_time) || a.task.title.localeCompare(b.task.title, "vi"));
        const late = from <= deps.today && deps.today <= to ? open.filter((task) => task.due_date !== null && task.due_date < from).sort(byDue) : [];
        const result = {
          tu_ngay: longDate(from),
          den_ngay: longDate(to),
          su_kien: events.map((event) => eventLine(event, deps.categories, false, extras)),
          cong_viec: due.slice(0, TASK_LIMIT).map((entry) => entry.line),
          ...(late.length > 0 ? { viec_tre_han: late.slice(0, TASK_LIMIT).map((task) => rowLine(task, deps)) } : {}),
          ...(notes.length > 0 ? { ghi_chu_thang: notes.map((note) => ({ thang: `${note.month.slice(5, 7)}/${note.month.slice(0, 4)}`, noi_dung: note.content })) } : {}),
        };
        const left = {
          su_kien: Math.max(0, found.length - EVENT_LIMIT),
          cong_viec: Math.max(0, due.length - TASK_LIMIT),
          viec_tre_han: Math.max(0, late.length - TASK_LIMIT),
        };
        return fit(result, ["su_kien", "cong_viec", "viec_tre_han"], left, "Hãy đọc khoảng ngắn hơn.");
      }
      case "cong_viec": {
        const [open, done] = await Promise.all([deps.openTasks(), deps.completionsSince(recentSince(deps.now, DONE_DAYS))]);
        const sorted = [...open].sort(byDue);
        const result = {
          chua_xong: sorted.slice(0, TASK_LIMIT).map((task) => rowLine(task, deps)),
          da_xong: done.slice(0, TASK_LIMIT).map((item) => completionLine(item, deps)),
        };
        const left = { chua_xong: Math.max(0, open.length - TASK_LIMIT), da_xong: Math.max(0, done.length - TASK_LIMIT) };
        return fit(result, ["da_xong", "chua_xong"], left, "Hãy đọc từng khoảng ngày bằng lich_trong_khoang.");
      }
      case "tim_kiem": {
        const words = String(args.tu_khoa ?? "").trim();
        if (!words) {
          throw new Error("Thiếu từ khóa");
        }
        const query = words.slice(0, 200);
        const [events, tasks] = await Promise.all([deps.search(query), deps.searchTasks(query)]);
        const extras = await extrasOf(events);
        const result = {
          su_kien: events.map((event) => eventLine(event, deps.categories, true, extras)),
          cong_viec: tasks.map((task) => rowLine(task, deps)),
        };
        return fit(result, ["su_kien", "cong_viec"], {}, "Hãy tìm bằng từ khóa cụ thể hơn.");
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
