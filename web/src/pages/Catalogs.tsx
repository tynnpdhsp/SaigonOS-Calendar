// SPDX-License-Identifier: Apache-2.0
import { DeleteOutlined, EditOutlined, PlusOutlined, SearchOutlined } from "@ant-design/icons";
import { App, Button, Col, Empty, Grid, Input, Popconfirm, Row, Table, Tooltip } from "antd";
import type { ColumnsType } from "antd/es/table";
import { type ReactNode, useState } from "react";
import type { PageProps } from "../app/routes";
import { CategoryForm } from "../components/CategoryForm";
import { LoadError } from "../components/LoadError";
import { PageHead } from "../components/PageHead";
import { Panel } from "../components/Panel";
import { PlaceForm } from "../components/PlaceForm";
import { useLoad } from "../hooks/useLoad";
import type { Category, Place } from "../model/types";
import { type CategoryUsage, categoryUsage, places, removeCategory, removePlace } from "../services/calendar";
import { matches } from "../utils/text.ts";

function used(category: CategoryUsage): number {
  return category.events[0]?.count ?? 0;
}

function empty(text: string) {
  return { emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={text} /> };
}

function actions(narrow: boolean, onEdit: () => void, remove: ReactNode) {
  return (
    <span className="row-actions">
      <Button type="link" icon={<EditOutlined />} onClick={onEdit} aria-label="Sửa" title={narrow ? "Sửa" : undefined}>
        {!narrow && "Sửa"}
      </Button>
      {remove}
    </span>
  );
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
      <Popconfirm
        title={`Xóa danh mục ${row.name}?`}
        okText="Xóa"
        cancelText="Không xóa"
        okButtonProps={{ danger: true }}
        onConfirm={() => drop(() => removeCategory(row.id), "Đã xóa danh mục.")}
      >
        <Button type="link" danger icon={<DeleteOutlined />} aria-label="Xóa" title={narrow ? "Xóa" : undefined}>
          {!narrow && "Xóa"}
        </Button>
      </Popconfirm>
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
    { title: narrow ? "Sự kiện" : "Số sự kiện", key: "count", width: narrow ? 100 : 120, align: "right", render: (_, row) => used(row) },
    {
      title: "Thao tác",
      key: "actions",
      width: narrow ? 96 : 180,
      align: "right",
      render: (_, row) => actions(narrow, () => setCategory(row), categoryRemove(row)),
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
      render: (_, row) =>
        actions(
          narrow,
          () => setPlace(row),
          <Popconfirm
            title={`Xóa địa điểm ${row.name}?`}
            description="Các sự kiện đã ghi địa điểm này vẫn giữ nguyên."
            okText="Xóa"
            cancelText="Không xóa"
            okButtonProps={{ danger: true }}
            onConfirm={() => drop(() => removePlace(row.id), "Đã xóa địa điểm.")}
          >
            <Button type="link" danger icon={<DeleteOutlined />} aria-label="Xóa" title={narrow ? "Xóa" : undefined}>
              {!narrow && "Xóa"}
            </Button>
          </Popconfirm>,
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
              locale={empty("Chưa có danh mục nào")}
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
              locale={empty(query ? "Không có địa điểm nào khớp với từ cần tìm" : "Chưa có địa điểm thường dùng")}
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
