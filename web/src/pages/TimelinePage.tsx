// SPDX-License-Identifier: Apache-2.0
import { DatePicker, Grid, Skeleton } from "antd";
import dayjs from "dayjs";
import { useEffect, useState } from "react";
import { BASE, type PageProps } from "../app/routes";
import { DayDetails } from "../components/DayDetails";
import { LoadError } from "../components/LoadError";
import { TimeGrid } from "../components/TimeGrid";
import { ViewTools } from "../components/ViewTools";
import { useEventDialogs } from "../hooks/useEventDialogs";
import { useHiddenCategories } from "../hooks/useHiddenCategories";
import { useLoad } from "../hooks/useLoad";
import { useMoveEvent } from "../hooks/useMoveEvent";
import { useTaskDialogs } from "../hooks/useTaskDialogs";
import { categories, holidaysBetween, occurrencesBetween, places, settings } from "../services/calendar";
import { completionsDueBetween, tasksDueBetween } from "../services/tasks";
import { addDays, shortDate, todayKey } from "../utils/dates.ts";
import { shown } from "../utils/filter.ts";
import { dayItems } from "../utils/items.ts";
import { taskMarks } from "../utils/tasks.ts";
import { weekOf } from "../utils/timeline.ts";
import { dateFromUrl, rememberView } from "../utils/view.ts";

const KEY_FORMAT = "YYYY-MM-DD";

export function TimelinePage({ go, path }: PageProps) {
  const daily = path === "day";
  const compact = Grid.useBreakpoint().md === false;
  const [anchor, setAnchor] = useState(() => dateFromUrl() ?? todayKey());
  const [version, setVersion] = useState(0);
  const [hidden, setHidden] = useHiddenCategories();
  const today = todayKey();

  const loaded = useLoad(async () => {
    const chosen = await settings();
    const days = daily ? [anchor] : weekOf(anchor, chosen.week_start);
    const [kinds, spots, events, holidays, tasks, done] = await Promise.all([
      categories(),
      places(),
      occurrencesBetween(days[0]!, addDays(days.at(-1)!, 1)),
      holidaysBetween(days[0]!, days.at(-1)!),
      tasksDueBetween(days[0]!, days.at(-1)!),
      completionsDueBetween(days[0]!, days.at(-1)!),
    ]);
    return { anchor, days, kinds, spots, events, holidays, weekStart: chosen.week_start, marks: taskMarks(tasks, done) };
  }, [anchor, version]);
  const reload = () => setVersion((value) => value + 1);
  const data = loaded.data;
  const editor = useEventDialogs({ categories: data?.kinds ?? [], places: data?.spots ?? [], weekStart: data?.weekStart ?? 1, onSaved: reload });
  const move = useMoveEvent(reload);
  const jobs = useTaskDialogs({ categories: data?.kinds ?? [], weekStart: data?.weekStart ?? 1, onSaved: reload });

  useEffect(() => {
    rememberView(path);
  }, [path]);

  useEffect(() => {
    history.replaceState(null, "", `${BASE}${path}?date=${anchor}`);
  }, [anchor, path]);

  if (!data && loaded.error) {
    return <LoadError message={loaded.error} onRetry={loaded.reload} />;
  }

  const step = daily ? 1 : 7;
  const days = data?.days ?? [anchor];
  const events = data ? shown(data.events, hidden) : [];
  const marks = (data?.marks ?? []).filter((mark) => !hidden.includes(mark.task.category_id));
  const colors = new Map((data?.kinds ?? []).map((kind) => [kind.id, kind.color]));
  const picked = days.includes(today) ? today : days[0]!;
  const range = `${shortDate(days[0]!).slice(0, 5)} – ${compact ? shortDate(days.at(-1)!).slice(0, 5) : shortDate(days.at(-1)!)}`;

  return (
    <div className="timeline-page">
      <ViewTools
        view={daily ? "day" : "week"}
        day={daily ? anchor : picked}
        compact={compact}
        go={go}
        steps={{
          back: daily ? "Ngày trước" : "Tuần trước",
          forward: daily ? "Ngày sau" : "Tuần sau",
          onBack: () => setAnchor(addDays(anchor, -step)),
          onToday: () => setAnchor(today),
          onForward: () => setAnchor(addDays(anchor, step)),
        }}
        picker={
          <DatePicker
            value={dayjs(anchor)}
            format={daily ? "DD/MM/YYYY" : () => range}
            allowClear={false}
            inputReadOnly
            disabledDate={(value) => value.year() < 1900 || value.year() > 2100}
            onChange={(value) => value && setAnchor(value.format(KEY_FORMAT))}
            className={daily ? "day-picker" : "week-picker"}
          />
        }
        categories={data?.kinds}
        hidden={hidden}
        onHidden={setHidden}
        onAdd={data ? () => editor.add(daily ? anchor : picked) : undefined}
      />
      {!data ? (
        <div className="sheet loading">
          <Skeleton active paragraph={{ rows: 10 }} />
        </div>
      ) : compact && !daily ? (
        <div className="agenda">
          {days.map((day) => (
            <section key={day} className={day === today ? "agenda-day is-today" : "agenda-day"}>
              <DayDetails day={day} items={dayItems(data.holidays, events, marks)} colors={colors} onOpen={editor.open} onOpenTask={jobs.openMark} />
            </section>
          ))}
        </div>
      ) : (
        <TimeGrid
          days={days}
          events={events}
          tasks={marks}
          holidays={data.holidays}
          colors={colors}
          draggable={!compact}
          onOpen={editor.open}
          onOpenTask={jobs.openMark}
          onAdd={editor.add}
          onMove={move}
          onDay={daily ? undefined : (day) => go(`day?date=${day}`)}
        />
      )}
      {data && editor.dialogs}
      {data && jobs.dialogs}
    </div>
  );
}
