// SPDX-License-Identifier: Apache-2.0
import { CloseOutlined, PlusOutlined } from "@ant-design/icons";
import { Button, Select, TimePicker } from "antd";
import dayjs from "dayjs";
import {
  allDayParts,
  allDayValue,
  DAYS_BEFORE,
  daysBeforeText,
  MAX_REMINDERS,
  type ReminderAnchor,
  reminderText,
  TIMED_REMINDERS,
} from "../utils/repeat.ts";

interface Props {
  allDay: boolean;
  anchor?: ReminderAnchor;
  value?: number[];
  onChange?: (value: number[]) => void;
}

const MORNING = 7 * 60;

function nextValue(used: number[], allDay: boolean): number {
  if (allDay) {
    const free = DAYS_BEFORE.map((days) => allDayValue(days, MORNING)).find((value) => !used.includes(value));
    return free ?? allDayValue(0, MORNING);
  }
  return [15, ...TIMED_REMINDERS].find((value) => !used.includes(value)) ?? 0;
}

export function ReminderPicker({ allDay, anchor = "bắt đầu", value = [], onChange }: Props) {
  const update = (next: number[]) => onChange?.([...new Set(next)]);
  const replace = (index: number, entry: number) => update(value.map((old, at) => (at === index ? entry : old)));

  return (
    <div className="reminders">
      {value.length === 0 && <span className="muted">Không nhắc</span>}
      {value.map((entry, index) => {
        const parts = allDayParts(entry);
        return (
          <div key={`${index}-${entry}`} className="reminder-row">
            {allDay ? (
              <>
                <Select
                  className="reminder-day"
                  value={parts.days}
                  options={[...new Set([...DAYS_BEFORE, parts.days])].map((days) => ({ value: days, label: daysBeforeText(days) }))}
                  onChange={(days) => replace(index, allDayValue(days, parts.minute))}
                  aria-label="Ngày nhắc"
                />
                <TimePicker
                  className="reminder-time"
                  value={dayjs().startOf("day").add(parts.minute, "minute")}
                  format="HH:mm"
                  minuteStep={5}
                  allowClear={false}
                  needConfirm={false}
                  onChange={(time) => time && replace(index, allDayValue(parts.days, time.hour() * 60 + time.minute()))}
                  aria-label="Giờ nhắc"
                />
              </>
            ) : (
              <Select
                className="reminder-offset"
                value={entry}
                options={[...new Set([...TIMED_REMINDERS, entry])]
                  .sort((a, b) => a - b)
                  .map((minutes) => ({ value: minutes, label: reminderText(minutes, false, anchor) }))}
                onChange={(minutes) => replace(index, minutes)}
                aria-label="Mốc nhắc"
              />
            )}
            <Button
              type="text"
              icon={<CloseOutlined />}
              onClick={() => update(value.filter((_, at) => at !== index))}
              aria-label={`Bỏ mốc nhắc ${reminderText(entry, allDay, anchor)}`}
            />
          </div>
        );
      })}
      {value.length < MAX_REMINDERS && (
        <Button type="link" className="reminder-add" icon={<PlusOutlined />} onClick={() => update([...value, nextValue(value, allDay)])}>
          Thêm mốc nhắc
        </Button>
      )}
    </div>
  );
}
