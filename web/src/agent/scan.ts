// SPDX-License-Identifier: Apache-2.0
export const TEXT_PAGES = 4;
export const SCAN_PAGES = 2;
export const TEXT_LIMIT = 20_000;
export const IMAGE_BUDGET = 850_000;
export const READ_LIMIT = 20 * 1024 * 1024;
export const ATTEMPTS = [
  { side: 1600, quality: 0.82 },
  { side: 1400, quality: 0.75 },
  { side: 1200, quality: 0.7 },
  { side: 1000, quality: 0.65 },
];
const FIRST_PAGE_LETTERS = 300;
const VIETNAMESE_SHARE = 0.15;
const LETTER = /\p{L}/gu;
const VIETNAMESE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/giu;

export interface Size {
  width: number;
  height: number;
}

export function fitSide({ width, height }: Size, longest: number): Size {
  const scale = Math.min(1, longest / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export function readableText(pages: string[]): boolean {
  const first = pages[0] ?? "";
  const letters = first.match(LETTER)?.length ?? 0;
  const vietnamese = first.match(VIETNAMESE)?.length ?? 0;
  return letters >= FIRST_PAGE_LETTERS && vietnamese / letters >= VIETNAMESE_SHARE;
}

export function joinPages(pages: string[]): string {
  const text = pages
    .map((page) => page.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim())
    .filter(Boolean)
    .join("\n\n");
  return text.length > TEXT_LIMIT ? text.slice(0, TEXT_LIMIT) : text;
}

export function pagesWithin(lengths: number[], budget = IMAGE_BUDGET): number {
  let used = 0;
  let count = 0;
  for (const length of lengths) {
    if (used + length > budget) {
      break;
    }
    used += length;
    count += 1;
  }
  return count;
}
