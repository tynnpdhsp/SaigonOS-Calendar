// SPDX-License-Identifier: Apache-2.0
import type { CalendarEvent } from "../model/types.ts";

export const HIDDEN_KEY = "calendar.hidden-categories";

export function hiddenFrom(text: string | null): number[] {
  try {
    const value: unknown = JSON.parse(text ?? "[]");
    return Array.isArray(value) ? [...new Set(value.filter((id): id is number => Number.isSafeInteger(id)))] : [];
  } catch {
    return [];
  }
}

export function shown<T extends Pick<CalendarEvent, "category_id">>(events: T[], hidden: number[]): T[] {
  return hidden.length === 0 ? events : events.filter((event) => !hidden.includes(event.category_id));
}
