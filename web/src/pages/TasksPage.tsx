// SPDX-License-Identifier: Apache-2.0
import { RetweetOutlined } from "@ant-design/icons";
import { App, Button, Checkbox, DatePicker, Empty, Grid, Input, Skeleton, Tooltip } from "antd";
import type { Dayjs } from "dayjs";
import { useEffect, useState } from "react";
import type { PageProps } from "../app/routes";
import { CategoryFilter } from "../components/CategoryFilter";
import { LoadError } from "../components/LoadError";
import { PageHead } from "../components/PageHead";
import { Panel } from "../components/Panel";
import { useHiddenCategories } from "../hooks/useHiddenCategories";
import { useLoad } from "../hooks/useLoad";
import { useTaskDialogs } from "../hooks/useTaskDialogs";
import type { Category, Completion, Task } from "../model/types";
import { categories, settings } from "../services/calendar";
import { addTask, completionsSince, openTasks, taskById } from "../services/tasks";
import { repeatLabel } from "../utils/repeat.ts";
import { doneText, dueText, GROUP_TITLES, groupTasks, isLate, leftText, recentSince, shortTime } from "../utils/tasks.ts";

function taskFromUrl(): number | undefined {
  const value = Number(new URLSearchParams(location.search).get("viec"));
  return Number.isSafeInteger(value) && value > 0 ? value : undefined;
}

export function TasksPage(_: PageProps) {
  const { message } = App.useApp();
  const narrow = Grid.useBreakpoint().md === false;
  const [version, setVersion] = useState(0);
  const [hidden, setHidden] = useHiddenCategories();
  const [showDone, setShowDone] = useState(false);
  const [title, setTitle] = useState("");
  const [due, setDue] = useState<Dayjs | null>(null);
  const [adding, setAdding] = useState(false);
  const [working, setWorking] = useState<string>();
  const loaded = useLoad(async () => {
    const [kinds, chosen, open, done] = await Promise.all([categories(), settings(), openTasks(), completionsSince(recentSince())]);
    return { kinds, weekStart: chosen.week_start, open, done };
  }, [version]);
  const data = loaded.data;
  const reload = () => setVersion((value) => value + 1);
  const dialogs = useTaskDialogs({ categories: data?.kinds ?? [], weekStart: data?.weekStart ?? 1, onSaved: reload });

  useEffect(() => {
    const id = taskFromUrl();
    if (id === undefined) {
      return;
    }
    history.replaceState(null, "", location.pathname);
    taskById(id).then(
      (task) => dialogs.open(task),
      (error: Error) => message.error(error.message),
    );
  }, []);

  if (!data && loaded.error) {
    return <LoadError message={loaded.error} onRetry={loaded.reload} />;
  }

  const kinds = new Map((data?.kinds ?? []).map((kind) => [kind.id, kind]));
  const now = Date.now();
  const open = (data?.open ?? []).filter((task) => !hidden.includes(task.category_id));
  const done = (data?.done ?? []).filter((item) => !hidden.includes(item.task.category_id));
  const latest = new Set<number>();
  const seen = new Set<number>();
  for (const item of data?.done ?? []) {
    if (!seen.has(item.task_id)) {
      seen.add(item.task_id);
      latest.add(item.id);
    }
  }
  const groups = groupTasks(open, now);
  const filter = data && <CategoryFilter categories={data.kinds} hidden={hidden} compact={narrow} onChange={setHidden} />;
  const left = (data?.open.length ?? 0) - open.length;

  async function quickAdd() {
    const name = title.trim();
    if (!name || !data) {
      return;
    }
    const first: Category | undefined = data.kinds[0];
    if (!first) {
      return;
    }
    setAdding(true);
    try {
      const day = due?.format("YYYY-MM-DD") ?? null;
      await addTask({
        category_id: first.id,
        title: name,
        due_date: day,
        due_time: null,
        note: null,
        reminders: day === null ? [] : first.all_day_reminders,
        repeat: null,
        repeat_every: 1,
        repeat_weekdays: null,
        repeat_count: null,
        repeat_until: null,
      });
      message.success("Đã thêm việc.");
      setTitle("");
      setDue(null);
      reload();
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setAdding(false);
    }
  }

  async function run(key: string, action: () => Promise<void>) {
    setWorking(key);
    try {
      await action();
    } finally {
      setWorking(undefined);
    }
  }

  function category(id: number) {
    const kind = kinds.get(id);
    return (
      <span className="task-category">
        <span className="swatch" style={{ background: kind?.color ?? "#475569" }} />
        {kind?.name ?? "Không rõ danh mục"}
      </span>
    );
  }

  function openRow(task: Task) {
    const time = shortTime(task.due_time);
    const late = isLate(task.due_date, time, now);
    const rest = leftText(task.due_date, time, now);
    return (
      <li key={task.id} className="task-row">
        <Checkbox
          checked={false}
          disabled={working === `t${task.id}`}
          onChange={() => void run(`t${task.id}`, () => dialogs.complete(task))}
          aria-label={`Đánh dấu xong ${task.title}`}
        />
        <button type="button" className="task-main" onClick={() => dialogs.open(task)}>
          <span className="task-title">{task.title}</span>
          <span className="task-meta">
            {task.due_date && <span className="task-due">{dueText(task.due_date, time)}</span>}
            {rest && <span className={late ? "due-left late" : "due-left"}>{rest}</span>}
            {task.repeat && (
              <span className="task-repeat">
                <RetweetOutlined aria-hidden="true" /> {repeatLabel(task)}
              </span>
            )}
            {category(task.category_id)}
          </span>
        </button>
      </li>
    );
  }

  function doneRow(item: Completion) {
    const last = latest.has(item.id);
    const box = (
      <Checkbox
        checked
        disabled={!last || working === `c${item.id}`}
        onChange={() => void run(`c${item.id}`, () => dialogs.reopen(item.id, item.task.title))}
        aria-label={`Bỏ đánh dấu xong ${item.task.title}`}
      />
    );
    return (
      <li key={item.id} className="task-row done">
        {last ? box : <Tooltip title="Việc này đã xong thêm lần sau, nên chỉ bỏ đánh dấu được lần gần nhất.">{box}</Tooltip>}
        <button
          type="button"
          className="task-main"
          onClick={() => dialogs.open(item.task, { id: item.id, at: item.done_at, due: item.due_date, time: shortTime(item.due_time) })}
        >
          <span className="task-title">{item.task.title}</span>
          <span className="task-meta">
            <span className="task-due">Đã xong lúc {doneText(item.done_at)}</span>
            {item.due_date && <span className="task-due">Hạn {dueText(item.due_date, shortTime(item.due_time)).replace(/^Thứ/, "thứ")}</span>}
            {category(item.task.category_id)}
          </span>
        </button>
      </li>
    );
  }

  return (
    <div className="tasks-page">
      <PageHead title="Việc cần làm" />
      <div className="page-tools task-tools">
        <div className="task-add">
          <Input
            value={title}
            maxLength={200}
            placeholder="Nhập tên việc rồi bấm Enter"
            onChange={(change) => setTitle(change.target.value)}
            onPressEnter={() => void quickAdd()}
            aria-label="Tên việc mới"
          />
          <DatePicker value={due} format="DD/MM/YYYY" placeholder="Chọn hạn" onChange={setDue} aria-label="Hạn của việc mới" />
          <Button type="primary" loading={adding} disabled={!title.trim() || !data} onClick={() => void quickAdd()}>
            Thêm việc
          </Button>
          <Button disabled={!data} onClick={() => dialogs.add(due?.format("YYYY-MM-DD"), title.trim() || undefined)}>
            Thêm chi tiết
          </Button>
          {narrow && filter}
        </div>
        {!narrow && filter}
      </div>
      {!data ? (
        <Panel title="Đang tải">
          <Skeleton active paragraph={{ rows: 6 }} />
        </Panel>
      ) : (
        <div className="task-groups">
          {groups.length === 0 && (
            <Panel title="Việc đang mở">
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={left > 0 ? `Các việc đang mở đều thuộc danh mục đang ẩn.` : "Chưa có việc nào cần làm."}
              />
            </Panel>
          )}
          {groups.map(({ group, tasks }) => (
            <Panel
              key={group}
              title={
                <span className={group === "late" ? "group-title late" : "group-title"}>
                  {GROUP_TITLES[group]}
                  <span className="group-count">{tasks.length}</span>
                </span>
              }
              flush
            >
              <ul className="task-list">{tasks.map(openRow)}</ul>
            </Panel>
          ))}
          <Panel
            title={
              <span className="group-title">
                Đã xong trong 30 ngày qua
                <span className="group-count">{done.length}</span>
              </span>
            }
            extra={
              done.length > 0 && (
                <Button type="link" onClick={() => setShowDone(!showDone)}>
                  {showDone ? "Thu gọn" : "Xem"}
                </Button>
              )
            }
            flush
          >
            {showDone && done.length > 0 && <ul className="task-list">{done.map(doneRow)}</ul>}
          </Panel>
        </div>
      )}
      {data && dialogs.dialogs}
    </div>
  );
}
