// SPDX-License-Identifier: Apache-2.0
import type { CalendarEvent, Category, DayOff, EventInput, Holiday, MonthNote, Place } from "../model/types";
import { vnInstant } from "../utils/dates.ts";
import { ApiError, get, patch, post, remove, rpc } from "./api";

const EVENT_FIELDS = "id,category_id,title,all_day,starts_at,ends_at,place,note";
const GONE = "Không tìm thấy sự kiện. Có thể sự kiện đã bị xóa ở nơi khác.";

function only<T>(rows: T[]): T {
  if (rows.length === 0) {
    throw new ApiError(GONE, 404);
  }
  return rows[0]!;
}

export async function prepare(): Promise<void> {
  await rpc("prepare_calendar", {});
}

export function categories(): Promise<Category[]> {
  return get<Category[]>("categories?select=id,name,color&order=id");
}

export function eventsBetween(from: string, to: string): Promise<CalendarEvent[]> {
  const query = new URLSearchParams({
    select: EVENT_FIELDS,
    starts_at: `lt.${vnInstant(to)}`,
    ends_at: `gt.${vnInstant(from)}`,
    order: "starts_at,id",
  });
  return get<CalendarEvent[]>(`events?${query}`);
}

export function holidaysBetween(from: string, to: string): Promise<Holiday[]> {
  return get<Holiday[]>(`rpc/holidays_between?${new URLSearchParams({ from_day: from, to_day: to })}`);
}

export async function addEvent(input: EventInput): Promise<CalendarEvent> {
  return only(await post<CalendarEvent[]>(`events?select=${EVENT_FIELDS}`, input));
}

export async function changeEvent(id: number, input: EventInput): Promise<CalendarEvent> {
  return only(await patch<CalendarEvent[]>(`events?id=eq.${id}&select=${EVENT_FIELDS}`, input));
}

export function removeEvent(id: number): Promise<void> {
  return remove(`events?id=eq.${id}`);
}

export async function monthNote(month: string): Promise<MonthNote | undefined> {
  const [note] = await get<MonthNote[]>(`month_notes?select=content,updated_at&month=eq.${month}`);
  return note;
}

export function saveMonthNote(month: string, content: string): Promise<void> {
  return rpc("save_month_note", { month, content });
}

export function places(): Promise<Place[]> {
  return get<Place[]>("places?select=id,name,address&order=name");
}

export interface CategoryUsage extends Category {
  events: { count: number }[];
}

export function categoryUsage(): Promise<CategoryUsage[]> {
  return get<CategoryUsage[]>("categories?select=id,name,color,events(count)&order=id");
}

export async function saveCategory(id: number | undefined, input: Omit<Category, "id">): Promise<void> {
  if (id === undefined) {
    await post("categories", input);
  } else {
    await patch(`categories?id=eq.${id}`, input);
  }
}

export function removeCategory(id: number): Promise<void> {
  return remove(`categories?id=eq.${id}`);
}

export async function savePlace(id: number | undefined, input: Omit<Place, "id">): Promise<void> {
  if (id === undefined) {
    await post("places", input);
  } else {
    await patch(`places?id=eq.${id}`, input);
  }
}

export function removePlace(id: number): Promise<void> {
  return remove(`places?id=eq.${id}`);
}

export function daysOff(): Promise<DayOff[]> {
  return get<DayOff[]>("days_off?select=day,off,label,basis&order=day");
}

export async function addDaysOff(rows: DayOff[]): Promise<void> {
  await post("days_off", rows);
}

export async function changeDayOff(day: string, row: DayOff): Promise<void> {
  const changed = await patch<DayOff[]>(`days_off?day=eq.${day}`, row);
  if (changed.length === 0) {
    throw new ApiError("Không tìm thấy ngày này trong lịch nghỉ. Có thể ngày đã bị xóa ở nơi khác.", 404);
  }
}

export function removeDayOff(day: string): Promise<void> {
  return remove(`days_off?day=eq.${day}`);
}
