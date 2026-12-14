// SPDX-License-Identifier: Apache-2.0
import { FileSearchOutlined } from "@ant-design/icons";
import { App, Button, Input } from "antd";
import { useRef, useState } from "react";
import type { FormFill } from "../agent/form";
import type { Category, Place } from "../model/types";
import { type AgentSettings, fillFromInvitation, fillFromSentence, type FormResult } from "../services/agent";
import { INVITATION_TYPES, readInvitation } from "../services/invitation";

interface Props {
  settings: AgentSettings;
  categories: Category[];
  places: Place[];
  onFill: (fill: FormFill, file?: File) => void;
}

interface Note {
  tone: "info" | "error";
  text: string;
}

type Work = "sentence" | "invitation";

const WAITING: Record<Work, string> = {
  sentence: "Trợ lý đang đọc câu.",
  invitation: "Trợ lý đang đọc giấy mời.",
};

const DONE: Record<Work, string> = {
  sentence: "Trợ lý đã điền form. Hãy xem lại rồi bấm Thêm sự kiện.",
  invitation: "Trợ lý đã điền form và đính kèm giấy mời. Hãy xem lại rồi bấm Thêm sự kiện.",
};

export function AgentStrip({ settings, categories, places, onFill }: Props) {
  const { message } = App.useApp();
  const [sentence, setSentence] = useState("");
  const [busy, setBusy] = useState<Work>();
  const [done, setDone] = useState(false);
  const [notes, setNotes] = useState<Note[]>([]);
  const input = useRef<HTMLInputElement>(null);

  async function run(work: Work, read: () => Promise<FormResult>, file?: File) {
    setBusy(work);
    setNotes([]);
    try {
      const result = await read();
      if (!result.fill) {
        setNotes([{ tone: "info", text: result.message }]);
        return;
      }
      onFill(result.fill, file);
      message.success(DONE[work]);
      setDone(true);
      setNotes(result.fill.remarks.map((text) => ({ tone: "info", text })));
    } catch (error) {
      setNotes([{ tone: "error", text: (error as Error).message }]);
    } finally {
      setBusy(undefined);
    }
  }

  function fillSentence() {
    const text = sentence.trim();
    if (text && !busy) {
      void run("sentence", () => fillFromSentence(settings, text, categories, places));
    }
  }

  function readFile(file: File) {
    void run("invitation", async () => fillFromInvitation(settings, await readInvitation(file), categories, places), file);
  }

  if (done) {
    return (
      <>
        {notes.map((note) => (
          <p key={note.text} className="form-note">
            {note.text}
          </p>
        ))}
      </>
    );
  }

  return (
    <div className="agent-strip">
      <div className="agent-row">
        <label className="agent-label" htmlFor="agent-sentence">
          Trợ lý AI
        </label>
        <Input
          id="agent-sentence"
          value={sentence}
          onChange={(event) => setSentence(event.target.value)}
          onPressEnter={(event) => {
            event.preventDefault();
            fillSentence();
          }}
          maxLength={500}
          disabled={busy !== undefined}
          placeholder="Gõ một câu, ví dụ: Họp chi bộ 14 giờ thứ Năm tuần sau"
        />
        <Button onClick={fillSentence} loading={busy === "sentence"} disabled={!sentence.trim() || (busy !== undefined && busy !== "sentence")}>
          Điền form
        </Button>
        <Button
          icon={<FileSearchOutlined />}
          loading={busy === "invitation"}
          disabled={busy !== undefined && busy !== "invitation"}
          onClick={() => input.current?.click()}
        >
          Đọc giấy mời
        </Button>
      </div>
      {busy && <p className="agent-note">{WAITING[busy]}</p>}
      {notes.map((note) => (
        <p key={note.text} className={`agent-note ${note.tone}`}>
          {note.text}
        </p>
      ))}
      <input
        ref={input}
        type="file"
        accept={INVITATION_TYPES.join(",")}
        style={{ display: "none" }}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) {
            readFile(file);
          }
        }}
      />
    </div>
  );
}
