// SPDX-License-Identifier: Apache-2.0
export interface Category {
  id: number;
  name: string;
  color: string;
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
}

export type EventInput = Omit<CalendarEvent, "id">;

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
