// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { test } from "node:test";
import type { CalendarEvent, Completion, Task } from "../web/src/model/types.ts";
import { agendaDays } from "../web/src/utils/agenda.ts";
import { dayItems } from "../web/src/utils/items.ts";
import { doneText, dueText, groupTasks, leftText, taskInput, taskMarks, type TaskValues } from "../web/src/utils/tasks.ts";

const NOW = Date.parse("2026-12-15T10:00:00+07:00");
const plain = (text: string) => text.replaceAll(" ", " ");

function task(id: number, title: string, due: string | null, time: string | null = null, extra: Partial<Task> = {}): Task {
  return {
    id,
    category_id: 1,
    title,
    due_date: due,
    due_time: time,
    note: null,
    reminders: [],
    repeat: null,
    repeat_every: 1,
    repeat_weekdays: null,
    repeat_count: null,
    repeat_until: null,
    repeat_start: null,
    repeat_last: null,
    done_at: null,
    ...extra,
  };
}

function event(id: number, starts_at: string, ends_at: string, all_day = false): CalendarEvent {
  return {
    id,
    category_id: 1,
    title: `Sự kiện ${id}`,
    all_day,
    starts_at,
    ends_at,
    place: null,
    note: null,
    repeat: null,
    repeat_every: 1,
    repeat_weekdays: null,
    repeat_count: null,
    repeat_until: null,
    repeat_last: null,
    series_id: null,
    replaces: null,
    reminders: [],
    time_unknown: false,
  };
}

const TASKS = [
  task(1, "Hạn hôm qua", "2026-12-14"),
  task(2, "Quá giờ sáng nay", "2026-12-15", "09:00:00"),
  task(3, "Chiều nay", "2026-12-15", "17:00:00"),
  task(4, "Trong ngày hôm nay", "2026-12-15"),
  task(5, "Ngày mai", "2026-12-16"),
  task(6, "Tuần sau", "2026-12-22"),
  task(7, "Tháng sau", "2026-12-23"),
  task(8, "Chưa có hạn", null),
];

test("tasks fall into late, today, the next 7 days, later and no due, in the order of their due", () => {
  assert.deepEqual(
    groupTasks(TASKS, NOW).map((entry) => [entry.group, entry.tasks.map((item) => item.id)]),
    [
      ["late", [1, 2]],
      ["today", [3, 4]],
      ["week", [5, 6]],
      ["later", [7]],
      ["none", [8]],
    ],
  );
});

test("the time left reads as days late, past the due time, today, tomorrow or days left", () => {
  assert.deepEqual(
    TASKS.map((item) => plain(leftText(item.due_date, item.due_time, NOW))),
    ["Trễ 1 ngày", "Quá giờ hạn", "Hôm nay", "Hôm nay", "Ngày mai", "Còn 7 ngày", "Còn 8 ngày", ""],
  );
});

test("a due reads with its weekday and its time, and a done time with its day", () => {
  assert.equal(plain(dueText("2026-12-18", "17:00:00")), "Thứ Sáu, 18/12/2026, 17:00");
  assert.equal(plain(dueText("2026-12-18", null)), "Thứ Sáu, 18/12/2026");
  assert.equal(plain(dueText(null, null)), "Chưa có hạn");
  assert.equal(plain(doneText("2026-12-13T09:05:00Z")), "16:05 ngày 13/12/2026");
});

test("open tasks with a due and every done time become lines of the calendar on their due day", () => {
  const done: Completion = { id: 9, task_id: 4, due_date: "2026-12-13", due_time: "08:30:00", done_at: "2026-12-13T01:00:00Z", task: TASKS[3]! };
  const closed = task(10, "Đã xong hẳn", "2026-12-12", null, { done_at: "2026-12-12T03:00:00Z" });
  assert.deepEqual(
    taskMarks([TASKS[2]!, TASKS[7]!, closed], [done]).map((mark) => [mark.key, mark.due, mark.time, mark.done?.id ?? null]),
    [
      ["t3", "2026-12-15", "17:00", null],
      ["c9", "2026-12-13", "08:30", 9],
    ],
  );
});

test("on a day, tasks with a due date only follow the all-day events and tasks with a time sit among the timed events", () => {
  const marks = taskMarks(
    [task(21, "Nộp báo cáo quý", "2026-12-15", "17:00:00"), task(22, "Ký bảng chấm công", "2026-12-15")],
    [{ id: 30, task_id: 23, due_date: "2026-12-15", due_time: null, done_at: "2026-12-15T02:00:00Z", task: task(23, "Gửi số liệu", "2026-12-15") }],
  );
  const items = dayItems(
    [],
    [
      event(1, "2026-12-15T18:00:00+07:00", "2026-12-15T19:00:00+07:00"),
      event(2, "2026-12-15T00:00:00+07:00", "2026-12-16T00:00:00+07:00", true),
      event(3, "2026-12-15T08:00:00+07:00", "2026-12-15T09:00:00+07:00"),
    ],
    marks,
  );
  assert.deepEqual(
    items.map((item) => item.key),
    ["e2", "t22", "c30", "e3", "t21", "e1"],
  );
  const days = agendaDays(dayItems([], [], [marks[0]!]), "2026-12-14", 3);
  assert.deepEqual(
    days.map((day) => [day.day, day.tasks.map((mark) => mark.key)]),
    [["2026-12-15", ["t21"]]],
  );
});

const VALUES: TaskValues = {
  title: "  Gửi lịch công tác tuần ",
  category_id: 1,
  kind: "time",
  due_date: "2026-12-15",
  due_time: "16:00",
  note: "  ",
  reminders: [60],
  repeat: "week",
  repeat_every: 1,
  repeat_weekdays: [5, 1],
  repeat_count: null,
  repeat_until: null,
};

test("the form moves the first due of a weekly task to a chosen weekday and drops what the kind of due does not use", () => {
  assert.deepEqual(taskInput(VALUES), {
    category_id: 1,
    title: "Gửi lịch công tác tuần",
    due_date: "2026-12-18",
    due_time: "16:00",
    note: null,
    reminders: [60],
    repeat: "week",
    repeat_every: 1,
    repeat_weekdays: [1, 5],
    repeat_count: null,
    repeat_until: null,
  });
  const loose = taskInput({ ...VALUES, kind: "none" });
  assert.deepEqual([loose.due_date, loose.due_time, loose.reminders, loose.repeat, loose.repeat_weekdays], [null, null, [], null, null]);
  assert.equal(taskInput({ ...VALUES, kind: "date", repeat: null }).due_time, null);
});

test("saving a series again restarts it only when its due or its rule changed", () => {
  const monthly = task(40, "Báo cáo tháng", "2027-01-25", null, { repeat: "month", repeat_start: "2026-11-25" });
  const same: TaskValues = { ...VALUES, title: "Báo cáo tháng gửi Văn phòng", kind: "date", due_date: "2027-01-25", repeat: "month", repeat_weekdays: null };
  assert.equal(taskInput(same, monthly).repeat_start, undefined);
  assert.equal(taskInput({ ...same, due_date: "2027-02-01" }, monthly).repeat_start, "2027-02-01");
  assert.equal(taskInput({ ...same, repeat_every: 2 }, monthly).repeat_start, "2027-01-25");
  assert.equal(taskInput(same, task(41, "Chưa lặp", "2027-01-25")).repeat_start, undefined);
});
