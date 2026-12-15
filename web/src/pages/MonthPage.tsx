// SPDX-License-Identifier: Apache-2.0
import { CompressOutlined, ExpandOutlined, PrinterOutlined } from "@ant-design/icons";
import { Button, DatePicker, Grid, Skeleton } from "antd";
import dayjs from "dayjs";
import { useEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import type { PageProps } from "../app/routes";
import { BannerCredit } from "../components/BannerCredit";
import { BannerDialog } from "../components/BannerDialog";
import { DayDetails } from "../components/DayDetails";
import { LoadError } from "../components/LoadError";
import { MonthSheet } from "../components/MonthSheet";
import { NoteForm } from "../components/NoteForm";
import { ViewTools } from "../components/ViewTools";
import { useEventDialogs } from "../hooks/useEventDialogs";
import { useHiddenCategories } from "../hooks/useHiddenCategories";
import { useLoad } from "../hooks/useLoad";
import { useMoveEvent } from "../hooks/useMoveEvent";
import { useTaskDialogs } from "../hooks/useTaskDialogs";
import { BANNERS } from "../model/banners";
import { banners, categories, holidaysBetween, monthNote, occurrencesBetween, places, settings } from "../services/calendar";
import { imageUrl } from "../services/files";
import { completionsDueBetween, tasksDueBetween } from "../services/tasks";
import { addDays, dayKey, parseDay, shiftMonth, todayKey } from "../utils/dates.ts";
import { shown as visible } from "../utils/filter.ts";
import { dayItems } from "../utils/items.ts";
import { rememberView } from "../utils/view.ts";
import { monthDays } from "../utils/month.ts";
import { taskMarks } from "../utils/tasks.ts";

const FIRST_YEAR = 1900;
const LAST_YEAR = 2100;

interface Month {
  year: number;
  month: number;
}

function dayFromUrl(): string | undefined {
  const value = new URLSearchParams(location.search).get("ngay") ?? "";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return undefined;
  }
  const { year, month, day } = parseDay(value);
  const valid = year >= FIRST_YEAR && year <= LAST_YEAR && dayKey(year, month, day) === addDays(value, 0);
  return valid ? value : undefined;
}

function monthFromUrl(): Month {
  const focus = dayFromUrl();
  if (focus) {
    const { year, month } = parseDay(focus);
    return { year, month };
  }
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

function fetchRange(year: number, month: number): [string, string] {
  const grids = [monthDays(year, month, 1), monthDays(year, month, 7)];
  const firsts = grids.map((grid) => grid[0]!.key).sort();
  const lasts = grids.map((grid) => grid.at(-1)!.key).sort();
  return [firsts[0]!, lasts[1]!];
}

export function MonthPage({ go }: PageProps) {
  const screens = Grid.useBreakpoint();
  const compact = screens.md === false;
  const [focus] = useState(dayFromUrl);
  const [shown, setShown] = useState(monthFromUrl);
  const [picked, setPicked] = useState<string | undefined>(focus);
  const [noting, setNoting] = useState(false);
  const [hidden, setHidden] = useHiddenCategories();
  const [version, setVersion] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [covering, setCovering] = useState<number>();
  const [image, setImage] = useState<{ id: string; url: string }>();
  const [printing, setPrinting] = useState(false);
  const printable = useRef(false);
  const zoom = zoomed && !compact;
  const { year, month } = shown;
  const [first, last] = fetchRange(year, month);
  const today = todayKey();

  const loaded = useLoad(async () => {
    const [kinds, spots, events, holidays, note, chosen, covers, tasks, done] = await Promise.all([
      categories(),
      places(),
      occurrencesBetween(first, addDays(last, 1)),
      holidaysBetween(first, last),
      monthNote(dayKey(year, month, 1)),
      settings(),
      banners(),
      tasksDueBetween(first, last),
      completionsDueBetween(first, last),
    ]);
    return { month: monthParam(shown), kinds, spots, events, holidays, note, weekStart: chosen.week_start, covers, marks: taskMarks(tasks, done) };
  }, [year, month, version]);
  const weekStart = loaded.data?.weekStart ?? 1;
  const reload = () => setVersion((value) => value + 1);
  const editor = useEventDialogs({ categories: loaded.data?.kinds ?? [], places: loaded.data?.spots ?? [], weekStart, onSaved: reload });
  const move = useMoveEvent(reload);
  const jobs = useTaskDialogs({ categories: loaded.data?.kinds ?? [], weekStart, onSaved: reload });
  const days = monthDays(year, month, weekStart);
  const selected = picked && days.some((day) => day.key === picked) ? picked : today.startsWith(monthParam(shown)) ? today : dayKey(year, month, 1);
  const custom = loaded.data?.covers.find((item) => item.month === month);

  useEffect(() => {
    if (custom && image?.id !== custom.file_id) {
      const id = custom.file_id;
      imageUrl(id).then(
        (url) => setImage({ id, url }),
        () => undefined,
      );
    }
  }, [custom?.file_id]);

  useEffect(() => {
    rememberView("");
    if (focus) {
      history.replaceState(null, "", `?month=${monthParam(shown)}`);
    }
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("calendar-zoom", zoom);
    return () => document.documentElement.classList.remove("calendar-zoom");
  }, [zoom]);

  useEffect(() => {
    const before = () => {
      if (printable.current) {
        flushSync(() => setPrinting(true));
        document.documentElement.classList.add("printing-sheet");
      }
    };
    const after = () => {
      document.documentElement.classList.remove("printing-sheet");
      setPrinting(false);
    };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
      document.documentElement.classList.remove("printing-sheet");
    };
  }, []);

  function show(next: Month) {
    if (next.year < FIRST_YEAR || next.year > LAST_YEAR) {
      return;
    }
    history.replaceState(null, "", `?month=${monthParam(next)}`);
    setShown(next);
    setPicked(undefined);
  }

  const data = loaded.data;
  if (!data && loaded.error) {
    return <LoadError message={loaded.error} onRetry={loaded.reload} />;
  }
  const current = data?.month === monthParam(shown) ? data : undefined;
  printable.current = current !== undefined && !compact;
  const marks = (data?.marks ?? []).filter((mark) => !hidden.includes(mark.task.category_id));
  const items = data ? dayItems(data.holidays, visible(data.events, hidden), marks) : [];
  const colors = new Map((data?.kinds ?? []).map((kind) => [kind.id, kind.color]));
  const { open, add } = editor;
  const details = (day: string, close?: () => void) => (
    <DayDetails
      day={day}
      items={items}
      colors={colors}
      onClose={close}
      onAdd={(key) => {
        close?.();
        add(key);
      }}
      onAddTask={(key) => {
        close?.();
        jobs.add(key);
      }}
      onOpen={(event) => {
        close?.();
        open(event);
      }}
      onOpenTask={(mark) => {
        close?.();
        jobs.openMark(mark);
      }}
    />
  );

  return (
    <div className="month-page">
      <ViewTools
        view="month"
        day={selected}
        compact={compact}
        go={go}
        steps={{
          back: "Tháng trước",
          forward: "Tháng sau",
          onBack: () => show(shiftMonth(year, month, -1)),
          onToday: () => show(parseDay(today)),
          onForward: () => show(shiftMonth(year, month, 1)),
        }}
        picker={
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
        }
        categories={data?.kinds}
        hidden={hidden}
        onHidden={setHidden}
        extra={
          !compact && (
            <>
              <Button icon={<PrinterOutlined />} disabled={!current} onClick={() => window.print()}>
                In
              </Button>
              <Button icon={zoom ? <CompressOutlined /> : <ExpandOutlined />} onClick={() => setZoomed(!zoom)}>
                {zoom ? "Thu nhỏ" : "Phóng to"}
              </Button>
            </>
          )
        }
        onAdd={data ? () => add(selected) : undefined}
      />
      {data ? (
        <MonthSheet
          year={year}
          month={month}
          items={items}
          colors={colors}
          note={current?.note?.content}
          compact={compact}
          weekStart={weekStart}
          focus={focus}
          selected={selected}
          details={details}
          onOpen={open}
          onOpenTask={jobs.openMark}
          onSelect={setPicked}
          onNote={() => setNoting(true)}
          onMove={move}
          cover={custom && { url: image?.id === custom.file_id ? image.url : undefined, focus: custom.focus }}
          onCover={() => {
            const banner = document.querySelector<HTMLElement>(".sheet-banner");
            setCovering(banner && banner.clientHeight > 0 ? banner.clientWidth / banner.clientHeight : 8);
          }}
        />
      ) : (
        <div className="sheet loading">
          <Skeleton active paragraph={{ rows: 10 }} />
        </div>
      )}
      {compact && data && <div className="day-panel">{details(selected)}</div>}
      {data && !custom && <BannerCredit banner={BANNERS[month - 1]!} />}
      {data && editor.dialogs}
      {data && jobs.dialogs}
      {covering !== undefined && (
        <BannerDialog
          month={month}
          current={custom}
          frame={covering}
          onClose={() => setCovering(undefined)}
          onSaved={() => {
            setCovering(undefined);
            reload();
          }}
        />
      )}
      {printing &&
        current &&
        createPortal(
          <div className="print-sheet">
            <MonthSheet
              print
              year={year}
              month={month}
              items={items}
              colors={colors}
              note={current.note?.content}
              compact={false}
              weekStart={weekStart}
              selected={selected}
              details={details}
              onOpen={open}
              onSelect={setPicked}
              onNote={() => undefined}
              cover={custom && { url: image?.id === custom.file_id ? image.url : undefined, focus: custom.focus }}
            />
            {!custom && <BannerCredit banner={BANNERS[month - 1]!} />}
          </div>,
          document.body,
        )}
      {noting && current && (
        <NoteForm
          year={year}
          month={month}
          content={current.note?.content}
          onClose={() => setNoting(false)}
          onSaved={() => {
            setNoting(false);
            reload();
          }}
        />
      )}
    </div>
  );
}
