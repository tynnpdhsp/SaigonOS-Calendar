// SPDX-License-Identifier: Apache-2.0
import { useEffect, useState } from "react";
import { type AgentState, agentState } from "../services/agent";

export function useAgent(): AgentState | undefined {
  const [state, setState] = useState<AgentState>();
  useEffect(() => {
    let active = true;
    agentState().then(
      (loaded) => active && setState(loaded),
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, []);
  return state;
}
