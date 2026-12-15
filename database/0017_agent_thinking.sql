-- SPDX-License-Identifier: Apache-2.0
ALTER TABLE agent_calls
    DROP CONSTRAINT agent_call_feature,
    ADD CONSTRAINT agent_call_feature CHECK (feature IN ('sentence', 'invitation', 'assistant', 'thinking'));
