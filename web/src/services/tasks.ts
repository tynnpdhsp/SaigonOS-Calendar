// SPDX-License-Identifier: Apache-2.0
import type { Completion, Task, TaskInput } from "../model/types";
import { ApiError, get, patch, post, remove, rpc } from "./api";

const TASK_FIELDS = [
  "id,category_id,title,due_date,due_time,note,reminders",
  "repeat,repeat_every,repeat_weekdays,repeat_count,repeat_until,repeat_start,repeat_last,done_at",
].join(",");
const COMPLETION_FIELDS = `id,task_id,due_date,due_time,done_at,task:tasks(${TASK_FIELDS})`;
const GONE = "Không tìm thấy việc. Có thể việc đã bị xóa ở nơi khác.";

function only<T>(rows: T[]): T {
  if (rows.length === 0) {
    throw new ApiError(GONE, 404);
  }
  return rows[0]!;
}

export function openTasks(): Promise<Task[]> {
  return get<Task[]>(`tasks?select=${TASK_FIELDS}&done_at=is.null&order=due_date.nullslast,due_time.nullslast,id`);
}

export function tasksDueBetween(from: string, to: string): Promise<Task[]> {
  return get<Task[]>(`tasks?select=${TASK_FIELDS}&done_at=is.null&due_date=gte.${from}&due_date=lte.${to}&order=due_date,id`);
}

export function completionsDueBetween(from: string, to: string): Promise<Completion[]> {
  return get<Completion[]>(`task_completions?select=${COMPLETION_FIELDS}&due_date=gte.${from}&due_date=lte.${to}&order=id`);
}

export function completionsSince(instant: string): Promise<Completion[]> {
  return get<Completion[]>(`task_completions?select=${COMPLETION_FIELDS}&done_at=gte.${instant}&order=done_at.desc,id.desc`);
}

export async function lastCompletion(taskId: number): Promise<number | undefined> {
  const [row] = await get<{ id: number }[]>(`task_completions?task_id=eq.${taskId}&select=id&order=id.desc&limit=1`);
  return row?.id;
}

export async function taskById(id: number): Promise<Task> {
  return only(await get<Task[]>(`tasks?id=eq.${id}&select=${TASK_FIELDS}`));
}

export function searchTasks(words: string): Promise<Task[]> {
  return get<Task[]>(`rpc/search_tasks?${new URLSearchParams({ q: words, select: TASK_FIELDS, limit: "50" })}`);
}

export async function addTask(input: TaskInput): Promise<Task> {
  return only(await post<Task[]>(`tasks?select=${TASK_FIELDS}`, input));
}

export async function changeTask(id: number, input: Partial<TaskInput>): Promise<Task> {
  return only(await patch<Task[]>(`tasks?id=eq.${id}&select=${TASK_FIELDS}`, input));
}

export function removeTask(id: number): Promise<void> {
  return remove(`tasks?id=eq.${id}`);
}

export async function completeTask(task: Pick<Task, "id" | "due_date">): Promise<number | undefined> {
  const rows = await rpc<{ id: number }[] | undefined>("complete_task", { task_id: task.id, due_date: task.due_date });
  return rows?.[0]?.id;
}

export async function reopenTask(completionId: number): Promise<void> {
  await rpc("reopen_task", { completion_id: completionId });
}
