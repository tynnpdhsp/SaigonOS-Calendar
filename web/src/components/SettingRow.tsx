// SPDX-License-Identifier: Apache-2.0
import type { ReactNode } from "react";

export function SettingRow({ title, text, children }: { title: string; text: ReactNode; children: ReactNode }) {
  return (
    <div className="setting-row">
      <div className="setting-text">
        <strong>{title}</strong>
        <span>{text}</span>
      </div>
      <div className="setting-control">{children}</div>
    </div>
  );
}
