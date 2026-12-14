// SPDX-License-Identifier: Apache-2.0
import { Alert, Button, Modal, Progress, Select } from "antd";
import { useState } from "react";
import { type CalendarFile, dayRange, findCategory, importRows } from "../ical/read.ts";
import type { Category } from "../model/types";
import { explain } from "../services/errors";
import { importCalendar, type ImportResult } from "../services/ics";
import { shortDate } from "../utils/dates.ts";
import { NBSP } from "../utils/text.ts";
import { groupReasons, type ReasonGroup, titleList } from "../utils/reasons.ts";

interface Props {
  name: string;
  calendar: CalendarFile;
  categories: Category[];
  onClose: () => void;
  onShow: () => void;
}

function ReasonList({ title, groups }: { title: string; groups: ReasonGroup[] }) {
  return (
    <section className="reason-list">
      <h3>{title}</h3>
      <ul>
        {groups.map((group) => (
          <li key={group.reason}>
            <strong>{group.reason}:</strong> {titleList(group.titles)}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ImportDialog({ name, calendar, categories, onClose, onShow }: Props) {
  const [fallback, setFallback] = useState(categories[0]?.id);
  const [done, setDone] = useState<number>();
  const [result, setResult] = useState<ImportResult>();
  const events = calendar.events;
  const range = dayRange(events);
  const matched = events.filter((event) => findCategory(event.categories, categories) !== undefined).length;
  const running = done !== undefined && result === undefined;
  const titles = new Map(events.map((event) => [event.uid, event.title]));

  async function run() {
    if (fallback === undefined) {
      return;
    }
    setDone(0);
    setResult(await importCalendar(importRows(events, categories, fallback), setDone));
  }

  function preview() {
    const remarks = groupReasons(events.flatMap((event) => event.remarks.map((reason) => ({ title: event.title, reason }))));
    return (
      <>
        <p className="import-file">{name}</p>
        <p className="dialog-text">
          {range
            ? `Có ${events.length} sự kiện nhập được, từ ngày${NBSP}${shortDate(range.first)} đến ngày${NBSP}${shortDate(range.last)}.`
            : "File không có sự kiện nào nhập được."}
        </p>
        {events.length > 0 && (
          <>
            <div className="import-category">
              <span>Danh mục</span>
              <Select
                value={fallback}
                onChange={setFallback}
                options={categories.map((category) => ({
                  value: category.id,
                  label: (
                    <span className="category-option">
                      <span className="swatch" style={{ background: category.color }} />
                      {category.name}
                    </span>
                  ),
                }))}
                aria-label="Danh mục cho sự kiện nhập"
              />
            </div>
            <p className="dialog-note">
              {matched > 0
                ? `${matched} sự kiện có danh mục cùng tên với một danh mục của bạn nên vào đúng danh mục đó. Các sự kiện còn lại vào danh mục đã chọn.`
                : "Các sự kiện được thêm vào danh mục đã chọn."}
            </p>
          </>
        )}
        {calendar.problems.length > 0 && <ReasonList title={`Không nhập được ${calendar.problems.length} sự kiện`} groups={groupReasons(calendar.problems)} />}
        {remarks.length > 0 && <ReasonList title="Cần lưu ý" groups={remarks} />}
      </>
    );
  }

  function outcome(finished: ImportResult) {
    const failures = groupReasons(
      finished.failed.map((item) => ({ title: titles.get(item.uid ?? "") ?? "Không có tiêu đề", reason: explain(400, { message: item.error }).replace(/\.$/, "") })),
    );
    return (
      <>
        <p className="dialog-text">{finished.added > 0 ? `Đã thêm ${finished.added} sự kiện vào lịch.` : "Không có sự kiện mới để thêm vào lịch."}</p>
        {finished.existing > 0 && <p className="dialog-text">{finished.existing} sự kiện đã có trong lịch nên không thêm lại.</p>}
        {finished.error && (
          <Alert
            type="error"
            showIcon
            title={`Việc nhập dừng giữa chừng: ${finished.error}`}
            description="Hãy nhập lại file này. Các sự kiện đã thêm sẽ không bị thêm lần nữa."
          />
        )}
        {failures.length > 0 && <ReasonList title={`Không lưu được ${finished.failed.length} sự kiện`} groups={failures} />}
      </>
    );
  }

  const footer = result
    ? [
        <Button key="close" onClick={onClose}>
          Đóng
        </Button>,
        <Button key="show" type="primary" onClick={onShow}>
          Xem lịch
        </Button>,
      ]
    : [
        <Button key="close" onClick={onClose} disabled={running}>
          Hủy
        </Button>,
        <Button key="run" type="primary" loading={running} disabled={events.length === 0} onClick={() => void run()}>
          {running ? "Đang nhập" : `Nhập ${events.length} sự kiện`}
        </Button>,
      ];

  return (
    <Modal
      open
      title="Nhập lịch"
      width={600}
      footer={footer}
      closable={!running}
      keyboard={!running}
      mask={{ closable: false }}
      onCancel={onClose}
      destroyOnHidden
    >
      <div className="import-body">
        {result ? (
          outcome(result)
        ) : running ? (
          <>
            <p className="dialog-text">
              Đang nhập {done}/{events.length} sự kiện.
            </p>
            <Progress percent={Math.round(((done ?? 0) / events.length) * 100)} />
          </>
        ) : (
          preview()
        )}
      </div>
    </Modal>
  );
}
