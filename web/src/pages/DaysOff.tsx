// SPDX-License-Identifier: Apache-2.0
import { LeftOutlined, PlusOutlined, RightOutlined } from "@ant-design/icons";
import { App, Button, Col, DatePicker, Grid, Row, Table, Tag } from "antd";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import { useState } from "react";
import { BASE, type PageProps } from "../app/routes";
import { type DayOffDraft, DayOffForm } from "../components/DayOffForm";
import { KeepCodes } from "../components/KeepCodes";
import { LoadError } from "../components/LoadError";
import { PageHead } from "../components/PageHead";
import { Panel } from "../components/Panel";
import { ConfirmRemove, noRows, RowActions } from "../components/RowActions";
import { useLoad } from "../hooks/useLoad";
import type { DayOff } from "../model/types";
import { daysOff, holidaysBetween, removeDayOff } from "../services/calendar";
import { longDate, parseDay, shortDate, todayKey } from "../utils/dates.ts";
import { type OffPeriod, offPeriods, periodText } from "../utils/daysOff.ts";
import { NBSP } from "../utils/text.ts";

const FIRST_YEAR = 1900;
const LAST_YEAR = 2100;

function yearFromUrl(): number {
  const year = Number(new URLSearchParams(location.search).get("year"));
  return Number.isInteger(year) && year >= FIRST_YEAR && year <= LAST_YEAR ? year : parseDay(todayKey()).year;
}

export function DaysOff({ go }: PageProps) {
  const { message } = App.useApp();
  const narrow = Grid.useBreakpoint().md === false;
  const [year, setYear] = useState(yearFromUrl);
  const [version, setVersion] = useState(0);
  const [draft, setDraft] = useState<DayOffDraft>();
  const [basis, setBasis] = useState("");
  const loaded = useLoad(async () => {
    const [rows, holidays] = await Promise.all([daysOff(), holidaysBetween(`${year - 1}-12-01`, `${year + 1}-01-31`)]);
    return { year, rows, periods: offPeriods(holidays, year) };
  }, [year, version]);

  function show(next: number) {
    if (next < FIRST_YEAR || next > LAST_YEAR) {
      return;
    }
    history.replaceState(null, "", `?year=${next}`);
    setYear(next);
  }

  function saved(day: string, used: string) {
    setDraft(undefined);
    setBasis(used);
    show(parseDay(day).year);
    setVersion((value) => value + 1);
  }

  async function drop(row: DayOff) {
    try {
      await removeDayOff(row.day);
      message.success(`Đã xóa ngày ${shortDate(row.day)} khỏi lịch nghỉ.`);
      setVersion((value) => value + 1);
    } catch (error) {
      message.error((error as Error).message);
    }
  }

  if (loaded.error && !loaded.data) {
    return <LoadError message={loaded.error} onRetry={loaded.reload} />;
  }
  const data = loaded.data;
  const current = data?.year === year ? data : undefined;
  const rows = (data?.rows ?? []).filter((row) => row.day.startsWith(`${year}-`));
  const monthOf = (period: OffPeriod) => `?month=${period.from.slice(0, 7)}`;

  const kind = (row: DayOff) => (row.off ? <Tag color="red">Nghỉ</Tag> : <Tag color="gold">Làm bù</Tag>);
  const content = (row: DayOff) => (
    <>
      <strong>
        <KeepCodes text={row.label} />
      </strong>
      <span className="muted">
        <KeepCodes text={row.basis} />
      </span>
    </>
  );
  const actions: ColumnsType<DayOff>[number] = {
    title: "Thao tác",
    key: "actions",
    width: narrow ? 96 : 160,
    align: "right",
    render: (_, row) => (
      <RowActions narrow={narrow} onEdit={() => setDraft({ off: row.off, row })}>
        <ConfirmRemove narrow={narrow} title={`Xóa ngày ${shortDate(row.day)} khỏi lịch nghỉ?`} onConfirm={() => void drop(row)} />
      </RowActions>
    ),
  };
  const dayColumns: ColumnsType<DayOff> = narrow
    ? [
        {
          title: "Ngày, tên và căn cứ",
          key: "day",
          render: (_, row) => (
            <div className="stack-cell">
              <span className="day-off-when">
                {longDate(row.day)}
                {kind(row)}
              </span>
              {content(row)}
            </div>
          ),
        },
        actions,
      ]
    : [
        {
          title: "Ngày",
          key: "day",
          width: 200,
          render: (_, row) => (
            <div className="day-off-date">
              <span>{longDate(row.day)}</span>
              {kind(row)}
            </div>
          ),
        },
        { title: "Tên và căn cứ", key: "label", render: (_, row) => <div className="stack-cell">{content(row)}</div> },
        actions,
      ];

  const count = (period: OffPeriod) => `${period.days}${NBSP}ngày`;
  const periodName = (period: OffPeriod) => (
    <a
      href={`${BASE}${monthOf(period)}`}
      title="Xem trên lịch tháng"
      onClick={(event) => {
        event.preventDefault();
        go(monthOf(period));
      }}
    >
      {period.name}
    </a>
  );
  const periodColumns: ColumnsType<OffPeriod> = narrow
    ? [
        {
          title: "Dịp nghỉ",
          key: "name",
          render: (_, period) => (
            <div className="stack-cell">
              <span className="period-head">
                {periodName(period)}
                <span>{count(period)}</span>
              </span>
              <span className="muted">{periodText(period)}</span>
            </div>
          ),
        },
      ]
    : [
        {
          title: "Dịp nghỉ",
          key: "name",
          render: (_, period) => (
            <div className="stack-cell">
              {periodName(period)}
              <span className="muted">{periodText(period)}</span>
            </div>
          ),
        },
        { title: "Số ngày", key: "days", width: 90, align: "right", render: (_, period) => count(period) },
      ];

  return (
    <>
      <PageHead title="Lịch nghỉ lễ, tết" />
      <div className="page-tools">
        <Button icon={<LeftOutlined />} onClick={() => show(year - 1)} aria-label="Năm trước" />
        <DatePicker
          picker="year"
          value={dayjs(`${year}-01-01`)}
          format="[Năm] YYYY"
          allowClear={false}
          inputReadOnly
          disabledDate={(value) => value.year() < FIRST_YEAR || value.year() > LAST_YEAR}
          onChange={(value) => value && show(value.year())}
          className="year-picker"
        />
        <Button icon={<RightOutlined />} onClick={() => show(year + 1)} aria-label="Năm sau" />
        <span className="spacer" />
        <Button onClick={() => setDraft({ off: false })} disabled={!data}>
          Thêm ngày làm bù
        </Button>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setDraft({ off: true })} disabled={!data}>
          Thêm ngày nghỉ
        </Button>
      </div>
      <Row gutter={[16, 16]} align="top">
        <Col xs={24} xl={15}>
          <Panel title={`Ngày nghỉ và ngày làm bù năm${NBSP}${year}`} flush>
            <Table
              rowKey="day"
              loading={loaded.loading && !data}
              dataSource={rows}
              columns={dayColumns}
              pagination={false}
              locale={noRows(`Chưa nhập ngày nghỉ nào của năm${NBSP}${year}`)}
            />
          </Panel>
        </Col>
        <Col xs={24} xl={9}>
          <Panel title={`Các dịp nghỉ lễ, tết năm${NBSP}${year}`} flush>
            <Table
              rowKey="from"
              loading={!current}
              dataSource={current?.periods ?? []}
              columns={periodColumns}
              pagination={false}
              locale={noRows("Không có dịp nghỉ nào")}
            />
          </Panel>
        </Col>
      </Row>
      {draft && data && (
        <DayOffForm draft={draft} year={year} rows={data.rows} basis={basis} onClose={() => setDraft(undefined)} onSaved={saved} />
      )}
    </>
  );
}
