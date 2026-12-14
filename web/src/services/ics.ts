// SPDX-License-Identifier: Apache-2.0
import { type CalendarFile, importChunks, type ImportRow, readCalendar } from "../ical/read.ts";
import { type ExportEvent, lunarWindow, writeCalendar } from "../ical/write.ts";
import type { Category } from "../model/types";
import { todayKey, vnDay } from "../utils/dates.ts";
import { get, rpc } from "./api";
import { fullName } from "./auth";

const EXPORT_FIELDS = [
  "id,uid,category_id,title,all_day,starts_at,ends_at,place,note",
  "repeat,repeat_every,repeat_weekdays,repeat_count,repeat_until,repeat_last,series_id,replaces,reminders,time_unknown",
].join(",");
const MAX_FILE = 20 * 1024 * 1024;

export interface ImportFailure {
  uid: string | null;
  error: string;
  constraint: string | null;
}

export interface ImportResult {
  added: number;
  existing: number;
  failed: ImportFailure[];
  error?: string;
}

export async function exportCalendar(chosen: number[], categories: Category[]): Promise<{ name: string; text: string }> {
  const [events, skipped] = await Promise.all([
    get<ExportEvent[]>(`events?select=${EXPORT_FIELDS}&order=id`),
    get<{ event_id: number; day: string }[]>("skipped_days?select=event_id,day"),
  ]);
  const picked = events.filter((event) => chosen.includes(event.category_id));
  const today = todayKey();
  const lunarDays = new Map<number, string[]>();
  await Promise.all(
    picked.map(async (event) => {
      const window = lunarWindow(event, today);
      if (window) {
        const days = await rpc<string[]>("repeat_days", {
          first_day: vnDay(event.starts_at),
          repeat: event.repeat,
          every: event.repeat_every,
          weekdays: null,
          last_day: event.repeat_last,
          from_day: window.from,
          to_day: window.to,
        });
        lunarDays.set(event.id, days);
      }
    }),
  );
  const owner = fullName();
  const text = writeCalendar({ name: owner ? `Lịch của ${owner}` : "Lịch cá nhân", events: picked, skipped, categories, lunarDays, stamp: Date.now() });
  return { name: `lich-ca-nhan-${today}.ics`, text };
}

export function saveText(name: string, text: string, type: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function readIcsFile(file: File): Promise<CalendarFile> {
  if (file.size > MAX_FILE) {
    throw new Error("File lớn hơn 20 MB nên chưa đọc được. Hãy xuất riêng từng lịch rồi nhập lần lượt.");
  }
  return readCalendar(new Uint8Array(await file.arrayBuffer()));
}

export async function importCalendar(rows: ImportRow[], onProgress: (done: number) => void): Promise<ImportResult> {
  const total: ImportResult = { added: 0, existing: 0, failed: [] };
  let done = 0;
  for (const chunk of importChunks(rows)) {
    let result: ImportResult;
    try {
      result = await rpc<ImportResult>("import_events", { events: chunk });
    } catch (error) {
      return { ...total, error: (error as Error).message };
    }
    total.added += result.added;
    total.existing += result.existing;
    total.failed.push(...result.failed);
    done += chunk.length;
    onProgress(done);
  }
  return total;
}
