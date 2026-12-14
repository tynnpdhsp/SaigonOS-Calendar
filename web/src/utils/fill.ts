// SPDX-License-Identifier: Apache-2.0
import type { FormFill, Timing } from "../agent/form.ts";
import type { Category, Repeat } from "../model/types.ts";
import { isoWeekday } from "./repeat.ts";

export const DEFAULT_COUNT = 10;

export interface FilledForm {
  title: string;
  category_id: number | undefined;
  timing: Timing;
  start_day: string;
  start_time: string;
  end_day: string;
  end_time: string;
  repeat: Repeat | "none";
  repeat_every: number;
  repeat_weekdays: number[];
  ending: "never" | "count" | "until";
  repeat_count: number;
  repeat_until: string | undefined;
  reminders: number[];
  place: string | undefined;
  note: string | undefined;
}

export function filledForm(fill: FormFill, categories: Category[], current: number | undefined): FilledForm {
  const categoryId = fill.categoryId ?? current ?? categories[0]?.id;
  const category = categories.find((item) => item.id === categoryId);
  const defaults = (fill.timing === "timed" ? category?.reminders : category?.all_day_reminders) ?? [];
  return {
    title: fill.title,
    category_id: categoryId,
    timing: fill.timing,
    start_day: fill.startDay,
    start_time: fill.startTime ?? "08:00",
    end_day: fill.endDay,
    end_time: fill.endTime ?? "09:00",
    repeat: fill.repeat ?? "none",
    repeat_every: fill.repeatEvery,
    repeat_weekdays: fill.repeatWeekdays ?? [isoWeekday(fill.startDay)],
    ending: fill.repeatCount ? "count" : fill.repeatUntil ? "until" : "never",
    repeat_count: fill.repeatCount ?? DEFAULT_COUNT,
    repeat_until: fill.repeatUntil ?? undefined,
    reminders: fill.reminders ?? defaults,
    place: fill.place ?? undefined,
    note: fill.note ?? undefined,
  };
}
