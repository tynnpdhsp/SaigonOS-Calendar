// SPDX-License-Identifier: Apache-2.0
import { DEFAULT_MODEL, type Part, promptText, runAgent, type Step } from "../agent/agent";
import { dayTable, tableRange } from "../agent/days";
import { type FormFill, formSession, formTool } from "../agent/form";
import assistantPrompt from "../agent/prompts/assistant.md?raw";
import formPrompt from "../agent/prompts/form.md?raw";
import { READ_TOOLS, readExecutor } from "../agent/tools";
import type { Category, Place } from "../model/types";
import { todayKey } from "../utils/dates";
import { get, rpc } from "./api";
import { expire, token } from "./auth";
import { attachmentNames, holidaysBetween, monthNotesBetween, occurrencesBetween, places, searchEvents } from "./calendar";
import type { Invitation } from "./invitation";
import { completionsDueBetween, completionsSince, openTasks, searchTasks } from "./tasks";

export type Feature = "sentence" | "invitation" | "assistant" | "thinking";

export interface AgentSettings {
  enabled: boolean;
  model: string;
  updated_at: string | null;
}

export interface KeyStatus {
  configured: boolean;
  usage: number | null;
  limit: number | null;
}

export interface AgentCall {
  id: number;
  called_at: string;
  username: string;
  feature: Feature;
  model: string;
  provider: string | null;
  prompt_tokens: number | null;
  completion_tokens: number | null;
  cost: number | null;
  duration_ms: number;
  tools: string[];
  status: "ok" | "error";
  error: string | null;
}

export interface Usage {
  feature: Feature;
  calls: number;
  errors: number;
  prompt_tokens: number;
  completion_tokens: number;
  cost: number;
}

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
  tools?: string[];
}

export interface FormResult {
  fill: FormFill | null;
  message: string;
}

const FORM_STEPS = 3;
const PLACE_LIMIT = 50;

export const TESTED_MODELS = [{ value: DEFAULT_MODEL, note: "Mặc định. Đọc được câu gõ, chữ của file PDF và ảnh chụp giấy mời." }];

export const TOOL_LABELS: Record<string, string> = {
  lich_trong_khoang: "lịch trong khoảng ngày",
  cong_viec: "công việc",
  tim_kiem: "tìm kiếm",
  tim_su_kien: "tìm sự kiện",
  ngay_le: "ngày lễ",
  doi_ngay: "đổi ngày âm dương",
  dien_form: "điền form",
};

export class AgentError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function explainAi(status: number, body: string, retry: string | null): string {
  let detail = "";
  try {
    detail = (JSON.parse(body) as { error?: { message?: string } }).error?.message ?? "";
  } catch {
    detail = "";
  }
  if (status === 503) {
    return "Máy chủ chưa được cài đặt khóa của dịch vụ AI nên trợ lý chưa dùng được.";
  }
  if (status === 429) {
    return `Bạn đã gửi quá nhiều yêu cầu tới trợ lý trong một phút. Hãy thử lại sau ${retry ?? "60"} giây.`;
  }
  if (status === 413) {
    return "Nội dung gửi tới trợ lý lớn hơn 1 MB. Hãy chọn ảnh hoặc file nhỏ hơn.";
  }
  if (status === 402) {
    return "Tài khoản dịch vụ AI đã hết tiền. Hãy báo quản trị viên.";
  }
  if (status === 404 && detail.includes("No endpoints")) {
    return "Model đang chọn không có nhà cung cấp nào đáp ứng điều kiện không lưu dữ liệu. Quản trị viên hãy chọn model khác ở trang Trợ lý AI.";
  }
  if (status === 403) {
    return "Tài khoản của bạn không được dùng trợ lý AI.";
  }
  if (status === 504) {
    return "Dịch vụ AI trả lời quá lâu. Hãy thử lại.";
  }
  if (status === 502) {
    return "Dịch vụ AI đang không trả lời được. Hãy thử lại sau ít phút.";
  }
  return detail ? `Dịch vụ AI không nhận yêu cầu: ${detail}` : `Dịch vụ AI báo lỗi ${status}. Hãy thử lại.`;
}

async function ai<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${await token()}`);
  if (init.body !== undefined) {
    headers.set("Content-Type", "application/json");
  }
  let reply: Response;
  try {
    reply = await fetch(`/core/ext/calendar/ai/${path}`, { ...init, headers });
  } catch {
    throw new AgentError("Không kết nối được tới máy chủ. Hãy kiểm tra mạng rồi thử lại.", 0);
  }
  if (reply.status === 401) {
    expire();
    throw new AgentError("Phiên đăng nhập đã kết thúc", 401);
  }
  if (!reply.ok) {
    throw new AgentError(explainAi(reply.status, await reply.text(), reply.headers.get("Retry-After")), reply.status);
  }
  return (await reply.json()) as T;
}

export async function agentSettings(): Promise<AgentSettings> {
  const rows = await get<AgentSettings[]>("agent_settings?select=enabled,model,updated_at");
  return rows[0] ?? { enabled: false, model: DEFAULT_MODEL, updated_at: null };
}

export async function keyStatus(): Promise<KeyStatus> {
  try {
    const reply = await ai<{ data?: { usage?: number; limit?: number | null } }>("key");
    return { configured: true, usage: reply.data?.usage ?? null, limit: reply.data?.limit ?? null };
  } catch (error) {
    if (error instanceof AgentError && error.status === 503) {
      return { configured: false, usage: null, limit: null };
    }
    throw error;
  }
}

export interface AgentState {
  settings: AgentSettings;
  key: KeyStatus;
  ready: boolean;
}

let state: Promise<AgentState> | undefined;

export function agentState(): Promise<AgentState> {
  state ??= Promise.all([agentSettings(), keyStatus()]).then(([settings, key]) => ({ settings, key, ready: settings.enabled && key.configured }));
  state.catch(() => {
    state = undefined;
  });
  return state;
}

export function forgetAgentState(): void {
  state = undefined;
}

export async function setAgent(enabled: boolean, model: string): Promise<void> {
  await rpc("set_agent", { enabled, model });
  forgetAgentState();
}

export function agentUsage(month: string): Promise<Usage[]> {
  return get<Usage[]>(`rpc/agent_usage?month=${month}`);
}

export function agentCalls(limit = 200): Promise<AgentCall[]> {
  return get<AgentCall[]>(
    `agent_calls?select=id,called_at,username,feature,model,provider,prompt_tokens,completion_tokens,cost,duration_ms,tools,status,error&order=called_at.desc&limit=${limit}`,
  );
}

function record(feature: Feature, model: string, onStep?: (step: Step) => void) {
  return async (step: Step) => {
    onStep?.(step);
    try {
      await rpc("record_agent_call", {
        feature,
        model,
        provider: step.provider,
        prompt_tokens: step.usage.prompt_tokens,
        completion_tokens: step.usage.completion_tokens,
        cost: step.usage.cost,
        duration_ms: Math.round(step.durationMs),
        tools: step.tools,
        status: step.error ? "error" : "ok",
        error: step.error,
      });
    } catch {
      return;
    }
  };
}

function completion(body: Record<string, unknown>): Promise<unknown> {
  return ai("chat/completions", { method: "POST", body: JSON.stringify(body) });
}

async function referenceTable(today: string): Promise<string> {
  const { from, to } = tableRange(today);
  return dayTable(today, await holidaysBetween(from, to));
}

function names(items: { name: string }[], limit: number): string {
  return items.length > 0 ? items.slice(0, limit).map((item) => item.name).join("; ") : "chưa có";
}

async function fillForm(settings: AgentSettings, feature: Feature, question: string | Part[], categories: Category[], places: Place[], onStep?: (step: Step) => void): Promise<FormResult> {
  const today = todayKey();
  const session = formSession({ today, categories });
  const result = await runAgent({
    model: settings.model,
    system: promptText(formPrompt, {
      bang_ngay: await referenceTable(today),
      danh_muc: names(categories, categories.length),
      dia_diem: names(places, PLACE_LIMIT),
    }),
    history: [],
    question,
    tools: [formTool(categories.map((category) => category.name))],
    execute: session.execute,
    complete: completion,
    finished: session.finished,
    onStep: record(feature, settings.model, onStep),
    maxSteps: FORM_STEPS,
    maxTokens: 2000,
    limitMessage: `Trợ lý đã thử ${FORM_STEPS} lần mà chưa điền được form. Hãy ghi rõ tên, ngày và giờ rồi thử lại.`,
  });
  const fill = session.filled();
  return { fill, message: fill ? result.answer : result.answer || "Trợ lý chưa điền được form. Hãy ghi rõ tên, ngày và giờ của sự kiện." };
}

export function fillFromSentence(settings: AgentSettings, sentence: string, categories: Category[], places: Place[], onStep?: (step: Step) => void): Promise<FormResult> {
  return fillForm(settings, "sentence", `Câu người dùng gõ: ${sentence.trim()}`, categories, places, onStep);
}

export function fillFromInvitation(settings: AgentSettings, invitation: Invitation, categories: Category[], places: Place[], onStep?: (step: Step) => void): Promise<FormResult> {
  const question: string | Part[] =
    invitation.kind === "text"
      ? `Chữ lấy từ file PDF của giấy mời:\n${invitation.text}`
      : [{ type: "text", text: "Ảnh chụp giấy mời:" }, ...invitation.images.map((url) => ({ type: "image_url" as const, image_url: { url } }))];
  return fillForm(settings, "invitation", question, categories, places, onStep);
}

export async function askAssistant(
  settings: AgentSettings,
  question: string,
  history: ChatTurn[],
  categories: Category[],
  thinking: boolean,
  onStep?: (step: Step) => void,
): Promise<ChatTurn> {
  const now = Date.now();
  const today = todayKey(now);
  const result = await runAgent({
    model: settings.model,
    system: promptText(assistantPrompt, { bang_ngay: await referenceTable(today), danh_muc: names(categories, categories.length) }),
    history: history.map(({ role, content }) => ({ role, content })),
    question: question.trim(),
    tools: READ_TOOLS,
    execute: readExecutor({
      today,
      now,
      categories,
      occurrences: occurrencesBetween,
      search: searchEvents,
      holidays: holidaysBetween,
      openTasks,
      completionsDue: completionsDueBetween,
      completionsSince,
      searchTasks,
      files: attachmentNames,
      monthNotes: monthNotesBetween,
      places,
    }),
    complete: completion,
    thinking,
    onStep: record(thinking ? "thinking" : "assistant", settings.model, onStep),
  });
  return { role: "assistant", content: result.answer, tools: result.tools };
}
