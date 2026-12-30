// SPDX-License-Identifier: Apache-2.0
import { CloseOutlined, LoadingOutlined, PaperClipOutlined } from "@ant-design/icons";
import { App, Button, Tooltip } from "antd";
import { useEffect, useRef } from "react";
import { uploadFile } from "../services/files";
import { FILE_ACCEPT, fileType, MAX_ATTACHMENTS, sizeText } from "../utils/files.ts";
import { FileIcon } from "./FileIcon";

export type PickedStage = "uploading" | "scanning" | "clean" | "failed";

export interface Picked {
  key: string;
  file_id?: string;
  name: string;
  type: string;
  size: number;
  stage: PickedStage;
  error?: string;
}

interface Props {
  value?: Picked[];
  onChange?: (value: Picked[]) => void;
  onUpload: (id: string) => void;
}

const WAITING: Record<string, string> = {
  uploading: "Đang tải lên",
  scanning: "Đang quét mã độc",
};

export function pendingFiles(files: Picked[]): boolean {
  return files.some((file) => file.stage === "uploading" || file.stage === "scanning");
}

export function failedFiles(files: Picked[]): boolean {
  return files.some((file) => file.stage === "failed");
}

export function addPicked(file: File, current: () => Picked[], set: (next: Picked[]) => void, onUpload: (id: string) => void): void {
  const key = crypto.randomUUID();
  const type = fileType(file.name);
  if (!type) {
    set([...current(), { key, name: file.name, type: "", size: file.size, stage: "failed", error: "Loại file này chưa được hỗ trợ" }]);
    return;
  }
  const update = (change: Partial<Picked>) => set(current().map((item) => (item.key === key ? { ...item, ...change } : item)));
  set([...current(), { key, name: file.name, type, size: file.size, stage: "uploading" }]);
  uploadFile(file, file.name, type, onUpload, (stage) => update({ stage })).then(
    (stored) => update(stored.status === "clean" ? { stage: "clean", file_id: stored.id } : { stage: "failed", error: "File có mã độc" }),
    (error: Error) => update({ stage: "failed", error: error.message }),
  );
}

export function AttachmentPicker({ value = [], onChange, onUpload }: Props) {
  const { message } = App.useApp();
  const input = useRef<HTMLInputElement>(null);
  const latest = useRef(value);
  const mounted = useRef(true);
  latest.current = value;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  function set(next: Picked[]) {
    latest.current = next;
    if (mounted.current) {
      onChange?.(next);
    }
  }

  function pick(list: FileList | null) {
    const chosen = Array.from(list ?? []);
    const room = MAX_ATTACHMENTS - latest.current.length;
    if (chosen.length > room) {
      message.warning(`Mỗi sự kiện có tối đa ${MAX_ATTACHMENTS} file đính kèm.`);
    }
    for (const file of chosen.slice(0, Math.max(0, room))) {
      addPicked(file, () => latest.current, set, onUpload);
    }
  }

  return (
    <div className="attachments">
      {value.length > 0 && (
        <ul className="file-list">
          {value.map((file) => (
            <li key={file.key} className={file.stage === "failed" ? "file-row failed" : "file-row"}>
              <FileIcon type={file.type} />
              <span className="file-name">{file.name}</span>
              <span className="file-size">{sizeText(file.size)}</span>
              {WAITING[file.stage] && (
                <span className="file-state">
                  <LoadingOutlined aria-hidden="true" /> {WAITING[file.stage]}
                </span>
              )}
              {file.error && <span className="file-state error">{file.error}</span>}
              <Tooltip title="Gỡ file">
                <Button
                  type="text"
                  size="small"
                  icon={<CloseOutlined />}
                  aria-label={`Gỡ file ${file.name}`}
                  onClick={() => set(latest.current.filter((item) => item.key !== file.key))}
                />
              </Tooltip>
            </li>
          ))}
        </ul>
      )}
      <div className="file-pick">
        <Button icon={<PaperClipOutlined />} disabled={value.length >= MAX_ATTACHMENTS} onClick={() => input.current?.click()}>
          Thêm file
        </Button>
        <span className="muted">Tối đa {MAX_ATTACHMENTS} file PDF, ảnh, Word, Excel hoặc văn bản.</span>
      </div>
      <input
        ref={input}
        type="file"
        multiple
        accept={FILE_ACCEPT}
        style={{ display: "none" }}
        onChange={(event) => {
          pick(event.target.files);
          event.target.value = "";
        }}
      />
    </div>
  );
}
