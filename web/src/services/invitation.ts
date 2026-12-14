// SPDX-License-Identifier: Apache-2.0
import { ATTEMPTS, fitSide, joinPages, pagesWithin, READ_LIMIT, readableText, SCAN_PAGES, type Size, TEXT_PAGES } from "../agent/scan.ts";

export type Invitation = { kind: "text"; text: string } | { kind: "images"; images: string[] };

export const INVITATION_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];

type Source = HTMLCanvasElement | ImageBitmap;

function sizeOf(source: Source): Size {
  return { width: source.width, height: source.height };
}

function encode(source: Source, side: number, quality: number): string {
  const size = fitSide(sizeOf(source), side);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, size.width, size.height);
  context.drawImage(source, 0, 0, size.width, size.height);
  return canvas.toDataURL("image/jpeg", quality);
}

function encodeAll(sources: Source[]): string[] {
  for (const { side, quality } of ATTEMPTS) {
    const images = sources.map((source) => encode(source, side, quality));
    const fitting = pagesWithin(images.map((image) => image.length));
    if (fitting === images.length || (fitting > 0 && side === ATTEMPTS.at(-1)!.side)) {
      return images.slice(0, fitting);
    }
  }
  throw new Error("Ảnh giấy mời quá lớn nên chưa gửi được. Hãy chụp lại gần hơn hoặc chọn ảnh khác.");
}

async function readImage(file: File): Promise<Invitation> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("Không đọc được ảnh này. Hãy chọn ảnh JPEG, PNG hoặc WebP khác.");
  }
  try {
    return { kind: "images", images: encodeAll([bitmap]) };
  } finally {
    bitmap.close();
  }
}

async function openPdf(file: File) {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  const task = pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    useWasm: false,
    wasmUrl: `${import.meta.env.BASE_URL}pdfjs/`,
    verbosity: 0,
  });
  try {
    return { pdf: await task.promise, close: () => task.destroy() };
  } catch (error) {
    await task.destroy();
    throw new Error(
      (error as Error).name === "PasswordException"
        ? "File PDF có mật khẩu nên trợ lý không đọc được."
        : "Không đọc được file PDF này. Hãy chọn file khác hoặc chụp ảnh giấy mời.",
    );
  }
}

async function readPdf(file: File): Promise<Invitation> {
  const { pdf, close } = await openPdf(file);
  try {
    const pages: string[] = [];
    for (let number = 1; number <= Math.min(pdf.numPages, TEXT_PAGES); number += 1) {
      const content = await (await pdf.getPage(number)).getTextContent();
      pages.push(content.items.map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : "") : "")).join(""));
    }
    if (readableText(pages)) {
      return { kind: "text", text: joinPages(pages) };
    }
    const canvases: HTMLCanvasElement[] = [];
    for (let number = 1; number <= Math.min(pdf.numPages, SCAN_PAGES); number += 1) {
      const page = await pdf.getPage(number);
      const plain = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: ATTEMPTS[0]!.side / Math.max(plain.width, plain.height) });
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      await page.render({ canvas, viewport, background: "#ffffff" }).promise;
      canvases.push(canvas);
    }
    return { kind: "images", images: encodeAll(canvases) };
  } finally {
    await close();
  }
}

export async function readInvitation(file: File): Promise<Invitation> {
  if (file.size > READ_LIMIT) {
    throw new Error("File giấy mời lớn hơn 20 MB. Hãy chọn file nhỏ hơn hoặc chụp ảnh giấy mời.");
  }
  if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
    return readPdf(file);
  }
  if (file.type.startsWith("image/")) {
    return readImage(file);
  }
  throw new Error("Hãy chọn ảnh chụp hoặc file PDF của giấy mời.");
}
