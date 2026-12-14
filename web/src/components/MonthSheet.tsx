// SPDX-License-Identifier: Apache-2.0
import { Popover } from "antd";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { BASE } from "../app/routes";
import { bannerFile, BANNERS } from "../model/banners";
import { SEASONS, seasonOf } from "../model/seasons";
import type { CalendarEvent } from "../model/types";
import { SHORT_WEEKDAYS, todayKey, vnTime, WEEKDAYS } from "../utils/dates.ts";
import { type DayItem, dayOff, itemsOn } from "../utils/items.ts";
import { lunarMonths, lunarOf, lunarShort } from "../utils/lunarText.ts";
import { fitWeek, type GridDay, monthWeeks, placeWeek } from "../utils/month.ts";
import { weekdayOrder } from "../utils/repeat.ts";

const HEAD_SPACE = 32;
const LINE_HEIGHT = 20;
const NOTE_SPACE = 38;
const NOTE_LINE = 21;

interface Props {
  year: number;
  month: number;
  items: DayItem[];
  colors: Map<number, string>;
  note: string | undefined;
  compact: boolean;
  weekStart: number;
  focus?: string;
  selected: string;
  details: (day: string, close: () => void) => ReactNode;
  onOpen: (event: CalendarEvent) => void;
  onSelect: (day: string) => void;
  onNote: () => void;
}

function lunarLabel(day: GridDay, first: boolean): { text: string; marked: boolean } {
  const lunar = lunarOf(day.key);
  return { text: lunarShort(lunar, first || lunar.day === 1), marked: lunar.day === 1 || lunar.day === 15 };
}

export function MonthSheet(props: Props) {
  const { year, month, items, colors, note, compact, weekStart, focus, selected, details, onOpen, onSelect, onNote } = props;
  const [open, setOpen] = useState<string | undefined>(compact ? undefined : focus);
  const [lines, setLines] = useState(3);
  const [noteLines, setNoteLines] = useState(3);
  const sheet = useRef<HTMLElement>(null);
  const palette = SEASONS[seasonOf(month)];
  const banner = BANNERS[month - 1]!;
  const today = todayKey();
  const weeks = monthWeeks(year, month, weekStart);
  useEffect(() => {
    const element = sheet.current;
    if (!element || compact) {
      return;
    }
    const observer = new ResizeObserver(() => {
      const row = element.querySelector<HTMLElement>(".week");
      if (row) {
        const height = row.getBoundingClientRect().height;
        setLines(Math.max(1, Math.floor((height - HEAD_SPACE) / LINE_HEIGHT)));
        setNoteLines(Math.max(1, Math.floor((height - NOTE_SPACE) / NOTE_LINE)));
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [compact]);

  const style = { "--title": palette.title, "--head": palette.head, "--line": palette.line, "--tint": palette.tint } as CSSProperties;

  function cellClass(day: GridDay, base: string): string {
    const names = [base];
    if (!day.inMonth) {
      names.push("out");
    }
    if (dayOff(items, day.key)) {
      names.push("off");
    }
    if (day.key === today) {
      names.push("is-today");
    }
    if (compact && day.key === selected) {
      names.push("selected");
    }
    return names.join(" ");
  }

  function head(day: GridDay, index: number) {
    const lunar = lunarLabel(day, index === 0);
    const content = (
      <button
        type="button"
        className="day-head"
        onClick={(event) => {
          event.stopPropagation();
          setOpen(day.key);
        }}
        aria-label={`Xem ngày ${day.day}/${day.month}/${day.year}`}
      >
        <span className={lunar.marked ? "lunar marked" : "lunar"}>{lunar.text}</span>
        <span className="solar">{day.day}</span>
      </button>
    );
    return (
      <Popover
        key={`head-${day.key}`}
        open={open === day.key}
        onOpenChange={(value) => setOpen((current) => (value ? day.key : current === day.key ? undefined : current))}
        trigger="click"
        placement="rightTop"
        content={details(day.key, () => setOpen(undefined))}
        destroyOnHidden
      >
        <div className={cellClass(day, "day-head-slot")} style={{ gridColumn: day.weekday + 1, gridRow: 1 }}>
          {content}
        </div>
      </Popover>
    );
  }

  function item(entry: DayItem, lane: number, first: number, last: number, before: boolean, after: boolean) {
    const place = { gridColumn: `${first + 1} / ${last + 2}`, gridRow: lane + 2 };
    if (entry.holiday) {
      const holiday = entry.holiday;
      const kind = holiday.day_off ? "mark off" : holiday.kind === "lam-bu" ? "mark work" : "mark";
      return (
        <div key={entry.key} className={kind} style={place} title={holiday.name}>
          {holiday.name}
        </div>
      );
    }
    const event = entry.event!;
    const color = colors.get(event.category_id) ?? "#475569";
    const title = event.place ? `${event.title}, ${event.place}` : event.title;
    if (entry.bar) {
      const edges = `${before ? " before" : ""}${after ? " after" : ""}`;
      return (
        <button
          key={`${entry.key}-${first}`}
          type="button"
          className={`bar${edges}`}
          style={{ ...place, background: color }}
          title={title}
          onClick={(click) => {
            click.stopPropagation();
            onOpen(event);
          }}
        >
          {event.title}
        </button>
      );
    }
    return (
      <button
        key={entry.key}
        type="button"
        className="timed"
        style={place}
        title={title}
        onClick={(click) => {
          click.stopPropagation();
          onOpen(event);
        }}
      >
        <span className="time" style={{ color }}>
          {event.time_unknown ? "--:--" : vnTime(event.starts_at)}
        </span>
        <span className="name">{event.title}</span>
      </button>
    );
  }

  function noteCell(columns: number) {
    return (
      <button
        type="button"
        className="note-cell"
        style={{ gridColumn: `${columns + 1} / 8`, gridRow: "1 / -1" }}
        onClick={onNote}
      >
        <span className="note-label">Ghi chú cho tháng</span>
        {note ? (
          <span className="note-text" style={compact ? undefined : { WebkitLineClamp: noteLines }}>
            {note}
          </span>
        ) : (
          <span className="note-empty">Chưa có ghi chú.</span>
        )}
      </button>
    );
  }

  function week(days: GridDay[], index: number) {
    const keys = days.map((day) => day.key);
    if (compact) {
      return (
        <div key={index} className="week compact">
          {days.map((day) => {
            const lunar = lunarLabel(day, index === 0 && day.weekday === 0);
            const dots = itemsOn(items, day.key).filter((entry) => entry.event || !entry.holiday?.day_off);
            return (
              <button
                key={day.key}
                type="button"
                className={cellClass(day, "cell")}
                style={{ gridColumn: day.weekday + 1 }}
                onClick={() => onSelect(day.key)}
              >
                <span className="solar">{day.day}</span>
                <span className={lunar.marked ? "lunar marked" : "lunar"}>{lunar.text}</span>
                <span className="dots">
                  {dots.slice(0, 3).map((entry) => (
                    <span
                      key={entry.key}
                      className={entry.holiday ? "dot hollow" : "dot"}
                      style={entry.event ? { background: colors.get(entry.event.category_id) ?? "#475569" } : undefined}
                    />
                  ))}
                </span>
              </button>
            );
          })}
          {days.length < 7 && noteCell(days.length)}
        </div>
      );
    }
    const { segments, hidden } = fitWeek(keys, placeWeek(keys, items), lines);
    return (
      <div
        key={index}
        className="week"
        style={{ gridTemplateRows: `var(--cell-head) repeat(${lines}, var(--line-height)) minmax(4px, 1fr)` }}
      >
        {days.map((day) => (
          <div
            key={day.key}
            className={cellClass(day, "cell")}
            style={{ gridColumn: day.weekday + 1 }}
            onClick={() => setOpen(day.key)}
          />
        ))}
        {days.map((day, column) => head(day, index * 7 + column))}
        {segments.map((entry) => item(entry.item, entry.lane, entry.first, entry.last, entry.before, entry.after))}
        {hidden.map(
          (count, column) =>
            count > 0 && (
              <button
                key={`more-${keys[column]}`}
                type="button"
                className="more"
                style={{ gridColumn: column + 1, gridRow: lines + 1 }}
                onClick={(click) => {
                  click.stopPropagation();
                  setOpen(keys[column]);
                }}
              >
                +{count} mục khác
              </button>
            ),
        )}
        {days.length < 7 && noteCell(days.length)}
      </div>
    );
  }

  return (
    <section ref={sheet} className="sheet" style={style} aria-label={`Lịch tháng ${month} năm ${year}`}>
        <div className="sheet-head">
          <div className="sheet-titles">
            <h1>
              Tháng {month} năm {year}
            </h1>
            <p>{lunarMonths(year, month)}</p>
          </div>
          <div
            className="sheet-banner"
            role="img"
            aria-label={banner.subject}
            style={{ backgroundImage: `url(${BASE}${bannerFile(month)})` }}
          />
        </div>
        <div className="weekdays">
          {weekdayOrder(weekStart).map((value) => {
            const name = (compact ? SHORT_WEEKDAYS : WEEKDAYS)[value - 1]!;
            return <div key={name}>{name}</div>;
          })}
        </div>
      {weeks.map(week)}
    </section>
  );
}
