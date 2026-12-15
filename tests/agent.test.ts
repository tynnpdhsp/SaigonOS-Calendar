// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  allowedModel,
  type ChatMessage,
  chatBody,
  DEFAULT_MODEL,
  PROVIDER,
  plainText,
  promptText,
  runAgent,
  type Step,
  THINKING_TOKENS,
} from "../web/src/agent/agent.ts";
import { formSession, formTool } from "../web/src/agent/form.ts";
import { READ_TOOLS } from "../web/src/agent/tools.ts";

const IMAGE = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";

function reply(message: Record<string, unknown>, usage = { prompt_tokens: 1200, completion_tokens: 80, cost: 0.0002 }) {
  return { choices: [{ message }], usage, provider: "Fireworks" };
}

function call(id: string, name: string, args: unknown) {
  return { id, type: "function", function: { name, arguments: JSON.stringify(args) } };
}

function prompt(name: string): string {
  return readFileSync(new URL(`../web/src/agent/prompts/${name}`, import.meta.url), "utf8");
}

test("every request keeps data away from providers that store or train on it, and no free model is allowed", () => {
  const body = chatBody(DEFAULT_MODEL, [{ role: "user", content: "Xin chào" }], READ_TOOLS, 500);
  assert.deepEqual(body.provider, { data_collection: "deny", zdr: true, require_parameters: true, sort: "throughput" });
  assert.deepEqual(body.reasoning, { enabled: false });
  assert.deepEqual(body.usage, { include: true });
  assert.equal(body.tool_choice, "auto");
  assert.ok(Object.isFrozen(PROVIDER));
  assert.equal(allowedModel("deepseek/deepseek-v4.1-flash-1017"), true);
  assert.equal(allowedModel("openai/gpt-oss-120b"), true);
  assert.equal(allowedModel("meta-llama/llama-3.3-70b-instruct:free"), false);
  assert.equal(allowedModel("~deepseek/deepseek-flash-latest"), false);
  assert.throws(() => chatBody("qwen/qwen3-14b:free", [], [], 100), /miễn phí/);
  assert.equal("tools" in chatBody(DEFAULT_MODEL, [], [], 100), false);
});

test("the default model is the one the database starts with", () => {
  const sql = readFileSync(new URL("../database/0012_agent.sql", import.meta.url), "utf8");
  assert.match(sql, new RegExp(`DEFAULT '${DEFAULT_MODEL.replace(/\./g, "\\.")}'`));
});

test("prompts are files of the repository, sent without the licence line and with every value filled", () => {
  const values = { bang_ngay: "Hôm nay là Thứ Hai, 14/12/2026.", danh_muc: "Công việc; Gia đình", dia_diem: "Phòng họp 2" };
  const form = promptText(prompt("form.md"), values);
  const assistant = promptText(prompt("assistant.md"), values);
  for (const text of [form, assistant]) {
    assert.doesNotMatch(text, /SPDX/);
    assert.doesNotMatch(text, /\{[a-z_]+\}/);
    assert.match(text, /Hôm nay là Thứ Hai, 14\/12\/2026\./);
    assert.match(text, /Danh mục của người dùng: Công việc; Gia đình\./);
  }
  assert.match(form, /dien_form/);
  assert.match(form, /Địa điểm thường dùng: Phòng họp 2\./);
  assert.match(assistant, /doi_ngay/);
  assert.match(assistant, /không thêm, sửa hay xóa được sự kiện/);
});

test("answers are shown as plain text without bold marks or headings", () => {
  assert.equal(plainText("## Lịch tuần sau\n- **Thứ Năm**: Họp chi bộ lúc 14:00."), "Lịch tuần sau\n- Thứ Năm: Họp chi bộ lúc 14:00.");
});

test("the assistant reads with its tools, gets the results back and stops when it can answer", async () => {
  const sent: Record<string, unknown>[] = [];
  const steps: Step[] = [];
  const replies = [
    reply({ content: "", tool_calls: [call("a", "lich_trong_khoang", { tu_ngay: "2026-12-21", den_ngay: "2026-12-27" })] }),
    reply({ content: "Tuần sau bạn có một sự kiện:\n- Thứ Năm, 24/12/2026: Họp chi bộ, 14:00–15:00." }),
  ];
  const result = await runAgent({
    model: DEFAULT_MODEL,
    system: "Hệ thống",
    history: [{ role: "user", content: "Hôm nay có gì?" }, { role: "assistant", content: "Hôm nay bạn không có sự kiện nào." }],
    question: "Tuần sau tôi có lịch gì?",
    tools: READ_TOOLS,
    execute: async (name, args) => ({ name, args, su_kien: [{ ten: "Họp chi bộ" }] }),
    complete: async (body) => {
      sent.push(structuredClone(body));
      return replies.shift();
    },
    onStep: (step) => {
      steps.push(step);
    },
    now: () => 1000,
  });
  assert.equal(result.answer, "Tuần sau bạn có một sự kiện:\n- Thứ Năm, 24/12/2026: Họp chi bộ, 14:00–15:00.");
  assert.deepEqual(result.tools, ["lich_trong_khoang"]);
  assert.deepEqual(
    steps.map((step) => [step.tools, step.provider, step.usage.cost, step.error]),
    [
      [["lich_trong_khoang"], "Fireworks", 0.0002, null],
      [[], "Fireworks", 0.0002, null],
    ],
  );
  const second = sent[1]!.messages as { role: string; content: string }[];
  assert.deepEqual(
    second.map((message) => message.role),
    ["system", "user", "assistant", "user", "assistant", "tool"],
  );
  assert.match(second.at(-1)!.content, /Họp chi bộ/);
});

test("thinking turns on reasoning with room for it and sends the reasoning back between tool calls", async () => {
  const sent: Record<string, unknown>[] = [];
  const details = [{ type: "reasoning.text", text: "Cần đọc lịch tuần sau trước.", format: "unknown", index: 0 }];
  const replies = [
    reply({
      content: "",
      reasoning: "Cần đọc lịch tuần sau trước.",
      reasoning_details: details,
      tool_calls: [call("a", "lich_trong_khoang", { tu_ngay: "2026-12-21", den_ngay: "2026-12-27" })],
    }),
    reply({ content: "Chiều thứ Tư, 23/12/2026 bạn rảnh từ 13:00 đến 17:00." }),
  ];
  const result = await runAgent({
    model: DEFAULT_MODEL,
    system: "Hệ thống",
    history: [],
    question: "Tuần sau chiều nào tôi rảnh?",
    tools: READ_TOOLS,
    execute: async () => ({ su_kien: [] }),
    complete: async (body) => {
      sent.push(structuredClone(body));
      return replies.shift();
    },
    maxTokens: 1500,
    thinking: true,
  });
  assert.equal(result.answer, "Chiều thứ Tư, 23/12/2026 bạn rảnh từ 13:00 đến 17:00.");
  assert.deepEqual(
    sent.map((body) => [body.reasoning, body.max_tokens]),
    [
      [{ enabled: true }, THINKING_TOKENS],
      [{ enabled: true }, THINKING_TOKENS],
    ],
  );
  const asked = (sent[1]!.messages as ChatMessage[]).find((message) => message.role === "assistant")!;
  assert.deepEqual(asked.reasoning_details, details);
  assert.equal("reasoning" in asked, false);
});

test("a tool that fails gives the model the error, and the loop stops after the last step", async () => {
  const sent: Record<string, unknown>[] = [];
  await assert.rejects(
    runAgent({
      model: DEFAULT_MODEL,
      system: "Hệ thống",
      history: [],
      question: "Hỏi",
      tools: READ_TOOLS,
      execute: async () => {
        throw new Error("Mỗi lần gọi đọc tối đa 92 ngày");
      },
      complete: async (body) => {
        sent.push(structuredClone(body));
        return reply({ content: "", tool_calls: [call(`c${sent.length}`, "lich_trong_khoang", { tu_ngay: "2026-01-01", den_ngay: "2026-12-31" })] });
      },
      maxSteps: 3,
    }),
    /đã gọi model 3 lần/,
  );
  assert.equal(sent.length, 3);
  assert.match(JSON.stringify(sent[1]), /tối đa 92 ngày/);
});

test("a failed call to the AI service is reported as a step with the error", async () => {
  const steps: Step[] = [];
  await assert.rejects(
    runAgent({
      model: DEFAULT_MODEL,
      system: "Hệ thống",
      history: [],
      question: "Hỏi",
      tools: [],
      execute: async () => null,
      complete: async () => ({ error: { message: "Provider returned error" } }),
      onStep: (step) => {
        steps.push(step);
      },
    }),
    /Dịch vụ AI báo lỗi/,
  );
  assert.equal(steps.length, 1);
  assert.match(String(steps[0]!.error), /Provider returned error/);
});

test("filling the form stops as soon as the form passes the checks, without asking the model again", async () => {
  const sent: Record<string, unknown>[] = [];
  const session = formSession({ today: "2026-12-14", categories: [{ id: 3, name: "Công việc" }] });
  const replies = [
    reply({ content: "", tool_calls: [call("a", "dien_form", { ten: "Họp chi bộ", kieu_gio: "co_gio", ngay: "2026-12-34", gio_bat_dau: "14:00" })] }),
    reply({ content: "", tool_calls: [call("b", "dien_form", { ten: "Họp chi bộ", kieu_gio: "co_gio", ngay: "2026-12-24", gio_bat_dau: "14:00" })] }),
    reply({ content: "Không được gọi tới đây" }),
  ];
  const result = await runAgent({
    model: DEFAULT_MODEL,
    system: "Hệ thống",
    history: [],
    question: [
      { type: "text", text: "Ảnh chụp giấy mời:" },
      { type: "image_url", image_url: { url: IMAGE } },
    ],
    tools: [formTool(["Công việc"])],
    execute: session.execute,
    finished: session.finished,
    complete: async (body) => {
      sent.push(structuredClone(body));
      return replies.shift();
    },
    maxSteps: 3,
  });
  assert.equal(sent.length, 2);
  assert.equal(result.steps, 2);
  assert.match(JSON.stringify(sent[1]), /2026-12-34 không hợp lệ/);
  assert.deepEqual((sent[0]!.messages as { content: unknown }[])[1]!.content, [
    { type: "text", text: "Ảnh chụp giấy mời:" },
    { type: "image_url", image_url: { url: IMAGE } },
  ]);
  assert.equal(session.filled()?.startDay, "2026-12-24");
  assert.equal(session.filled()?.endTime, "15:00");
});

test("a model that answers in text instead of filling the form leaves nothing filled", async () => {
  const session = formSession({ today: "2026-12-14", categories: [] });
  const result = await runAgent({
    model: DEFAULT_MODEL,
    system: "Hệ thống",
    history: [],
    question: "Câu người dùng gõ: nhớ mua quà",
    tools: [formTool([])],
    execute: session.execute,
    finished: session.finished,
    complete: async () => reply({ content: "Câu này chưa có ngày của sự kiện." }),
  });
  assert.equal(result.answer, "Câu này chưa có ngày của sự kiện.");
  assert.equal(session.filled(), null);
});
