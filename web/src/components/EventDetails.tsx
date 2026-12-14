// SPDX-License-Identifier: Apache-2.0
import {
  BellOutlined,
  ClockCircleOutlined,
  DeleteOutlined,
  DownloadOutlined,
  EditOutlined,
  EnvironmentOutlined,
  FileTextOutlined,
  PaperClipOutlined,
  RetweetOutlined,
} from "@ant-design/icons";
import { App, Button, Modal, Popconfirm, Tooltip } from "antd";
import { type ReactNode, useEffect, useState } from "react";
import type { Attachment, CalendarEvent, Category } from "../model/types";
import { attachmentsOf, removeEvent } from "../services/calendar";
import { downloadFile, showPdf } from "../services/files";
import { seriesText, whenText } from "../utils/details.ts";
import { sizeText, viewKind } from "../utils/files.ts";
import { reminderLines } from "../utils/repeat.ts";
import { FileIcon } from "./FileIcon";
import { FileViewer } from "./FileViewer";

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
  const [files, setFiles] = useState<Attachment[]>();
  const [fetching, setFetching] = useState<string>();
  const [viewing, setViewing] = useState<Attachment>();
  const category = categories.find((item) => item.id === event.category_id);

  useEffect(() => {
    attachmentsOf(event.id).then(setFiles, (error: Error) => message.error(error.message));
  }, [event.id]);

  async function download(file: Attachment) {
    setFetching(file.file_id);
    try {
      await downloadFile(file.file_id);
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setFetching(undefined);
    }
  }

  function show(file: Attachment) {
    const kind = viewKind(file.type);
    if (kind === "image" || kind === "text") {
      setViewing(file);
      return;
    }
    if (kind !== "pdf") {
      void download(file);
      return;
    }
    const tab = window.open("", "_blank");
    if (!tab) {
      message.warning("Trình duyệt đã chặn mở tab mới. Hãy cho phép trang này mở cửa sổ bật lên hoặc bấm Tải về.");
      return;
    }
    tab.document.title = file.name;
    tab.document.body.textContent = "Đang mở file…";
    setFetching(file.file_id);
    showPdf(file.file_id, tab)
      .catch((error: Error) => {
        tab.close();
        message.error(error.message);
      })
      .finally(() => setFetching(undefined));
  }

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
    <>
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
          {files && files.length > 0 && (
            <div className="detail-files">
              <span className="detail-icon" aria-hidden="true">
                <PaperClipOutlined />
              </span>
              <span className="detail-label">File đính kèm:</span>
              <ul className="file-links">
                {files.map((file) => (
                  <li key={file.file_id}>
                    <Button
                      type="link"
                      className="file-link"
                      icon={<FileIcon type={file.type} />}
                      loading={fetching === file.file_id}
                      onClick={() => show(file)}
                    >
                      {file.name}
                    </Button>
                    <span className="file-size">{sizeText(file.size)}</span>
                    <Tooltip title="Tải về">
                      <Button
                        type="text"
                        size="small"
                        className="file-download"
                        icon={<DownloadOutlined />}
                        aria-label={`Tải về ${file.name}`}
                        onClick={() => void download(file)}
                      />
                    </Tooltip>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </Modal>
      {viewing && <FileViewer file={viewing} onDownload={() => void download(viewing)} onClose={() => setViewing(undefined)} />}
    </>
  );
}
