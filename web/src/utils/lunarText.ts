// SPDX-License-Identifier: Apache-2.0
import { dayKey, parseDay } from "./dates.ts";
import { type LunarDay, toLunar, yearName } from "./lunar.ts";

export function lunarOf(key: string): LunarDay {
  return toLunar(parseDay(key));
}

function monthText(lunar: LunarDay): string {
  return `${lunar.month}${lunar.leap ? " nhuận" : ""}`;
}

export function lunarShort(lunar: LunarDay, withMonth: boolean): string {
  return withMonth ? `${lunar.day}/${monthText(lunar)}` : String(lunar.day);
}

export function lunarLong(lunar: LunarDay): string {
  return `Ngày ${lunar.day} tháng ${monthText(lunar)} năm ${yearName(lunar.year)}`;
}

export function lunarMonths(year: number, month: number): string {
  const first = lunarOf(dayKey(year, month, 1));
  const last = lunarOf(dayKey(year, month, new Date(Date.UTC(year, month, 0)).getUTCDate()));
  if (first.year !== last.year) {
    return `Âm lịch: tháng ${monthText(first)} năm ${yearName(first.year)} – tháng ${monthText(last)} năm ${yearName(last.year)}`;
  }
  const months = first.month === last.month && first.leap === last.leap ? monthText(first) : `${monthText(first)} – tháng ${monthText(last)}`;
  return `Âm lịch: tháng ${months} năm ${yearName(first.year)}`;
}
