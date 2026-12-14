// SPDX-License-Identifier: Apache-2.0
import type { CalendarEvent } from "../model/types.ts";
import { vnDay } from "./dates.ts";

export interface Found {
  upcoming: CalendarEvent[];
  past: CalendarEvent[];
}

function ongoing(event: CalendarEvent, now: number): boolean {
  if (event.repeat) {
    return event.repeat_last === null || event.repeat_last >= vnDay(now);
  }
  return Date.parse(event.ends_at) > now;
}

export function splitFound(events: CalendarEvent[], now = Date.now()): Found {
  const start = (event: CalendarEvent) => Date.parse(event.starts_at);
  const upcoming = events.filter((event) => ongoing(event, now)).sort((a, b) => start(a) - start(b) || a.id - b.id);
  const past = events.filter((event) => !ongoing(event, now)).sort((a, b) => start(b) - start(a) || b.id - a.id);
  return { upcoming, past };
}
