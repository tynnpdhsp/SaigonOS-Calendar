// SPDX-License-Identifier: Apache-2.0
import type { CalendarEvent, Category, Repeat } from "../model/types.ts";
import { addDays, dayKey, parseDay, vnDay } from "../utils/dates.ts";
import { contentLine, escapeText, fold } from "./text.ts";
import { WEEKDAY_CODES } from "./zones.ts";

export interface ExportEvent extends CalendarEvent {
  uid: string;
}

export interface ExportInput {
  name: string;
  events: ExportEvent[];
  skipped: { event_id: number; day: string }[];
  categories: Pick<Category, "id" | "name">[];
  lunarDays: Map<number, string[]>;
  stamp: number;
}

const ZONE = "Asia/Ho_Chi_Minh";
const VIETNAM = 7 * 3_600_000;
const LUNAR_YEARS: Partial<Record<Repeat, number>> = { "lunar-year": 10, "lunar-month": 2 };
const FREQUENCIES: Partial<Record<Repeat, string>> = { day: "DAILY", week: "WEEKLY", month: "MONTHLY", year: "YEARLY" };

function two(value: number): string {
  return String(value).padStart(2, "0");
}

function stamp(time: number, offset: number): string {
  const date = new Date(time + offset);
  return `${date.getUTCFullYear()}${two(date.getUTCMonth() + 1)}${two(date.getUTCDate())}T${two(date.getUTCHours())}${two(date.getUTCMinutes())}${two(date.getUTCSeconds())}`;
}

function compact(day: string): string {
  return day.replaceAll("-", "");
}

function isLunar(repeat: Repeat | null): boolean {
  return repeat === "lunar-year" || repeat === "lunar-month";
}

function moment(name: string, allDay: boolean, instant: number): string {
  return allDay ? contentLine(name, compact(vnDay(instant)), { VALUE: "DATE" }) : contentLine(name, stamp(instant, VIETNAM), { TZID: ZONE });
}

function duration(minutes: number): string {
  const size = Math.abs(minutes);
  const days = Math.floor(size / 1440);
  const hours = Math.floor((size % 1440) / 60);
  const rest = size % 60;
  const time = hours || rest ? `T${hours ? `${hours}H` : ""}${rest ? `${rest}M` : ""}` : "";
  return size === 0 ? "PT0M" : `${minutes > 0 ? "-" : ""}P${days ? `${days}D` : ""}${time}`;
}

function rule(event: ExportEvent): string {
  const parts = [`FREQ=${FREQUENCIES[event.repeat!]}`];
  if (event.repeat_every > 1) {
    parts.push(`INTERVAL=${event.repeat_every}`);
  }
  if (event.repeat === "week") {
    if (event.repeat_every > 1) {
      parts.push("WKST=MO");
    }
    parts.push(`BYDAY=${(event.repeat_weekdays ?? []).map((value) => WEEKDAY_CODES[value - 1]).join(",")}`);
  }
  if (event.repeat_count !== null) {
    parts.push(`COUNT=${event.repeat_count}`);
  } else if (event.repeat_until !== null) {
    const last = Date.parse(`${addDays(event.repeat_until, 1)}T00:00:00+07:00`) - 1000;
    parts.push(`UNTIL=${event.all_day ? compact(event.repeat_until) : `${stamp(last, 0)}Z`}`);
  }
  return contentLine("RRULE", parts.join(";"));
}

function onDay(event: ExportEvent, day: string): number {
  const start = Date.parse(event.starts_at);
  return start + (Date.parse(`${day}T00:00:00+07:00`) - Date.parse(`${vnDay(start)}T00:00:00+07:00`));
}

function block(event: ExportEvent, input: ExportInput, names: Map<number, string>, extra: { uid?: string; start?: number; head?: string[]; tail?: string[] }): string[] {
  const start = extra.start ?? Date.parse(event.starts_at);
  const length = Date.parse(event.ends_at) - Date.parse(event.starts_at);
  const category = names.get(event.category_id);
  const lines = [
    "BEGIN:VEVENT",
    contentLine("UID", escapeText(extra.uid ?? event.uid)),
    contentLine("DTSTAMP", `${stamp(input.stamp, 0)}Z`),
    moment("DTSTART", event.all_day, start),
    moment("DTEND", event.all_day, start + length),
    ...(extra.head ?? []),
    contentLine("SUMMARY", escapeText(event.title)),
  ];
  if (event.place) {
    lines.push(contentLine("LOCATION", escapeText(event.place)));
  }
  if (event.note) {
    lines.push(contentLine("DESCRIPTION", escapeText(event.note)));
  }
  if (category) {
    lines.push(contentLine("CATEGORIES", escapeText(category)));
  }
  if (event.time_unknown) {
    lines.push("X-SAIGONOS-TIME-UNKNOWN:TRUE");
  }
  lines.push(...(extra.tail ?? []));
  for (const minutes of event.reminders) {
    lines.push("BEGIN:VALARM", "ACTION:DISPLAY", contentLine("DESCRIPTION", escapeText(event.title)), contentLine("TRIGGER", duration(minutes)), "END:VALARM");
  }
  lines.push("END:VEVENT");
  return lines;
}

export function lunarWindow(event: Pick<CalendarEvent, "starts_at" | "repeat" | "repeat_last">, today: string): { from: string; to: string } | null {
  const years = event.repeat ? LUNAR_YEARS[event.repeat] : undefined;
  if (years === undefined) {
    return null;
  }
  const { year, month, day } = parseDay(today);
  const ahead = month === 2 && day === 29 ? dayKey(year + years, 2, 28) : dayKey(year + years, month, day);
  const firstDay = vnDay(event.starts_at);
  const from = firstDay > today ? firstDay : today;
  const to = event.repeat_last !== null && event.repeat_last < ahead ? event.repeat_last : ahead;
  return from <= to ? { from, to } : null;
}

export function writeCalendar(input: ExportInput): string {
  const names = new Map(input.categories.map((category) => [category.id, category.name]));
  const byId = new Map(input.events.map((event) => [event.id, event]));
  const skipped = new Map<number, Set<string>>();
  for (const item of input.skipped) {
    skipped.set(item.event_id, (skipped.get(item.event_id) ?? new Set()).add(item.day));
  }
  const changes = new Map<number, ExportEvent[]>();
  const shown: ExportEvent[] = [];
  for (const event of input.events) {
    const series = event.series_id === null ? undefined : byId.get(event.series_id);
    if (series && series.repeat !== null && !isLunar(series.repeat) && event.replaces !== null) {
      changes.set(series.id, [...(changes.get(series.id) ?? []), event]);
    } else {
      shown.push(event);
    }
  }
  shown.sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at) || a.id - b.id);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//SaigonOS//SaigonOS Calendar//VI",
    "CALSCALE:GREGORIAN",
    contentLine("X-WR-CALNAME", escapeText(input.name)),
    `X-WR-TIMEZONE:${ZONE}`,
    "BEGIN:VTIMEZONE",
    `TZID:${ZONE}`,
    "BEGIN:STANDARD",
    "DTSTART:19700101T000000",
    "TZOFFSETFROM:+0700",
    "TZOFFSETTO:+0700",
    "TZNAME:+07",
    "END:STANDARD",
    "END:VTIMEZONE",
  ];
  for (const event of shown) {
    const gone = skipped.get(event.id) ?? new Set<string>();
    if (isLunar(event.repeat)) {
      for (const day of input.lunarDays.get(event.id) ?? []) {
        if (!gone.has(day)) {
          lines.push(...block(event, input, names, { uid: `${event.uid}-${compact(day)}`, start: onDay(event, day), tail: [contentLine("X-SAIGONOS-SERIES", event.uid)] }));
        }
      }
      continue;
    }
    if (event.repeat === null) {
      lines.push(...block(event, input, names, {}));
      continue;
    }
    const own = (changes.get(event.id) ?? []).sort((a, b) => a.replaces!.localeCompare(b.replaces!));
    const moved = new Set(own.map((change) => change.replaces!));
    const exdates = [...gone].filter((day) => !moved.has(day)).sort().map((day) => moment("EXDATE", event.all_day, onDay(event, day)));
    lines.push(...block(event, input, names, { head: [rule(event), ...exdates] }));
    for (const change of own) {
      lines.push(...block(change, input, names, { uid: event.uid, head: [moment("RECURRENCE-ID", event.all_day, onDay(event, change.replaces!))] }));
    }
  }
  lines.push("END:VCALENDAR");
  return `${lines.map(fold).join("\r\n")}\r\n`;
}
