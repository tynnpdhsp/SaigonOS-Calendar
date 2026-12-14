// SPDX-License-Identifier: Apache-2.0
export type Repeat = "day" | "week" | "month" | "year" | "lunar-month" | "lunar-year";

export interface Category {
  id: number;
  name: string;
  color: string;
  reminders: number[];
  all_day_reminders: number[];
}

export interface Place {
  id: number;
  name: string;
  address: string | null;
}

export interface CalendarEvent {
  id: number;
  category_id: number;
  title: string;
  all_day: boolean;
  starts_at: string;
  ends_at: string;
  place: string | null;
  note: string | null;
  repeat: Repeat | null;
  repeat_every: number;
  repeat_weekdays: number[] | null;
  repeat_count: number | null;
  repeat_until: string | null;
  repeat_last: string | null;
  series_id: number | null;
  replaces: string | null;
  reminders: number[];
  time_unknown: boolean;
}

export type EventInput = Omit<CalendarEvent, "id" | "repeat_last" | "series_id" | "replaces">;

export interface Task {
  id: number;
  category_id: number;
  title: string;
  due_date: string | null;
  due_time: string | null;
  note: string | null;
  reminders: number[];
  repeat: Repeat | null;
  repeat_every: number;
  repeat_weekdays: number[] | null;
  repeat_count: number | null;
  repeat_until: string | null;
  repeat_start: string | null;
  repeat_last: string | null;
  done_at: string | null;
}

export type TaskInput = Omit<Task, "id" | "repeat_start" | "repeat_last" | "done_at"> & { repeat_start?: string };

export interface Completion {
  id: number;
  task_id: number;
  due_date: string | null;
  due_time: string | null;
  done_at: string;
  task: Task;
}

export interface Attachment {
  file_id: string;
  name: string;
  type: string;
  size: number;
}

export interface CustomBanner {
  month: number;
  file_id: string;
  focus: number;
}

export type HolidayKind = "nghi-le" | "le-lon" | "ky-niem" | "truyen-thong" | "nghi" | "lam-bu";

export interface Holiday {
  day: string;
  name: string;
  kind: HolidayKind;
  day_off: boolean;
}

export interface DayOff {
  day: string;
  off: boolean;
  label: string;
  basis: string;
}

export interface MonthNote {
  content: string;
  updated_at: string;
}

export interface Settings {
  morning_at: string | null;
  week_start: 1 | 7;
  email_reminders: boolean;
  email: string | null;
}

export interface TelegramLink {
  available: boolean;
  linked: boolean;
  telegram_name: string | null;
  linked_at: string | null;
}

export interface Notice {
  id: string;
  title: string;
  body: string | null;
  link: string | null;
  created_at: string;
  read_at: string | null;
}
