// SPDX-License-Identifier: Apache-2.0
export const VIEW_KEY = "calendar.view";
export const VIEWS = ["", "week", "day", "upcoming"];

export function rememberedView(): string {
  const value = localStorage.getItem(VIEW_KEY) ?? "";
  return VIEWS.includes(value) ? value : "";
}

export function rememberView(path: string): void {
  if (VIEWS.includes(path)) {
    localStorage.setItem(VIEW_KEY, path);
  }
}

export function dateFromUrl(): string | undefined {
  const value = new URLSearchParams(location.search).get("date") ?? "";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return undefined;
  }
  const date = new Date(`${value}T00:00:00Z`);
  const year = Number(match[1]);
  return year >= 1900 && year <= 2100 && date.toISOString().startsWith(value) ? value : undefined;
}
