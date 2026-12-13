// SPDX-License-Identifier: Apache-2.0
export const NBSP = "\u00a0";

export function plain(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase().trim();
}

export function matches(query: string, ...fields: (string | null | undefined)[]): boolean {
  const wanted = plain(query);
  return wanted === "" || fields.some((field) => field !== null && field !== undefined && plain(field).includes(wanted));
}
