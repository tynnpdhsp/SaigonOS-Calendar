// SPDX-License-Identifier: Apache-2.0
import { App, AutoComplete, Button, Skeleton, Switch, Table, Tag, Tooltip } from "antd";
import type { ColumnsType } from "antd/es/table";
import { useState } from "react";
import type { PageProps } from "../app/routes";
import { allowedModel } from "../agent/agent";
import { LoadError } from "../components/LoadError";
import { PageHead } from "../components/PageHead";
import { Panel } from "../components/Panel";
import { SettingRow } from "../components/SettingRow";
import { useLoad } from "../hooks/useLoad";
import { type AgentCall, agentCalls, agentSettings, agentUsage, type Feature, keyStatus, setAgent, TESTED_MODELS, TOOL_LABELS, type Usage } from "../services/agent";
import { noticeTime, todayKey } from "../utils/dates.ts";

const FEATURES: Record<Feature, string> = {
  sentence: "Tạo sự kiện bằng AI",
  invitation: "Đọc giấy mời",
  assistant: "Trợ lý",
  thinking: "Trợ lý (bật suy nghĩ)",
};

interface UsageRow {
  key: string;
  label: string;
  calls: number;
  errors: number;
  prompt_tokens: number;
  completion_tokens: number;
  cost: number;
}

function count(value: number | null | undefined): string {
  return value === null || value === undefined ? "–" : value.toLocaleString("vi-VN");
}

function usd(value: number | null | undefined): string {
  return value === null || value === undefined
    ? "–"
    : `${value.toLocaleString("vi-VN", { minimumFractionDigits: 4, maximumFractionDigits: 4 })} USD`;
}

function usageRows(usage: Usage[]): UsageRow[] {
  const rows = (Object.keys(FEATURES) as Feature[]).map((feature) => {
    const found = usage.find((item) => item.feature === feature);
    return {
      key: feature,
      label: FEATURES[feature],
      calls: Number(found?.calls ?? 0),
      errors: Number(found?.errors ?? 0),
      prompt_tokens: Number(found?.prompt_tokens ?? 0),
      completion_tokens: Number(found?.completion_tokens ?? 0),
      cost: Number(found?.cost ?? 0),
    };
  });
  const sum = (pick: (row: UsageRow) => number) => rows.reduce((total, row) => total + pick(row), 0);
  return [
    ...rows,
    {
      key: "total",
      label: "Cộng",
      calls: sum((row) => row.calls),
      errors: sum((row) => row.errors),
      prompt_tokens: sum((row) => row.prompt_tokens),
      completion_tokens: sum((row) => row.completion_tokens),
      cost: sum((row) => row.cost),
    },
  ];
}

export function AgentPage(_: PageProps) {
  const { message } = App.useApp();
  const [model, setModel] = useState<string>();
  const [busy, setBusy] = useState<"switch" | "model">();
  const month = todayKey().slice(0, 7);
  const loaded = useLoad(async () => {
    const [settings, key, usage, calls] = await Promise.all([agentSettings(), keyStatus(), agentUsage(`${month}-01`), agentCalls()]);
    return { settings, key, usage, calls };
  }, [month]);

  if (loaded.error && !loaded.data) {
    return <LoadError message={loaded.error} onRetry={loaded.reload} />;
  }
  if (!loaded.data) {
    return (
      <>
        <PageHead title="Trợ lý AI" />
        <Panel title="Cài đặt cho mọi người dùng">
          <Skeleton active paragraph={{ rows: 6 }} />
        </Panel>
      </>
    );
  }

  const { settings, key, usage, calls } = loaded.data;
  const chosen = (model ?? settings.model).trim();

  async function save(enabled: boolean, next: string, done: string, part: "switch" | "model") {
    setBusy(part);
    try {
      await setAgent(enabled, next);
      message.success(done);
      setModel(undefined);
      loaded.reload();
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setBusy(undefined);
    }
  }

  const keyText = key.configured
    ? key.usage === null
      ? "Máy chủ đã có khóa của dịch vụ AI."
      : `Máy chủ đã có khóa của dịch vụ AI. Khóa đã dùng tổng cộng ${usd(key.usage)}${key.limit === null ? ", chưa đặt hạn mức trên OpenRouter" : ` trên hạn mức ${usd(key.limit)}`}.`
    : "Máy chủ chưa có khóa nên mọi nút của trợ lý đang ẩn. Thêm dòng CALENDAR_AI_KEY vào file .env của SaigonOS rồi chạy lại lệnh saigonos up.";

  const usageColumns: ColumnsType<UsageRow> = [
    { title: "Chức năng", dataIndex: "label", render: (value: string, row) => (row.key === "total" ? <strong>{value}</strong> : value) },
    { title: "Số lời gọi", dataIndex: "calls", align: "right", render: count },
    { title: "Lời gọi lỗi", dataIndex: "errors", align: "right", render: count },
    { title: "Token vào", dataIndex: "prompt_tokens", align: "right", render: count },
    { title: "Token ra", dataIndex: "completion_tokens", align: "right", render: count },
    { title: "Chi phí", dataIndex: "cost", align: "right", render: usd },
  ];

  const callColumns: ColumnsType<AgentCall> = [
    { title: "Thời điểm", dataIndex: "called_at", width: 140, render: (value: string) => noticeTime(value) },
    { title: "Tài khoản", dataIndex: "username", width: 140, ellipsis: true },
    { title: "Chức năng", dataIndex: "feature", width: 170, render: (value: Feature) => FEATURES[value] },
    {
      title: "Model, nhà cung cấp",
      width: 210,
      render: (_, call) => (
        <Tooltip title={call.model}>
          <div className="stack-cell">
            <span>{call.model.split("/").pop()}</span>
            <span className="muted">{call.provider ?? "–"}</span>
          </div>
        </Tooltip>
      ),
    },
    {
      title: "Token, chi phí",
      width: 160,
      align: "right",
      render: (_, call) => (
        <div className="stack-cell">
          <span>
            {count(call.prompt_tokens)} vào, {count(call.completion_tokens)} ra
          </span>
          <span className="muted">{usd(call.cost)}</span>
        </div>
      ),
    },
    {
      title: "Thời gian",
      dataIndex: "duration_ms",
      width: 95,
      align: "right",
      render: (value: number) => `${(value / 1000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} giây`,
    },
    {
      title: "Công cụ đã dùng",
      dataIndex: "tools",
      width: 170,
      render: (value: string[]) => (value.length > 0 ? [...new Set(value.map((tool) => TOOL_LABELS[tool] ?? tool))].join(", ") : "–"),
    },
    {
      title: "Kết quả",
      width: 105,
      render: (_, call) =>
        call.status === "ok" ? (
          <Tag color="green">Thành công</Tag>
        ) : (
          <Tooltip title={call.error}>
            <Tag color="red">Lỗi</Tag>
          </Tooltip>
        ),
    },
  ];

  return (
    <>
      <PageHead title="Trợ lý AI" />
      <div className="settings">
        <Panel title="Cài đặt cho mọi người dùng">
          <SettingRow
            title="Trợ lý AI"
            text={
              settings.enabled
                ? "Người dùng điền form từ một câu, đọc giấy mời và hỏi lịch bằng trợ lý."
                : "Trợ lý đang tắt, mọi nút của trợ lý đang ẩn với mọi người dùng."
            }
          >
            <Switch
              checked={settings.enabled}
              loading={busy === "switch"}
              onChange={(enabled) =>
                void save(enabled, settings.model, enabled ? "Đã bật trợ lý AI cho mọi người dùng." : "Đã tắt trợ lý AI cho mọi người dùng.", "switch")
              }
              aria-label="Bật hoặc tắt trợ lý AI"
            />
          </SettingRow>
          <SettingRow
            title="Model"
            text={
              chosen !== settings.model && !allowedModel(chosen)
                ? "Tên model phải có dạng nhà phát triển/tên model và không có đuôi :free."
                : "Model phải đọc được ảnh, vì trợ lý gửi ảnh chụp giấy mời cho model."
            }
          >
            <AutoComplete
              className="agent-model"
              value={chosen}
              onChange={(value: string) => setModel(value)}
              options={TESTED_MODELS.map((item) => ({ value: item.value, label: item.value, note: item.note }))}
              optionRender={(option) => (
                <div className="stack-cell">
                  <span>{option.value}</span>
                  <span className="muted">{option.data.note}</span>
                </div>
              )}
              aria-label="Model"
            />
            <Button
              loading={busy === "model"}
              disabled={chosen === settings.model || !allowedModel(chosen)}
              onClick={() => void save(settings.enabled, chosen, `Đã đổi model thành ${chosen}.`, "model")}
            >
              Lưu model
            </Button>
          </SettingRow>
          <SettingRow title="Khóa dịch vụ AI" text={keyText}>
            {key.configured ? <Tag color="green">Đã có</Tag> : <Tag color="red">Chưa có</Tag>}
          </SettingRow>
        </Panel>
        <Panel title={`Số liệu tháng ${month.slice(5)}/${month.slice(0, 4)}`} flush>
          <Table rowKey="key" size="small" pagination={false} dataSource={usageRows(usage)} columns={usageColumns} scroll={{ x: 640 }} />
        </Panel>
        <Panel title={`Các lần gọi model gần đây (${calls.length})`} flush>
          <Table
            rowKey="id"
            size="small"
            tableLayout="fixed"
            dataSource={calls}
            columns={callColumns}
            pagination={{ pageSize: 20, showSizeChanger: false }}
            locale={{ emptyText: "Chưa có lần gọi model nào" }}
            scroll={{ x: 1190 }}
          />
        </Panel>
        <p className="muted agent-footnote">
          Bảng chỉ ghi thông tin của mỗi lần gọi. Nội dung câu hỏi, câu trả lời và dữ liệu gửi đi không được lưu.
        </p>
      </div>
    </>
  );
}
