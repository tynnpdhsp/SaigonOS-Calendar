// SPDX-License-Identifier: Apache-2.0
import type { CalendarEvent } from "../model/types.ts";
import { lastDay, longDate, shortDate, vnDay, vnTime } from "./dates.ts";
import { reminderText, repeatLabel } from "./repeat.ts";
import { NBSP } from "./text.ts";

function inSentence(key: string): string {
  return longDate(key).replace(/^Thứ/, "thứ");
}

export function whenText(event: CalendarEvent): string {
  const first = vnDay(event.starts_at);
  const last = lastDay(event.ends_at) < first ? first : lastDay(event.ends_at);
  if (event.all_day) {
    return first === last ? `${longDate(first)}, cả ngày` : `Từ ${inSentence(first)} đến hết ${inSentence(last)}`;
  }
  const from = vnTime(event.starts_at);
  const to = vnTime(event.ends_at);
  return first === last ? `${longDate(first)}, ${from}–${to}` : `Từ ${from} ${inSentence(first)} đến ${to} ${inSentence(last)}`;
}

export function seriesText(event: CalendarEvent): string {
  if (!event.repeat) {
    return "";
  }
  if (event.repeat_until) {
    return `${repeatLabel(event)}, đến hết ngày${NBSP}${shortDate(event.repeat_until)}`;
  }
  if (event.repeat_count) {
    const last = event.repeat_last ? `, lần cuối ngày${NBSP}${shortDate(event.repeat_last)}` : "";
    return `${repeatLabel(event)}, ${event.repeat_count}${NBSP}lần${last}`;
  }
  return repeatLabel(event);
}

export function remindersText(event: CalendarEvent): string {
  return event.reminders.length > 0 ? event.reminders.map((value) => reminderText(value, event.all_day)).join(", ") : "Không nhắc";
}
