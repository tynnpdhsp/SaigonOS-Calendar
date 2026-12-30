-- SPDX-License-Identifier: Apache-2.0
CREATE SCHEMA core;

CREATE TABLE core.audit_log (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    actor text,
    db_role text NOT NULL,
    table_schema text NOT NULL,
    table_name text NOT NULL,
    operation text NOT NULL,
    old_row jsonb,
    new_row jsonb
);

CREATE FUNCTION core.claims() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
RETURN nullif(pg_catalog.current_setting('request.jwt.claims', true), '')::jsonb;

CREATE FUNCTION core.seal_claims() RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
END
$$;

CREATE FUNCTION core.uid() RETURNS text
LANGUAGE sql STABLE
RETURN core.claims() ->> 'sub';

CREATE FUNCTION core.calling_app() RETURNS text
LANGUAGE sql STABLE
RETURN core.claims() ->> 'azp';

CREATE FUNCTION core.has_role(role text) RETURNS boolean
LANGUAGE sql STABLE
RETURN coalesce(core.claims() -> 'realm_access' -> 'roles' ? role, false);

CREATE FUNCTION core.unit() RETURNS text
LANGUAGE sql STABLE
RETURN core.claims() ->> 'unit';

CREATE FUNCTION core.audit() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    INSERT INTO core.audit_log (actor, db_role, table_schema, table_name, operation, old_row, new_row)
    VALUES (
        core.uid(),
        coalesce(nullif(pg_catalog.current_setting('role'), 'none'), session_user),
        TG_TABLE_SCHEMA,
        TG_TABLE_NAME,
        TG_OP,
        CASE WHEN TG_OP <> 'INSERT' THEN to_jsonb(OLD) END,
        CASE WHEN TG_OP <> 'DELETE' THEN to_jsonb(NEW) END
    );
    RETURN NULL;
END
$$;

CREATE FUNCTION core.append_only() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'Bảng %.% chỉ cho phép thêm dòng, không cho phép %', TG_TABLE_SCHEMA, TG_TABLE_NAME, TG_OP;
END
$$;

CREATE TABLE core.sent (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    channel text NOT NULL,
    recipient text NOT NULL,
    dedup_key text NOT NULL,
    title text NOT NULL,
    body text,
    link text,
    personal boolean NOT NULL DEFAULT false
);

CREATE FUNCTION core.check_message(dedup_key text, title text, body text, link text) RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF dedup_key IS NULL OR length(dedup_key) NOT BETWEEN 1 AND 255 THEN
        RAISE EXCEPTION 'Khóa chống trùng không hợp lệ';
    END IF;
    IF title IS NULL OR title !~ '[^[:space:]]' OR title ~ '[[:cntrl:]]' OR length(title) > 200 THEN
        RAISE EXCEPTION 'Tiêu đề không hợp lệ';
    END IF;
    IF length(body) > 2000 THEN
        RAISE EXCEPTION 'Nội dung dài quá 2000 ký tự';
    END IF;
    IF link !~ '^/([^/\\]|$)' OR link ~ '[[:cntrl:]]' OR length(link) > 1000 THEN
        RAISE EXCEPTION 'Đường dẫn % không hợp lệ', quote_literal(link);
    END IF;
END
$$;

CREATE FUNCTION core.notify(
    recipient text,
    dedup_key text,
    title text,
    body text DEFAULT NULL,
    link text DEFAULT NULL,
    telegram boolean DEFAULT false,
    telegram_personal boolean DEFAULT false
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    PERFORM core.check_message(dedup_key, title, body, link);
    INSERT INTO core.sent (channel, recipient, dedup_key, title, body, link, personal)
    VALUES ('notify', recipient, dedup_key, title, body, link, telegram_personal);
    RETURN gen_random_uuid();
END
$$;

CREATE FUNCTION core.send_email(address text, dedup_key text, title text, body text DEFAULT NULL, link text DEFAULT NULL)
RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    found bigint;
BEGIN
    IF address IS NULL OR length(address) > 254 OR address !~ ('^[A-Za-z0-9.!#$%&''*+/=?^_`{|}~-]+'
        '@[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?(\.[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*$')
    THEN
        RAISE EXCEPTION 'Địa chỉ email % không hợp lệ', coalesce(quote_literal(address), 'NULL');
    END IF;
    PERFORM core.check_message(dedup_key, title, body, link);
    INSERT INTO core.sent (channel, recipient, dedup_key, title, body, link)
    VALUES ('email', address, dedup_key, title, body, link)
    RETURNING id INTO found;
    RETURN found;
END
$$;

CREATE TABLE core.files (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    owner text NOT NULL DEFAULT core.uid(),
    name text NOT NULL,
    type text NOT NULL,
    size bigint NOT NULL,
    status text NOT NULL DEFAULT 'pending_upload' CHECK (status IN ('pending_upload', 'pending_scan', 'clean', 'infected')),
    created_at timestamptz NOT NULL DEFAULT now(),
    app text DEFAULT core.calling_app()
);
ALTER TABLE core.files ENABLE ROW LEVEL SECURITY;
CREATE POLICY owner_reads ON core.files FOR SELECT TO authenticated USING (owner = (SELECT core.uid()));
GRANT SELECT ON core.files TO authenticated;

CREATE FUNCTION core.delete_file(file_id uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    DELETE FROM core.files
    WHERE files.id = delete_file.file_id
        AND files.owner = core.uid()
        AND files.app = core.calling_app();
    RETURN FOUND;
END
$$;
REVOKE EXECUTE ON FUNCTION core.delete_file(uuid) FROM PUBLIC;

GRANT USAGE ON SCHEMA core TO authenticated, calendar, workflow;
GRANT EXECUTE ON FUNCTION core.notify(text, text, text, text, text, boolean, boolean),
    core.send_email(text, text, text, text, text) TO calendar, calendar_user, workflow;
REVOKE EXECUTE ON FUNCTION core.check_message(text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION core.audit(), core.append_only() TO calendar;
GRANT EXECUTE ON FUNCTION core.delete_file(uuid) TO calendar, calendar_user;

CREATE SCHEMA calendar AUTHORIZATION calendar;
GRANT USAGE ON SCHEMA calendar TO calendar_user, workflow;
ALTER DEFAULT PRIVILEGES FOR ROLE calendar REVOKE EXECUTE ON ROUTINES FROM PUBLIC;

REVOKE EXECUTE ON FUNCTION pg_catalog.set_config(text, text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION pg_catalog.set_config(text, text, boolean) TO authenticator;
