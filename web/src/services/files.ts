// SPDX-License-Identifier: Apache-2.0
import { core, rpc, upload } from "./api";

export type FileStatus = "pending_upload" | "pending_scan" | "clean" | "infected";
export type UploadStage = "uploading" | "scanning";

export interface StoredFile {
  id: string;
  name: string;
  type: string;
  size: number;
  status: FileStatus;
}

const CHECK_EVERY = 1000;
const LONGEST_SCAN = 120_000;
const images = new Map<string, Promise<string>>();

function pause(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export async function uploadFile(
  body: Blob,
  name: string,
  type: string,
  onDeclared: (id: string) => void,
  onStage: (stage: UploadStage) => void,
): Promise<StoredFile> {
  onStage("uploading");
  const declared = await core<StoredFile & { upload_url: string }>("files", {
    method: "POST",
    body: JSON.stringify({ name, type, size: body.size }),
  });
  onDeclared(declared.id);
  await upload(declared.upload_url, body);
  onStage("scanning");
  const started = Date.now();
  for (;;) {
    const file = await core<StoredFile>(`files/${declared.id}`);
    if (file.status === "clean" || file.status === "infected") {
      return file;
    }
    if (Date.now() - started > LONGEST_SCAN) {
      throw new Error("Hệ thống chưa quét mã độc xong sau 2 phút. Hãy thử lại sau.");
    }
    await pause(CHECK_EVERY);
  }
}

export function discardFiles(ids: string[]): void {
  if (ids.length > 0) {
    rpc("discard_files", { files: ids }).catch(() => undefined);
  }
}

async function downloadUrl(id: string): Promise<string> {
  return (await core<{ download_url: string }>(`files/${id}/download-url`, { method: "POST" })).download_url;
}

export async function downloadFile(id: string): Promise<void> {
  window.location.assign(await downloadUrl(id));
}

export async function fileBlob(id: string): Promise<Blob> {
  const reply = await fetch(await downloadUrl(id));
  if (!reply.ok) {
    throw new Error("Không tải được file. Hãy tải lại trang rồi thử lại.");
  }
  return reply.blob();
}

export async function showPdf(id: string, tab: Window): Promise<void> {
  const blob = await fileBlob(id);
  const url = URL.createObjectURL(new Blob([blob], { type: "application/pdf" }));
  tab.location.href = url;
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

async function loadImage(id: string): Promise<string> {
  return URL.createObjectURL(await fileBlob(id));
}

export function imageUrl(id: string): Promise<string> {
  let found = images.get(id);
  if (!found) {
    found = loadImage(id);
    found.catch(() => images.delete(id));
    images.set(id, found);
  }
  return found;
}
