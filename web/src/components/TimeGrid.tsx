// SPDX-License-Identifier: Apache-2.0
import { BorderOutlined, CheckSquareOutlined } from "@ant-design/icons";
import { type CSSProperties, type PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from "react";
import { SEASONS, seasonOf } from "../model/seasons";
import type { CalendarEvent, Holiday } from "../model/types";
import { longDate, parseDay, SHORT_WEEKDAYS, todayKey, vnTime, weekday } from "../utils/dates.ts";
import { lunarLong, lunarOf, lunarShort } from "../utils/lunarText.ts";
import { placeWeek } from "../utils/month.ts";
import { isLate, type TaskMark } from "../utils/tasks.ts";
import { type Block, DAY_MINUTES, dayBlocks, laneItems, shiftBy, snap, STEP } from "../utils/timeline.ts";

const HOUR = 48;
const PX = HOUR / 60;
const OPEN_AT = 7 * 60;
const SMALLEST = 22;
const VN_OFFSET = 7 * 3_600_000;

interface Props {
  days: string[];
  events: CalendarEvent[];
  tasks?: TaskMark[];
  holidays: Holiday[];
  colors: Map<number, string>;
  draggable: boolean;
  onOpen: (event: CalendarEvent) => void;
  onOpenTask?: (mark: TaskMark) => void;
  onAdd: (day: string, minute?: number) => void;
  onMove: (event: CalendarEvent, minutes: number) => void;
  onDay?: (day: string) => void;
}

interface Drag {
  key: string;
  event: CalendarEvent;
  x: number;
  y: number;
  width: number;
  index: number;
  from: number;
  lane: boolean;
  started: boolean;
  days: number;
  minutes: number;
}

interface Moving {
  key: string;
  days: number;
  minutes: number;
  width: number;
}

function tint(hex: string, amount: number): string {
  const value = Number.parseInt(hex.slice(1), 16);
  const mix = (channel: number) => Math.round(channel * amount + 255 * (1 - amount));
  return `rgb(${mix((value >> 16) & 255)}, ${mix((value >> 8) & 255)}, ${mix(value & 255)})`;
}

export function TimeGrid({ days, events, tasks = [], holidays, colors, draggable, onOpen, onOpenTask, onAdd, onMove, onDay }: Props) {
  const body = useRef<HTMLDivElement>(null);
  const columns = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | undefined>(undefined);
  const dragged = useRef(false);
  const [moving, setMoving] = useState<Moving>();
  const [now, setNow] = useState(Date.now());
  const today = todayKey(now);
  const nowMinute = Math.floor(((now + VN_OFFSET) % 86_400_000) / 60_000);
  const palette = SEASONS[seasonOf(parseDay(days[0]!).month)];
  const lane = placeWeek<{ key: string; from: string; to: string; event?: CalendarEvent; task?: TaskMark }>(days, [
    ...laneItems(events),
    ...[...tasks]
      .sort((a, b) => a.due.localeCompare(b.due) || (a.time ?? "").localeCompare(b.time ?? "") || a.task.title.localeCompare(b.task.title, "vi"))
      .map((task) => ({ key: task.key, from: task.due, to: task.due, task })),
  ]);
  const lanes = Math.max(1, ...lane.map((entry) => entry.lane + 1));
  const single = days.length === 1;

  useEffect(() => {
    if (body.current) {
      body.current.scrollTop = OPEN_AT * PX - HOUR / 2;
    }
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  function start(pointer: ReactPointerEvent<HTMLElement>, key: string, event: CalendarEvent, index: number, from: number, inLane: boolean) {
    if (!draggable || pointer.button !== 0 || !columns.current) {
      return;
    }
    const width = columns.current.getBoundingClientRect().width / days.length;
    drag.current = { key, event, x: pointer.clientX, y: pointer.clientY, width, index, from, lane: inLane, started: false, days: 0, minutes: 0 };
    pointer.currentTarget.setPointerCapture(pointer.pointerId);
  }

  function follow(pointer: ReactPointerEvent<HTMLElement>) {
    const current = drag.current;
    if (!current) {
      return;
    }
    const dx = pointer.clientX - current.x;
    const dy = pointer.clientY - current.y;
    if (!current.started && Math.abs(dx) + Math.abs(dy) < 6) {
      return;
    }
    current.started = true;
    current.days = Math.min(days.length - 1 - current.index, Math.max(-current.index, Math.round(dx / current.width)));
    current.minutes = current.lane ? 0 : Math.min(DAY_MINUTES - STEP - current.from, Math.max(-current.from, snap(dy / PX)));
    setMoving({ key: current.key, days: current.days, minutes: current.minutes, width: current.width });
  }

  function finish() {
    const current = drag.current;
    drag.current = undefined;
    setMoving(undefined);
    if (!current?.started) {
      return;
    }
    dragged.current = true;
    const minutes = current.days * DAY_MINUTES + current.minutes;
    if (minutes !== 0) {
      onMove(current.event, minutes);
    }
  }

  function cancel() {
    drag.current = undefined;
    setMoving(undefined);
  }

  function open(event: CalendarEvent) {
    if (dragged.current) {
      dragged.current = false;
      return;
    }
    onOpen(event);
  }

  function handlers(key: string, event: CalendarEvent, index: number, from: number, inLane: boolean) {
    return {
      onPointerDown: (pointer: ReactPointerEvent<HTMLElement>) => start(pointer, key, event, index, from, inLane),
      onPointerMove: follow,
      onPointerUp: finish,
      onPointerCancel: cancel,
    };
  }

  function block(entry: Block, index: number) {
    const event = entry.event;
    const key = `${entry.key}#${index}`;
    const color = colors.get(event.category_id) ?? "#475569";
    const shift = moving?.key === key ? moving : undefined;
    const height = Math.max((entry.to - entry.from) * PX, SMALLEST);
    const times = shift ? shiftBy(event, shift.days * DAY_MINUTES + shift.minutes) : event;
    const label = `${vnTime(times.starts_at)}–${vnTime(times.ends_at)}`;
    const names = ["tl-block"];
    if (height < 40) {
      names.push("short");
    }
    if (shift) {
      names.push("moving");
    }
    if (draggable) {
      names.push("draggable");
    }
    const style: CSSProperties = {
      top: entry.from * PX,
      height,
      left: `calc(${(entry.column / entry.columns) * 100}% + 2px)`,
      width: `calc(${100 / entry.columns}% - 4px)`,
      background: tint(color, 0.12),
      borderLeftColor: color,
      transform: shift ? `translate(${shift.days * shift.width}px, ${shift.minutes * PX}px)` : undefined,
    };
    return (
      <button
        key={key}
        type="button"
        className={names.join(" ")}
        style={style}
        title={event.place ? `${event.title}, ${event.place}` : event.title}
        onClick={(click) => {
          click.stopPropagation();
          open(event);
        }}
        {...handlers(key, event, index, entry.from, false)}
      >
        <span className="tl-time">{label}</span>
        <span className="tl-title">{event.title}</span>
        {event.place && height >= 64 && <span className="tl-place">{event.place}</span>}
      </button>
    );
  }

  const style = { "--title": palette.title, "--head": palette.head, "--line": palette.line, "--tint": palette.tint } as CSSProperties;
  const grid = { gridTemplateColumns: `var(--gutter) repeat(${days.length}, minmax(0, 1fr))` };

  return (
    <section className={single ? "timeline single" : "timeline"} style={style} aria-label={single ? `Lịch ngày ${longDate(days[0]!)}` : "Lịch tuần"}>
      <div className="tl-head" style={grid}>
        <div className="tl-gutter" />
        {days.map((day) => {
          const lunar = lunarOf(day);
          const marks = holidays.filter((holiday) => holiday.day === day);
          const names = ["tl-day"];
          if (day === today) {
            names.push("is-today");
          }
          if (marks.some((mark) => mark.day_off)) {
            names.push("off");
          }
          const heading = single ? (
            <>
              <strong className="tl-long">{longDate(day)}</strong>
              <span className="tl-lunar">{lunarLong(lunar)} âm lịch</span>
            </>
          ) : (
            <>
              <span className="tl-weekday">{SHORT_WEEKDAYS[weekday(day)]}</span>
              <span className="solar">{parseDay(day).day}</span>
              <span className="tl-lunar">{lunarShort(lunar, true)}</span>
            </>
          );
          return (
            <div key={day} className={names.join(" ")}>
              {onDay ? (
                <button type="button" className="tl-day-link" onClick={() => onDay(day)} aria-label={`Xem lịch ngày ${longDate(day)}`}>
                  {heading}
                </button>
              ) : (
                <div className="tl-day-link">{heading}</div>
              )}
              {marks.map((mark) => (
                <span key={mark.name} className={mark.day_off ? "tl-holiday off" : "tl-holiday"} title={mark.name}>
                  {mark.name}
                </span>
              ))}
            </div>
          );
        })}
      </div>
      <div className="tl-lane" style={{ ...grid, gridTemplateRows: `repeat(${lanes}, 24px)` }}>
        <div className="tl-gutter tl-lane-label" style={{ gridRow: `1 / ${lanes + 1}` }}>
          Cả ngày
        </div>
        {days.map((day, index) => (
          <div key={day} className="tl-lane-cell" style={{ gridColumn: index + 2, gridRow: `1 / ${lanes + 1}` }} />
        ))}
        {lane.map((entry) => {
          const mark = entry.item.task;
          if (mark) {
            const color = colors.get(mark.task.category_id) ?? "#475569";
            const late = !mark.done && isLate(mark.due, mark.time);
            return (
              <button
                key={`${entry.item.key}#lane`}
                type="button"
                className={`tl-task${mark.done ? " done" : ""}${late ? " late" : ""}`}
                style={{ gridColumn: `${entry.first + 2} / ${entry.last + 3}`, gridRow: entry.lane + 1 }}
                title={mark.done ? `${mark.task.title}, đã xong` : mark.task.title}
                onClick={(click) => {
                  click.stopPropagation();
                  onOpenTask?.(mark);
                }}
              >
                <span className="task-box" style={late ? undefined : { color }} aria-hidden="true">
                  {mark.done ? <CheckSquareOutlined /> : <BorderOutlined />}
                </span>
                {mark.time && (
                  <span className="time" style={{ color }}>
                    {mark.time}
                  </span>
                )}
                <span className="name">{mark.task.title}</span>
              </button>
            );
          }
          const event = entry.item.event!;
          const key = `${entry.item.key}#lane`;
          const color = colors.get(event.category_id) ?? "#475569";
          const shift = moving?.key === key ? moving : undefined;
          const place: CSSProperties = {
            gridColumn: `${entry.first + 2} / ${entry.last + 3}`,
            gridRow: entry.lane + 1,
            transform: shift ? `translateX(${shift.days * shift.width}px)` : undefined,
          };
          const unknown = event.time_unknown;
          return (
            <button
              key={key}
              type="button"
              className={`${unknown ? "tl-unknown" : "tl-bar"}${shift ? " moving" : ""}${draggable ? " draggable" : ""}`}
              style={unknown ? place : { ...place, background: color }}
              title={event.place ? `${event.title}, ${event.place}` : event.title}
              onClick={(click) => {
                click.stopPropagation();
                open(event);
              }}
              {...handlers(key, event, entry.first, 0, true)}
            >
              {unknown && (
                <span className="time" style={{ color }}>
                  --:--
                </span>
              )}
              <span className="name">{event.title}</span>
            </button>
          );
        })}
      </div>
      <div className="tl-body" ref={body}>
        <div className="tl-scroll" style={grid}>
          <div className="tl-hours">
            {Array.from({ length: 23 }, (_, hour) => (
              <span key={hour} style={{ top: (hour + 1) * HOUR }}>
                {String(hour + 1).padStart(2, "0")}:00
              </span>
            ))}
          </div>
          <div className="tl-columns" ref={columns} style={{ gridColumn: `2 / ${days.length + 2}`, gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
            {days.map((day, index) => (
              <div
                key={day}
                className={day === today ? "tl-column is-today" : "tl-column"}
                onClick={(click) => {
                  const top = click.currentTarget.getBoundingClientRect().top;
                  const minute = Math.floor((click.clientY - top) / PX / 30) * 30;
                  onAdd(day, Math.min(DAY_MINUTES - 60, Math.max(0, minute)));
                }}
              >
                {dayBlocks(events, day).map((entry) => block(entry, index))}
                {day === today && <div className="tl-now" style={{ top: nowMinute * PX }} />}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
