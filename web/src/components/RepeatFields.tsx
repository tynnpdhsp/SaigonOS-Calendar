// SPDX-License-Identifier: Apache-2.0
import { Checkbox, DatePicker, Form, InputNumber, Select } from "antd";
import type { Dayjs } from "dayjs";
import type { Repeat } from "../model/types";
import { SHORT_WEEKDAYS } from "../utils/dates.ts";
import { REPEATS, weekdayOrder } from "../utils/repeat.ts";

export type Ending = "never" | "count" | "until";

interface Props {
  repeat: Repeat | "none";
  ending: Ending;
  weekStart: number;
  startField: string;
  until: (rule: unknown, value: Dayjs | undefined) => Promise<void>;
  summary: string;
  note?: string;
}

export function RepeatFields({ repeat, ending, weekStart, startField, until, summary, note }: Props) {
  const unit = REPEATS.find((item) => item.value === repeat)?.unit ?? "";
  return (
    <>
      <div className="form-row">
        <Form.Item name="repeat" label="Lặp lại">
          <Select options={[{ value: "none", label: "Không lặp lại" }, ...REPEATS.map(({ value, label }) => ({ value, label }))]} />
        </Form.Item>
        {repeat !== "none" && (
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
      {repeat !== "none" && (repeat === "week" || ending !== "never") && (
        <div className="form-row">
          {repeat === "week" ? (
            <Form.Item
              name="repeat_weekdays"
              label="Vào các ngày"
              className="span-two"
              rules={[{ type: "array", min: 1, message: "Hãy chọn ít nhất một ngày trong tuần" }]}
            >
              <Checkbox.Group className="weekday-picks" options={weekdayOrder(weekStart).map((value) => ({ value, label: SHORT_WEEKDAYS[value - 1] }))} />
            </Form.Item>
          ) : (
            <span className="span-two" />
          )}
          {ending === "count" && (
            <Form.Item name="repeat_count" label="Số lần" rules={[{ required: true, message: "Hãy nhập số từ 2 đến 999" }]}>
              <InputNumber min={2} max={999} precision={0} suffix="lần" className="full" />
            </Form.Item>
          )}
          {ending === "until" && (
            <Form.Item
              name="repeat_until"
              label="Đến hết ngày"
              dependencies={[startField, "repeat_weekdays", "ending"]}
              rules={[{ required: true, message: "Hãy chọn ngày kết thúc lặp lại" }, { validator: until }]}
            >
              <DatePicker format="DD/MM/YYYY" allowClear={false} className="full" />
            </Form.Item>
          )}
        </div>
      )}
      {summary && (
        <p className="repeat-summary">
          {summary}.{note && ` ${note}`}
        </p>
      )}
    </>
  );
}
