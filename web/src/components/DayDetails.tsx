// SPDX-License-Identifier: Apache-2.0
import { BorderOutlined, CheckSquareOutlined, MinusOutlined, PlusOutlined, RetweetOutlined } from "@ant-design/icons";
import { Button, Tooltip } from "antd";
import type { CalendarEvent, Holiday } from "../model/types";
import { longDate } from "../utils/dates.ts";
import { type DayItem, itemsOn, timeText } from "../utils/items.ts";
import { lunarLong, lunarOf } from "../utils/lunarText.ts";
import { repeatLabel } from "../utils/repeat.ts";
import { doneText, isLate, type TaskMark } from "../utils/tasks.ts";
import { NBSP } from "../utils/text.ts";

interface Props {
  day: string;
  items: DayItem[];
  colors: Map<number, string>;
  onAdd?: (day: string) => void;
  onAddTask?: (day: string) => void;
  onOpen: (event: CalendarEvent) => void;
  onOpenTask?: (mark: TaskMark) => void;
  onClose?: () => void;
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

function taskState(mark: TaskMark, late: boolean): string {
  if (mark.done) {
    return `Đã xong lúc ${doneText(mark.done.at)}`;
  }
  return late ? `Việc trễ${NBSP}hạn` : `Việc cần${NBSP}làm`;
}

export function DayDetails({ day, items, colors, onAdd, onAddTask, onOpen, onOpenTask, onClose }: Props) {
  const found = itemsOn(items, day);
  const holidays = found.flatMap((entry) => (entry.holiday ? [entry.holiday] : []));
  const lines = found.filter((entry) => entry.event || entry.task);
  return (
    <div className="day-details">
      <div className="day-top">
        <div className="day-title">
          <strong>{longDate(day)}</strong>
          <span>{lunarLong(lunarOf(day))} âm lịch</span>
        </div>
        {onClose && (
          <Tooltip title="Đóng">
            <Button type="text" size="small" className="day-close" icon={<MinusOutlined />} aria-label="Đóng" onClick={onClose} />
          </Tooltip>
        )}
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
      {lines.length > 0 && (
        <ul className="day-events">
          {lines.map((entry) => {
            if (entry.task) {
              const mark = entry.task;
              const late = !mark.done && isLate(mark.due, mark.time);
              return (
                <li key={mark.key} className={mark.done ? "day-task done" : late ? "day-task late" : "day-task"}>
                  <button type="button" onClick={() => onOpenTask?.(mark)}>
                    <span className="when" style={late ? undefined : { color: colors.get(mark.task.category_id) ?? "#475569" }}>
                      <span className="task-box" aria-hidden="true">
                        {mark.done ? <CheckSquareOutlined /> : <BorderOutlined />}
                      </span>
                      {mark.time}
                    </span>
                    <span className="what">
                      <span className="name">{mark.task.title}</span>
                      <span className="where">{taskState(mark, late)}</span>
                    </span>
                  </button>
                </li>
              );
            }
            const event = entry.event!;
            return (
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
            );
          })}
        </ul>
      )}
      {lines.length === 0 && <p className="day-empty">Chưa có sự kiện hay việc nào.</p>}
      {(onAdd || onAddTask) && (
        <div className="day-actions">
          {onAdd && (
            <Button icon={<PlusOutlined />} onClick={() => onAdd(day)}>
              Thêm sự kiện
            </Button>
          )}
          {onAddTask && (
            <Button icon={<PlusOutlined />} onClick={() => onAddTask(day)}>
              Thêm việc
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
