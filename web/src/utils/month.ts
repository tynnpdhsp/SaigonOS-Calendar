// SPDX-License-Identifier: Apache-2.0
import { addDays, dayKey, daysBetween, parseDay, weekday } from "./dates.ts";

export const GRID_CELLS = 37;

export interface GridDay {
  key: string;
  year: number;
  month: number;
  day: number;
  inMonth: boolean;
  weekday: number;
}

export interface Span {
  from: string;
  to: string;
}

export interface Placed<T> {
  item: T;
  lane: number;
  first: number;
  last: number;
}

export interface Segment<T> extends Placed<T> {
  before: boolean;
  after: boolean;
}

export function monthDays(year: number, month: number, weekStart = 1): GridDay[] {
  const first = dayKey(year, month, 1);
  const start = addDays(first, -((weekday(first) - weekStart + 8) % 7));
  return Array.from({ length: GRID_CELLS }, (_, index) => {
    const key = addDays(start, index);
    const day = parseDay(key);
    return { key, ...day, inMonth: day.year === year && day.month === month, weekday: index % 7 };
  });
}

export function monthWeeks(year: number, month: number, weekStart = 1): GridDay[][] {
  const days = monthDays(year, month, weekStart);
  return Array.from({ length: Math.ceil(days.length / 7) }, (_, index) => days.slice(index * 7, index * 7 + 7));
}

export function placeWeek<T extends Span>(week: string[], items: T[]): Placed<T>[] {
  const start = week[0]!;
  const end = week.at(-1)!;
  const taken: boolean[][] = [];
  const placed: Placed<T>[] = [];
  for (const item of items) {
    if (item.to < start || item.from > end) {
      continue;
    }
    const first = Math.max(0, daysBetween(start, item.from));
    const last = Math.min(week.length - 1, daysBetween(start, item.to));
    let lane = 0;
    while (taken[lane]?.slice(first, last + 1).some(Boolean)) {
      lane += 1;
    }
    const row = (taken[lane] ??= []);
    for (let column = first; column <= last; column += 1) {
      row[column] = true;
    }
    placed.push({ item, lane, first, last });
  }
  return placed;
}

export function fitWeek<T extends Span>(
  week: string[],
  placed: Placed<T>[],
  lines: number,
): { segments: Segment<T>[]; hidden: number[] } {
  const limits = week.map((_, column) => {
    const lanes = placed.filter((entry) => entry.first <= column && column <= entry.last).map((entry) => entry.lane);
    return lanes.some((lane) => lane >= lines) ? lines - 1 : lines;
  });
  const hidden = week.map(
    (_, column) => placed.filter((entry) => entry.first <= column && column <= entry.last && entry.lane >= limits[column]!).length,
  );
  const segments: Segment<T>[] = [];
  for (const entry of placed) {
    let from = -1;
    for (let column = entry.first; column <= entry.last + 1; column += 1) {
      const visible = column <= entry.last && entry.lane < limits[column]!;
      if (visible && from < 0) {
        from = column;
      } else if (!visible && from >= 0) {
        segments.push({
          ...entry,
          first: from,
          last: column - 1,
          before: from > entry.first || entry.item.from < week[0]!,
          after: column - 1 < entry.last || entry.item.to > week.at(-1)!,
        });
        from = -1;
      }
    }
  }
  return { segments, hidden };
}
