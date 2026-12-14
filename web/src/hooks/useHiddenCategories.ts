// SPDX-License-Identifier: Apache-2.0
import { useState } from "react";
import { HIDDEN_KEY, hiddenFrom } from "../utils/filter.ts";

export function useHiddenCategories(): [number[], (ids: number[]) => void] {
  const [hidden, setHidden] = useState(() => hiddenFrom(localStorage.getItem(HIDDEN_KEY)));
  function save(ids: number[]) {
    localStorage.setItem(HIDDEN_KEY, JSON.stringify(ids));
    setHidden(ids);
  }
  return [hidden, save];
}
