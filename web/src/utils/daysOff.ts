// SPDX-License-Identifier: Apache-2.0
import type { Holiday } from "../model/types.ts";
import { addDays, daysBetween, dayKey, shortDate, WEEKDAYS, weekday } from "./dates.ts";
import { NBSP } from "./text.ts";

export const MOST_DAYS = 31;

const NAMED_HOLIDAYS = new Set(["nghi-le", "le-lon"]);

export interface OffPeriod {
  name: string;
  from: string;
  to: string;
  days: number;
}

export function weekend(day: string): boolean {
  return weekday(day) >= 5;
}

export function daysInRange(from: string, to: string, weekdaysOnly: boolean): string[] {
  const days: string[] = [];
  for (let day = from; day <= to; day = addDays(day, 1)) {
    if (!weekdaysOnly || !weekend(day)) {
      days.push(day);
    }
  }
  return days;
}

export function joinWords(words: string[]): string {
  return words.length < 2 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} và ${words.at(-1)}`;
}

function weekdayInText(day: string): string {
  const name = WEEKDAYS[weekday(day)]!;
  return (name.startsWith("Thứ") ? `thứ${name.slice(3)}` : name).replace(" ", NBSP);
}

function withoutYear(day: string): string {
  return shortDate(day).slice(0, 5);
}

function dated(day: string, date: string): string {
  return `${weekdayInText(day)}${NBSP}${date}`;
}

export function dayList(days: string[]): string {
  return joinWords(days.map((day, index) => dated(day, days[index + 1]?.startsWith(day.slice(0, 4)) ? withoutYear(day) : shortDate(day))));
}

function titled(day: string, date: string): string {
  return `${WEEKDAYS[weekday(day)]!.replace(" ", NBSP)}${NBSP}${date}`;
}

export function periodText({ from, to }: OffPeriod): string {
  if (from === to) {
    return titled(from, shortDate(from));
  }
  const start = to.startsWith(from.slice(0, 4)) ? withoutYear(from) : shortDate(from);
  return `${titled(from, start)}${NBSP}– ${titled(to, shortDate(to))}`;
}

export function offPeriods(holidays: Holiday[], year: number): OffPeriod[] {
  const working = new Set(holidays.filter((holiday) => holiday.kind === "lam-bu").map((holiday) => holiday.day));
  const off = new Map<string, Holiday[]>();
  for (const holiday of holidays) {
    if (holiday.day_off) {
      off.set(holiday.day, [...(off.get(holiday.day) ?? []), holiday]);
    }
  }
  const isOff = (day: string) => off.has(day) || (weekend(day) && !working.has(day));
  const first = dayKey(year, 1, 1);
  const last = dayKey(year, 12, 31);
  const periods: OffPeriod[] = [];
  let reached = "";
  for (const day of [...off.keys()].sort()) {
    if (day <= reached) {
      continue;
    }
    let from = day;
    while (isOff(addDays(from, -1))) {
      from = addDays(from, -1);
    }
    let to = day;
    while (isOff(addDays(to, 1))) {
      to = addDays(to, 1);
    }
    reached = to;
    const found = daysInRange(from, to, false).flatMap((key) => off.get(key) ?? []);
    if (!found.some((holiday) => holiday.day >= first && holiday.day <= last)) {
      continue;
    }
    const named = [...new Set(found.filter((holiday) => NAMED_HOLIDAYS.has(holiday.kind)).map((holiday) => holiday.name))];
    periods.push({ name: named.length > 0 ? joinWords(named) : found[0]!.name, from, to, days: daysBetween(from, to) + 1 });
  }
  return periods;
}
