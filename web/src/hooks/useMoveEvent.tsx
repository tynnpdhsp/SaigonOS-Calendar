// SPDX-License-Identifier: Apache-2.0
import { App, Button } from "antd";
import type { CalendarEvent } from "../model/types";
import { changeOnce, moveEvent } from "../services/calendar";
import { shortDate, vnDay } from "../utils/dates.ts";
import { whenText } from "../utils/details.ts";
import { inputOf, shiftBy } from "../utils/timeline.ts";

export function useMoveEvent(onMoved: () => void): (event: CalendarEvent, minutes: number) => void {
  const { message, modal } = App.useApp();

  async function undo(event: CalendarEvent, key: string) {
    try {
      await moveEvent(event.id, { starts_at: event.starts_at, ends_at: event.ends_at });
      message.open({ key, type: "success", content: "Đã đưa sự kiện về thời gian cũ." });
      onMoved();
    } catch (error) {
      message.open({ key, type: "error", content: (error as Error).message });
    }
  }

  return (event, minutes) => {
    if (minutes === 0) {
      return;
    }
    const times = shiftBy(event, minutes);
    const target = whenText({ ...event, ...times });
    if (event.repeat) {
      const day = vnDay(event.starts_at);
      modal.confirm({
        title: "Dời một lần của chuỗi lặp lại?",
        content: `Chỉ lần ngày ${shortDate(day)} được dời. Thời gian mới: ${target}. Các lần khác của chuỗi giữ nguyên. Muốn dời cả chuỗi thì mở sự kiện rồi bấm Sửa.`,
        okText: "Dời lần này",
        cancelText: "Không dời",
        onOk: async () => {
          try {
            await changeOnce(event.id, day, { ...inputOf(event), ...times });
            message.success(`Đã dời lần ngày ${shortDate(day)} của chuỗi.`);
            onMoved();
          } catch (error) {
            message.error((error as Error).message);
          }
        },
      });
      return;
    }
    const key = `move-${event.id}-${Date.now()}`;
    moveEvent(event.id, times)
      .then(() => {
        message.open({
          key,
          type: "success",
          duration: 6,
          content: (
            <span>
              Đã dời “{event.title}”. Thời gian mới: {target}.
              <Button type="link" size="small" className="undo" onClick={() => void undo(event, key)}>
                Hoàn tác
              </Button>
            </span>
          ),
        });
        onMoved();
      })
      .catch((error: Error) => message.error(error.message));
  };
}
