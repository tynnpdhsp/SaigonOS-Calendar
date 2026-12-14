// SPDX-License-Identifier: Apache-2.0
export interface Reasoned {
  title: string;
  reason: string;
}

export interface ReasonGroup {
  reason: string;
  titles: string[];
}

export function groupReasons(items: Reasoned[]): ReasonGroup[] {
  const groups = new Map<string, string[]>();
  for (const item of items) {
    groups.set(item.reason, [...(groups.get(item.reason) ?? []), item.title]);
  }
  return [...groups].map(([reason, titles]) => ({ reason, titles }));
}

export function titleList(titles: string[], limit = 5): string {
  const named = titles.slice(0, limit).join(", ");
  return titles.length > limit ? `${named} và ${titles.length - limit} sự kiện khác` : named;
}
