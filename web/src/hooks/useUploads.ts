// SPDX-License-Identifier: Apache-2.0
import { useEffect, useRef } from "react";
import { discardFiles } from "../services/files";

export function useUploads(): (id: string) => void {
  const uploaded = useRef<string[]>([]);
  const open = useRef(true);

  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
      discardFiles(uploaded.current);
    };
  }, []);

  return (id) => {
    if (open.current) {
      uploaded.current.push(id);
    } else {
      discardFiles([id]);
    }
  };
}
