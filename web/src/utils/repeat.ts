// SPDX-License-Identifier: Apache-2.0
import type { Repeat } from "../model/types.ts";
import { addDays, parseDay, shortDate, weekday } from "./dates.ts";
import { lunarOf } from "./lunarText.ts";
import { NBSP } from "./text.ts";

export interface Rule {
  repeat: Repeat | null;
  repeat_every: number;
  repeat_weekdays: number[] | null;
  repeat_count: number | null;
  repeat_until: string | null;
}

export const REPEATS: { value: Repeat; label: string; unit: string }[] = [
  { value: "day", label: "Hằng ngày", unit: "ngày" },
  { value: "week", label: "Hằng tuần", unit: "tuần" },
  { value: "month", label: "Hằng tháng", unit: "tháng" },
  { value: "year", label: "Hằng năm", unit: "năm" },
  { value: "lunar-month", label: "Hằng tháng theo âm lịch", unit: "tháng âm lịch" },
  { value: "lunar-year", label: "Hằng năm theo âm lịch", unit: "năm âm lịch" },
];

export const WEEKDAY_NAMES = ["thứ Hai", "thứ Ba", "thứ Tư", "thứ Năm", "thứ Sáu", "thứ Bảy", "Chủ Nhật"];
export const TIMED_REMINDERS = [0, 5, 10, 15, 30, 60, 120, 1440, 2880, 10080];
export const DAYS_BEFORE = [0, 1, 2, 3, 7];
export const MAX_REMINDERS = 5;
const DAY = 1440;

function two(value: number): string {
  return String(value).padStart(2, "0");
}

function kept(text: string): string {
  return text.replaceAll(" ", NBSP);
}

export function isoWeekday(key: string): number {
  return weekday(key) + 1;
}

export function weekdayOrder(weekStart: number): number[] {
  return Array.from({ length: 7 }, (_, index) => ((weekStart - 1 + index) % 7) + 1);
}

export function firstOn(start: string, weekdays: number[]): string {
  for (let offset = 0; offset < 7; offset += 1) {
    const key = addDays(start, offset);
    if (weekdays.includes(isoWeekday(key))) {
      return key;
    }
  }
  return start;
}

function cycle(every: number, single: string, unit: string): string {
  return every === 1 ? single : `${kept(`${every} ${unit}`)} một lần`;
}

export function repeatText(rule: Rule, first: string): string {
  if (!rule.repeat) {
    return "";
  }
  const every = rule.repeat_every;
  const { day, month } = parseDay(first);
  const lunar = lunarOf(first);
  const short = lunar.day === 30 ? ", tháng thiếu lùi về ngày 29" : "";
  const texts: Record<Repeat, () => string> = {
    day: () => cycle(every, "Hằng ngày", "ngày"),
    week: () => {
      const days = [...(rule.repeat_weekdays ?? [])].sort((a, b) => a - b).map((value) => kept(WEEKDAY_NAMES[value - 1]!));
      return `${cycle(every, "Hằng tuần", "tuần")} vào ${days.join(", ")}`;
    },
    month: () => `${cycle(every, "Hằng tháng", "tháng")} vào ${kept(`ngày ${day}`)}${day > 28 ? `, tháng không có ${kept(`ngày ${day}`)} thì bỏ qua` : ""}`,
    year: () => `${cycle(every, "Hằng năm", "năm")} vào ${kept(`ngày ${two(day)}/${two(month)}`)}${day === 29 && month === 2 ? ", chỉ năm nhuận" : ""}`,
    "lunar-month": () => `${cycle(every, "Hằng tháng âm lịch", "tháng âm lịch")} vào ${kept(`ngày ${lunar.day}`)}${short}`,
    "lunar-year": () => `${cycle(every, "Hằng năm", "năm")} vào ${kept(`ngày ${lunar.day}/${lunar.month}`)} âm lịch${short}`,
  };
  const end = rule.repeat_count
    ? `, ${kept(`${rule.repeat_count} lần`)}`
    : rule.repeat_until
      ? `, đến hết ${kept(`ngày ${shortDate(rule.repeat_until)}`)}`
      : "";
  return texts[rule.repeat]() + end;
}

export function repeatLabel(rule: Rule): string {
  const every = rule.repeat_every;
  switch (rule.repeat) {
    case null:
      return "";
    case "week": {
      const days = [...(rule.repeat_weekdays ?? [])].sort((a, b) => a - b).map((value) => kept(WEEKDAY_NAMES[value - 1]!));
      return `${cycle(every, "Hằng tuần", "tuần")} vào ${days.join(", ")}`;
    }
    case "lunar-month":
      return cycle(every, "Hằng tháng âm lịch", "tháng âm lịch");
    case "lunar-year":
      return `${cycle(every, "Hằng năm", "năm")} theo âm lịch`;
    default: {
      const kind = REPEATS.find((item) => item.value === rule.repeat)!;
      return cycle(every, kind.label, kind.unit);
    }
  }
}

export function allDayParts(value: number): { days: number; minute: number } {
  const days = Math.max(0, Math.ceil(value / DAY));
  return { days, minute: days * DAY - value };
}

export function allDayValue(days: number, minute: number): number {
  return days * DAY - minute;
}

export function daysBeforeText(days: number): string {
  if (days === 0) {
    return "Cùng ngày";
  }
  if (days === 1) {
    return "Ngày hôm trước";
  }
  return days % 7 === 0 ? kept(`Trước ${days / 7} tuần`) : kept(`Trước ${days} ngày`);
}

export type ReminderAnchor = "bắt đầu" | "hạn";

export function reminderLines(values: number[], allDay: boolean, anchor: ReminderAnchor = "bắt đầu"): string[] {
  return values.length > 0 ? values.map((value) => reminderText(value, allDay, anchor)) : ["Không nhắc"];
}

export function reminderText(value: number, allDay: boolean, anchor: ReminderAnchor = "bắt đầu"): string {
  if (allDay) {
    const { days, minute } = allDayParts(value);
    return `Lúc ${two(Math.floor(minute / 60))}:${two(minute % 60)} ${daysBeforeText(days).toLowerCase()}`;
  }
  if (value === 0) {
    return anchor === "hạn" ? "Đúng giờ hạn" : "Lúc bắt đầu";
  }
  const [amount, unit] =
    value % 10080 === 0 ? [value / 10080, "tuần"] : value % DAY === 0 ? [value / DAY, "ngày"] : value % 60 === 0 ? [value / 60, "giờ"] : [value, "phút"];
  return `Trước giờ ${anchor} ${kept(`${amount} ${unit}`)}`;
}
