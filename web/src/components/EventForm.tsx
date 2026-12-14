// SPDX-License-Identifier: Apache-2.0
import { App, AutoComplete, Button, Checkbox, DatePicker, Form, Input, InputNumber, Modal, Radio, Select, TimePicker } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { useEffect, useRef, useState } from "react";
import type { FormFill } from "../agent/form";
import { useAgent } from "../hooks/useAgent";
import type { CalendarEvent, Category, EventInput, Place, Repeat } from "../model/types";
import { addEvent, attachmentsOf, changeEvent, changeOnce, saveAttachments } from "../services/calendar";
import { addDays, daysBetween, lastDay, longDate, shortDate, SHORT_WEEKDAYS, vnDay, vnInstant, vnTime } from "../utils/dates.ts";
import { filledForm } from "../utils/fill.ts";
import { firstOn, isoWeekday, REPEATS, repeatText, weekdayOrder } from "../utils/repeat.ts";
import { MAX_ATTACHMENTS, sameFiles } from "../utils/files.ts";
import { matches } from "../utils/text.ts";
import { AgentStrip } from "./AgentStrip";
import { addPicked, AttachmentPicker, failedFiles, type Picked, pendingFiles } from "./AttachmentPicker";
import { ReminderPicker } from "./ReminderPicker";

export interface Draft {
  day: string;
  minute?: number;
  event?: CalendarEvent;
  mode?: "once" | "series";
}

type Ending = "never" | "count" | "until";
type Timing = "timed" | "all_day" | "unknown";

interface Values {
  title: string;
  category_id: number | undefined;
  timing: Timing;
  start_day: Dayjs;
  start_time: Dayjs;
  end_day: Dayjs;
  end_time: Dayjs;
  repeat: Repeat | "none";
  repeat_every: number;
  repeat_weekdays: number[];
  ending: Ending;
  repeat_count: number;
  repeat_until?: Dayjs;
  reminders: number[];
  place?: string;
  note?: string;
  files: Picked[];
}

interface Props {
  draft: Draft;
  categories: Category[];
  places: Place[];
  weekStart: number;
  onClose: () => void;
  onSaved: () => void;
}

const DAY_FORMAT = "DD/MM/YYYY";
const TIME_FORMAT = "HH:mm";
const KEY_FORMAT = "YYYY-MM-DD";
const LONGEST = 366 * 86_400_000;
const TIMINGS: { value: Timing; label: string }[] = [
  { value: "timed", label: "Có giờ" },
  { value: "all_day", label: "Cả ngày" },
  { value: "unknown", label: "Chưa rõ giờ" },
];

function at(day: string, time: string): Dayjs {
  return dayjs(`${day}T${time}`);
}

function moment(day: Dayjs, time: Dayjs): Dayjs {
  return day.hour(time.hour()).minute(time.minute()).second(0).millisecond(0);
}

function defaults(category: Category | undefined, timing: Timing): number[] {
  return (timing === "timed" ? category?.reminders : category?.all_day_reminders) ?? [];
}

function timingOf(event: CalendarEvent): Timing {
  return event.time_unknown ? "unknown" : event.all_day ? "all_day" : "timed";
}

function initial({ day, minute, event, mode }: Draft, categories: Category[]): Values {
  const rule = {
    repeat: "none" as const,
    repeat_every: 1,
    repeat_weekdays: [isoWeekday(day)],
    ending: "never" as Ending,
    repeat_count: 10,
  };
  if (!event) {
    const begins = dayjs(day).add(minute ?? 480, "minute");
    const ends = begins.add(1, "hour");
    return {
      ...rule,
      title: "",
      category_id: categories[0]?.id,
      timing: "timed",
      start_day: begins.startOf("day"),
      start_time: begins,
      end_day: ends.startOf("day"),
      end_time: ends,
      reminders: defaults(categories[0], "timed"),
      files: [],
    };
  }
  const start = vnDay(event.starts_at);
  const end = event.all_day ? lastDay(event.ends_at) : vnDay(event.ends_at);
  const repeating = event.repeat !== null && mode !== "once";
  return {
    ...rule,
    ...(repeating && {
      repeat: event.repeat!,
      repeat_every: event.repeat_every,
      repeat_weekdays: event.repeat_weekdays ?? rule.repeat_weekdays,
      ending: event.repeat_count ? "count" : event.repeat_until ? "until" : "never",
      repeat_count: event.repeat_count ?? rule.repeat_count,
      repeat_until: event.repeat_until ? dayjs(event.repeat_until) : undefined,
    }),
    title: event.title,
    category_id: event.category_id,
    timing: timingOf(event),
    start_day: dayjs(start),
    start_time: at(start, event.all_day ? "08:00" : vnTime(event.starts_at)),
    end_day: dayjs(end),
    end_time: at(end, event.all_day ? "09:00" : vnTime(event.ends_at)),
    reminders: event.reminders,
    place: event.place ?? undefined,
    note: event.note ?? undefined,
    files: [],
  };
}

function firstDay(values: Values): string {
  const start = values.start_day.format(KEY_FORMAT);
  return values.repeat === "week" && values.repeat_weekdays.length > 0 ? firstOn(start, values.repeat_weekdays) : start;
}

function toInput(values: Values): EventInput {
  const repeating = values.repeat !== "none";
  const first = firstDay(values);
  const shift = daysBetween(values.start_day.format(KEY_FORMAT), first);
  const allDay = values.timing !== "timed";
  const end = values.timing === "unknown" ? first : addDays(values.end_day.format(KEY_FORMAT), shift);
  return {
    category_id: values.category_id!,
    title: values.title.trim(),
    all_day: allDay,
    starts_at: allDay ? vnInstant(first) : vnInstant(first, values.start_time.format(TIME_FORMAT)),
    ends_at: allDay ? vnInstant(addDays(end, 1)) : vnInstant(end, values.end_time.format(TIME_FORMAT)),
    place: values.place?.trim() || null,
    note: values.note?.trim() || null,
    repeat: repeating ? (values.repeat as Repeat) : null,
    repeat_every: repeating ? values.repeat_every : 1,
    repeat_weekdays: values.repeat === "week" ? [...values.repeat_weekdays].sort((a, b) => a - b) : null,
    repeat_count: repeating && values.ending === "count" ? values.repeat_count : null,
    repeat_until: repeating && values.ending === "until" && values.repeat_until ? values.repeat_until.format(KEY_FORMAT) : null,
    reminders: values.reminders,
    time_unknown: values.timing === "unknown",
  };
}

export function EventForm({ draft, categories, places, weekStart, onClose, onSaved }: Props) {
  const { message } = App.useApp();
  const [form] = Form.useForm<Values>();
  const [busy, setBusy] = useState(false);
  const start = initial(draft, categories);
  const watched = Form.useWatch((all: Values) => all, form);
  const values = { ...start, ...watched };
  const length = useRef(moment(start.end_day, start.end_time).diff(moment(start.start_day, start.start_time)));
  const touched = useRef(false);
  const kept = useRef<string[]>([]);
  const [files, setFiles] = useState<"loading" | "ready" | "failed">(draft.event ? "loading" : "ready");
  const alive = useRef(true);
  const agent = useAgent();
  const editing = draft.event !== undefined;
  const once = draft.mode === "once";
  const series = draft.mode === "series";
  const unit = REPEATS.find((item) => item.value === values.repeat)?.unit ?? "";

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    const event = draft.event;
    if (!event) {
      return;
    }
    attachmentsOf(event.id).then(
      (list) => {
        const picked = list.map((file) => ({ ...file, key: file.file_id, stage: "clean" as const }));
        kept.current = once ? [] : list.map((file) => file.file_id);
        form.setFieldsValue({ files: picked });
        setFiles("ready");
      },
      () => setFiles("failed"),
    );
  }, []);

  function changed(change: Partial<Values>) {
    const value = (name: "start_day" | "start_time" | "end_day" | "end_time") => form.getFieldValue(name) as Dayjs;
    if (change.reminders) {
      touched.current = true;
    }
    if (!touched.current && (change.timing !== undefined || (change.category_id !== undefined && !editing))) {
      const category = categories.find((item) => item.id === form.getFieldValue("category_id"));
      form.setFieldsValue({ reminders: defaults(category, form.getFieldValue("timing") as Timing) });
    }
    if (change.repeat === "week" && (form.getFieldValue("repeat_weekdays") as number[]).length === 0) {
      form.setFieldsValue({ repeat_weekdays: [isoWeekday(value("start_day").format(KEY_FORMAT))] });
    }
    if (change.start_day || change.start_time) {
      const to = moment(value("start_day"), value("start_time")).add(length.current, "millisecond");
      form.setFieldsValue({ end_day: to.startOf("day"), end_time: to });
    } else if (change.end_day || change.end_time) {
      const span = moment(value("end_day"), value("end_time")).diff(moment(value("start_day"), value("start_time")));
      if (span > 0) {
        length.current = span;
      }
    }
  }

  function attach(file: File) {
    const current = () => (form.getFieldValue("files") as Picked[] | undefined) ?? [];
    if (current().some((item) => item.name === file.name && item.size === file.size)) {
      return;
    }
    if (current().length >= MAX_ATTACHMENTS) {
      message.warning(`Sự kiện đã có ${MAX_ATTACHMENTS} file đính kèm nên giấy mời không được thêm vào.`);
      return;
    }
    addPicked(file, current, (next) => alive.current && form.setFieldsValue({ files: next }));
  }

  function apply(fill: FormFill, file?: File) {
    const filled = filledForm(fill, categories, form.getFieldValue("category_id") as number | undefined);
    const begins = at(filled.start_day, filled.start_time);
    const ends = at(filled.end_day, filled.end_time);
    form.setFieldsValue({
      title: filled.title,
      category_id: filled.category_id,
      timing: filled.timing,
      start_day: dayjs(filled.start_day),
      start_time: begins,
      end_day: dayjs(filled.end_day),
      end_time: ends,
      repeat: filled.repeat,
      repeat_every: filled.repeat_every,
      repeat_weekdays: filled.repeat_weekdays,
      ending: filled.ending,
      repeat_count: filled.repeat_count,
      repeat_until: filled.repeat_until ? dayjs(filled.repeat_until) : undefined,
      reminders: filled.reminders,
      place: filled.place,
      note: filled.note,
    });
    if (ends.isAfter(begins)) {
      length.current = ends.diff(begins);
    }
    touched.current = fill.reminders !== null;
    if (file) {
      attach(file);
    }
  }

  function period(): Promise<void> {
    const current = form.getFieldsValue();
    const timed = current.timing === "timed";
    if (!current.start_day || !current.end_day || (timed && (!current.start_time || !current.end_time))) {
      return Promise.resolve();
    }
    const from = timed ? moment(current.start_day, current.start_time) : current.start_day.startOf("day");
    const to = timed ? moment(current.end_day, current.end_time) : current.end_day.startOf("day").add(1, "day");
    if (!to.isAfter(from)) {
      return Promise.reject(new Error("Thời điểm kết thúc phải sau thời điểm bắt đầu"));
    }
    if (to.diff(from) > LONGEST) {
      return Promise.reject(new Error("Một sự kiện kéo dài tối đa 366 ngày"));
    }
    return Promise.resolve();
  }

  function until(_: unknown, value: Dayjs | undefined): Promise<void> {
    const current = form.getFieldsValue();
    if (!value || current.ending !== "until") {
      return Promise.resolve();
    }
    const first = firstDay({ ...start, ...current });
    return value.format(KEY_FORMAT) < first ? Promise.reject(new Error(`Hãy chọn từ ngày ${shortDate(first)} trở đi`)) : Promise.resolve();
  }

  async function run(action: () => Promise<CalendarEvent>, picked: Picked[], done: string) {
    setBusy(true);
    try {
      const saved = await action();
      const ids = picked.flatMap((file) => (file.file_id ? [file.file_id] : []));
      if (files === "ready" && !sameFiles(ids, kept.current)) {
        try {
          await saveAttachments(saved.id, ids);
        } catch (error) {
          message.error(`Đã lưu sự kiện nhưng chưa lưu được file đính kèm. ${(error as Error).message}`);
          onSaved();
          return;
        }
      }
      message.success(done);
      onSaved();
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function save(submitted: Values) {
    const picked = submitted.files ?? [];
    if (pendingFiles(picked)) {
      message.warning("Hãy chờ tải file lên và quét mã độc xong.");
      return;
    }
    if (failedFiles(picked)) {
      message.warning("Hãy gỡ các file bị lỗi trước khi lưu.");
      return;
    }
    const input = toInput({ ...start, ...submitted });
    const event = draft.event;
    if (!event) {
      void run(() => addEvent(input), picked, "Đã thêm sự kiện.");
    } else if (once) {
      void run(() => changeOnce(event.id, draft.day, input), picked, "Đã lưu thay đổi cho lần này.");
    } else {
      void run(() => changeEvent(event.id, input), picked, series ? "Đã lưu thay đổi của cả chuỗi." : "Đã lưu thay đổi của sự kiện.");
    }
  }

  const startDay = (label: string) => (
    <Form.Item name="start_day" label={label} rules={[{ required: true, message: "Hãy chọn ngày bắt đầu" }]}>
      <DatePicker format={DAY_FORMAT} allowClear={false} className="full" />
    </Form.Item>
  );
  const endDay = (label: string) => (
    <Form.Item
      name="end_day"
      label={label}
      dependencies={["start_day", "start_time", "end_time", "timing"]}
      rules={[{ required: true, message: "Hãy chọn ngày kết thúc" }, { validator: period }]}
    >
      <DatePicker format={DAY_FORMAT} allowClear={false} className="full" />
    </Form.Item>
  );

  const footer = (
    <div className="modal-actions">
      <span className="spacer" />
      <Button onClick={onClose}>Đóng</Button>
      <Button type="primary" loading={busy || files === "loading"} onClick={() => form.submit()}>
        {editing ? "Lưu thay đổi" : "Thêm sự kiện"}
      </Button>
    </div>
  );

  const title = once ? "Sửa một lần của chuỗi" : series ? "Sửa cả chuỗi sự kiện" : editing ? "Sửa sự kiện" : "Thêm sự kiện";
  const first = firstDay(values);
  const summary = values.repeat === "none" ? "" : repeatText({ ...toInput(values), repeat_every: values.repeat_every || 1 }, first);
  const moved = values.repeat === "week" && first !== values.start_day.format(KEY_FORMAT);

  return (
    <Modal
      open
      title={title}
      width={720}
      footer={footer}
      onCancel={onClose}
      destroyOnHidden
      className="event-form"
      style={{ top: 16 }}
      styles={{ body: { maxHeight: "calc(100vh - 152px)", overflowY: "auto", paddingInlineEnd: 6 } }}
    >
      {once && <p className="form-note">Thay đổi chỉ áp dụng cho lần ngày {shortDate(draft.day)}. Các lần khác của chuỗi vẫn giữ nguyên.</p>}
      {!editing && agent?.ready && <AgentStrip settings={agent.settings} categories={categories} places={places} onFill={apply} />}
      <Form form={form} layout="vertical" requiredMark={false} initialValues={start} onValuesChange={changed} onFinish={save}>
        <Form.Item
          name="title"
          label="Tên sự kiện"
          rules={[
            { required: true, whitespace: true, message: "Hãy nhập tên sự kiện" },
            { max: 200, message: "Tên sự kiện dài tối đa 200 ký tự" },
          ]}
        >
          <Input maxLength={200} placeholder="Ví dụ: Họp giao ban" autoFocus />
        </Form.Item>
        <div className="form-row two">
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
          <Form.Item name="timing" label="Thời gian">
            <Radio.Group optionType="button" options={TIMINGS} className="timing" />
          </Form.Item>
        </div>
        {values.timing === "unknown" ? (
          <div className="form-row two">{startDay("Ngày")}</div>
        ) : values.timing === "all_day" ? (
          <div className="form-row two">
            {startDay("Từ ngày")}
            {endDay("Đến ngày")}
          </div>
        ) : (
          <div className="form-row four">
            {startDay("Ngày bắt đầu")}
            <Form.Item name="start_time" label="Giờ bắt đầu" rules={[{ required: true, message: "Hãy chọn giờ bắt đầu" }]}>
              <TimePicker format={TIME_FORMAT} minuteStep={5} allowClear={false} needConfirm={false} className="full" />
            </Form.Item>
            {endDay("Ngày kết thúc")}
            <Form.Item name="end_time" label="Giờ kết thúc" rules={[{ required: true, message: "Hãy chọn giờ kết thúc" }]}>
              <TimePicker format={TIME_FORMAT} minuteStep={5} allowClear={false} needConfirm={false} className="full" />
            </Form.Item>
          </div>
        )}
        {!once && (
          <>
            <div className="form-row">
              <Form.Item name="repeat" label="Lặp lại">
                <Select options={[{ value: "none", label: "Không lặp lại" }, ...REPEATS.map(({ value, label }) => ({ value, label }))]} />
              </Form.Item>
              {values.repeat !== "none" && (
                <>
                  <Form.Item name="repeat_every" label="Lặp lại sau mỗi" rules={[{ required: true, message: "Hãy nhập số từ 1 đến 99" }]}>
                    <InputNumber min={1} max={99} precision={0} suffix={unit} className="full" />
                  </Form.Item>
                  <Form.Item name="ending" label="Kết thúc">
                    <Select
                      options={[
                        { value: "never", label: "Không kết thúc" },
                        { value: "count", label: "Sau một số lần" },
                        { value: "until", label: "Đến một ngày" },
                      ]}
                    />
                  </Form.Item>
                </>
              )}
            </div>
            {values.repeat !== "none" && (values.repeat === "week" || values.ending !== "never") && (
              <div className="form-row">
                {values.repeat === "week" ? (
                  <Form.Item
                    name="repeat_weekdays"
                    label="Vào các ngày"
                    className="span-two"
                    rules={[{ type: "array", min: 1, message: "Hãy chọn ít nhất một ngày trong tuần" }]}
                  >
                    <Checkbox.Group
                      className="weekday-picks"
                      options={weekdayOrder(weekStart).map((value) => ({ value, label: SHORT_WEEKDAYS[value - 1] }))}
                    />
                  </Form.Item>
                ) : (
                  <span className="span-two" />
                )}
                {values.ending === "count" && (
                  <Form.Item name="repeat_count" label="Số lần" rules={[{ required: true, message: "Hãy nhập số từ 2 đến 999" }]}>
                    <InputNumber min={2} max={999} precision={0} suffix="lần" className="full" />
                  </Form.Item>
                )}
                {values.ending === "until" && (
                  <Form.Item
                    name="repeat_until"
                    label="Đến hết ngày"
                    dependencies={["start_day", "repeat_weekdays", "ending"]}
                    rules={[{ required: true, message: "Hãy chọn ngày kết thúc lặp lại" }, { validator: until }]}
                  >
                    <DatePicker format={DAY_FORMAT} allowClear={false} className="full" />
                  </Form.Item>
                )}
              </div>
            )}
            {summary && (
              <p className="repeat-summary">
                {summary}.{moved && ` Lần đầu vào ${longDate(first).replace("Thứ", "thứ")}.`}
              </p>
            )}
          </>
        )}
        <Form.Item name="reminders" label="Nhắc lịch">
          <ReminderPicker allDay={values.timing !== "timed"} />
        </Form.Item>
        <Form.Item name="place" label="Địa điểm" rules={[{ max: 300, message: "Địa điểm dài tối đa 300 ký tự" }]}>
          <AutoComplete
            options={places.map((place) => ({
              value: place.name,
              label: (
                <span className="place-option">
                  <span>{place.name}</span>
                  {place.address && <span className="muted">{place.address}</span>}
                </span>
              ),
            }))}
            filterOption={(input, option) => matches(input, String(option?.value ?? ""))}
            placeholder="Nhập địa điểm hoặc chọn địa điểm thường dùng"
            maxLength={300}
          />
        </Form.Item>
        <Form.Item name="note" label="Ghi chú" rules={[{ max: 4000, message: "Ghi chú dài tối đa 4000 ký tự" }]}>
          <Input.TextArea autoSize={{ minRows: 1, maxRows: 6 }} maxLength={4000} />
        </Form.Item>
        {files === "failed" ? (
          <Form.Item label="File đính kèm">
            <span className="muted">Chưa tải được danh sách file. Các file đính kèm giữ nguyên khi lưu.</span>
          </Form.Item>
        ) : (
          <Form.Item name="files" label="File đính kèm">
            <AttachmentPicker />
          </Form.Item>
        )}
      </Form>
    </Modal>
  );
}
