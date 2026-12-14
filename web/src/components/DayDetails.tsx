// SPDX-License-Identifier: Apache-2.0
import { PlusOutlined, RetweetOutlined } from "@ant-design/icons";
import { Button } from "antd";
import type { CalendarEvent, Holiday } from "../model/types";
import { longDate } from "../utils/dates.ts";
import { type DayItem, itemsOn, timeText } from "../utils/items.ts";
import { lunarLong, lunarOf } from "../utils/lunarText.ts";
import { repeatLabel } from "../utils/repeat.ts";

interface Props {
  day: string;
  items: DayItem[];
  colors: Map<number, string>;
  onAdd?: (day: string) => void;
  onOpen: (event: CalendarEvent) => void;
}

function kindText(holiday: Holiday): string {
  if (holiday.day_off) {
    return "Ngày nghỉ";
  }
  const names: Record<string, string> = {
    "le-lon": "Ngày lễ lớn",
    "ky-niem": "Ngày kỷ niệm",
    "truyen-thong": "Lễ, tết truyền thống",
    "lam-bu": "Ngày đi làm",
  };
  return names[holiday.kind] ?? "";
}

export function DayDetails({ day, items, colors, onAdd, onOpen }: Props) {
  const found = itemsOn(items, day);
  const holidays = found.flatMap((entry) => (entry.holiday ? [entry.holiday] : []));
  const events = found.flatMap((entry) => (entry.event ? [entry.event] : []));
  return (
    <div className="day-details">
      <div className="day-title">
        <strong>{longDate(day)}</strong>
        <span>{lunarLong(lunarOf(day))} âm lịch</span>
      </div>
      {holidays.length > 0 && (
        <ul className="day-holidays">
          {holidays.map((holiday) => (
            <li key={holiday.name} className={holiday.day_off ? "off" : undefined}>
              <span>{holiday.name}</span>
              <span className="kind">{kindText(holiday)}</span>
            </li>
          ))}
        </ul>
      )}
      {events.length > 0 ? (
        <ul className="day-events">
          {events.map((event) => (
            <li key={`${event.id}@${event.starts_at}`}>
              <button type="button" onClick={() => onOpen(event)}>
                <span className="when" style={{ color: colors.get(event.category_id) ?? "#475569" }}>
                  {timeText(event, day)}
                </span>
                <span className="what">
                  <span className="name">{event.title}</span>
                  {event.place && <span className="where">{event.place}</span>}
                  {event.repeat && (
                    <span className="repeats">
                      <RetweetOutlined aria-hidden="true" /> {repeatLabel(event)}
                    </span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="day-empty">Chưa có sự kiện.</p>
      )}
      {onAdd && (
        <Button icon={<PlusOutlined />} onClick={() => onAdd(day)}>
          Thêm sự kiện
        </Button>
      )}
    </div>
  );
}
