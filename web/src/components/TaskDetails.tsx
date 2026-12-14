// SPDX-License-Identifier: Apache-2.0
import { BellOutlined, CheckOutlined, CheckSquareOutlined, DeleteOutlined, EditOutlined, FileTextOutlined, FlagOutlined, RetweetOutlined, UndoOutlined } from "@ant-design/icons";
import { App, Button, Modal, Popconfirm, Tooltip } from "antd";
import { useEffect, useState } from "react";
import type { Category, Task } from "../model/types";
import { lastCompletion, removeTask } from "../services/tasks";
import { seriesText } from "../utils/details.ts";
import { reminderLines } from "../utils/repeat.ts";
import { doneText, dueKind, dueText, isLate, leftText } from "../utils/tasks.ts";
import { DetailLine } from "./DetailLine";

export interface DoneTime {
  id: number;
  at: string;
  due: string | null;
  time: string | null;
}

interface Props {
  task: Task;
  done?: DoneTime;
  categories: Category[];
  onClose: () => void;
  onEdit: () => void;
  onComplete: () => void;
  onReopen: (id: number) => void;
  onRemoved: () => void;
}

export function TaskDetails({ task, done, categories, onClose, onEdit, onComplete, onReopen, onRemoved }: Props) {
  const { message } = App.useApp();
  const [busy, setBusy] = useState(false);
  const [latest, setLatest] = useState<number | null>();
  const category = categories.find((item) => item.id === task.category_id);
  const due = done ? done.due : task.due_date;
  const time = done ? done.time : (task.due_time?.slice(0, 5) ?? null);
  const late = !done && isLate(due, time);
  const left = done ? "" : leftText(due, time);

  useEffect(() => {
    if (done) {
      lastCompletion(task.id).then(
        (id) => setLatest(id ?? null),
        (error: Error) => message.error(error.message),
      );
    }
  }, [done?.id]);

  async function remove() {
    setBusy(true);
    try {
      await removeTask(task.id);
      message.success("Đã xóa việc.");
      onRemoved();
    } catch (error) {
      message.error((error as Error).message);
      setBusy(false);
    }
  }

  const footer = done ? (
    <div className="modal-actions">
      <span className="spacer" />
      <Button onClick={onClose}>Đóng</Button>
      {latest === done.id || latest === undefined ? (
        <Button icon={<UndoOutlined />} loading={latest === undefined} onClick={() => onReopen(done.id)}>
          Bỏ đánh dấu xong
        </Button>
      ) : (
        <Tooltip title="Việc này đã xong thêm lần sau, nên chỉ bỏ đánh dấu được lần gần nhất.">
          <Button icon={<UndoOutlined />} disabled>
            Bỏ đánh dấu xong
          </Button>
        </Tooltip>
      )}
    </div>
  ) : (
    <div className="modal-actions">
      <Popconfirm
        title="Xóa việc này?"
        description={task.repeat ? "Việc lặp lại bị xóa cùng các lần đã xong. Việc đã xóa không khôi phục được." : "Việc đã xóa không khôi phục được."}
        okText="Xóa"
        cancelText="Không xóa"
        okButtonProps={{ danger: true }}
        onConfirm={() => void remove()}
      >
        <Button danger icon={<DeleteOutlined />} loading={busy}>
          Xóa
        </Button>
      </Popconfirm>
      <span className="spacer" />
      <Button onClick={onClose}>Đóng</Button>
      <Button icon={<EditOutlined />} onClick={onEdit}>
        Sửa
      </Button>
      <Button type="primary" icon={<CheckOutlined />} onClick={onComplete}>
        Đánh dấu xong
      </Button>
    </div>
  );

  return (
    <Modal open title={task.title} width={560} footer={footer} onCancel={onClose} destroyOnHidden>
      <div className="event-details">
        <DetailLine icon={<span className="swatch" style={{ background: category?.color ?? "#475569" }} />} label="Danh mục">
          {category?.name ?? "Không rõ danh mục"}
        </DetailLine>
        <DetailLine icon={<FlagOutlined />} label="Hạn">
          <span className="due-line">
            <span>{dueText(due, time)}</span>
            {left && <span className={late ? "due-left late" : "due-left"}>{left}</span>}
          </span>
        </DetailLine>
        {done && (
          <DetailLine icon={<CheckSquareOutlined />} label="Đã xong">
            {doneText(done.at)}
          </DetailLine>
        )}
        {task.repeat && (
          <DetailLine icon={<RetweetOutlined />} label="Lặp lại">
            {seriesText(task)}
          </DetailLine>
        )}
        {!done && due !== null && (
          <DetailLine icon={<BellOutlined />} label="Nhắc việc">
            {reminderLines(task.reminders, dueKind(task) === "date", "hạn").map((line) => (
              <span key={line} className="detail-row">
                {line}
              </span>
            ))}
          </DetailLine>
        )}
        {task.note && (
          <DetailLine icon={<FileTextOutlined />} label="Ghi chú">
            <span className="detail-note">{task.note}</span>
          </DetailLine>
        )}
      </div>
    </Modal>
  );
}
