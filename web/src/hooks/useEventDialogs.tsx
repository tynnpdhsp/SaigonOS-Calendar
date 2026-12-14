// SPDX-License-Identifier: Apache-2.0
import { App } from "antd";
import { type ReactNode, useState } from "react";
import { EventDetails } from "../components/EventDetails";
import { type Draft, EventForm } from "../components/EventForm";
import { SeriesChoice } from "../components/SeriesChoice";
import type { CalendarEvent, Category, Place } from "../model/types";
import { removeEvent } from "../services/calendar";
import { vnDay } from "../utils/dates.ts";

interface Options {
  categories: Category[];
  places: Place[];
  weekStart: number;
  wholeSeries?: boolean;
  onSaved: () => void;
}

export interface EventDialogs {
  open: (event: CalendarEvent) => void;
  add: (day: string, minute?: number) => void;
  dialogs: ReactNode;
}

export function useEventDialogs({ categories, places, weekStart, wholeSeries = false, onSaved }: Options): EventDialogs {
  const { message, modal } = App.useApp();
  const [draft, setDraft] = useState<Draft>();
  const [viewing, setViewing] = useState<CalendarEvent>();
  const [choosing, setChoosing] = useState<{ event: CalendarEvent; action: "edit" | "remove" }>();

  function saved() {
    setDraft(undefined);
    setViewing(undefined);
    setChoosing(undefined);
    onSaved();
  }

  function edit(event: CalendarEvent) {
    setViewing(undefined);
    if (!event.repeat) {
      setDraft({ day: vnDay(event.starts_at), event });
    } else if (wholeSeries) {
      setDraft({ day: vnDay(event.starts_at), event, mode: "series" });
    } else {
      setChoosing({ event, action: "edit" });
    }
  }

  function removeSeries(event: CalendarEvent) {
    setViewing(undefined);
    if (!wholeSeries) {
      setChoosing({ event, action: "remove" });
      return;
    }
    modal.confirm({
      title: "Xóa cả chuỗi sự kiện?",
      content: "Các lần đã sửa riêng cũng bị xóa. Chuỗi đã xóa không khôi phục được.",
      okText: "Xóa cả chuỗi",
      cancelText: "Không xóa",
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await removeEvent(event.id);
          message.success("Đã xóa cả chuỗi sự kiện.");
          saved();
        } catch (error) {
          message.error((error as Error).message);
        }
      },
    });
  }

  const dialogs = (
    <>
      {draft && (
        <EventForm
          draft={draft}
          categories={categories}
          places={places}
          weekStart={weekStart}
          onClose={() => setDraft(undefined)}
          onSaved={saved}
        />
      )}
      {viewing && (
        <EventDetails
          event={viewing}
          categories={categories}
          onClose={() => setViewing(undefined)}
          onEdit={() => edit(viewing)}
          onRemoveSeries={() => removeSeries(viewing)}
          onRemoved={saved}
        />
      )}
      {choosing && (
        <SeriesChoice
          event={choosing.event}
          action={choosing.action}
          onClose={() => setChoosing(undefined)}
          onEdit={(next) => {
            setChoosing(undefined);
            setDraft(next);
          }}
          onRemoved={saved}
        />
      )}
    </>
  );
  return { open: setViewing, add: (day, minute) => setDraft({ day, minute }), dialogs };
}
