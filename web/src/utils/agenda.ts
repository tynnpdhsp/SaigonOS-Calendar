// SPDX-License-Identifier: Apache-2.0
import type { CalendarEvent, Holiday } from "../model/types.ts";
import { addDays } from "./dates.ts";
import { type DayItem, itemsOn } from "./items.ts";
import type { TaskMark } from "./tasks.ts";

export interface AgendaDay {
  day: string;
  holidays: Holiday[];
  events: CalendarEvent[];
  tasks: TaskMark[];
}

export function agendaDays(items: DayItem[], from: string, count: number, keepEmpty = false): AgendaDay[] {
  const days: AgendaDay[] = [];
  for (let index = 0; index < count; index += 1) {
    const day = addDays(from, index);
    const found = itemsOn(items, day);
    const holidays = found.flatMap((entry) => (entry.holiday ? [entry.holiday] : []));
    const events = found.flatMap((entry) => (entry.event ? [entry.event] : []));
    const tasks = found.flatMap((entry) => (entry.task ? [entry.task] : []));
    if (keepEmpty || holidays.length > 0 || events.length > 0 || tasks.length > 0) {
      days.push({ day, holidays, events, tasks });
    }
  }
  return days;
}
