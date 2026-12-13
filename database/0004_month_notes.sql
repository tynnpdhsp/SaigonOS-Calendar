-- SPDX-License-Identifier: Apache-2.0
CREATE TABLE month_notes (
    owner text NOT NULL DEFAULT core.uid(),
    month date NOT NULL CONSTRAINT month_note_month CHECK (extract(day FROM month) = 1),
    content text NOT NULL CONSTRAINT month_note_content CHECK (content = btrim(content) AND length(content) BETWEEN 1 AND 2000),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT month_note_key PRIMARY KEY (owner, month)
);

ALTER TABLE month_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_month_notes ON month_notes
    USING (owner = (SELECT core.uid()))
    WITH CHECK (owner = (SELECT core.uid()));

CREATE FUNCTION touch_month_note() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    NEW.updated_at := now();
    RETURN NEW;
END
$$;
CREATE TRIGGER touch BEFORE UPDATE ON month_notes FOR EACH ROW EXECUTE FUNCTION touch_month_note();

CREATE FUNCTION save_month_note(month date, content text) RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    text_value text := nullif(btrim(save_month_note.content), '');
BEGIN
    IF text_value IS NULL THEN
        DELETE FROM calendar.month_notes AS n WHERE n.month = save_month_note.month;
    ELSE
        INSERT INTO calendar.month_notes AS n (month, content)
        VALUES (save_month_note.month, text_value)
        ON CONFLICT ON CONSTRAINT month_note_key DO UPDATE SET content = excluded.content;
    END IF;
END
$$;

GRANT SELECT, DELETE ON month_notes TO calendar_user;
GRANT INSERT (month, content), UPDATE (content) ON month_notes TO calendar_user;
GRANT EXECUTE ON FUNCTION save_month_note(date, text) TO calendar_user;
