// SPDX-License-Identifier: Apache-2.0
export const BANNER_WIDTH = 1600;

export interface Size {
  width: number;
  height: number;
}

export interface Band {
  top: number;
  height: number;
}

export function fitWidth({ width, height }: Size, widest = BANNER_WIDTH): Size {
  if (width <= widest) {
    return { width, height };
  }
  return { width: widest, height: Math.max(1, Math.round((height * widest) / width)) };
}

export function coverBand({ width, height }: Size, frame: number, focus: number): Band {
  const shown = Math.min(1, width / height / frame);
  return { top: (1 - shown) * (Math.min(100, Math.max(0, focus)) / 100), height: shown };
}

export interface Shrunk {
  blob: Blob;
  type: string;
  size: Size;
}

function encode(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, 0.86));
}

export async function shrinkImage(file: Blob): Promise<Shrunk> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("Không đọc được ảnh này. Hãy chọn ảnh JPEG, PNG hoặc WebP khác.");
  }
  try {
    const size = fitWidth({ width: bitmap.width, height: bitmap.height });
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, size.width, size.height);
    const webp = await encode(canvas, "image/webp");
    const blob = webp?.type === "image/webp" ? webp : await encode(canvas, "image/jpeg");
    if (!blob) {
      throw new Error("Trình duyệt không chuyển được ảnh này. Hãy chọn ảnh khác.");
    }
    return { blob, type: blob.type, size };
  } finally {
    bitmap.close();
  }
}
