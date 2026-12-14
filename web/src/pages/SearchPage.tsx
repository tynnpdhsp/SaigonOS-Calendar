// SPDX-License-Identifier: Apache-2.0
import { RetweetOutlined } from "@ant-design/icons";
import { Grid, Input, Table } from "antd";
import type { ColumnsType } from "antd/es/table";
import { useState } from "react";
import type { PageProps } from "../app/routes";
import { CategoryFilter } from "../components/CategoryFilter";
import { LoadError } from "../components/LoadError";
import { PageHead } from "../components/PageHead";
import { Panel } from "../components/Panel";
import { noRows } from "../components/RowActions";
import { useEventDialogs } from "../hooks/useEventDialogs";
import { useHiddenCategories } from "../hooks/useHiddenCategories";
import { useLoad } from "../hooks/useLoad";
import type { CalendarEvent } from "../model/types";
import { categories, places, searchEvents, settings } from "../services/calendar";
import { foundTime } from "../utils/details.ts";
import { shown } from "../utils/filter.ts";
import { splitFound } from "../utils/found.ts";

const MOST = 50;

function wordsFromUrl(): string {
  return (new URLSearchParams(location.search).get("q") ?? "").trim().slice(0, 200);
}

export function SearchPage({ go }: PageProps) {
  const narrow = Grid.useBreakpoint().md === false;
  const [words] = useState(wordsFromUrl);
  const [version, setVersion] = useState(0);
  const [hidden, setHidden] = useHiddenCategories();
  const loaded = useLoad(async () => {
    const [kinds, spots, chosen, found] = await Promise.all([
      categories(),
      places(),
      settings(),
      words ? searchEvents(words) : Promise.resolve([]),
    ]);
    return { kinds, spots, weekStart: chosen.week_start, found };
  }, [version]);
  const editor = useEventDialogs({
    categories: loaded.data?.kinds ?? [],
    places: loaded.data?.spots ?? [],
    weekStart: loaded.data?.weekStart ?? 1,
    wholeSeries: true,
    onSaved: () => setVersion((value) => value + 1),
  });

  if (loaded.error && !loaded.data) {
    return <LoadError message={loaded.error} onRetry={loaded.reload} />;
  }
  const data = loaded.data;
  const kinds = new Map((data?.kinds ?? []).map((kind) => [kind.id, kind]));
  const found = data?.found ?? [];
  const rows = shown(found, hidden);
  const left = found.length - rows.length;
  const { upcoming, past } = splitFound(rows);

  function category(event: CalendarEvent) {
    const kind = kinds.get(event.category_id);
    return (
      <span className="category-cell">
        <span className="swatch" style={{ background: kind?.color ?? "#475569" }} />
        {kind?.name}
      </span>
    );
  }

  function time(event: CalendarEvent) {
    return foundTime(event).map((line, index) => (
      <span key={line} className={index > 0 ? "muted" : undefined}>
        {index === 0 && event.repeat && <RetweetOutlined className="found-repeat" aria-label="Lặp lại" />}
        {line}
      </span>
    ));
  }

  function title(event: CalendarEvent) {
    return (
      <button type="button" className="found-title" onClick={() => editor.open(event)}>
        {event.title}
      </button>
    );
  }

  const columns: ColumnsType<CalendarEvent> = narrow
    ? [
        {
          title: "Sự kiện",
          key: "event",
          render: (_, event) => (
            <span className="stack-cell found-stack">
              {title(event)}
              {time(event)}
              {event.place && <span className="muted">{event.place}</span>}
              {category(event)}
            </span>
          ),
        },
      ]
    : [
        {
          title: "Sự kiện",
          key: "title",
          width: "38%",
          render: (_, event) => (
            <span className="stack-cell">
              {title(event)}
              {event.place && <span className="muted">{event.place}</span>}
            </span>
          ),
        },
        { title: "Thời gian", key: "time", render: (_, event) => <span className="stack-cell">{time(event)}</span> },
        { title: "Danh mục", key: "category", width: 200, render: (_, event) => category(event) },
      ];

  const told = [
    `Tìm thấy ${rows.length} sự kiện cho “${words}”`,
    found.length === MOST ? `, chỉ hiện ${MOST} sự kiện khớp nhất` : "",
    left > 0 ? `. ${left} sự kiện khác thuộc danh mục đang ẩn.` : ".",
  ].join("");

  const table = (items: CalendarEvent[], empty: string) => (
    <Table
      rowKey={(event) => `${event.id}`}
      loading={loaded.loading}
      dataSource={items}
      columns={columns}
      pagination={false}
      showHeader={!narrow}
      onRow={(event) => ({ onClick: () => editor.open(event), className: "clickable" })}
      locale={noRows(empty)}
    />
  );

  return (
    <>
      <PageHead title="Tìm sự kiện" />
      <div className="page-tools search-tools">
        <div className="search-box">
          <Input.Search
            defaultValue={words}
            placeholder="Nhập tên, địa điểm hoặc ghi chú"
            allowClear
            autoFocus={!words}
            enterButton="Tìm"
            maxLength={200}
            onSearch={(value) => go(value.trim() ? `search?q=${encodeURIComponent(value.trim())}` : "search")}
          />
        </div>
        {data && <CategoryFilter categories={data.kinds} hidden={hidden} compact={narrow} onChange={setHidden} />}
      </div>
      {!words ? (
        <Panel title="Kết quả" flush>
          {table([], "Nhập chữ cần tìm. Gõ không dấu vẫn tìm được.")}
        </Panel>
      ) : (
        <div className="found-panels">
          {data && <p className="found-count">{told}</p>}
          {(upcoming.length > 0 || past.length === 0) && (
            <Panel title="Sắp tới" flush>
              {table(upcoming, "Không tìm thấy sự kiện nào")}
            </Panel>
          )}
          {past.length > 0 && (
            <Panel title="Đã qua" flush>
              {table(past, "Không có sự kiện nào")}
            </Panel>
          )}
        </div>
      )}
      {data && editor.dialogs}
    </>
  );
}
