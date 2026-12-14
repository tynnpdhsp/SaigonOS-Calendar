// SPDX-License-Identifier: Apache-2.0
const OFFSET = 7 * 3_600_000;
const DAY = 86_400_000;

export const WEEKDAYS = ["Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy", "Chủ Nhật"];
export const SHORT_WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

export interface Ymd {
  year: number;
  month: number;
  day: number;
}

function pad(value: number, width = 2): string {
  return String(value).padStart(width, "0");
}

export function dayKey(year: number, month: number, day: number): string {
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
}

export function parseDay(key: string): Ymd {
  const [year = 0, month = 0, day = 0] = key.split("-").map(Number);
  return { year, month, day };
}

function utc(key: string): number {
  const { year, month, day } = parseDay(key);
  return Date.UTC(year, month - 1, day);
}

function keyOf(time: number): string {
  const date = new Date(time);
  return dayKey(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

export function addDays(key: string, days: number): string {
  return keyOf(utc(key) + days * DAY);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((utc(to) - utc(from)) / DAY);
}

export function weekday(key: string): number {
  return (new Date(utc(key)).getUTCDay() + 6) % 7;
}

export function vnDay(instant: string | number): string {
  return keyOf((typeof instant === "number" ? instant : Date.parse(instant)) + OFFSET);
}

export function vnTime(instant: string): string {
  const date = new Date(Date.parse(instant) + OFFSET);
  return `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;
}

export function todayKey(now = Date.now()): string {
  return vnDay(now);
}

export function vnInstant(key: string, time = "00:00"): string {
  return `${key}T${time}:00+07:00`;
}

export function lastDay(endsAt: string): string {
  return vnDay(Date.parse(endsAt) - 1);
}

export function shortDate(key: string): string {
  const { year, month, day } = parseDay(key);
  return `${pad(day)}/${pad(month)}/${year}`;
}

export function longDate(key: string): string {
  return `${WEEKDAYS[weekday(key)]}, ${shortDate(key)}`;
}

export function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const index = year * 12 + month - 1 + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export function noticeTime(instant: string): string {
  return `${vnTime(instant)}\u00a0${shortDate(vnDay(instant))}`;
}
