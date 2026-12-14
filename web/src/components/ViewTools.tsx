// SPDX-License-Identifier: Apache-2.0
import { LeftOutlined, PlusOutlined, RightOutlined } from "@ant-design/icons";
import { Button, Radio } from "antd";
import type { ReactNode } from "react";
import type { Category } from "../model/types";
import { parseDay } from "../utils/dates.ts";
import { CategoryFilter } from "./CategoryFilter";

export type CalendarView = "month" | "week" | "day" | "upcoming";

const VIEWS: { value: CalendarView; label: string }[] = [
  { value: "month", label: "Tháng" },
  { value: "week", label: "Tuần" },
  { value: "day", label: "Ngày" },
  { value: "upcoming", label: "Sắp tới" },
];

export function viewPath(view: CalendarView, day: string): string {
  const { year, month } = parseDay(day);
  const paths: Record<CalendarView, string> = {
    month: `?month=${year}-${String(month).padStart(2, "0")}`,
    week: `week?date=${day}`,
    day: `day?date=${day}`,
    upcoming: "upcoming",
  };
  return paths[view];
}

interface Props {
  view: CalendarView;
  day: string;
  compact: boolean;
  go: (path: string) => void;
  steps?: { back: string; forward: string; onBack: () => void; onToday: () => void; onForward: () => void };
  picker?: ReactNode;
  categories: Category[] | undefined;
  hidden: number[];
  onHidden: (hidden: number[]) => void;
  extra?: ReactNode;
  onAdd?: () => void;
}

export function ViewTools({ view, day, compact, go, steps, picker, categories, hidden, onHidden, extra, onAdd }: Props) {
  return (
    <div className="month-tools">
      {steps && (
        <>
          <Button icon={<LeftOutlined />} onClick={steps.onBack} aria-label={steps.back} />
          <Button onClick={steps.onToday}>Hôm nay</Button>
          <Button icon={<RightOutlined />} onClick={steps.onForward} aria-label={steps.forward} />
        </>
      )}
      {picker}
      <Radio.Group
        optionType="button"
        options={VIEWS}
        value={view}
        onChange={(change) => go(viewPath(change.target.value as CalendarView, day))}
        className="view-switch"
      />
      {categories && <CategoryFilter categories={categories} hidden={hidden} compact={compact} onChange={onHidden} />}
      <span className="spacer" />
      {extra}
      <Button type="primary" icon={<PlusOutlined />} onClick={onAdd} disabled={!onAdd} aria-label="Thêm sự kiện">
        {!compact && "Thêm sự kiện"}
      </Button>
    </div>
  );
}
