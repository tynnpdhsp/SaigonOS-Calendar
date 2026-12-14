// SPDX-License-Identifier: Apache-2.0
import { DownloadOutlined, UploadOutlined } from "@ant-design/icons";
import { App, Button, Popconfirm, Radio, Skeleton, Switch, TimePicker } from "antd";
import dayjs from "dayjs";
import { type ChangeEvent, type ReactNode, useEffect, useRef, useState } from "react";
import type { PageProps } from "../app/routes";
import { ExportDialog } from "../components/ExportDialog";
import { ImportDialog } from "../components/ImportDialog";
import { LoadError } from "../components/LoadError";
import { PageHead } from "../components/PageHead";
import { Panel } from "../components/Panel";
import { SettingRow } from "../components/SettingRow";
import { viewPath } from "../components/ViewTools";
import type { CalendarFile } from "../ical/read.ts";
import { useLoad } from "../hooks/useLoad";
import type { Category, Settings as Chosen, TelegramLink } from "../model/types";
import { verifiedEmail } from "../services/auth";
import { categories, removeTelegramLink, saveSettings, settings, startTelegramLink, telegramLink } from "../services/calendar";
import { readIcsFile } from "../services/ics";
import { shortDate, todayKey, vnDay } from "../utils/dates.ts";
import { NBSP } from "../utils/text.ts";

const POLL_EVERY = 3000;
const LINK_LIFETIME = 10 * 60_000;
const MORNING = "06:30";

export function Settings({ go }: PageProps) {
  const { message } = App.useApp();
  const loaded = useLoad(async () => {
    const [chosen, link] = await Promise.all([settings(), telegramLink()]);
    return { chosen, link };
  }, []);
  const [chosen, setChosen] = useState<Chosen>();
  const [link, setLink] = useState<TelegramLink>();
  const [opened, setOpened] = useState<{ url: string; at: number }>();
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState<Category[]>();
  const [importing, setImporting] = useState<{ name: string; calendar: CalendarFile; kinds: Category[] }>();
  const [reading, setReading] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const email = verifiedEmail();

  useEffect(() => {
    if (loaded.data) {
      setChosen(loaded.data.chosen);
      setLink(loaded.data.link);
    }
  }, [loaded.data]);

  useEffect(() => {
    if (!opened) {
      return;
    }
    const timer = setInterval(() => {
      if (Date.now() - opened.at > LINK_LIFETIME) {
        setOpened(undefined);
        message.info("Đường dẫn kết nối đã hết hạn. Hãy bấm Kết nối Telegram lần nữa.");
        return;
      }
      telegramLink()
        .then((next) => {
          if (next.linked) {
            setLink(next);
            setOpened(undefined);
            message.success("Đã kết nối Telegram.");
          }
        })
        .catch(() => undefined);
    }, POLL_EVERY);
    return () => clearInterval(timer);
  }, [opened]);

  if (loaded.error && !loaded.data) {
    return <LoadError message={loaded.error} onRetry={loaded.reload} />;
  }

  async function change(next: Partial<Chosen>) {
    if (!chosen) {
      return;
    }
    const merged = { ...chosen, ...next };
    setChosen(merged);
    try {
      await saveSettings({ morning_at: merged.morning_at, week_start: merged.week_start, email_reminders: merged.email_reminders });
      setChosen(await settings());
      message.success("Đã lưu cài đặt.");
    } catch (error) {
      setChosen(chosen);
      message.error((error as Error).message);
    }
  }

  async function connect() {
    setBusy(true);
    try {
      const url = await startTelegramLink();
      setOpened({ url, at: Date.now() });
      window.open(url, "_blank", "noopener");
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    setBusy(true);
    try {
      await removeTelegramLink();
      setLink(await telegramLink());
      message.success("Đã hủy kết nối Telegram.");
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function pick(change: ChangeEvent<HTMLInputElement>) {
    const file = change.target.files?.[0];
    change.target.value = "";
    if (!file) {
      return;
    }
    setReading(true);
    try {
      const [calendar, kinds] = await Promise.all([readIcsFile(file), categories()]);
      setImporting({ name: file.name, calendar, kinds });
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setReading(false);
    }
  }

  async function startExport() {
    try {
      setExporting(await categories());
    } catch (error) {
      message.error((error as Error).message);
    }
  }

  function telegram(): { text: ReactNode; control: ReactNode } {
    if (!link?.available && !link?.linked) {
      return { text: "Hệ thống chưa bật bot Telegram nên chưa kết nối được.", control: <Button disabled>Kết nối Telegram</Button> };
    }
    if (link.linked) {
      const since = link.linked_at ? ` từ ngày ${shortDate(vnDay(link.linked_at))}` : "";
      return {
        text: `Đã kết nối với ${link.telegram_name ?? "tài khoản Telegram"}${since}. Lời nhắc và tin buổi sáng được gửi vào chat riêng với bot.`,
        control: (
          <Popconfirm
            title="Hủy kết nối Telegram?"
            description="Bạn sẽ không nhận lời nhắc qua Telegram nữa."
            okText="Hủy kết nối"
            cancelText="Không hủy"
            okButtonProps={{ danger: true }}
            onConfirm={() => void disconnect()}
          >
            <Button danger loading={busy}>
              Hủy kết nối
            </Button>
          </Popconfirm>
        ),
      };
    }
    if (opened) {
      return {
        text: "Hãy bấm Start trong chat với bot. Trang này tự cập nhật khi đã kết nối.",
        control: (
          <Button href={opened.url} target="_blank" rel="noopener">
            Mở lại Telegram
          </Button>
        ),
      };
    }
    return {
      text: "Nhận lời nhắc và tin buổi sáng trong chat riêng với bot Telegram của hệ thống.",
      control: (
        <Button type="primary" loading={busy} onClick={() => void connect()}>
          Kết nối Telegram
        </Button>
      ),
    };
  }

  if (!chosen || !link) {
    return (
      <>
        <PageHead title="Cài đặt" />
        <Panel title="Thông báo">
          <Skeleton active paragraph={{ rows: 6 }} />
        </Panel>
      </>
    );
  }

  const bot = telegram();
  const morning = chosen.morning_at ? dayjs(`2000-01-01T${chosen.morning_at}`) : undefined;
  return (
    <>
      <PageHead title="Cài đặt" />
      <div className="settings">
        <Panel title="Thông báo">
          <SettingRow title="Telegram" text={bot.text}>
            {bot.control}
          </SettingRow>
          <SettingRow title="Tin buổi sáng" text="Mỗi sáng nhận lịch trong ngày, gồm ngày âm lịch, ngày lễ, các sự kiện, việc tới hạn và việc trễ hạn.">
            <Switch
              checked={morning !== undefined}
              onChange={(on) => void change({ morning_at: on ? MORNING : null })}
              aria-label="Gửi tin buổi sáng"
            />
            <TimePicker
              value={morning}
              format="HH:mm"
              minuteStep={5}
              allowClear={false}
              needConfirm={false}
              disabled={morning === undefined}
              placeholder="Giờ gửi"
              onChange={(time) => time && void change({ morning_at: time.format("HH:mm") })}
              aria-label="Giờ gửi tin buổi sáng"
            />
          </SettingRow>
          <SettingRow
            title="Nhắc qua email"
            text={email ? `Gửi thêm lời nhắc tới ${email}.` : "Tài khoản chưa có email đã xác minh nên chưa gửi lời nhắc qua email được."}
          >
            <Switch
              checked={chosen.email_reminders}
              disabled={!email && !chosen.email_reminders}
              onChange={(on) => void change({ email_reminders: on })}
              aria-label="Nhắc qua email"
            />
          </SettingRow>
        </Panel>
        <Panel title="Hiển thị">
          <SettingRow title="Ngày đầu tuần" text="Cột đầu tiên của lịch tháng và thứ tự các ngày khi chọn lặp lại theo tuần.">
            <Radio.Group
              optionType="button"
              value={chosen.week_start}
              options={[
                { value: 1, label: "Thứ Hai" },
                { value: 7, label: "Chủ Nhật" },
              ]}
              onChange={(event) => void change({ week_start: event.target.value as 1 | 7 })}
            />
          </SettingRow>
        </Panel>
        <Panel title="Nhập, xuất lịch">
          <SettingRow title="Xuất lịch" text={`Tải các sự kiện về thành file${NBSP}.ics để mở bằng Google${NBSP}Calendar, Outlook hoặc ứng dụng lịch khác.`}>
            <Button icon={<DownloadOutlined />} onClick={() => void startExport()}>
              Xuất lịch
            </Button>
          </SettingRow>
          <SettingRow title="Nhập lịch" text={`Thêm sự kiện từ file${NBSP}.ics, ví dụ file xuất từ Google${NBSP}Calendar. Sự kiện đã có trong lịch thì không thêm lại.`}>
            <input ref={picker} type="file" accept=".ics,text/calendar" style={{ display: "none" }} onChange={(change) => void pick(change)} />
            <Button icon={<UploadOutlined />} loading={reading} onClick={() => picker.current?.click()}>
              Chọn file .ics
            </Button>
          </SettingRow>
        </Panel>
      </div>
      {exporting && <ExportDialog categories={exporting} onClose={() => setExporting(undefined)} />}
      {importing && (
        <ImportDialog
          name={importing.name}
          calendar={importing.calendar}
          categories={importing.kinds}
          onClose={() => setImporting(undefined)}
          onShow={() => go(viewPath("month", todayKey()))}
        />
      )}
    </>
  );
}
