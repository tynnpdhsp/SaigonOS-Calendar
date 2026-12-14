// SPDX-License-Identifier: Apache-2.0
import type { Category } from "../model/types.ts";
import { addDays, dayKey, daysBetween, shortDate, vnDay, weekday } from "../utils/dates.ts";
import { all, type Component, contentLines, findAll, first, param, parseComponents, type Property, splitText, unescapeText } from "./text.ts";
import { findZone, parseWall, utcOf, VIETNAM_ZONE, type Wall, wallOf, wallTime, WEEKDAY_CODES, type Zone } from "./zones.ts";

export type SolarRepeat = "day" | "week" | "month" | "year";

export interface ImportChange {
  replaces: string;
  title: string;
  all_day: boolean;
  time_unknown: boolean;
  starts_at: string;
  ends_at: string;
  place: string | null;
  note: string | null;
  reminders: number[];
  categories: string[];
}

export interface ImportEvent extends Omit<ImportChange, "replaces"> {
  uid: string;
  series_uid: string | null;
  repeat: SolarRepeat | null;
  repeat_every: number;
  repeat_weekdays: number[] | null;
  repeat_count: number | null;
  repeat_until: string | null;
  skipped: string[];
  changed: ImportChange[];
  remarks: string[];
}

export interface ReadProblem {
  title: string;
  reason: string;
}

export interface CalendarFile {
  name: string | null;
  events: ImportEvent[];
  problems: ReadProblem[];
}

export type ImportRow = Omit<ImportEvent, "categories" | "changed" | "remarks"> & {
  category_id: number;
  changed: (Omit<ImportChange, "categories"> & { category_id: number })[];
};

interface Moment {
  date: boolean;
  wall: Wall;
  zone: Zone;
  utc: number;
}

interface Times {
  allDay: boolean;
  start: Moment;
  startsAt: number;
  endsAt: number;
}

interface Parsed {
  component: Component;
  uid: string;
  title: string;
  sequence: number;
  replaces: string | null;
  cancelled: boolean;
}

interface Rule {
  repeat: SolarRepeat;
  every: number;
  weekdays: number[] | null;
  count: number | null;
  until: string | null;
}

const MINUTE = 60_000;
const DAY = 86_400_000;
const VIETNAM = 420;
const WEEK_MINUTES = 10_080;
const MAX_REMINDERS = 5;
const MAX_SPAN_DAYS = 366;
const FIRST_DAY = "1976-01-01";
const LAST_DAY = "2100-12-31";
const UTC_ZONE: Zone = { offsetAt: () => 0 };
const NO_TITLE = "Không có tiêu đề";
const CHUNK_BYTES = 512_000;
const RULE_PARTS = new Set(["FREQ", "INTERVAL", "COUNT", "UNTIL", "BYDAY", "BYMONTHDAY", "BYMONTH", "WKST"]);
const encoder = new TextEncoder();

export const REMARKS = {
  rule: "Chỉ nhập lần đầu vì ứng dụng chưa hỗ trợ quy tắc lặp này",
  extraDays: "Bỏ các ngày lặp thêm nằm ngoài quy tắc lặp",
  reminders: "Bỏ mốc nhắc trước hơn 1 tuần hoặc sau khi sự kiện bắt đầu",
  tooManyReminders: "Chỉ giữ 5 mốc nhắc gần giờ bắt đầu nhất",
};

export const PROBLEMS = {
  noStart: "Thiếu thời gian bắt đầu",
  badStart: "Thời gian bắt đầu không hợp lệ",
  tooLong: "Sự kiện dài hơn 366 ngày",
  cancelled: "Sự kiện đã bị hủy",
  duplicate: "Trùng mã với một sự kiện khác trong file",
  tooOld: "Ứng dụng chưa lưu được sự kiện trước năm 1976",
  longUid: "Mã sự kiện trong file dài quá 1000 byte",
};

function clean(text: string): string {
  return text.normalize("NFC").replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u2028\u2029]/g, "");
}

function cut(text: string, size: number): string {
  const chars = Array.from(text);
  return chars.length > size ? chars.slice(0, size).join("").trimEnd() : text;
}

function oneLine(value: string | undefined, size: number, joiner: string): string {
  const text = clean(unescapeText(value ?? "").replace(/\s*[\r\n]+\s*/g, joiner)).replace(/[\t ]+/g, " ").trim();
  return cut(text, size);
}

function plainText(text: string): string {
  if (!/<\/?(?:a|b|br|div|em|i|li|ol|p|span|strong|u|ul)\b[^>]*>/i.test(text)) {
    return text;
  }
  return text
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|div|li)>/gi, "\n")
    .replace(/<li\b[^>]*>/gi, "- ")
    .replace(/<a\b[^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/gi, (_, link: string, label: string) => (link && link !== label ? `${label} (${link})` : label))
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

function noteOf(value: string | undefined): string | null {
  const text = clean(plainText(unescapeText(value ?? "")).replace(/\r\n?/g, "\n"))
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return text === "" ? null : cut(text, 4000);
}

function hashOf(text: string): string {
  let value = 0xcbf29ce484222325n;
  for (const byte of encoder.encode(text)) {
    value = ((value ^ BigInt(byte)) * 0x100000001b3n) & 0xffffffffffffffffn;
  }
  return value.toString(16).padStart(16, "0");
}

function two(value: number): string {
  return String(value).padStart(2, "0");
}

function vnIso(utc: number): string {
  const wall = wallOf(utc + VIETNAM * MINUTE);
  return `${dayKey(wall.year, wall.month, wall.day)}T${two(wall.hour)}:${two(wall.minute)}:${two(wall.second)}+07:00`;
}

function midnight(day: string): number {
  return Date.parse(`${day}T00:00:00+07:00`);
}

function compact(day: string): string {
  return day.replaceAll("-", "");
}

function readMoment(property: Property | undefined, definitions: Map<string, Component>): Moment | string {
  const value = property?.value.trim().toUpperCase() ?? "";
  const utc = value.endsWith("Z");
  const wall = parseWall(utc ? value.slice(0, -1) : value);
  if (!wall) {
    return PROBLEMS.badStart;
  }
  const date = param(property, "VALUE")?.toUpperCase() === "DATE" || /^\d{8}$/.test(value);
  if (date) {
    return { date: true, wall: { ...wall, hour: 0, minute: 0, second: 0 }, zone: VIETNAM_ZONE, utc: wallTime(wall) - VIETNAM * MINUTE };
  }
  const tzid = param(property, "TZID");
  const zone = utc ? UTC_ZONE : tzid ? findZone(tzid, definitions) : VIETNAM_ZONE;
  if (!zone) {
    return `Không nhận ra múi giờ ${tzid}`;
  }
  return { date: false, wall, zone, utc: utcOf(zone, wall) };
}

function momentDay(moment: Moment): string {
  return moment.date ? dayKey(moment.wall.year, moment.wall.month, moment.wall.day) : vnDay(moment.utc);
}

function durationSeconds(value: string | undefined): number | null {
  const found = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(value?.trim().toUpperCase() ?? "");
  if (!found || found.slice(2).every((part) => part === undefined)) {
    return null;
  }
  const [weeks, days, hours, minutes, seconds] = found.slice(2).map((part) => Number(part ?? 0));
  const size = (((weeks! * 7 + days!) * 24 + hours!) * 60 + minutes!) * 60 + seconds!;
  return found[1] === "-" ? -size : size;
}

function readTimes(component: Component, definitions: Map<string, Component>): Times | string {
  const startProperty = first(component, "DTSTART");
  if (!startProperty) {
    return PROBLEMS.noStart;
  }
  const start = readMoment(startProperty, definitions);
  if (typeof start === "string") {
    return start;
  }
  const endProperty = first(component, "DTEND");
  const end = endProperty ? readMoment(endProperty, definitions) : null;
  const lasting = durationSeconds(first(component, "DURATION")?.value);
  if (start.date) {
    const startDay = momentDay(start);
    let days = end && typeof end !== "string" && end.date ? daysBetween(startDay, momentDay(end)) : lasting !== null ? Math.ceil(lasting / 86_400) : 1;
    days = days > 0 ? days : 1;
    if (days > MAX_SPAN_DAYS) {
      return PROBLEMS.tooLong;
    }
    return { allDay: true, start, startsAt: midnight(startDay), endsAt: midnight(addDays(startDay, days)) };
  }
  let endsAt = end && typeof end !== "string" && !end.date ? end.utc : lasting !== null ? start.utc + lasting * 1000 : start.utc;
  endsAt = endsAt > start.utc ? endsAt : start.utc + 60 * MINUTE;
  if (endsAt - start.utc > MAX_SPAN_DAYS * DAY) {
    return PROBLEMS.tooLong;
  }
  return { allDay: false, start, startsAt: start.utc, endsAt };
}

function readReminders(component: Component, times: Times, remarks: Set<string>): number[] {
  const span = (times.endsAt - times.startsAt) / MINUTE;
  const found: number[] = [];
  for (const alarm of component.children.filter((child) => child.name === "VALARM")) {
    const trigger = first(alarm, "TRIGGER");
    if (!trigger || first(alarm, "ACTION")?.value.trim().toUpperCase() === "NONE") {
      continue;
    }
    let minutes: number | null = null;
    if (param(trigger, "VALUE")?.toUpperCase() === "DATE-TIME" || /^\d{8}T/.test(trigger.value.trim())) {
      const wall = parseWall(trigger.value.trim().replace(/Z$/i, ""));
      minutes = wall ? Math.round((times.startsAt - (wallTime(wall) - (/Z$/i.test(trigger.value.trim()) ? 0 : VIETNAM * MINUTE))) / MINUTE) : null;
    } else {
      const seconds = durationSeconds(trigger.value);
      minutes = seconds === null ? null : -Math.round(seconds / 60) - (param(trigger, "RELATED")?.toUpperCase() === "END" ? span : 0);
    }
    if (minutes === null) {
      continue;
    }
    if (minutes > WEEK_MINUTES || minutes < (times.allDay ? -1439 : 0)) {
      remarks.add(REMARKS.reminders);
      continue;
    }
    found.push(minutes || 0);
  }
  const kept = [...new Set(found)].sort((a, b) => a - b);
  if (kept.length > MAX_REMINDERS) {
    remarks.add(REMARKS.tooManyReminders);
  }
  return kept.slice(0, MAX_REMINDERS);
}

function categoriesOf(component: Component): string[] {
  return all(component, "CATEGORIES")
    .flatMap((property) => splitText(property.value))
    .map((name) => clean(name).trim())
    .filter((name) => name !== "");
}

function shiftWeekday(value: number, shift: number): number {
  return ((((value - 1 + shift) % 7) + 7) % 7) + 1;
}

function straddles(days: number[], weekStart: number): boolean {
  if (weekStart === 1) {
    return false;
  }
  return days.some((day) => day < weekStart) && days.some((day) => day >= weekStart);
}

function untilDay(value: string, times: Times): string | null {
  const text = value.trim().toUpperCase();
  const wall = parseWall(text.replace(/Z$/, ""));
  if (!wall) {
    return null;
  }
  if (/^\d{8}$/.test(text)) {
    return dayKey(wall.year, wall.month, wall.day);
  }
  const instant = text.endsWith("Z") ? wallTime(wall) : utcOf(times.start.zone, wall);
  const day = vnDay(instant);
  return times.allDay || minuteOfDay(times.startsAt) <= minuteOfDay(instant) ? day : addDays(day, -1);
}

function minuteOfDay(utc: number): number {
  return ((((utc + VIETNAM * MINUTE) % DAY) + DAY) % DAY) / MINUTE;
}

function readRule(value: string, times: Times, firstDay: string): Rule | null | "single" {
  const parts = new Map(
    value
      .split(";")
      .filter((part) => part.trim() !== "")
      .map((part) => {
        const [key = "", item = ""] = part.split("=");
        return [key.trim().toUpperCase(), item.trim().toUpperCase()] as const;
      }),
  );
  if ([...parts.keys()].some((key) => !RULE_PARTS.has(key)) || (parts.has("COUNT") && parts.has("UNTIL"))) {
    return null;
  }
  const every = Number(parts.get("INTERVAL") ?? 1);
  const numbers = (key: string) => (parts.get(key) ?? "").split(",").filter((item) => item !== "").map(Number);
  const monthDays = numbers("BYMONTHDAY");
  const months = numbers("BYMONTH");
  const codes = (parts.get("BYDAY") ?? "").split(",").filter((item) => item !== "");
  const days = codes.map((code) => /^([+-]?\d{1,2})?(MO|TU|WE|TH|FR|SA|SU)$/.exec(code));
  if (!Number.isInteger(every) || every < 1 || every > 99 || days.some((day) => !day || day[1] !== undefined)) {
    return null;
  }
  const local = times.start.wall;
  const localDay = dayKey(local.year, local.month, local.day);
  const shift = daysBetween(localDay, firstDay);
  const localWeekdays = days.map((day) => WEEKDAY_CODES.indexOf(day![2]!) + 1);
  const weekStart = parts.has("WKST") ? WEEKDAY_CODES.indexOf(parts.get("WKST")!) + 1 : 1;
  const sameDay = (list: number[], wanted: number) => list.length === 0 || (list.length === 1 && list[0] === wanted);
  let repeat: SolarRepeat;
  let weekdays: number[] | null = null;
  switch (parts.get("FREQ")) {
    case "DAILY":
      if (monthDays.length > 0 || months.length > 0 || (localWeekdays.length > 0 && every !== 1)) {
        return null;
      }
      repeat = localWeekdays.length > 0 ? "week" : "day";
      weekdays = localWeekdays.length > 0 ? localWeekdays.map((day) => shiftWeekday(day, shift)) : null;
      break;
    case "WEEKLY": {
      if (monthDays.length > 0 || months.length > 0) {
        return null;
      }
      weekdays = (localWeekdays.length > 0 ? localWeekdays : [weekday(localDay) + 1]).map((day) => shiftWeekday(day, shift));
      if (weekStart < 1 || (every > 1 && straddles(weekdays, shiftWeekday(weekStart, shift)))) {
        return null;
      }
      repeat = "week";
      break;
    }
    case "MONTHLY":
      if (localWeekdays.length > 0 || months.length > 0 || !sameDay(monthDays, local.day)) {
        return null;
      }
      repeat = "month";
      break;
    case "YEARLY":
      if (localWeekdays.length > 0 || !sameDay(months, local.month) || !sameDay(monthDays, local.day)) {
        return null;
      }
      repeat = "year";
      break;
    default:
      return null;
  }
  let count: number | null = null;
  let until: string | null = null;
  if (parts.has("COUNT")) {
    count = Number(parts.get("COUNT"));
    if (!Number.isInteger(count) || count < 1 || count > 999) {
      return null;
    }
    if (count === 1) {
      return "single";
    }
  }
  if (parts.has("UNTIL")) {
    until = untilDay(parts.get("UNTIL")!, times);
    if (until === null) {
      return null;
    }
    if (until < firstDay) {
      return "single";
    }
    until = until > LAST_DAY ? null : until;
  }
  return { repeat, every, weekdays: weekdays && [...new Set(weekdays)].sort((a, b) => a - b), count, until };
}

function exists(year: number, month: number, day: number): boolean {
  return new Date(Date.UTC(year, month - 1, day)).getUTCDate() === day;
}

function moveYearly(times: Times, rule: Rule): { times: Times; count: number | null; day: string } | null {
  const local = times.start.wall;
  let year = local.year;
  let passed = 0;
  while (year < Number(FIRST_DAY.slice(0, 4)) || !exists(year, local.month, local.day)) {
    if (exists(year, local.month, local.day)) {
      passed += 1;
    }
    year += rule.every;
    if (year > 2100) {
      return null;
    }
  }
  const count = rule.count === null ? null : rule.count - passed;
  if (count !== null && count < 1) {
    return null;
  }
  const wall = { ...local, year };
  const startsAt = times.allDay ? midnight(dayKey(year, local.month, local.day)) : utcOf(times.start.zone, wall);
  const day = vnDay(startsAt);
  if (rule.until !== null && rule.until < day) {
    return null;
  }
  return { times: { ...times, start: { ...times.start, wall }, startsAt, endsAt: startsAt + (times.endsAt - times.startsAt) }, count, day };
}

function syncWeekly(times: Times, weekdays: number[]): Times {
  for (let offset = 0; offset < 7; offset += 1) {
    if (weekdays.includes(weekday(vnDay(times.startsAt + offset * DAY)) + 1)) {
      return { ...times, startsAt: times.startsAt + offset * DAY, endsAt: times.endsAt + offset * DAY };
    }
  }
  return times;
}

function dayOf(property: Property, definitions: Map<string, Component>): string[] {
  return property.value
    .split(",")
    .map((value) => readMoment({ ...property, value }, definitions))
    .flatMap((moment) => (typeof moment === "string" ? [] : [momentDay(moment)]));
}

function fields(component: Component, times: Times, fallbackTitle: string, remarks: Set<string>): Omit<ImportChange, "replaces"> {
  const unknown = first(component, "X-SAIGONOS-TIME-UNKNOWN")?.value.trim().toUpperCase() === "TRUE";
  return {
    title: oneLine(first(component, "SUMMARY")?.value, 200, " ") || fallbackTitle,
    all_day: times.allDay,
    time_unknown: unknown && times.allDay && times.endsAt - times.startsAt === DAY,
    starts_at: vnIso(times.startsAt),
    ends_at: vnIso(times.endsAt),
    place: oneLine(first(component, "LOCATION")?.value, 300, ", ") || null,
    note: noteOf(first(component, "DESCRIPTION")?.value),
    reminders: readReminders(component, times, remarks),
    categories: categoriesOf(component),
  };
}

function parse(component: Component, definitions: Map<string, Component>): Parsed {
  const raw = (name: string) => first(component, name)?.value ?? "";
  const given = clean(unescapeText(raw("UID"))).replace(/[\r\n\t]/g, "").trim();
  const recurrence = first(component, "RECURRENCE-ID");
  const replaced = recurrence ? readMoment(recurrence, definitions) : null;
  return {
    component,
    uid: given || `khong-ma-${hashOf(`${raw("DTSTART")}|${raw("DTEND")}|${raw("SUMMARY")}`)}`,
    title: oneLine(first(component, "SUMMARY")?.value, 200, " ") || NO_TITLE,
    sequence: Number(raw("SEQUENCE")) || 0,
    replaces: replaced && typeof replaced !== "string" ? momentDay(replaced) : null,
    cancelled: raw("STATUS").trim().toUpperCase() === "CANCELLED",
  };
}

function latest(items: Parsed[]): Parsed {
  return items.reduce((best, item) => (item.sequence >= best.sequence ? item : best));
}

function readMaster(master: Parsed, overrides: Parsed[], definitions: Map<string, Component>, problems: ReadProblem[]): ImportEvent | null {
  const fail = (reason: string) => {
    problems.push({ title: master.title, reason });
    return null;
  };
  if (master.cancelled) {
    return fail(PROBLEMS.cancelled);
  }
  if (encoder.encode(master.uid).length > 1000) {
    return fail(PROBLEMS.longUid);
  }
  let times = readTimes(master.component, definitions);
  if (typeof times === "string") {
    return fail(times);
  }
  const remarks = new Set<string>();
  let firstDay = vnDay(times.startsAt);
  const ruleText = first(master.component, "RRULE")?.value;
  let rule: Rule | null = null;
  if (ruleText) {
    const read = readRule(ruleText, times, firstDay);
    if (read === null) {
      remarks.add(REMARKS.rule);
    } else if (read !== "single") {
      rule = read;
    }
  }
  if (rule?.weekdays) {
    times = syncWeekly(times, rule.weekdays);
    firstDay = vnDay(times.startsAt);
  }
  if (firstDay < FIRST_DAY) {
    const moved = rule?.repeat === "year" ? moveYearly(times, rule) : null;
    if (!moved) {
      return fail(PROBLEMS.tooOld);
    }
    times = moved.times;
    firstDay = moved.day;
    rule = { ...rule!, count: moved.count };
    remarks.add(`Lặp từ ngày ${shortDate(firstDay)} vì ứng dụng chưa lưu được ngày trước năm 1976`);
  }
  if (rule && rule.count === 1) {
    rule = null;
  }
  if (rule && all(master.component, "RDATE").length > 0) {
    remarks.add(REMARKS.extraDays);
  }
  const skipped = new Set(
    rule ? all(master.component, "EXDATE").flatMap((property) => dayOf(property, definitions)).filter((day) => day >= firstDay) : [],
  );
  const changes = new Map<string, Parsed>();
  for (const item of overrides) {
    if (item.replaces !== null && item.replaces >= firstDay) {
      const before = changes.get(item.replaces);
      changes.set(item.replaces, before && before.sequence > item.sequence ? before : item);
    }
  }
  const changed: ImportChange[] = [];
  for (const [day, item] of changes) {
    if (item.cancelled) {
      if (rule) {
        skipped.add(day);
      }
      continue;
    }
    const changeTimes = readTimes(item.component, definitions);
    if (typeof changeTimes === "string") {
      problems.push({ title: item.title, reason: changeTimes });
      continue;
    }
    if (vnDay(changeTimes.startsAt) < FIRST_DAY) {
      problems.push({ title: item.title, reason: PROBLEMS.tooOld });
      continue;
    }
    skipped.delete(day);
    changed.push({ replaces: day, ...fields(item.component, changeTimes, master.title, remarks) });
  }
  const own = fields(master.component, times, NO_TITLE, remarks);
  return {
    uid: master.uid,
    series_uid: first(master.component, "X-SAIGONOS-SERIES")?.value.trim() || null,
    ...own,
    repeat: rule?.repeat ?? null,
    repeat_every: rule?.every ?? 1,
    repeat_weekdays: rule?.weekdays ?? null,
    repeat_count: rule?.count ?? null,
    repeat_until: rule?.until ?? null,
    skipped: [...skipped].sort(),
    changed: changed.sort((a, b) => a.replaces.localeCompare(b.replaces)),
    remarks: [...remarks],
  };
}

export function readCalendar(input: Uint8Array | string): CalendarFile {
  const calendars = parseComponents(contentLines(input)).filter((component) => component.name === "VCALENDAR");
  if (calendars.length === 0) {
    throw new Error("File không phải lịch theo định dạng iCalendar (.ics)");
  }
  const definitions = new Map<string, Component>();
  for (const definition of findAll(calendars, "VTIMEZONE")) {
    const id = unescapeText(first(definition, "TZID")?.value ?? "").trim();
    if (id) {
      definitions.set(id, definition);
    }
  }
  const groups = new Map<string, { masters: Parsed[]; overrides: Parsed[] }>();
  for (const component of findAll(calendars, "VEVENT")) {
    const item = parse(component, definitions);
    const group = groups.get(item.uid) ?? { masters: [], overrides: [] };
    groups.set(item.uid, group);
    (first(component, "RECURRENCE-ID") ? group.overrides : group.masters).push(item);
  }
  const events: ImportEvent[] = [];
  const problems: ReadProblem[] = [];
  for (const [uid, group] of groups) {
    if (group.masters.length > 0) {
      const master = latest(group.masters);
      for (const extra of group.masters.filter((item) => item !== master)) {
        problems.push({ title: extra.title, reason: PROBLEMS.duplicate });
      }
      const event = readMaster(master, group.overrides, definitions, problems);
      if (event) {
        events.push(event);
      }
      continue;
    }
    for (const item of group.overrides) {
      if (item.replaces === null) {
        problems.push({ title: item.title, reason: PROBLEMS.badStart });
        continue;
      }
      const alone = { ...item, uid: `${uid}-${compact(item.replaces)}` };
      const event = readMaster(alone, [], definitions, problems);
      if (event) {
        events.push(event);
      }
    }
  }
  const name = first(calendars[0]!, "X-WR-CALNAME")?.value;
  return { name: name ? oneLine(name, 200, " ") || null : null, events, problems };
}

export function dayRange(events: ImportEvent[]): { first: string; last: string } | null {
  const days = events.map((event) => vnDay(event.starts_at)).sort();
  return days.length > 0 ? { first: days[0]!, last: days.at(-1)! } : null;
}

function categoryKey(name: string): string {
  return name.normalize("NFC").trim().toLocaleLowerCase("vi");
}

export function importRows(events: ImportEvent[], categories: Category[], fallback: number): ImportRow[] {
  const byName = new Map(categories.map((category) => [categoryKey(category.name), category.id]));
  const pick = (names: string[], otherwise: number) => names.map((name) => byName.get(categoryKey(name))).find((id) => id !== undefined) ?? otherwise;
  return events.map((event) => {
    const category = pick(event.categories, fallback);
    return {
      uid: event.uid,
      series_uid: event.series_uid,
      category_id: category,
      title: event.title,
      all_day: event.all_day,
      time_unknown: event.time_unknown,
      starts_at: event.starts_at,
      ends_at: event.ends_at,
      place: event.place,
      note: event.note,
      reminders: event.reminders,
      repeat: event.repeat,
      repeat_every: event.repeat_every,
      repeat_weekdays: event.repeat_weekdays,
      repeat_count: event.repeat_count,
      repeat_until: event.repeat_until,
      skipped: event.skipped,
      changed: event.changed.map(({ categories: names, ...change }) => ({ ...change, category_id: pick(names, category) })),
    };
  });
}

export function importChunks(rows: ImportRow[], size = 200, bytes = CHUNK_BYTES): ImportRow[][] {
  const chunks: ImportRow[][] = [];
  let current: ImportRow[] = [];
  let used = 0;
  for (const row of rows) {
    const weight = encoder.encode(JSON.stringify(row)).length + 1;
    if (current.length > 0 && (current.length >= size || used + weight > bytes)) {
      chunks.push(current);
      current = [];
      used = 0;
    }
    current.push(row);
    used += weight;
  }
  if (current.length > 0) {
    chunks.push(current);
  }
  return chunks;
}
