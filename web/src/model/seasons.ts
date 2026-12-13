// SPDX-License-Identifier: Apache-2.0
export type Season = "xuan" | "ha" | "thu" | "dong";

export interface Palette {
  name: string;
  title: string;
  head: string;
  line: string;
  tint: string;
}

export const SEASONS: Record<Season, Palette> = {
  xuan: { name: "Mùa xuân", title: "#9f1d45", head: "#f9d3dc", line: "#eeb4c2", tint: "#fdf2f5" },
  ha: { name: "Mùa hạ", title: "#0b6c86", head: "#c6eaf2", line: "#9dd3e1", tint: "#effafc" },
  thu: { name: "Mùa thu", title: "#843c0c", head: "#f8cbad", line: "#f1b48b", tint: "#fdf1e8" },
  dong: { name: "Mùa đông", title: "#33536b", head: "#d8e3ec", line: "#b3c6d5", tint: "#f1f5f9" },
};

export function seasonOf(month: number): Season {
  if (month >= 2 && month <= 4) {
    return "xuan";
  }
  if (month >= 5 && month <= 7) {
    return "ha";
  }
  return month >= 8 && month <= 10 ? "thu" : "dong";
}
