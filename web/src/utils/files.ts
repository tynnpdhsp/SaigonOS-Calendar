// SPDX-License-Identifier: Apache-2.0
import { NBSP } from "./text.ts";

export const MAX_ATTACHMENTS = 10;

export const FILE_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  txt: "text/plain",
  csv: "text/csv",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

export const FILE_ACCEPT = Object.keys(FILE_TYPES)
  .map((extension) => `.${extension}`)
  .join(",");

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

export type FileKind = "pdf" | "image" | "word" | "excel" | "text";

export type ViewKind = "image" | "text" | "pdf";

export const LONGEST_TEXT = 200_000;

export function fileType(name: string): string | undefined {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? FILE_TYPES[name.slice(dot + 1).toLowerCase()] : undefined;
}

export function fileKind(type: string): FileKind {
  if (type === "application/pdf") {
    return "pdf";
  }
  if (type.startsWith("image/")) {
    return "image";
  }
  if (type.includes("wordprocessingml")) {
    return "word";
  }
  if (type.includes("spreadsheetml") || type === "text/csv") {
    return "excel";
  }
  return "text";
}

export function viewKind(type: string): ViewKind | undefined {
  if (type === "application/pdf") {
    return "pdf";
  }
  if (IMAGE_TYPES.includes(type)) {
    return "image";
  }
  return type === "text/plain" || type === "text/csv" ? "text" : undefined;
}

export function readText(bytes: ArrayBuffer): { text: string; cut: boolean } {
  const text = new TextDecoder("utf-8").decode(bytes);
  return text.length > LONGEST_TEXT ? { text: text.slice(0, LONGEST_TEXT), cut: true } : { text, cut: false };
}

export function sizeText(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes}${NBSP}B`;
  }
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)}${NBSP}KB`;
  }
  return `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")}${NBSP}MB`;
}

export function sameFiles(first: string[], second: string[]): boolean {
  return first.length === second.length && first.every((id, index) => id === second[index]);
}
