// SPDX-License-Identifier: Apache-2.0
import type { Completion, Repeat, Task, TaskInput } from "../model/types.ts";
import { addDays, daysBetween, longDate, shortDate, todayKey, vnDay, vnInstant, vnTime } from "./dates.ts";
import { firstOn } from "./repeat.ts";
import { NBSP } from "./text.ts";

export const TASK_FIELDS = [
  "id,category_id,title,due_date,due_time,note,reminders",
  "repeat,repeat_every,repeat_weekdays,repeat_count,repeat_until,repeat_start,repeat_last,done_at",
].join(",");
export const COMPLETION_FIELDS = `id,task_id,due_date,due_time,done_at,task:tasks(${TASK_FIELDS})`;

export type DueKind = "none" | "date" | "time";
export type TaskGroup = "late" | "today" | "week" | "later" | "none";

export const GROUP_TITLES: Record<TaskGroup, string> = {
  late: "Trễ hạn",
  today: "Hôm nay",
  week: "7 ngày tới",
  later: "Sau này",
  none: "Chưa có hạn",
};

const GROUP_ORDER: TaskGroup[] = ["late", "today", "week", "later", "none"];
const DAY = 86_400_000;

export interface TaskMark {
  key: string;
  task: Task;
  due: string;
  time: string | null;
  done?: { id: number; at: string };
}

export interface TaskValues {
  title: string;
  category_id: number;
  kind: DueKind;
  due_date: string | null;
  due_time: string | null;
  note: string | null;
  reminders: number[];
  repeat: Repeat | null;
  repeat_every: number;
  repeat_weekdays: number[] | null;
  repeat_count: number | null;
  repeat_until: string | null;
}

export function shortTime(time: string | null): string | null {
  return time === null ? null : time.slice(0, 5);
}

export function dueKind(task: Pick<Task, "due_date" | "due_time">): DueKind {
  return task.due_date === null ? "none" : task.due_time === null ? "date" : "time";
}

export function dueMoment(due: string, time: string | null): number {
  return time === null ? Date.parse(vnInstant(addDays(due, 1))) : Date.parse(vnInstant(due, time.slice(0, 5)));
}

export function isLate(due: string | null, time: string | null, now = Date.now()): boolean {
  return due !== null && now >= dueMoment(due, time);
}

export function groupOf(task: Pick<Task, "due_date" | "due_time">, now = Date.now()): TaskGroup {
  if (task.due_date === null) {
    return "none";
  }
  if (isLate(task.due_date, task.due_time, now)) {
    return "late";
  }
  const days = daysBetween(todayKey(now), task.due_date);
  return days === 0 ? "today" : days <= 7 ? "week" : "later";
}

export function byDue(a: Task, b: Task): number {
  const left = a.due_date === null ? Number.POSITIVE_INFINITY : dueMoment(a.due_date, a.due_time);
  const right = b.due_date === null ? Number.POSITIVE_INFINITY : dueMoment(b.due_date, b.due_time);
  return left - right || a.title.localeCompare(b.title, "vi") || a.id - b.id;
}

export function groupTasks(tasks: Task[], now = Date.now()): { group: TaskGroup; tasks: Task[] }[] {
  const sorted = [...tasks].sort(byDue);
  return GROUP_ORDER.map((group) => ({ group, tasks: sorted.filter((task) => groupOf(task, now) === group) })).filter(
    (entry) => entry.tasks.length > 0,
  );
}

export function leftText(due: string | null, time: string | null, now = Date.now()): string {
  if (due === null) {
    return "";
  }
  const days = daysBetween(todayKey(now), due);
  if (isLate(due, time, now)) {
    return days < 0 ? `Trễ${NBSP}${-days}${NBSP}ngày` : `Quá${NBSP}giờ${NBSP}hạn`;
  }
  if (days === 0) {
    return `Hôm${NBSP}nay`;
  }
  if (days === 1) {
    return `Ngày${NBSP}mai`;
  }
  return `Còn${NBSP}${days}${NBSP}ngày`;
}

export function dueText(due: string | null, time: string | null): string {
  if (due === null) {
    return `Chưa${NBSP}có${NBSP}hạn`;
  }
  return time === null ? longDate(due) : `${longDate(due)},${NBSP}${time.slice(0, 5)}`;
}

export function doneText(at: string): string {
  return `${vnTime(at)}${NBSP}ngày${NBSP}${shortDate(vnDay(at))}`;
}

export function recentSince(now = Date.now(), days = 30): string {
  return new Date(now - days * DAY).toISOString();
}

export function taskMarks(tasks: Task[], completions: Completion[]): TaskMark[] {
  const open = tasks.flatMap((task) =>
    task.done_at === null && task.due_date !== null ? [{ key: `t${task.id}`, task, due: task.due_date, time: shortTime(task.due_time) }] : [],
  );
  const done = completions.flatMap((item) =>
    item.due_date !== null
      ? [{ key: `c${item.id}`, task: item.task, due: item.due_date, time: shortTime(item.due_time), done: { id: item.id, at: item.done_at } }]
      : [],
  );
  return [...open, ...done];
}

function sameRule(a: Pick<Task, "repeat" | "repeat_every" | "repeat_weekdays" | "repeat_count" | "repeat_until">, b: typeof a): boolean {
  return (
    a.repeat === b.repeat &&
    a.repeat_every === b.repeat_every &&
    (a.repeat_weekdays ?? []).join() === (b.repeat_weekdays ?? []).join() &&
    a.repeat_count === b.repeat_count &&
    a.repeat_until === b.repeat_until
  );
}

export function taskInput(values: TaskValues, original?: Task): TaskInput {
  const picked = values.kind === "none" ? null : values.due_date;
  const repeating = picked !== null && values.repeat !== null;
  const weekdays = repeating && values.repeat === "week" ? [...(values.repeat_weekdays ?? [])].sort((a, b) => a - b) : null;
  const due = picked !== null && weekdays && weekdays.length > 0 ? firstOn(picked, weekdays) : picked;
  const input: TaskInput = {
    category_id: values.category_id,
    title: values.title.trim(),
    due_date: due,
    due_time: values.kind === "time" ? values.due_time : null,
    note: values.note?.trim() || null,
    reminders: due === null ? [] : values.reminders,
    repeat: repeating ? values.repeat : null,
    repeat_every: repeating ? values.repeat_every : 1,
    repeat_weekdays: weekdays,
    repeat_count: repeating ? values.repeat_count : null,
    repeat_until: repeating ? values.repeat_until : null,
  };
  if (original?.repeat && input.repeat && due !== null && (original.due_date !== due || !sameRule(original, input))) {
    input.repeat_start = due;
  }
  return input;
}
