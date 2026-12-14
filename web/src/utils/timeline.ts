// SPDX-License-Identifier: Apache-2.0
import type { CalendarEvent, EventInput } from "../model/types.ts";
import { addDays, lastDay, vnDay, vnInstant, weekday } from "./dates.ts";

export const DAY_MINUTES = 1440;
export const STEP = 15;
const MINUTE = 60_000;
const SHORTEST = 30;

export interface Block {
  key: string;
  event: CalendarEvent;
  from: number;
  to: number;
  column: number;
  columns: number;
}

export interface LaneItem {
  key: string;
  from: string;
  to: string;
  event: CalendarEvent;
}

export function weekOf(day: string, weekStart: number): string[] {
  const first = addDays(day, -((weekday(day) - (weekStart - 1) + 7) % 7));
  return Array.from({ length: 7 }, (_, index) => addDays(first, index));
}

export function inLane(event: CalendarEvent): boolean {
  return event.all_day || Date.parse(event.ends_at) - Date.parse(event.starts_at) >= DAY_MINUTES * MINUTE;
}

export function laneItems(events: CalendarEvent[]): LaneItem[] {
  return events
    .filter(inLane)
    .map((event) => {
      const from = vnDay(event.starts_at);
      return { key: `e${event.id}@${from}`, from, to: lastDay(event.ends_at) < from ? from : lastDay(event.ends_at), event };
    })
    .sort((a, b) => a.from.localeCompare(b.from) || b.to.localeCompare(a.to) || Number(a.event.time_unknown) - Number(b.event.time_unknown) || a.event.id - b.event.id);
}

export function dayBlocks(events: CalendarEvent[], day: string): Block[] {
  const opens = Date.parse(vnInstant(day));
  const closes = opens + DAY_MINUTES * MINUTE;
  const blocks = events
    .filter((event) => !inLane(event) && Date.parse(event.starts_at) < closes && Date.parse(event.ends_at) > opens)
    .map((event) => ({
      key: `e${event.id}@${event.starts_at}`,
      event,
      from: Math.max(0, Math.round((Date.parse(event.starts_at) - opens) / MINUTE)),
      to: Math.min(DAY_MINUTES, Math.round((Date.parse(event.ends_at) - opens) / MINUTE)),
      column: 0,
      columns: 1,
    }))
    .sort((a, b) => a.from - b.from || b.to - a.to || a.event.id - b.event.id);
  let cluster: Block[] = [];
  let reach = -1;
  const ends: number[] = [];
  const close = () => {
    const columns = Math.max(1, ...cluster.map((block) => block.column + 1));
    for (const block of cluster) {
      block.columns = columns;
    }
  };
  for (const block of blocks) {
    const shown = Math.max(block.to, block.from + SHORTEST);
    if (cluster.length > 0 && block.from >= reach) {
      close();
      cluster = [];
      ends.length = 0;
    }
    const free = ends.findIndex((end) => end <= block.from);
    block.column = free < 0 ? ends.length : free;
    ends[block.column] = shown;
    cluster.push(block);
    reach = Math.max(reach, shown);
  }
  if (cluster.length > 0) {
    close();
  }
  return blocks;
}

export function snap(minutes: number): number {
  return Math.round(minutes / STEP) * STEP;
}

export function shiftBy(event: Pick<CalendarEvent, "starts_at" | "ends_at">, minutes: number): Pick<CalendarEvent, "starts_at" | "ends_at"> {
  const move = (instant: string) => new Date(Date.parse(instant) + minutes * MINUTE).toISOString();
  return { starts_at: move(event.starts_at), ends_at: move(event.ends_at) };
}

export function inputOf(event: CalendarEvent): EventInput {
  const { id: _id, repeat_last: _last, series_id: _series, replaces: _replaces, ...input } = event;
  return input;
}
