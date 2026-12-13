// SPDX-License-Identifier: Apache-2.0
import { App, AutoComplete, DatePicker, Form, Modal, Radio } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { useState } from "react";
import type { DayOff } from "../model/types";
import { addDaysOff, changeDayOff } from "../services/calendar";
import { shortDate, todayKey, WEEKDAYS } from "../utils/dates.ts";
import { dayList, daysInRange, MOST_DAYS, weekend } from "../utils/daysOff.ts";
import { matches, NBSP } from "../utils/text.ts";

export interface DayOffDraft {
  off: boolean;
  row?: DayOff;
}

interface Values {
  off: boolean;
  from?: Dayjs;
  to?: Dayjs;
  label: string;
  basis: string;
}

interface Props {
  draft: DayOffDraft;
  year: number;
  rows: DayOff[];
  basis: string;
  onClose: () => void;
  onSaved: (day: string, basis: string) => void;
}

const KEY = "YYYY-MM-DD";
const TYPES = [
  { value: true, label: "Ngày nghỉ" },
  { value: false, label: "Ngày làm bù" },
];

function shown(value: Dayjs): string {
  return `${WEEKDAYS[(value.day() + 6) % 7]}, ${value.format("DD/MM/YYYY")}`;
}

function oneLine(text: string): string {
  return text.replace(/[\p{Cc}\s]+/gu, " ").trim();
}

function choices(values: string[]) {
  return [...new Set(values)].map((value) => ({ value }));
}

const TAKEN = "Ngày này đã có trong lịch nghỉ";

export function DayOffForm({ draft, year, rows, basis, onClose, onSaved }: Props) {
  const { message } = App.useApp();
  const [form] = Form.useForm<Values>();
  const [busy, setBusy] = useState(false);
  const row = draft.row;
  const range = row === undefined && draft.off;
  const off = (Form.useWatch("off", form) as boolean | undefined) ?? row?.off ?? draft.off;
  const from = Form.useWatch("from", form);
  const to = Form.useWatch("to", form);
  const taken = new Set(rows.map((item) => item.day).filter((day) => day !== row?.day));
  const recent = [...rows].reverse();
  const today = todayKey();
  const opening = dayjs(today.startsWith(`${year}-`) ? today : `${year}-01-01`);

  function spanned(start: Dayjs | undefined, end: Dayjs | undefined): string[] {
    if (!start || !end || end.isBefore(start, "day") || end.diff(start, "day") >= MOST_DAYS) {
      return [];
    }
    return daysInRange(start.format(KEY), end.format(KEY), true);
  }

  function chosen(start: Dayjs | undefined, end: Dayjs | undefined): string[] {
    if (!range) {
      return start ? [start.format(KEY)] : [];
    }
    return spanned(start, end).filter((day) => !taken.has(day));
  }

  async function checkRange(): Promise<void> {
    const start = form.getFieldValue("from") as Dayjs | undefined;
    const end = form.getFieldValue("to") as Dayjs | undefined;
    if (!start || !end) {
      return;
    }
    if (end.isBefore(start, "day")) {
      throw new Error("Không được trước ngày bắt đầu");
    }
    if (end.diff(start, "day") >= MOST_DAYS) {
      throw new Error(`Mỗi lần thêm tối đa ${MOST_DAYS} ngày`);
    }
    const days = spanned(start, end);
    if (days.length === 0) {
      throw new Error(`Chỉ có thứ${NBSP}Bảy và Chủ${NBSP}Nhật`);
    }
    if (days.every((day) => taken.has(day))) {
      throw new Error(days.length === 1 ? TAKEN : "Các ngày này đã có trong lịch nghỉ");
    }
  }

  async function checkDay(): Promise<void> {
    const start = form.getFieldValue("from") as Dayjs | undefined;
    if (!start) {
      return;
    }
    const day = start.format(KEY);
    if (taken.has(day)) {
      throw new Error(TAKEN);
    }
    const kind = (form.getFieldValue("off") as boolean | undefined) ?? draft.off;
    if (!kind && !weekend(day)) {
      throw new Error(`Ngày làm bù phải là thứ${NBSP}Bảy hoặc Chủ${NBSP}Nhật`);
    }
  }

  function changed(change: Partial<Values>) {
    const end = form.getFieldValue("to") as Dayjs | undefined;
    if (range && change.from && (!end || end.isBefore(change.from, "day"))) {
      form.setFieldsValue({ to: change.from });
    }
  }

  async function save(values: Values) {
    const days = chosen(values.from, values.to);
    const content = { off: row ? values.off : draft.off, label: oneLine(values.label), basis: oneLine(values.basis) };
    setBusy(true);
    try {
      if (row) {
        await changeDayOff(row.day, { day: days[0]!, ...content });
        message.success("Đã lưu thay đổi.");
      } else {
        await addDaysOff(days.map((day) => ({ day, ...content })));
        message.success(days.length === 1 ? `Đã thêm ngày ${shortDate(days[0]!)} vào lịch nghỉ.` : `Đã thêm ${days.length} ngày vào lịch nghỉ.`);
      }
      onSaved(days[0]!, content.basis);
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const picker = <DatePicker format={shown} allowClear={false} defaultPickerValue={opening} className="full" />;
  const spread = range ? spanned(from, to) : [];
  const days = spread.filter((day) => !taken.has(day));
  const skipped = spread.length - days.length;
  const title = row ? `Sửa ngày ${shortDate(row.day)}` : draft.off ? "Thêm ngày nghỉ" : "Thêm ngày làm bù";
  const initial: Partial<Values> = row
    ? { off: row.off, from: dayjs(row.day), label: row.label, basis: row.basis }
    : { label: "", basis };

  return (
    <Modal
      open
      title={title}
      width={600}
      okText={row ? "Lưu thay đổi" : title}
      cancelText="Đóng"
      confirmLoading={busy}
      onOk={() => form.submit()}
      onCancel={onClose}
      destroyOnHidden
    >
      <Form form={form} layout="vertical" requiredMark={false} initialValues={initial} onValuesChange={changed} onFinish={save}>
        {row && (
          <Form.Item name="off" label="Loại ngày">
            <Radio.Group optionType="button" buttonStyle="solid" options={TYPES} />
          </Form.Item>
        )}
        {range ? (
          <>
            <div className="form-row two">
              <Form.Item name="from" label="Từ ngày" rules={[{ required: true, message: "Hãy chọn ngày bắt đầu" }]}>
                {picker}
              </Form.Item>
              <Form.Item
                name="to"
                label="Đến ngày"
                dependencies={["from"]}
                rules={[{ required: true, message: "Hãy chọn ngày kết thúc" }, { validator: checkRange }]}
              >
                {picker}
              </Form.Item>
            </div>
            {days.length > 0 && (
              <p className="day-list">
                Sẽ thêm {days.length} ngày: {dayList(days)}.
                {skipped > 0 && (
                  <>
                    <br />
                    Bỏ qua {skipped} ngày đã có trong lịch nghỉ.
                  </>
                )}
              </p>
            )}
          </>
        ) : (
          <Form.Item
            name="from"
            label="Ngày"
            dependencies={["off"]}
            rules={[{ required: true, message: "Hãy chọn ngày" }, { validator: checkDay }]}
          >
            {picker}
          </Form.Item>
        )}
        <Form.Item
          name="label"
          label="Tên hiện trên lịch"
          rules={[
            { required: true, whitespace: true, message: "Hãy nhập tên hiện trên lịch" },
            { max: 120, message: "Tên dài tối đa 120 ký tự" },
          ]}
        >
          <AutoComplete
            options={choices(recent.filter((item) => item.off === off).map((item) => item.label))}
            filterOption={(input, option) => matches(input, String(option?.value ?? ""))}
            placeholder={off ? "Ví dụ: Nghỉ Tết Nguyên đán" : "Ví dụ: Làm bù cho ngày 02/01/2026"}
            maxLength={120}
          />
        </Form.Item>
        <Form.Item
          name="basis"
          label="Căn cứ"
          rules={[
            { required: true, whitespace: true, message: "Hãy nhập căn cứ" },
            { max: 300, message: "Căn cứ dài tối đa 300 ký tự" },
          ]}
        >
          <AutoComplete
            options={choices(recent.map((item) => item.basis))}
            filterOption={(input, option) => matches(input, String(option?.value ?? ""))}
            placeholder="Ví dụ: Thông báo số 9441/TB-BNV ngày 16/10/2025 của Bộ Nội vụ"
            maxLength={300}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}
