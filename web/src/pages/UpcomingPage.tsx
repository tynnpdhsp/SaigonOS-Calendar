// SPDX-License-Identifier: Apache-2.0
import { Button, Grid, Skeleton } from "antd";
import { useEffect, useState } from "react";
import type { PageProps } from "../app/routes";
import { DayDetails } from "../components/DayDetails";
import { LoadError } from "../components/LoadError";
import { ViewTools } from "../components/ViewTools";
import { useEventDialogs } from "../hooks/useEventDialogs";
import { useHiddenCategories } from "../hooks/useHiddenCategories";
import { useLoad } from "../hooks/useLoad";
import { categories, holidaysBetween, occurrencesBetween, places, settings } from "../services/calendar";
import { agendaDays } from "../utils/agenda.ts";
import { addDays, shortDate, todayKey } from "../utils/dates.ts";
import { shown } from "../utils/filter.ts";
import { dayItems } from "../utils/items.ts";
import { rememberView } from "../utils/view.ts";

const STEP_DAYS = 30;
const MOST_DAYS = 360;

export function UpcomingPage({ go }: PageProps) {
  const compact = Grid.useBreakpoint().md === false;
  const [count, setCount] = useState(STEP_DAYS);
  const [version, setVersion] = useState(0);
  const [hidden, setHidden] = useHiddenCategories();
  const today = todayKey();

  const loaded = useLoad(async () => {
    const [kinds, spots, chosen, events, holidays] = await Promise.all([
      categories(),
      places(),
      settings(),
      occurrencesBetween(today, addDays(today, count)),
      holidaysBetween(today, addDays(today, count - 1)),
    ]);
    return { count, kinds, spots, events, holidays, weekStart: chosen.week_start };
  }, [count, version]);
  const data = loaded.data;
  const editor = useEventDialogs({
    categories: data?.kinds ?? [],
    places: data?.spots ?? [],
    weekStart: data?.weekStart ?? 1,
    onSaved: () => setVersion((value) => value + 1),
  });

  useEffect(() => {
    rememberView("upcoming");
  }, []);

  if (!data && loaded.error) {
    return <LoadError message={loaded.error} onRetry={loaded.reload} />;
  }

  const items = data ? dayItems(data.holidays, shown(data.events, hidden)) : [];
  const colors = new Map((data?.kinds ?? []).map((kind) => [kind.id, kind.color]));
  const days = data ? agendaDays(items, today, data.count) : [];
  const last = addDays(today, (data?.count ?? count) - 1);

  return (
    <div className="upcoming-page">
      <ViewTools
        view="upcoming"
        day={today}
        compact={compact}
        go={go}
        categories={data?.kinds}
        hidden={hidden}
        onHidden={setHidden}
        onAdd={data ? () => editor.add(today) : undefined}
      />
      {!data ? (
        <div className="sheet loading">
          <Skeleton active paragraph={{ rows: 10 }} />
        </div>
      ) : (
        <div className="agenda">
          <p className="agenda-range">
            Từ hôm nay, {shortDate(today)}, đến hết ngày {shortDate(last)}.
          </p>
          {days.length === 0 && <p className="day-empty">Chưa có sự kiện nào trong những ngày này.</p>}
          {days.map((entry) => (
            <section key={entry.day} className={entry.day === today ? "agenda-day is-today" : "agenda-day"}>
              <DayDetails day={entry.day} items={items} colors={colors} onOpen={editor.open} />
            </section>
          ))}
          {data.count < MOST_DAYS && (
            <Button className="agenda-more" loading={loaded.loading} onClick={() => setCount(data.count + STEP_DAYS)}>
              Xem thêm {STEP_DAYS} ngày
            </Button>
          )}
        </div>
      )}
      {data && editor.dialogs}
    </div>
  );
}
