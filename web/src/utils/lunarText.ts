// SPDX-License-Identifier: Apache-2.0
import { dayKey, parseDay } from "./dates.ts";
import { type LunarDay, toLunar, yearName } from "./lunar.ts";
import { NBSP } from "./text.ts";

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

function kept(text: string): string {
  return text.replaceAll(" ", NBSP);
}

export function lunarMonths(year: number, month: number): string {
  const first = lunarOf(dayKey(year, month, 1));
  const last = lunarOf(dayKey(year, month, new Date(Date.UTC(year, month, 0)).getUTCDate()));
  const of = (lunar: LunarDay) => kept(`tháng ${monthText(lunar)}`);
  const named = (lunar: LunarDay) => kept(`năm ${yearName(lunar.year)}`);
  if (first.year !== last.year) {
    return `Âm lịch: ${of(first)} ${named(first)} – ${of(last)} ${named(last)}`;
  }
  const months = first.month === last.month && first.leap === last.leap ? of(first) : `${of(first)} – ${of(last)}`;
  return `Âm lịch: ${months} ${named(first)}`;
}
