// SPDX-License-Identifier: Apache-2.0
import {
  BellOutlined,
  ClockCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  EnvironmentOutlined,
  FileTextOutlined,
  RetweetOutlined,
} from "@ant-design/icons";
import { App, Button, Modal, Popconfirm } from "antd";
import { type ReactNode, useState } from "react";
import type { CalendarEvent, Category } from "../model/types";
import { removeEvent } from "../services/calendar";
import { seriesText, whenText } from "../utils/details.ts";
import { reminderLines } from "../utils/repeat.ts";

interface Props {
  event: CalendarEvent;
  categories: Category[];
  onClose: () => void;
  onEdit: () => void;
  onRemoveSeries: () => void;
  onRemoved: () => void;
}

function Line({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="detail-line">
      <span className="detail-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="detail-label">{label}:</span>
      <div className="detail-text">{children}</div>
    </div>
  );
}

export function EventDetails({ event, categories, onClose, onEdit, onRemoveSeries, onRemoved }: Props) {
  const { message } = App.useApp();
  const [busy, setBusy] = useState(false);
  const category = categories.find((item) => item.id === event.category_id);

  async function remove() {
    setBusy(true);
    try {
      await removeEvent(event.id);
      message.success("Đã xóa sự kiện.");
      onRemoved();
    } catch (error) {
      message.error((error as Error).message);
      setBusy(false);
    }
  }

  const removal = event.repeat ? (
    <Button danger icon={<DeleteOutlined />} onClick={onRemoveSeries}>
      Xóa
    </Button>
  ) : (
    <Popconfirm
      title="Xóa sự kiện này?"
      description="Sự kiện đã xóa không khôi phục được."
      okText="Xóa"
      cancelText="Không xóa"
      okButtonProps={{ danger: true }}
      onConfirm={() => void remove()}
    >
      <Button danger icon={<DeleteOutlined />} loading={busy}>
        Xóa
      </Button>
    </Popconfirm>
  );

  const footer = (
    <div className="modal-actions">
      {removal}
      <span className="spacer" />
      <Button onClick={onClose}>Đóng</Button>
      <Button type="primary" icon={<EditOutlined />} onClick={onEdit}>
        Sửa
      </Button>
    </div>
  );

  return (
    <Modal open title={event.title} width={520} footer={footer} onCancel={onClose} destroyOnHidden>
      <div className="event-details">
        <Line icon={<span className="swatch" style={{ background: category?.color ?? "#475569" }} />} label="Danh mục">
          {category?.name ?? "Không rõ danh mục"}
        </Line>
        <Line icon={<ClockCircleOutlined />} label="Thời gian">
          {whenText(event)}
        </Line>
        {event.repeat && (
          <Line icon={<RetweetOutlined />} label="Lặp lại">
            {seriesText(event)}
          </Line>
        )}
        {event.series_id !== null && (
          <Line icon={<RetweetOutlined />} label="Lặp lại">
            Một lần của chuỗi lặp lại, đã sửa riêng
          </Line>
        )}
        <Line icon={<BellOutlined />} label="Nhắc lịch">
          {reminderLines(event.reminders, event.all_day).map((line) => (
            <span key={line} className="detail-row">
              {line}
            </span>
          ))}
        </Line>
        {event.place && (
          <Line icon={<EnvironmentOutlined />} label="Địa điểm">
            {event.place}
          </Line>
        )}
        {event.note && (
          <Line icon={<FileTextOutlined />} label="Ghi chú">
            <span className="detail-note">{event.note}</span>
          </Line>
        )}
      </div>
    </Modal>
  );
}
