// SPDX-License-Identifier: Apache-2.0
import { App, Button, Modal } from "antd";
import { useState } from "react";
import type { CalendarEvent } from "../model/types";
import { removeEvent, seriesOf, skipOnce } from "../services/calendar";
import { shortDate, vnDay } from "../utils/dates.ts";
import { repeatLabel } from "../utils/repeat.ts";
import type { Draft } from "./EventForm";

interface Props {
  event: CalendarEvent;
  action: "edit" | "remove";
  onClose: () => void;
  onEdit: (draft: Draft) => void;
  onRemoved: () => void;
}

export function SeriesChoice({ event, action, onClose, onEdit, onRemoved }: Props) {
  const { message } = App.useApp();
  const [busy, setBusy] = useState<"once" | "series">();
  const day = vnDay(event.starts_at);
  const editing = action === "edit";

  async function run(choice: "once" | "series") {
    setBusy(choice);
    try {
      if (editing && choice === "once") {
        onEdit({ day, event, mode: "once" });
      } else if (editing) {
        const series = await seriesOf(event.id);
        onEdit({ day: vnDay(series.starts_at), event: series, mode: "series" });
      } else if (choice === "once") {
        await skipOnce(event.id, day);
        message.success(`Đã xóa lần ngày ${shortDate(day)} của chuỗi.`);
        onRemoved();
      } else {
        await removeEvent(event.id);
        message.success("Đã xóa cả chuỗi sự kiện.");
        onRemoved();
      }
    } catch (error) {
      message.error((error as Error).message);
      setBusy(undefined);
    }
  }

  const footer = (
    <div className="modal-actions">
      <span className="spacer" />
      <Button onClick={onClose}>Đóng</Button>
      <Button danger={!editing} loading={busy === "series"} disabled={busy === "once"} onClick={() => void run("series")}>
        Cả chuỗi
      </Button>
      <Button type="primary" danger={!editing} loading={busy === "once"} disabled={busy === "series"} onClick={() => void run("once")}>
        Chỉ lần này
      </Button>
    </div>
  );

  return (
    <Modal open title={editing ? "Sửa sự kiện lặp lại" : "Xóa sự kiện lặp lại"} width={460} footer={footer} onCancel={onClose} destroyOnHidden>
      <p className="choice-title">{event.title}</p>
      <p className="muted">{repeatLabel(event)}</p>
      <p>
        {editing
          ? `Bạn muốn sửa riêng lần ngày ${shortDate(day)} hay cả chuỗi?`
          : `Bạn muốn xóa riêng lần ngày ${shortDate(day)} hay cả chuỗi? Xóa cả chuỗi thì các lần đã sửa riêng cũng bị xóa.`}
      </p>
    </Modal>
  );
}
