// SPDX-License-Identifier: Apache-2.0
import { DeleteOutlined } from "@ant-design/icons";
import { App, AutoComplete, Button, Checkbox, DatePicker, Form, Input, Modal, Popconfirm, Select, TimePicker } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { useRef, useState } from "react";
import type { CalendarEvent, Category, EventInput, Place } from "../model/types";
import { addEvent, changeEvent, removeEvent } from "../services/calendar";
import { addDays, lastDay, vnDay, vnInstant, vnTime } from "../utils/dates.ts";

export interface Draft {
  day: string;
  event?: CalendarEvent;
}

interface Values {
  title: string;
  category_id: number | undefined;
  all_day: boolean;
  start_day: Dayjs;
  start_time: Dayjs;
  end_day: Dayjs;
  end_time: Dayjs;
  place?: string;
  note?: string;
}

interface Props {
  draft: Draft;
  categories: Category[];
  places: Place[];
  onClose: () => void;
  onSaved: () => void;
}

const DAY_FORMAT = "DD/MM/YYYY";
const TIME_FORMAT = "HH:mm";
const LONGEST = 366 * 86_400_000;

function at(day: string, time: string): Dayjs {
  return dayjs(`${day}T${time}`);
}

function moment(day: Dayjs, time: Dayjs): Dayjs {
  return day.hour(time.hour()).minute(time.minute()).second(0).millisecond(0);
}

function initial({ day, event }: Draft, categories: Category[]): Values {
  if (!event) {
    return {
      title: "",
      category_id: categories[0]?.id,
      all_day: false,
      start_day: dayjs(day),
      start_time: at(day, "08:00"),
      end_day: dayjs(day),
      end_time: at(day, "09:00"),
    };
  }
  const start = vnDay(event.starts_at);
  const end = event.all_day ? lastDay(event.ends_at) : vnDay(event.ends_at);
  return {
    title: event.title,
    category_id: event.category_id,
    all_day: event.all_day,
    start_day: dayjs(start),
    start_time: at(start, event.all_day ? "08:00" : vnTime(event.starts_at)),
    end_day: dayjs(end),
    end_time: at(end, event.all_day ? "09:00" : vnTime(event.ends_at)),
    place: event.place ?? undefined,
    note: event.note ?? undefined,
  };
}

function toInput(values: Values): EventInput {
  const start = values.start_day.format("YYYY-MM-DD");
  const end = values.end_day.format("YYYY-MM-DD");
  return {
    category_id: values.category_id!,
    title: values.title.trim(),
    all_day: values.all_day,
    starts_at: values.all_day ? vnInstant(start) : vnInstant(start, values.start_time.format(TIME_FORMAT)),
    ends_at: values.all_day ? vnInstant(addDays(end, 1)) : vnInstant(end, values.end_time.format(TIME_FORMAT)),
    place: values.place?.trim() || null,
    note: values.note?.trim() || null,
  };
}

function plain(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();
}

export function EventForm({ draft, categories, places, onClose, onSaved }: Props) {
  const { message } = App.useApp();
  const [form] = Form.useForm<Values>();
  const [busy, setBusy] = useState(false);
  const start = initial(draft, categories);
  const allDay = Form.useWatch("all_day", form) ?? start.all_day;
  const length = useRef(moment(start.end_day, start.end_time).diff(moment(start.start_day, start.start_time)));
  const editing = draft.event !== undefined;

  function changed(change: Partial<Values>) {
    const value = (name: "start_day" | "start_time" | "end_day" | "end_time") => form.getFieldValue(name) as Dayjs;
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

  function period(): Promise<void> {
    const values = form.getFieldsValue();
    if (!values.start_day || !values.end_day || (!values.all_day && (!values.start_time || !values.end_time))) {
      return Promise.resolve();
    }
    const from = values.all_day ? values.start_day.startOf("day") : moment(values.start_day, values.start_time);
    const to = values.all_day ? values.end_day.startOf("day").add(1, "day") : moment(values.end_day, values.end_time);
    if (!to.isAfter(from)) {
      return Promise.reject(new Error("Thời điểm kết thúc phải sau thời điểm bắt đầu"));
    }
    if (to.diff(from) > LONGEST) {
      return Promise.reject(new Error("Một sự kiện kéo dài tối đa 366 ngày"));
    }
    return Promise.resolve();
  }

  async function save(values: Values) {
    setBusy(true);
    try {
      if (draft.event) {
        await changeEvent(draft.event.id, toInput(values));
        message.success("Đã lưu thay đổi của sự kiện.");
      } else {
        await addEvent(toInput(values));
        message.success("Đã thêm sự kiện.");
      }
      onSaved();
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function drop() {
    setBusy(true);
    try {
      await removeEvent(draft.event!.id);
      message.success("Đã xóa sự kiện.");
      onSaved();
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setBusy(false);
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
      dependencies={["start_day", "start_time", "end_time", "all_day"]}
      rules={[{ required: true, message: "Hãy chọn ngày kết thúc" }, { validator: period }]}
    >
      <DatePicker format={DAY_FORMAT} allowClear={false} className="full" />
    </Form.Item>
  );

  const footer = (
    <div className="modal-actions">
      {editing && (
        <Popconfirm
          title="Xóa sự kiện này?"
          description="Sự kiện đã xóa không khôi phục được."
          okText="Xóa"
          cancelText="Không xóa"
          okButtonProps={{ danger: true }}
          onConfirm={() => void drop()}
        >
          <Button danger icon={<DeleteOutlined />} disabled={busy}>
            Xóa
          </Button>
        </Popconfirm>
      )}
      <span className="spacer" />
      <Button onClick={onClose}>Đóng</Button>
      <Button type="primary" loading={busy} onClick={() => form.submit()}>
        {editing ? "Lưu thay đổi" : "Thêm sự kiện"}
      </Button>
    </div>
  );

  return (
    <Modal open title={editing ? "Sửa sự kiện" : "Thêm sự kiện"} width={600} footer={footer} onCancel={onClose} destroyOnHidden>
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
          <Form.Item name="all_day" label="Thời gian" valuePropName="checked">
            <Checkbox className="all-day">Cả ngày</Checkbox>
          </Form.Item>
        </div>
        {allDay ? (
          <div className="form-row two">
            {startDay("Từ ngày")}
            {endDay("Đến ngày")}
          </div>
        ) : (
          <>
            <div className="form-row two">
              {startDay("Ngày bắt đầu")}
              <Form.Item name="start_time" label="Giờ bắt đầu" rules={[{ required: true, message: "Hãy chọn giờ bắt đầu" }]}>
                <TimePicker format={TIME_FORMAT} minuteStep={5} allowClear={false} needConfirm={false} className="full" />
              </Form.Item>
            </div>
            <div className="form-row two">
              {endDay("Ngày kết thúc")}
              <Form.Item name="end_time" label="Giờ kết thúc" rules={[{ required: true, message: "Hãy chọn giờ kết thúc" }]}>
                <TimePicker format={TIME_FORMAT} minuteStep={5} allowClear={false} needConfirm={false} className="full" />
              </Form.Item>
            </div>
          </>
        )}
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
            filterOption={(input, option) => plain(String(option?.value ?? "")).includes(plain(input))}
            placeholder="Nhập địa điểm hoặc chọn địa điểm thường dùng"
            maxLength={300}
          />
        </Form.Item>
        <Form.Item name="note" label="Ghi chú" rules={[{ max: 4000, message: "Ghi chú dài tối đa 4000 ký tự" }]}>
          <Input.TextArea autoSize={{ minRows: 3, maxRows: 8 }} maxLength={4000} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
