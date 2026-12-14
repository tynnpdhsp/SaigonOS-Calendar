// SPDX-License-Identifier: Apache-2.0
import type { CalendarEvent } from "../model/types.ts";
import { lastDay, longDate, shortDate, vnDay, vnTime } from "./dates.ts";
import { repeatLabel, type Rule } from "./repeat.ts";
import { NBSP } from "./text.ts";

function inSentence(key: string): string {
  return longDate(key).replace(/^Thứ/, "thứ");
}

function kept(text: string): string {
  return text.replaceAll(" ", NBSP);
}

export function whenText(event: CalendarEvent): string {
  const first = vnDay(event.starts_at);
  const last = lastDay(event.ends_at) < first ? first : lastDay(event.ends_at);
  if (event.time_unknown) {
    return `${longDate(first)},${NBSP}${kept("chưa rõ giờ")}`;
  }
  if (event.all_day) {
    return first === last ? `${longDate(first)},${NBSP}${kept("cả ngày")}` : `Từ ${inSentence(first)} đến hết ${kept(inSentence(last))}`;
  }
  const from = vnTime(event.starts_at);
  const to = vnTime(event.ends_at);
  return first === last ? `${longDate(first)},${NBSP}${from}–${to}` : `Từ ${from} ${inSentence(first)} đến ${kept(`${to} ${inSentence(last)}`)}`;
}

export function seriesText(event: Rule & Pick<CalendarEvent, "repeat_last">): string {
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

function hoursText(event: CalendarEvent): string {
  if (event.time_unknown) {
    return kept("chưa rõ giờ");
  }
  if (event.all_day) {
    const first = vnDay(event.starts_at);
    const last = lastDay(event.ends_at);
    return first === last ? kept("cả ngày") : `cả ngày, đến hết ngày${NBSP}${shortDate(last)}`;
  }
  return `${vnTime(event.starts_at)}–${vnTime(event.ends_at)}`;
}

export function foundTime(event: CalendarEvent): string[] {
  if (!event.repeat) {
    return [whenText(event)];
  }
  return [seriesText(event), `Từ ngày${NBSP}${shortDate(vnDay(event.starts_at))},${NBSP}${hoursText(event)}`];
}
