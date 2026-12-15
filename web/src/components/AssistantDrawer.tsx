// SPDX-License-Identifier: Apache-2.0
import { Button, Drawer, Grid, Input, Spin, Tooltip } from "antd";
import { Brain } from "lucide-react";
import { Fragment, type ReactNode, useEffect, useRef, useState } from "react";
import { HISTORY_LIMIT } from "../agent/agent";
import type { Category } from "../model/types";
import { type AgentSettings, askAssistant, type ChatTurn, TOOL_LABELS } from "../services/agent";
import { categories as loadCategories } from "../services/calendar";

interface Props {
  open: boolean;
  settings: AgentSettings;
  onClose: () => void;
}

const THINKING_KEY = "calendar.assistant-thinking";

const SUGGESTIONS = ["Tuần sau tôi có lịch gì?", "Tôi còn việc nào chưa xong?", "Rằm tháng này là ngày nào?", "Tết Nguyên đán năm sau được nghỉ những ngày nào?"];

function labels(tools: string[]): string {
  return [...new Set(tools.map((tool) => TOOL_LABELS[tool] ?? tool))].join(", ");
}

function AnswerText({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let items: string[] = [];
  const flush = () => {
    if (items.length > 0) {
      blocks.push(
        <ul key={`list-${blocks.length}`}>
          {items.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>,
      );
      items = [];
    }
  };
  for (const line of text.split("\n").map((value) => value.trim())) {
    if (line.startsWith("- ")) {
      items.push(line.slice(2));
    } else {
      flush();
      if (line) {
        blocks.push(<p key={`text-${blocks.length}`}>{line}</p>);
      }
    }
  }
  flush();
  return <div className="answer-text">{blocks}</div>;
}

export function AssistantDrawer({ open, settings, onClose }: Props) {
  const wide = Grid.useBreakpoint().md ?? true;
  const [categories, setCategories] = useState<Category[]>();
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [live, setLive] = useState<string[]>([]);
  const [error, setError] = useState<string>();
  const [thinking, setThinking] = useState(() => localStorage.getItem(THINKING_KEY) === "1");
  const [pondering, setPondering] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && !categories) {
      loadCategories().then(setCategories, (reason: Error) => setError(reason.message));
    }
  }, [open]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [turns, busy, live]);

  function toggleThinking() {
    localStorage.setItem(THINKING_KEY, thinking ? "0" : "1");
    setThinking(!thinking);
  }

  async function send(text: string) {
    const asked = text.trim();
    if (!asked || !categories || busy) {
      return;
    }
    const before = turns.slice(-HISTORY_LIMIT);
    setTurns([...turns, { role: "user", content: asked }]);
    setQuestion("");
    setError(undefined);
    setLive([]);
    setPondering(thinking);
    setBusy(true);
    try {
      const answer = await askAssistant(settings, asked, before, categories, thinking, (step) => setLive((tools) => [...tools, ...step.tools]));
      setTurns((current) => [...current, answer]);
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setBusy(false);
      setLive([]);
    }
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      size={wide ? 480 : "100%"}
      title="Trợ lý"
      className="assistant"
      extra={
        turns.length > 0 && (
          <Button size="small" disabled={busy} onClick={() => setTurns([])}>
            Cuộc trò chuyện mới
          </Button>
        )
      }
      footer={
        <div className="assistant-footer">
          <div className="assistant-input">
            <Tooltip title={thinking ? "Đang bật suy nghĩ" : "Đang tắt suy nghĩ"}>
              <Button
                type="text"
                className={thinking ? "thinking-toggle on" : "thinking-toggle"}
                icon={<Brain size={18} strokeWidth={1.75} aria-hidden="true" />}
                aria-pressed={thinking}
                aria-label="Suy nghĩ"
                onClick={toggleThinking}
              />
            </Tooltip>
            <Input.TextArea
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onPressEnter={(event) => {
                if (!event.shiftKey) {
                  event.preventDefault();
                  void send(question);
                }
              }}
              autoSize={{ minRows: 1, maxRows: 5 }}
              maxLength={1000}
              disabled={busy || !categories}
              placeholder="Hỏi về lịch và công việc của bạn"
              aria-label="Câu hỏi cho trợ lý"
            />
            <Button type="primary" disabled={!question.trim() || !categories} loading={busy} onClick={() => void send(question)}>
              Gửi
            </Button>
          </div>
          <span className="muted assistant-note">AI có thể mắc lỗi, hãy đối chiếu lại các thông tin quan trọng.</span>
        </div>
      }
    >
      {!categories && !error && <Spin />}
      {categories && turns.length === 0 && (
        <div className="assistant-suggestions">
          <p className="muted">Ví dụ câu hỏi:</p>
          {SUGGESTIONS.map((text) => (
            <Button key={text} block onClick={() => void send(text)}>
              {text}
            </Button>
          ))}
        </div>
      )}
      <div className="assistant-turns">
        {turns.map((turn, index) => (
          <Fragment key={index}>
            {turn.role === "user" ? (
              <div className="turn user">{turn.content}</div>
            ) : (
              <div className="turn reply">
                <AnswerText text={turn.content} />
                {turn.tools && turn.tools.length > 0 && <p className="muted turn-tools">Đã tra: {labels(turn.tools)}.</p>}
              </div>
            )}
          </Fragment>
        ))}
        {busy && (
          <div className="turn reply pending">
            <Spin size="small" />
            <span>{live.length > 0 ? `Đang tra ${labels(live)}` : pondering ? "Đang suy nghĩ" : "Đang đọc câu hỏi"}</span>
          </div>
        )}
        {error && <p className="agent-note error">{error}</p>}
        <div ref={end} />
      </div>
    </Drawer>
  );
}
