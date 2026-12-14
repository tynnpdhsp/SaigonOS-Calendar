// SPDX-License-Identifier: Apache-2.0
import type { CalendarEvent, Holiday } from "../model/types.ts";
import { daysBetween, lastDay, vnDay, vnTime } from "./dates.ts";
import type { Span } from "./month.ts";

export interface DayItem extends Span {
  key: string;
  bar: boolean;
  holiday?: Holiday;
  event?: CalendarEvent;
}

function byStart(a: CalendarEvent, b: CalendarEvent): number {
  return Date.parse(a.starts_at) - Date.parse(b.starts_at) || a.id - b.id;
}

export function dayItems(holidays: Holiday[], events: CalendarEvent[]): DayItem[] {
  const marks = holidays.map((holiday, index) => ({ key: `h${index}`, from: holiday.day, to: holiday.day, bar: false, holiday }));
  const spans = events.map((event) => {
    const from = vnDay(event.starts_at);
    const to = lastDay(event.ends_at) < from ? from : lastDay(event.ends_at);
    return { key: event.repeat ? `e${event.id}@${from}` : `e${event.id}`, from, to, bar: (event.all_day && !event.time_unknown) || to > from, event };
  });
  const bars = spans
    .filter((item) => item.bar)
    .sort((a, b) => a.from.localeCompare(b.from) || daysBetween(b.from, b.to) - daysBetween(a.from, a.to) || byStart(a.event, b.event));
  const timed = spans.filter((item) => !item.bar).sort((a, b) => byStart(a.event, b.event));
  return [...marks, ...bars, ...timed];
}

export function itemsOn(items: DayItem[], day: string): DayItem[] {
  return items.filter((item) => item.from <= day && day <= item.to);
}

export function dayOff(items: DayItem[], day: string): boolean {
  return itemsOn(items, day).some((item) => item.holiday?.day_off);
}

export function timeText(event: CalendarEvent, day: string): string {
  const from = vnDay(event.starts_at);
  const to = lastDay(event.ends_at);
  if (event.time_unknown) {
    return "Chưa rõ giờ";
  }
  if (event.all_day || (from < day && day < to)) {
    return "Cả ngày";
  }
  if (from === to || to < from) {
    return `${vnTime(event.starts_at)}–${vnTime(event.ends_at)}`;
  }
  return day === from ? `Từ ${vnTime(event.starts_at)}` : `Đến ${vnTime(event.ends_at)}`;
}
