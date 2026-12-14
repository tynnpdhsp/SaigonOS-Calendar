// SPDX-License-Identifier: Apache-2.0
import type { CalendarEvent, Holiday } from "../model/types.ts";
import { daysBetween, lastDay, vnDay, vnTime } from "./dates.ts";
import type { Span } from "./month.ts";
import type { TaskMark } from "./tasks.ts";

export interface DayItem extends Span {
  key: string;
  bar: boolean;
  holiday?: Holiday;
  event?: CalendarEvent;
  task?: TaskMark;
}

function byStart(a: CalendarEvent, b: CalendarEvent): number {
  return Date.parse(a.starts_at) - Date.parse(b.starts_at) || a.id - b.id;
}

function clock(item: DayItem): string {
  return item.event ? `${vnDay(item.event.starts_at)} ${vnTime(item.event.starts_at)}` : `${item.from} ${item.task?.time ?? ""}`;
}

function byTask(a: TaskMark, b: TaskMark): number {
  return Number(a.done !== undefined) - Number(b.done !== undefined) || a.task.title.localeCompare(b.task.title, "vi") || a.key.localeCompare(b.key);
}

export function dayItems(holidays: Holiday[], events: CalendarEvent[], tasks: TaskMark[] = []): DayItem[] {
  const marks = holidays.map((holiday, index) => ({ key: `h${index}`, from: holiday.day, to: holiday.day, bar: false, holiday }));
  const spans = events.map((event) => {
    const from = vnDay(event.starts_at);
    const to = lastDay(event.ends_at) < from ? from : lastDay(event.ends_at);
    return { key: event.repeat ? `e${event.id}@${from}` : `e${event.id}`, from, to, bar: (event.all_day && !event.time_unknown) || to > from, event };
  });
  const bars = spans
    .filter((item) => item.bar)
    .sort((a, b) => a.from.localeCompare(b.from) || daysBetween(b.from, b.to) - daysBetween(a.from, a.to) || byStart(a.event, b.event));
  const notes: DayItem[] = tasks.map((task) => ({ key: task.key, from: task.due, to: task.due, bar: false, task }));
  const loose = notes.filter((item) => item.task!.time === null).sort((a, b) => a.from.localeCompare(b.from) || byTask(a.task!, b.task!));
  const timed: DayItem[] = [...spans.filter((item) => !item.bar), ...notes.filter((item) => item.task!.time !== null)];
  timed.sort(
    (a, b) =>
      clock(a).localeCompare(clock(b)) ||
      (a.event && b.event ? byStart(a.event, b.event) : a.task && b.task ? byTask(a.task, b.task) : a.event ? -1 : 1),
  );
  return [...marks, ...bars, ...loose, ...timed];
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
