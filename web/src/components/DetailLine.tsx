// SPDX-License-Identifier: Apache-2.0
import type { ReactNode } from "react";

export function DetailLine({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="detail-line">
      <span className="detail-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="detail-label">{label}:</span>
      <div className="detail-text">{children}</div>
    </div>
  );
}
