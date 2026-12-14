// SPDX-License-Identifier: Apache-2.0
import { App, Button, DatePicker, Form, Input, Modal, Radio, Select, TimePicker } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { useRef, useState } from "react";
import type { Category, Repeat, Task } from "../model/types";
import { addTask, changeTask } from "../services/tasks";
import { longDate, shortDate, todayKey } from "../utils/dates.ts";
import { firstOn, isoWeekday, repeatText } from "../utils/repeat.ts";
import { type DueKind, dueKind, taskInput } from "../utils/tasks.ts";
import { ReminderPicker } from "./ReminderPicker";
import { type Ending, RepeatFields } from "./RepeatFields";

export interface TaskDraft {
  task?: Task;
  due?: string;
  title?: string;
}

interface Values {
  title: string;
  category_id: number | undefined;
  kind: DueKind;
  due_date?: Dayjs;
  due_time?: Dayjs;
  repeat: Repeat | "none";
  repeat_every: number;
  repeat_weekdays: number[];
  ending: Ending;
  repeat_count: number;
  repeat_until?: Dayjs;
  reminders: number[];
  note?: string;
}

interface Props {
  draft: TaskDraft;
  categories: Category[];
  weekStart: number;
  onClose: () => void;
  onSaved: () => void;
}

const DAY_FORMAT = "DD/MM/YYYY";
const TIME_FORMAT = "HH:mm";
const KEY_FORMAT = "YYYY-MM-DD";
const KINDS: { value: DueKind; label: string }[] = [
  { value: "none", label: "Chưa có hạn" },
  { value: "date", label: "Có ngày" },
  { value: "time", label: "Có ngày và giờ" },
];

function defaults(category: Category | undefined, kind: DueKind): number[] {
  return kind === "none" ? [] : ((kind === "time" ? category?.reminders : category?.all_day_reminders) ?? []);
}

function initial({ task, due, title }: TaskDraft, categories: Category[]): Values {
  const day = task?.due_date ?? due ?? todayKey();
  const kind = task ? dueKind(task) : "date";
  return {
    title: task?.title ?? title ?? "",
    category_id: task?.category_id ?? categories[0]?.id,
    kind,
    due_date: dayjs(day),
    due_time: dayjs(`${day}T${task?.due_time?.slice(0, 5) ?? "17:00"}`),
    repeat: task?.repeat ?? "none",
    repeat_every: task?.repeat_every ?? 1,
    repeat_weekdays: task?.repeat_weekdays ?? [isoWeekday(day)],
    ending: task?.repeat_count ? "count" : task?.repeat_until ? "until" : "never",
    repeat_count: task?.repeat_count ?? 10,
    repeat_until: task?.repeat_until ? dayjs(task.repeat_until) : undefined,
    reminders: task ? task.reminders : defaults(categories[0], kind),
    note: task?.note ?? undefined,
  };
}

function firstDue(values: Values): string | undefined {
  const picked = values.due_date?.format(KEY_FORMAT);
  if (!picked || values.kind === "none") {
    return undefined;
  }
  return values.repeat === "week" && values.repeat_weekdays.length > 0 ? firstOn(picked, values.repeat_weekdays) : picked;
}

export function TaskForm({ draft, categories, weekStart, onClose, onSaved }: Props) {
  const { message } = App.useApp();
  const [form] = Form.useForm<Values>();
  const [busy, setBusy] = useState(false);
  const start = initial(draft, categories);
  const watched = Form.useWatch((all: Values) => all, form);
  const values = { ...start, ...watched };
  const touched = useRef(draft.task !== undefined);
  const editing = draft.task !== undefined;

  function changed(change: Partial<Values>) {
    if (change.reminders) {
      touched.current = true;
    }
    const category = () => categories.find((item) => item.id === form.getFieldValue("category_id"));
    if (change.kind !== undefined) {
      form.setFieldsValue({ reminders: defaults(category(), change.kind) });
      touched.current = false;
    } else if (change.category_id !== undefined && !touched.current) {
      form.setFieldsValue({ reminders: defaults(category(), form.getFieldValue("kind") as DueKind) });
    }
    if (change.repeat === "week" && (form.getFieldValue("repeat_weekdays") as number[]).length === 0) {
      const day = (form.getFieldValue("due_date") as Dayjs | undefined)?.format(KEY_FORMAT) ?? todayKey();
      form.setFieldsValue({ repeat_weekdays: [isoWeekday(day)] });
    }
  }

  function until(_: unknown, value: Dayjs | undefined): Promise<void> {
    const current = { ...start, ...form.getFieldsValue() };
    const first = firstDue(current);
    if (!value || current.ending !== "until" || !first) {
      return Promise.resolve();
    }
    return value.format(KEY_FORMAT) < first ? Promise.reject(new Error(`Hãy chọn từ ngày ${shortDate(first)} trở đi`)) : Promise.resolve();
  }

  async function save(submitted: Values) {
    const all = { ...start, ...submitted };
    const repeating = all.kind !== "none" && all.repeat !== "none";
    const input = taskInput(
      {
        title: all.title,
        category_id: all.category_id!,
        kind: all.kind,
        due_date: all.kind === "none" ? null : (all.due_date?.format(KEY_FORMAT) ?? null),
        due_time: all.kind === "time" ? (all.due_time?.format(TIME_FORMAT) ?? null) : null,
        note: all.note ?? null,
        reminders: all.reminders,
        repeat: repeating ? (all.repeat as Repeat) : null,
        repeat_every: all.repeat_every,
        repeat_weekdays: all.repeat === "week" ? all.repeat_weekdays : null,
        repeat_count: repeating && all.ending === "count" ? all.repeat_count : null,
        repeat_until: repeating && all.ending === "until" && all.repeat_until ? all.repeat_until.format(KEY_FORMAT) : null,
      },
      draft.task,
    );
    setBusy(true);
    try {
      if (draft.task) {
        await changeTask(draft.task.id, input);
        message.success("Đã lưu thay đổi của việc.");
      } else {
        await addTask(input);
        message.success("Đã thêm việc.");
      }
      onSaved();
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const first = firstDue(values);
  const repeating = values.kind !== "none" && values.repeat !== "none";
  const summary =
    repeating && first
      ? repeatText(
          {
            repeat: values.repeat as Repeat,
            repeat_every: values.repeat_every || 1,
            repeat_weekdays: values.repeat === "week" ? values.repeat_weekdays : null,
            repeat_count: values.ending === "count" ? values.repeat_count : null,
            repeat_until: values.ending === "until" && values.repeat_until ? values.repeat_until.format(KEY_FORMAT) : null,
          },
          first,
        )
      : "";
  const moved = repeating && first !== undefined && first !== values.due_date?.format(KEY_FORMAT);

  const footer = (
    <div className="modal-actions">
      <span className="spacer" />
      <Button onClick={onClose}>Đóng</Button>
      <Button type="primary" loading={busy} onClick={() => form.submit()}>
        {editing ? "Lưu thay đổi" : "Thêm việc"}
      </Button>
    </div>
  );

  return (
    <Modal
      open
      title={editing ? "Sửa việc" : "Thêm việc"}
      width={720}
      footer={footer}
      onCancel={onClose}
      destroyOnHidden
      className="event-form"
      style={{ top: 16 }}
      styles={{ body: { maxHeight: "calc(100vh - 152px)", overflowY: "auto", paddingInlineEnd: 6 } }}
    >
      <Form form={form} layout="vertical" requiredMark={false} initialValues={start} onValuesChange={changed} onFinish={(submitted) => void save(submitted)}>
        <Form.Item
          name="title"
          label="Tên việc"
          rules={[
            { required: true, whitespace: true, message: "Hãy nhập tên việc" },
            { max: 200, message: "Tên việc dài tối đa 200 ký tự" },
          ]}
        >
          <Input maxLength={200} placeholder="Ví dụ: Nộp báo cáo quý" autoFocus />
        </Form.Item>
        <div className="form-row due-row">
          <Form.Item name="category_id" label="Danh mục" rules={[{ required: true, message: "Hãy chọn danh mục" }]}>
            <Select
              options={categories.map((category) => ({
                value: category.id,
                label: (
                  <span className="category-option">
                    <span className="swatch" style={{ background: category.color }} />
                    {category.name}
                  </span>
                ),
              }))}
            />
          </Form.Item>
          <Form.Item name="kind" label="Hạn">
            <Radio.Group optionType="button" options={KINDS} className="timing" />
          </Form.Item>
        </div>
        {values.kind !== "none" && (
          <div className="form-row two">
            <Form.Item name="due_date" label="Ngày hạn" rules={[{ required: true, message: "Hãy chọn ngày hạn" }]}>
              <DatePicker format={DAY_FORMAT} allowClear={false} className="full" />
            </Form.Item>
            {values.kind === "time" && (
              <Form.Item name="due_time" label="Giờ hạn" rules={[{ required: true, message: "Hãy chọn giờ hạn" }]}>
                <TimePicker format={TIME_FORMAT} minuteStep={5} allowClear={false} needConfirm={false} className="full" />
              </Form.Item>
            )}
          </div>
        )}
        {values.kind !== "none" && (
          <>
            <RepeatFields
              repeat={values.repeat}
              ending={values.ending}
              weekStart={weekStart}
              startField="due_date"
              until={until}
              summary={summary}
              note={moved && first ? `Hạn đầu tiên vào ${longDate(first).replace("Thứ", "thứ")}.` : undefined}
            />
            <Form.Item name="reminders" label="Nhắc việc">
              <ReminderPicker allDay={values.kind === "date"} anchor="hạn" />
            </Form.Item>
          </>
        )}
        <Form.Item name="note" label="Ghi chú" rules={[{ max: 4000, message: "Ghi chú dài tối đa 4000 ký tự" }]}>
          <Input.TextArea autoSize={{ minRows: 2, maxRows: 6 }} maxLength={4000} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
