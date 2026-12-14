// SPDX-License-Identifier: Apache-2.0
import { App, Button } from "antd";
import { type ReactNode, useState } from "react";
import { type DoneTime, TaskDetails } from "../components/TaskDetails";
import { type TaskDraft, TaskForm } from "../components/TaskForm";
import type { Category, Task } from "../model/types";
import { completeTask, reopenTask } from "../services/tasks";
import type { TaskMark } from "../utils/tasks.ts";

interface Options {
  categories: Category[];
  weekStart: number;
  onSaved: () => void;
}

export interface TaskDialogs {
  open: (task: Task, done?: DoneTime) => void;
  openMark: (mark: TaskMark) => void;
  add: (due?: string, title?: string) => void;
  complete: (task: Task) => Promise<void>;
  reopen: (id: number, title: string) => Promise<void>;
  dialogs: ReactNode;
}

export function useTaskDialogs({ categories, weekStart, onSaved }: Options): TaskDialogs {
  const { message } = App.useApp();
  const [draft, setDraft] = useState<TaskDraft>();
  const [viewing, setViewing] = useState<{ task: Task; done?: DoneTime }>();

  async function reopen(id: number, title: string, key?: string) {
    try {
      await reopenTask(id);
      message.open({ key, type: "success", content: `Đã bỏ đánh dấu xong “${title}”.` });
      onSaved();
    } catch (error) {
      message.open({ key, type: "error", content: (error as Error).message });
    }
  }

  async function complete(task: Task) {
    const key = `task-${task.id}-${Date.now()}`;
    try {
      const id = await completeTask(task);
      if (id === undefined) {
        message.info("Việc này đã được đánh dấu xong hoặc đã đổi hạn ở nơi khác.");
      } else {
        message.open({
          key,
          type: "success",
          duration: 6,
          content: (
            <span>
              Đã đánh dấu xong “{task.title}”.
              <Button type="link" size="small" className="undo" onClick={() => void reopen(id, task.title, key)}>
                Hoàn tác
              </Button>
            </span>
          ),
        });
      }
      onSaved();
    } catch (error) {
      message.error((error as Error).message);
    }
  }

  function saved() {
    setDraft(undefined);
    setViewing(undefined);
    onSaved();
  }

  const dialogs = (
    <>
      {draft && <TaskForm draft={draft} categories={categories} weekStart={weekStart} onClose={() => setDraft(undefined)} onSaved={saved} />}
      {viewing && (
        <TaskDetails
          task={viewing.task}
          done={viewing.done}
          categories={categories}
          onClose={() => setViewing(undefined)}
          onEdit={() => {
            setViewing(undefined);
            setDraft({ task: viewing.task });
          }}
          onComplete={() => {
            setViewing(undefined);
            void complete(viewing.task);
          }}
          onReopen={(id) => {
            setViewing(undefined);
            void reopen(id, viewing.task.title);
          }}
          onRemoved={saved}
        />
      )}
    </>
  );

  return {
    open: (task, done) => setViewing({ task, done }),
    openMark: (mark) => setViewing({ task: mark.task, done: mark.done && { ...mark.done, due: mark.due, time: mark.time } }),
    add: (due, title) => setDraft({ due, title }),
    complete,
    reopen,
    dialogs,
  };
}
