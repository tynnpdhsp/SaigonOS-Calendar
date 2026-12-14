-- SPDX-License-Identifier: Apache-2.0
CREATE TABLE agent_settings (
    single boolean PRIMARY KEY DEFAULT true CONSTRAINT agent_setting_single CHECK (single),
    enabled boolean NOT NULL DEFAULT true,
    model text NOT NULL DEFAULT 'deepseek/deepseek-v4.1-flash-1017' CONSTRAINT agent_model CHECK (
        length(model) <= 100 AND model ~ '^[a-z0-9][a-z0-9._-]*/[a-z0-9][a-z0-9._-]*(:[a-z0-9-]+)?$' AND model !~ ':free$'
    ),
    updated_at timestamptz
);
INSERT INTO agent_settings DEFAULT VALUES;

CREATE TABLE agent_calls (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    called_at timestamptz NOT NULL DEFAULT now(),
    caller text NOT NULL,
    username text NOT NULL CONSTRAINT agent_call_username CHECK (length(username) BETWEEN 1 AND 255),
    feature text NOT NULL CONSTRAINT agent_call_feature CHECK (feature IN ('sentence', 'invitation', 'assistant')),
    model text NOT NULL CONSTRAINT agent_call_model CHECK (length(model) BETWEEN 1 AND 100),
    provider text CONSTRAINT agent_call_provider CHECK (length(provider) <= 100),
    prompt_tokens integer CONSTRAINT agent_call_prompt_tokens CHECK (prompt_tokens >= 0),
    completion_tokens integer CONSTRAINT agent_call_completion_tokens CHECK (completion_tokens >= 0),
    cost numeric(12, 6) CONSTRAINT agent_call_cost CHECK (cost >= 0),
    duration_ms integer NOT NULL CONSTRAINT agent_call_duration CHECK (duration_ms >= 0),
    tools text[] NOT NULL DEFAULT '{}' CONSTRAINT agent_call_tools CHECK (cardinality(tools) <= 20),
    status text NOT NULL CONSTRAINT agent_call_status CHECK (status IN ('ok', 'error')),
    error text CONSTRAINT agent_call_error CHECK (length(error) <= 500),
    CONSTRAINT agent_call_error_status CHECK ((status = 'error') = (error IS NOT NULL))
);
CREATE INDEX agent_calls_time ON agent_calls (called_at DESC);
CREATE TRIGGER append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON agent_calls
    FOR EACH STATEMENT EXECUTE FUNCTION core.append_only();
ALTER TABLE agent_calls ENABLE ALWAYS TRIGGER append_only;

ALTER TABLE agent_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_calls ENABLE ROW LEVEL SECURITY;
CREATE POLICY everyone_reads ON agent_settings FOR SELECT USING (true);
CREATE POLICY own_or_admin ON agent_calls FOR SELECT
    USING (caller = (SELECT core.uid()) OR (SELECT core.has_role('calendar.quan-tri')));

CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON agent_settings FOR EACH ROW EXECUTE FUNCTION core.audit();
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON agent_calls FOR EACH ROW EXECUTE FUNCTION core.audit();

CREATE FUNCTION set_agent(enabled boolean, model text) RETURNS calendar.agent_settings
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    chosen text := btrim(coalesce(set_agent.model, (SELECT s.model FROM calendar.agent_settings AS s)));
    result calendar.agent_settings;
BEGIN
    IF core.uid() IS NULL OR NOT core.has_role('calendar.quan-tri') THEN
        RAISE EXCEPTION 'Chỉ quản trị viên bật, tắt trợ lý AI hoặc đổi model' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF chosen ~ ':free$' THEN
        RAISE EXCEPTION 'Không dùng model miễn phí có đuôi :free, vì nhà cung cấp có thể lưu dữ liệu để huấn luyện'
            USING ERRCODE = 'check_violation';
    END IF;
    IF length(chosen) > 100 OR chosen !~ '^[a-z0-9][a-z0-9._-]*/[a-z0-9][a-z0-9._-]*(:[a-z0-9-]+)?$' THEN
        RAISE EXCEPTION 'Tên model phải có dạng nhà phát triển/tên model, ví dụ deepseek/deepseek-v4.1-flash-1017'
            USING ERRCODE = 'check_violation';
    END IF;
    UPDATE calendar.agent_settings AS s
    SET enabled = coalesce(set_agent.enabled, s.enabled), model = chosen, updated_at = now()
    RETURNING s.* INTO result;
    RETURN result;
END
$$;

CREATE FUNCTION record_agent_call(feature text, model text, provider text, prompt_tokens integer, completion_tokens integer,
    cost numeric, duration_ms integer, tools text[], status text, error text) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    caller text := core.uid();
    recorded bigint;
BEGIN
    IF caller IS NULL THEN
        RAISE EXCEPTION 'Chỉ người đã đăng nhập mới dùng được trợ lý AI' USING ERRCODE = 'insufficient_privilege';
    END IF;
    INSERT INTO calendar.agent_calls (caller, username, feature, model, provider, prompt_tokens, completion_tokens, cost,
        duration_ms, tools, status, error)
    VALUES (caller, left(coalesce(nullif(core.claims() ->> 'preferred_username', ''), caller), 255), record_agent_call.feature,
        left(record_agent_call.model, 100), left(record_agent_call.provider, 100), record_agent_call.prompt_tokens,
        record_agent_call.completion_tokens, record_agent_call.cost, record_agent_call.duration_ms,
        coalesce(record_agent_call.tools, '{}'), record_agent_call.status, left(record_agent_call.error, 500))
    RETURNING agent_calls.id INTO recorded;
    RETURN recorded;
END
$$;

CREATE FUNCTION agent_usage(month date)
RETURNS TABLE (feature text, calls bigint, errors bigint, prompt_tokens bigint, completion_tokens bigint, cost numeric)
LANGUAGE sql STABLE
SET search_path = ''
BEGIN ATOMIC
    SELECT c.feature, count(*), count(*) FILTER (WHERE c.status = 'error'), coalesce(sum(c.prompt_tokens), 0),
        coalesce(sum(c.completion_tokens), 0), coalesce(sum(c.cost), 0)
    FROM calendar.agent_calls AS c
    WHERE c.called_at >= date_trunc('month', agent_usage.month::timestamp) AT TIME ZONE 'Asia/Ho_Chi_Minh'
        AND c.called_at < (date_trunc('month', agent_usage.month::timestamp) + interval '1 month') AT TIME ZONE 'Asia/Ho_Chi_Minh'
    GROUP BY c.feature
    ORDER BY c.feature;
END;

GRANT SELECT ON agent_settings, agent_calls TO calendar_user;
GRANT EXECUTE ON FUNCTION set_agent(boolean, text),
    record_agent_call(text, text, text, integer, integer, numeric, integer, text[], text, text),
    agent_usage(date) TO calendar_user;
