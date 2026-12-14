// SPDX-License-Identifier: Apache-2.0
import type { Attachment, CalendarEvent, Category, CustomBanner, DayOff, EventInput, Holiday, MonthNote, Place, Settings, TelegramLink } from "../model/types";
import { vnInstant } from "../utils/dates.ts";
import { ApiError, core, get, patch, post, remove, rpc } from "./api";

const EVENT_FIELDS = [
  "id,category_id,title,all_day,starts_at,ends_at,place,note",
  "repeat,repeat_every,repeat_weekdays,repeat_count,repeat_until,repeat_last,series_id,replaces,reminders,time_unknown",
].join(",");
const CATEGORY_FIELDS = "id,name,color,reminders,all_day_reminders";
const NO_SETTINGS: Settings = { morning_at: null, week_start: 1, email_reminders: false, email: null };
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
  return get<Category[]>(`categories?select=${CATEGORY_FIELDS}&order=id`);
}

export function occurrencesBetween(from: string, to: string): Promise<CalendarEvent[]> {
  const query = new URLSearchParams({ from_at: vnInstant(from), to_at: vnInstant(to), select: EVENT_FIELDS });
  return get<CalendarEvent[]>(`rpc/occurrences?${query}`);
}

export function searchEvents(words: string): Promise<CalendarEvent[]> {
  return get<CalendarEvent[]>(`rpc/search_events?${new URLSearchParams({ q: words, select: EVENT_FIELDS, limit: "50" })}`);
}

export async function seriesOf(id: number): Promise<CalendarEvent> {
  return only(await get<CalendarEvent[]>(`events?id=eq.${id}&select=${EVENT_FIELDS}`));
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

export async function moveEvent(id: number, times: Pick<CalendarEvent, "starts_at" | "ends_at">): Promise<CalendarEvent> {
  return only(await patch<CalendarEvent[]>(`events?id=eq.${id}&select=${EVENT_FIELDS}`, times));
}

export function removeEvent(id: number): Promise<void> {
  return remove(`events?id=eq.${id}`);
}

export async function changeOnce(seriesId: number, day: string, input: EventInput): Promise<CalendarEvent> {
  const single = { ...input, repeat: null, repeat_every: 1, repeat_weekdays: null, repeat_count: null, repeat_until: null };
  return only(await post<CalendarEvent[]>(`events?select=${EVENT_FIELDS}`, { ...single, series_id: seriesId, replaces: day }));
}

export async function skipOnce(seriesId: number, day: string): Promise<void> {
  await post("skipped_days", { event_id: seriesId, day });
}

export function attachmentsOf(eventId: number): Promise<Attachment[]> {
  return get<Attachment[]>(`attachments?event_id=eq.${eventId}&select=file_id,name,type,size&order=ordinal`);
}

export function attachmentNames(eventIds: number[]): Promise<{ event_id: number; name: string }[]> {
  return get(`attachments?event_id=in.(${eventIds.join(",")})&select=event_id,name&order=event_id,ordinal`);
}

export async function saveAttachments(eventId: number, files: string[]): Promise<void> {
  await rpc("save_attachments", { event_id: eventId, files });
}

export function banners(): Promise<CustomBanner[]> {
  return get<CustomBanner[]>("banners?select=month,file_id,focus&order=month");
}

export function saveBanner(month: number, fileId: string, focus: number): Promise<void> {
  return rpc("save_banner", { month, file_id: fileId, focus });
}

export function removeBanner(month: number): Promise<void> {
  return remove(`banners?month=eq.${month}`);
}

export async function monthNote(month: string): Promise<MonthNote | undefined> {
  const [note] = await get<MonthNote[]>(`month_notes?select=content,updated_at&month=eq.${month}`);
  return note;
}

export function monthNotesBetween(from: string, to: string): Promise<{ month: string; content: string }[]> {
  return get(`month_notes?select=month,content&month=gte.${from}&month=lte.${to}&order=month`);
}

export function saveMonthNote(month: string, content: string): Promise<void> {
  return rpc("save_month_note", { month, content });
}

export function places(): Promise<Place[]> {
  return get<Place[]>("places?select=id,name,address&order=name");
}

export interface CategoryUsage extends Category {
  events: { count: number }[];
  tasks: { count: number }[];
}

export function categoryUsage(): Promise<CategoryUsage[]> {
  return get<CategoryUsage[]>(`categories?select=${CATEGORY_FIELDS},events(count),tasks(count)&order=id`);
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

export async function settings(): Promise<Settings> {
  const [row] = await get<Settings[]>("settings?select=morning_at,week_start,email_reminders,email");
  return row ?? NO_SETTINGS;
}

export function saveSettings(value: Pick<Settings, "morning_at" | "week_start" | "email_reminders">): Promise<void> {
  return rpc("save_settings", { ...value });
}

export function telegramLink(): Promise<TelegramLink> {
  return core<TelegramLink>("telegram/link");
}

export async function startTelegramLink(): Promise<string> {
  return (await core<{ url: string }>("telegram/link", { method: "POST" })).url;
}

export function removeTelegramLink(): Promise<void> {
  return core<void>("telegram/link", { method: "DELETE" });
}
