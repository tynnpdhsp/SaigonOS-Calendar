// SPDX-License-Identifier: Apache-2.0
import type { Holiday } from "../model/types.ts";
import { addDays, dayKey, parseDay, shortDate, weekday, WEEKDAYS } from "../utils/dates.ts";
import { FIRST_YEAR, LAST_YEAR, type LunarDay, lunarYear, toLunar, toSolar, yearName } from "../utils/lunar.ts";

export const TABLE_WEEKS = 8;
const WEEK_LABELS = ["Tuần này", "Tuần sau", "Tuần sau nữa"];

export interface LunarWish {
  day: number;
  month: number;
  leap: boolean;
  year?: number;
}

export interface FoundDay {
  day: string;
  shortened: boolean;
}

export function lunarOf(key: string): LunarDay {
  return toLunar(parseDay(key));
}

export function lunarText(lunar: LunarDay): string {
  return `ngày ${lunar.day} tháng ${lunar.month}${lunar.leap ? " nhuận" : ""} năm ${yearName(lunar.year)}`;
}

function shortLunar(lunar: LunarDay): string {
  const newYear = lunar.day === 1 && lunar.month === 1 && !lunar.leap ? ` năm ${yearName(lunar.year)}` : "";
  return `âm lịch ${lunar.day}/${lunar.month}${lunar.leap ? " nhuận" : ""}${newYear}`;
}

export function solarOfLunar(year: number, month: number, day: number, leap: boolean): FoundDay | null {
  if (!Number.isInteger(year) || year < FIRST_YEAR || year > LAST_YEAR || day < 1 || day > 30) {
    return null;
  }
  const found = lunarYear(year).find((item) => item.month === month && item.leap === leap);
  if (!found) {
    return null;
  }
  const used = Math.min(day, found.length);
  const solar = toSolar({ year, month, day: used, leap });
  return solar && { day: dayKey(solar.year, solar.month, solar.day), shortened: used !== day };
}

export function lunarToDay(wish: LunarWish, today: string): FoundDay | null {
  if (wish.year !== undefined) {
    return solarOfLunar(wish.year, wish.month, wish.day, wish.leap);
  }
  const start = lunarOf(today).year;
  for (let year = start; year <= start + 2; year += 1) {
    const found = solarOfLunar(year, wish.month, wish.day, wish.leap);
    if (found && found.day >= today) {
      return found;
    }
  }
  return null;
}

function holidayText(holiday: Holiday): string {
  return holiday.day_off ? `${holiday.name} (ngày nghỉ)` : holiday.name;
}

export function dayTable(today: string, holidays: Holiday[], weeks = TABLE_WEEKS): string {
  const named = new Map<string, string[]>();
  for (const holiday of holidays) {
    named.set(holiday.day, [...(named.get(holiday.day) ?? []), holidayText(holiday)]);
  }
  const monday = addDays(today, -weekday(today));
  const tomorrow = addDays(today, 1);
  const lines = [`Hôm nay là ${WEEKDAYS[weekday(today)]}, ${shortDate(today)}, ${lunarText(lunarOf(today))} âm lịch.`];
  for (let week = 0; week < weeks; week += 1) {
    const first = addDays(monday, week * 7);
    const label = WEEK_LABELS[week];
    lines.push("", `${label ? `${label}, từ` : "Tuần từ"} ${shortDate(first)} đến ${shortDate(addDays(first, 6))}:`);
    for (let offset = 0; offset < 7; offset += 1) {
      const key = addDays(first, offset);
      const mark = key < today ? ["đã qua"] : key === today ? ["hôm nay"] : key === tomorrow ? ["ngày mai"] : [];
      const parts = [`${WEEKDAYS[offset]} ${shortDate(key)}`, shortLunar(lunarOf(key)), ...(named.get(key) ?? []), ...mark];
      lines.push(`- ${parts.join(", ")}`);
    }
  }
  return lines.join("\n");
}

export function tableRange(today: string, weeks = TABLE_WEEKS): { from: string; to: string } {
  const from = addDays(today, -weekday(today));
  return { from, to: addDays(from, weeks * 7 - 1) };
}
