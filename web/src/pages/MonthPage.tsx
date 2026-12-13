// SPDX-License-Identifier: Apache-2.0
import { CompressOutlined, ExpandOutlined, LeftOutlined, PlusOutlined, RightOutlined } from "@ant-design/icons";
import { Button, DatePicker, Grid, Skeleton } from "antd";
import dayjs from "dayjs";
import { useEffect, useState } from "react";
import type { PageProps } from "../app/routes";
import { BannerCredit } from "../components/BannerCredit";
import { DayDetails } from "../components/DayDetails";
import { type Draft, EventForm } from "../components/EventForm";
import { LoadError } from "../components/LoadError";
import { MonthSheet } from "../components/MonthSheet";
import { NoteForm } from "../components/NoteForm";
import { useLoad } from "../hooks/useLoad";
import { BANNERS } from "../model/banners";
import type { CalendarEvent } from "../model/types";
import { categories, eventsBetween, holidaysBetween, monthNote, places } from "../services/calendar";
import { addDays, dayKey, parseDay, shiftMonth, todayKey, vnDay } from "../utils/dates.ts";
import { dayItems } from "../utils/items.ts";
import { monthDays } from "../utils/month.ts";

const FIRST_YEAR = 1900;
const LAST_YEAR = 2100;

interface Month {
  year: number;
  month: number;
}

function monthFromUrl(): Month {
  const value = new URLSearchParams(location.search).get("month") ?? "";
  const match = /^(\d{4})-(\d{2})$/.exec(value);
  const year = Number(match?.[1]);
  const month = Number(match?.[2]);
  if (match && year >= FIRST_YEAR && year <= LAST_YEAR && month >= 1 && month <= 12) {
    return { year, month };
  }
  const { year: thisYear, month: thisMonth } = parseDay(todayKey());
  return { year: thisYear, month: thisMonth };
}

function monthParam({ year, month }: Month): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

export function MonthPage(_: PageProps) {
  const screens = Grid.useBreakpoint();
  const compact = screens.md === false;
  const [shown, setShown] = useState(monthFromUrl);
  const [picked, setPicked] = useState<string>();
  const [draft, setDraft] = useState<Draft>();
  const [noting, setNoting] = useState(false);
  const [version, setVersion] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const zoom = zoomed && !compact;
  const { year, month } = shown;
  const days = monthDays(year, month);
  const first = days[0]!.key;
  const last = days.at(-1)!.key;
  const today = todayKey();
  const selected = picked && days.some((day) => day.key === picked) ? picked : today.startsWith(monthParam(shown)) ? today : dayKey(year, month, 1);

  const loaded = useLoad(async () => {
    const [kinds, spots, events, holidays, note] = await Promise.all([
      categories(),
      places(),
      eventsBetween(first, addDays(last, 1)),
      holidaysBetween(first, last),
      monthNote(dayKey(year, month, 1)),
    ]);
    return { month: monthParam(shown), kinds, spots, events, holidays, note };
  }, [year, month, version]);

  useEffect(() => {
    document.documentElement.classList.toggle("calendar-zoom", zoom);
    return () => document.documentElement.classList.remove("calendar-zoom");
  }, [zoom]);

  function show(next: Month) {
    if (next.year < FIRST_YEAR || next.year > LAST_YEAR) {
      return;
    }
    history.replaceState(null, "", `?month=${monthParam(next)}`);
    setShown(next);
    setPicked(undefined);
  }

  function saved() {
    setDraft(undefined);
    setNoting(false);
    setVersion((value) => value + 1);
  }

  const data = loaded.data;
  if (!data && loaded.error) {
    return <LoadError message={loaded.error} onRetry={loaded.reload} />;
  }
  const current = data?.month === monthParam(shown) ? data : undefined;
  const items = data ? dayItems(data.holidays, data.events) : [];
  const colors = new Map((data?.kinds ?? []).map((kind) => [kind.id, kind.color]));
  const open = (event: CalendarEvent) => setDraft({ day: vnDay(event.starts_at), event });
  const add = (day: string) => setDraft({ day });
  const details = (day: string, close: () => void) => (
    <DayDetails
      day={day}
      items={items}
      colors={colors}
      onAdd={(key) => {
        close();
        add(key);
      }}
      onOpen={(event) => {
        close();
        open(event);
      }}
    />
  );

  return (
    <div className="month-page">
      <div className="month-tools">
        <Button icon={<LeftOutlined />} onClick={() => show(shiftMonth(year, month, -1))} aria-label="Tháng trước" />
        <Button onClick={() => show(parseDay(today))}>Hôm nay</Button>
        <Button icon={<RightOutlined />} onClick={() => show(shiftMonth(year, month, 1))} aria-label="Tháng sau" />
        <DatePicker
          picker="month"
          value={dayjs(`${monthParam(shown)}-01`)}
          format="[Tháng] M/YYYY"
          allowClear={false}
          inputReadOnly
          disabledDate={(value) => value.year() < FIRST_YEAR || value.year() > LAST_YEAR}
          onChange={(value) => value && show({ year: value.year(), month: value.month() + 1 })}
          className="month-picker"
        />
        <span className="spacer" />
        {!compact && (
          <Button icon={zoom ? <CompressOutlined /> : <ExpandOutlined />} onClick={() => setZoomed(!zoom)}>
            {zoom ? "Thu nhỏ" : "Phóng to"}
          </Button>
        )}
        <Button type="primary" icon={<PlusOutlined />} onClick={() => add(selected)} disabled={!data}>
          Thêm sự kiện
        </Button>
      </div>
      {data ? (
        <MonthSheet
          year={year}
          month={month}
          items={items}
          colors={colors}
          note={current?.note?.content}
          compact={compact}
          selected={selected}
          details={details}
          onOpen={open}
          onSelect={setPicked}
          onNote={() => setNoting(true)}
        />
      ) : (
        <div className="sheet loading">
          <Skeleton active paragraph={{ rows: 10 }} />
        </div>
      )}
      {compact && data && <div className="day-panel">{details(selected, () => undefined)}</div>}
      {data && <BannerCredit banner={BANNERS[month - 1]!} />}
      {draft && data && (
        <EventForm draft={draft} categories={data.kinds} places={data.spots} onClose={() => setDraft(undefined)} onSaved={saved} />
      )}
      {noting && current && (
        <NoteForm year={year} month={month} content={current.note?.content} onClose={() => setNoting(false)} onSaved={saved} />
      )}
    </div>
  );
}
