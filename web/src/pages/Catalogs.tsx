// SPDX-License-Identifier: Apache-2.0
import { DeleteOutlined, PlusOutlined, SearchOutlined } from "@ant-design/icons";
import { App, Button, Col, Grid, Input, Row, Table, Tooltip } from "antd";
import type { ColumnsType } from "antd/es/table";
import { useState } from "react";
import type { PageProps } from "../app/routes";
import { CategoryForm } from "../components/CategoryForm";
import { LoadError } from "../components/LoadError";
import { PageHead } from "../components/PageHead";
import { Panel } from "../components/Panel";
import { PlaceForm } from "../components/PlaceForm";
import { ConfirmRemove, noRows, RowActions } from "../components/RowActions";
import { useLoad } from "../hooks/useLoad";
import type { Category, Place } from "../model/types";
import { type CategoryUsage, categoryUsage, places, removeCategory, removePlace } from "../services/calendar";
import { reminderText } from "../utils/repeat.ts";
import { matches } from "../utils/text.ts";

function used(category: CategoryUsage): number {
  return category.events[0]?.count ?? 0;
}

function remindersOf(values: number[], allDay: boolean): string {
  return values.length > 0 ? values.map((value) => reminderText(value, allDay)).join(", ") : "Không nhắc";
}

export function Catalogs(_: PageProps) {
  const { message } = App.useApp();
  const narrow = Grid.useBreakpoint().md === false;
  const [version, setVersion] = useState(0);
  const [category, setCategory] = useState<Category | null>();
  const [place, setPlace] = useState<Place | null>();
  const [query, setQuery] = useState("");
  const loaded = useLoad(async () => {
    const [kinds, spots] = await Promise.all([categoryUsage(), places()]);
    return { kinds, spots };
  }, [version]);
  const reload = () => setVersion((value) => value + 1);

  async function drop(run: () => Promise<void>, done: string) {
    try {
      await run();
      message.success(done);
      reload();
    } catch (error) {
      message.error((error as Error).message);
    }
  }

  if (loaded.error && !loaded.data) {
    return <LoadError message={loaded.error} onRetry={loaded.reload} />;
  }
  const kinds = loaded.data?.kinds ?? [];
  const spots = (loaded.data?.spots ?? []).filter((spot) => matches(query, spot.name, spot.address));

  function categoryRemove(row: CategoryUsage) {
    const count = used(row);
    const reason =
      count > 0 ? `Danh mục còn ${count} sự kiện nên chưa xóa được.` : kinds.length === 1 ? "Cần giữ lại ít nhất một danh mục." : "";
    if (reason) {
      return (
        <Tooltip title={reason}>
          <Button type="link" icon={<DeleteOutlined />} disabled aria-label="Xóa">
            {!narrow && "Xóa"}
          </Button>
        </Tooltip>
      );
    }
    return (
      <ConfirmRemove
        narrow={narrow}
        title={`Xóa danh mục ${row.name}?`}
        onConfirm={() => drop(() => removeCategory(row.id), "Đã xóa danh mục.")}
      />
    );
  }

  const categoryColumns: ColumnsType<CategoryUsage> = [
    {
      title: "Danh mục",
      key: "name",
      render: (_, row) => (
        <span className="category-cell">
          <span className="swatch" style={{ background: row.color }} />
          <strong>{row.name}</strong>
        </span>
      ),
    },
    ...(narrow
      ? []
      : [
          {
            title: "Nhắc lịch",
            key: "reminders",
            render: (_: unknown, row: CategoryUsage) => (
              <div className="stack-cell">
                <span>
                  <span className="muted">Có giờ:</span> {remindersOf(row.reminders, false)}
                </span>
                <span>
                  <span className="muted">Cả ngày:</span> {remindersOf(row.all_day_reminders, true)}
                </span>
              </div>
            ),
          },
        ]),
    { title: narrow ? "Sự kiện" : "Số sự kiện", key: "count", width: narrow ? 100 : 120, align: "right", render: (_, row) => used(row) },
    {
      title: "Thao tác",
      key: "actions",
      width: narrow ? 96 : 180,
      align: "right",
      render: (_, row) => (
        <RowActions narrow={narrow} onEdit={() => setCategory(row)}>
          {categoryRemove(row)}
        </RowActions>
      ),
    },
  ];

  const placeColumns: ColumnsType<Place> = [
    {
      title: "Địa điểm",
      key: "name",
      render: (_, row) => (
        <div className="place-cell">
          <strong>{row.name}</strong>
          {row.address && <span className="muted">{row.address}</span>}
        </div>
      ),
    },
    {
      title: "Thao tác",
      key: "actions",
      width: narrow ? 96 : 180,
      align: "right",
      render: (_, row) => (
        <RowActions narrow={narrow} onEdit={() => setPlace(row)}>
          <ConfirmRemove
            narrow={narrow}
            title={`Xóa địa điểm ${row.name}?`}
            description="Các sự kiện đã ghi địa điểm này vẫn giữ nguyên."
            onConfirm={() => drop(() => removePlace(row.id), "Đã xóa địa điểm.")}
          />
        </RowActions>
      ),
    },
  ];

  return (
    <>
      <PageHead title="Danh mục" />
      <Row gutter={[16, 16]} align="top">
        <Col xs={24} xl={10}>
          <Panel
            title="Danh mục sự kiện"
            extra={
              <Button type="primary" icon={<PlusOutlined />} onClick={() => setCategory(null)}>
                Thêm danh mục
              </Button>
            }
            flush
          >
            <Table
              rowKey="id"
              loading={loaded.loading && !loaded.data}
              dataSource={kinds}
              columns={categoryColumns}
              pagination={false}
              locale={noRows("Chưa có danh mục nào")}
            />
          </Panel>
        </Col>
        <Col xs={24} xl={14}>
          <Panel
            title="Địa điểm thường dùng"
            extra={
              <span className="panel-tools">
                <Input
                  allowClear
                  prefix={<SearchOutlined />}
                  placeholder="Tìm địa điểm"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  className="panel-search"
                />
                <Button type="primary" icon={<PlusOutlined />} onClick={() => setPlace(null)} aria-label="Thêm địa điểm">
                  {!narrow && "Thêm địa điểm"}
                </Button>
              </span>
            }
            flush
          >
            <Table
              rowKey="id"
              loading={loaded.loading && !loaded.data}
              dataSource={spots}
              columns={placeColumns}
              pagination={{
                defaultPageSize: 10,
                hideOnSinglePage: true,
                showSizeChanger: false,
                showTotal: (total, [from, to]) => `${from}–${to} trên ${total} địa điểm`,
              }}
              locale={noRows(query ? "Không có địa điểm nào khớp với từ cần tìm" : "Chưa có địa điểm thường dùng")}
            />
          </Panel>
        </Col>
      </Row>
      {category !== undefined && (
        <CategoryForm
          category={category ?? undefined}
          onClose={() => setCategory(undefined)}
          onSaved={() => {
            setCategory(undefined);
            reload();
          }}
        />
      )}
      {place !== undefined && (
        <PlaceForm
          place={place ?? undefined}
          onClose={() => setPlace(undefined)}
          onSaved={() => {
            setPlace(undefined);
            reload();
          }}
        />
      )}
    </>
  );
}
