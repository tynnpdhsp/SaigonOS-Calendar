// SPDX-License-Identifier: Apache-2.0
import { type Component, first } from "./text.ts";

export interface Zone {
  offsetAt(utc: number): number;
}

export interface Wall {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

interface YearRule {
  month: number | null;
  days: number[];
  weekdays: { nth: number | null; weekday: number }[];
  until: number | null;
}

interface Observance {
  from: number;
  to: number;
  start: Wall;
  rule: YearRule | null;
  dates: Wall[];
}

const MINUTE = 60_000;
export const WEEKDAY_CODES = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];
export const VIETNAM_ZONE: Zone = { offsetAt: () => 420 };

const WINDOWS_ZONES: Record<string, string> = {
  "Dateline Standard Time": "Etc/GMT+12",
  "UTC-11": "Etc/GMT+11",
  "Hawaiian Standard Time": "Pacific/Honolulu",
  "Alaskan Standard Time": "America/Anchorage",
  "Pacific Standard Time": "America/Los_Angeles",
  "US Mountain Standard Time": "America/Phoenix",
  "Mountain Standard Time": "America/Denver",
  "Central America Standard Time": "America/Guatemala",
  "Central Standard Time": "America/Chicago",
  "Central Standard Time (Mexico)": "America/Mexico_City",
  "Canada Central Standard Time": "America/Regina",
  "SA Pacific Standard Time": "America/Bogota",
  "Eastern Standard Time": "America/New_York",
  "Venezuela Standard Time": "America/Caracas",
  "Atlantic Standard Time": "America/Halifax",
  "E. South America Standard Time": "America/Sao_Paulo",
  "Argentina Standard Time": "America/Buenos_Aires",
  UTC: "Etc/UTC",
  "GMT Standard Time": "Europe/London",
  "Greenwich Standard Time": "Atlantic/Reykjavik",
  "Morocco Standard Time": "Africa/Casablanca",
  "W. Europe Standard Time": "Europe/Berlin",
  "Central Europe Standard Time": "Europe/Budapest",
  "Romance Standard Time": "Europe/Paris",
  "Central European Standard Time": "Europe/Warsaw",
  "W. Central Africa Standard Time": "Africa/Lagos",
  "GTB Standard Time": "Europe/Bucharest",
  "E. Europe Standard Time": "Europe/Chisinau",
  "FLE Standard Time": "Europe/Kiev",
  "Israel Standard Time": "Asia/Jerusalem",
  "Jordan Standard Time": "Asia/Amman",
  "Middle East Standard Time": "Asia/Beirut",
  "Egypt Standard Time": "Africa/Cairo",
  "South Africa Standard Time": "Africa/Johannesburg",
  "Turkey Standard Time": "Europe/Istanbul",
  "Arab Standard Time": "Asia/Riyadh",
  "Russian Standard Time": "Europe/Moscow",
  "E. Africa Standard Time": "Africa/Nairobi",
  "Iran Standard Time": "Asia/Tehran",
  "Arabian Standard Time": "Asia/Dubai",
  "Afghanistan Standard Time": "Asia/Kabul",
  "Pakistan Standard Time": "Asia/Karachi",
  "West Asia Standard Time": "Asia/Tashkent",
  "India Standard Time": "Asia/Calcutta",
  "Sri Lanka Standard Time": "Asia/Colombo",
  "Nepal Standard Time": "Asia/Katmandu",
  "Central Asia Standard Time": "Asia/Almaty",
  "Bangladesh Standard Time": "Asia/Dhaka",
  "Myanmar Standard Time": "Asia/Rangoon",
  "SE Asia Standard Time": "Asia/Bangkok",
  "N. Central Asia Standard Time": "Asia/Novosibirsk",
  "North Asia Standard Time": "Asia/Krasnoyarsk",
  "China Standard Time": "Asia/Shanghai",
  "North Asia East Standard Time": "Asia/Irkutsk",
  "Singapore Standard Time": "Asia/Singapore",
  "W. Australia Standard Time": "Australia/Perth",
  "Taipei Standard Time": "Asia/Taipei",
  "Ulaanbaatar Standard Time": "Asia/Ulaanbaatar",
  "Tokyo Standard Time": "Asia/Tokyo",
  "Korea Standard Time": "Asia/Seoul",
  "Yakutsk Standard Time": "Asia/Yakutsk",
  "Cen. Australia Standard Time": "Australia/Adelaide",
  "AUS Central Standard Time": "Australia/Darwin",
  "E. Australia Standard Time": "Australia/Brisbane",
  "AUS Eastern Standard Time": "Australia/Sydney",
  "Vladivostok Standard Time": "Asia/Vladivostok",
  "New Zealand Standard Time": "Pacific/Auckland",
};

const formats = new Map<string, Intl.DateTimeFormat | null>();

export function wallTime(wall: Wall): number {
  return Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute, wall.second);
}

export function wallOf(time: number): Wall {
  const date = new Date(time);
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
    hour: date.getUTCHours(),
    minute: date.getUTCMinutes(),
    second: date.getUTCSeconds(),
  };
}

export function parseWall(value: string): Wall | null {
  const found = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?)?$/.exec(value);
  if (!found) {
    return null;
  }
  const [year, month, day, hour, minute, second] = found.slice(1).map((part) => Number(part ?? 0));
  const wall = { year: year!, month: month!, day: day!, hour: hour!, minute: minute!, second: second! };
  const check = wallOf(wallTime(wall));
  const same = check.year === wall.year && check.month === wall.month && check.day === wall.day;
  return same && wall.hour < 24 && wall.minute < 60 && wall.second < 61 ? wall : null;
}

export function utcOf(zone: Zone, wall: Wall): number {
  const local = wallTime(wall);
  const guess = local - zone.offsetAt(local) * MINUTE;
  return local - zone.offsetAt(guess) * MINUTE;
}

function intlZone(name: string): Zone | null {
  if (!formats.has(name)) {
    try {
      formats.set(
        name,
        new Intl.DateTimeFormat("en-US", {
          timeZone: name,
          hourCycle: "h23",
          year: "numeric",
          month: "numeric",
          day: "numeric",
          hour: "numeric",
          minute: "numeric",
          second: "numeric",
        }),
      );
    } catch {
      formats.set(name, null);
    }
  }
  const shape = formats.get(name);
  if (!shape) {
    return null;
  }
  return {
    offsetAt(utc: number): number {
      const whole = Math.floor(utc / 1000) * 1000;
      const parts = Object.fromEntries(shape.formatToParts(new Date(whole)).map((part) => [part.type, Number(part.value)]));
      const local = Date.UTC(parts.year!, parts.month! - 1, parts.day!, parts.hour!, parts.minute!, parts.second!);
      return Math.round((local - whole) / MINUTE);
    },
  };
}

function offsetMinutes(value: string | undefined): number | null {
  const found = /^([+-])(\d{2})(\d{2})(\d{2})?$/.exec(value?.trim() ?? "");
  if (!found) {
    return null;
  }
  const size = Number(found[2]) * 60 + Number(found[3]) + Math.round(Number(found[4] ?? 0) / 60);
  return found[1] === "-" ? -size : size;
}

function yearRule(value: string | undefined): YearRule | null {
  if (!value) {
    return null;
  }
  const parts = Object.fromEntries(value.split(";").map((part) => part.split("=").map((item) => item.trim().toUpperCase())));
  if (parts.FREQ !== "YEARLY") {
    return null;
  }
  const until = parts.UNTIL ? parseWall(parts.UNTIL.replace(/Z$/, "")) : null;
  return {
    month: parts.BYMONTH ? Number(parts.BYMONTH) : null,
    days: parts.BYMONTHDAY ? parts.BYMONTHDAY.split(",").map(Number) : [],
    weekdays: (parts.BYDAY ? parts.BYDAY.split(",") : []).flatMap((code: string) => {
      const found = /^([+-]?\d{1,2})?(MO|TU|WE|TH|FR|SA|SU)$/.exec(code);
      return found ? [{ nth: found[1] ? Number(found[1]) : null, weekday: WEEKDAY_CODES.indexOf(found[2]!) + 1 }] : [];
    }),
    until: until ? wallTime(until) : null,
  };
}

function ruleDay(year: number, month: number, rule: YearRule, fallback: number): number | null {
  const length = new Date(Date.UTC(year, month, 0)).getUTCDate();
  let days = Array.from({ length }, (_, index) => index + 1);
  if (rule.days.length > 0) {
    days = days.filter((day) => rule.days.some((wanted) => (wanted > 0 ? wanted === day : length + wanted + 1 === day)));
  }
  if (rule.weekdays.length === 0) {
    return rule.days.length > 0 ? (days[0] ?? null) : fallback <= length ? fallback : null;
  }
  const matching = days.filter((day) => rule.weekdays.some((item) => item.weekday === ((new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7) + 1));
  const nth = rule.weekdays[0]!.nth;
  return (nth === null ? matching[0] : nth > 0 ? matching[nth - 1] : matching[matching.length + nth]) ?? null;
}

function onsets(observance: Observance, year: number): number[] {
  const start = wallTime(observance.start);
  const walls = [start, ...observance.dates.map(wallTime)];
  const rule = observance.rule;
  if (rule) {
    for (const candidate of [year - 1, year, year + 1]) {
      const month = rule.month ?? observance.start.month;
      const day = ruleDay(candidate, month, rule, observance.start.day);
      if (day !== null) {
        walls.push(wallTime({ ...observance.start, year: candidate, month, day }));
      }
    }
  }
  const until = rule?.until ?? Infinity;
  return walls
    .filter((wall) => wall >= start)
    .map((wall) => wall - observance.from * MINUTE)
    .filter((onset) => onset <= until);
}

function definitionZone(definition: Component | undefined): Zone | null {
  const observances: Observance[] = [];
  for (const part of definition?.children ?? []) {
    if (part.name !== "STANDARD" && part.name !== "DAYLIGHT") {
      continue;
    }
    const from = offsetMinutes(first(part, "TZOFFSETFROM")?.value);
    const to = offsetMinutes(first(part, "TZOFFSETTO")?.value);
    const start = parseWall(first(part, "DTSTART")?.value.trim() ?? "");
    if (from === null || to === null || start === null) {
      return null;
    }
    const dates = part.props
      .filter((property) => property.name === "RDATE")
      .flatMap((property) => property.value.split(","))
      .flatMap((value) => parseWall(value.trim()) ?? []);
    observances.push({ from, to, start, rule: yearRule(first(part, "RRULE")?.value), dates });
  }
  if (observances.length === 0) {
    return null;
  }
  const earliest = observances.reduce((best, item) => (wallTime(item.start) < wallTime(best.start) ? item : best));
  return {
    offsetAt(utc: number): number {
      const year = new Date(utc).getUTCFullYear();
      let latest = -Infinity;
      let offset = earliest.from;
      for (const observance of observances) {
        for (const onset of onsets(observance, year)) {
          if (onset <= utc && onset > latest) {
            latest = onset;
            offset = observance.to;
          }
        }
      }
      return offset;
    },
  };
}

function labelZone(name: string): Zone | null {
  const found = /^\((?:UTC|GMT)(?:([+-])(\d{1,2}):?(\d{2})?)?\)/.exec(name);
  if (!found) {
    return null;
  }
  const size = Number(found[2] ?? 0) * 60 + Number(found[3] ?? 0);
  const offset = found[1] === "-" ? -size : size;
  return { offsetAt: () => offset };
}

export function findZone(tzid: string, definitions: Map<string, Component>): Zone | null {
  const name = tzid.trim();
  if (/(?:^|\/)Asia\/(?:Ho_Chi_Minh|Saigon)$/.test(name)) {
    return VIETNAM_ZONE;
  }
  const region =/(?:^|\/)((?:Africa|America|Antarctica|Asia|Atlantic|Australia|Europe|Indian|Pacific|Etc)\/[A-Za-z0-9_+\-/]+)$/.exec(name)?.[1];
  const windows = WINDOWS_ZONES[name];
  return (
    (name.includes("/") || name === "UTC" || name === "GMT" ? intlZone(name) : null) ??
    (region ? intlZone(region) : null) ??
    (windows ? intlZone(windows) : null) ??
    definitionZone(definitions.get(name)) ??
    labelZone(name)
  );
}
