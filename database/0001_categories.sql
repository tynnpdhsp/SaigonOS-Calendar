-- SPDX-License-Identifier: Apache-2.0
CREATE TABLE categories (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    owner text NOT NULL DEFAULT core.uid(),
    name text NOT NULL CONSTRAINT category_name CHECK (name = btrim(name) AND length(name) BETWEEN 1 AND 60 AND name !~ '[[:cntrl:]]'),
    color text NOT NULL CONSTRAINT category_color CHECK (color ~ '^#[0-9a-f]{6}$'),
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT category_owner UNIQUE (id, owner)
);
CREATE UNIQUE INDEX category_names ON categories (owner, lower(name));

ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_categories ON categories
    USING (owner = (SELECT core.uid()))
    WITH CHECK (owner = (SELECT core.uid()));

CREATE FUNCTION keep_one_category() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF NOT EXISTS (SELECT FROM calendar.categories AS c WHERE c.owner = OLD.owner AND c.id <> OLD.id) THEN
        RAISE EXCEPTION 'Cần giữ lại ít nhất một danh mục' USING ERRCODE = 'check_violation';
    END IF;
    RETURN OLD;
END
$$;
CREATE TRIGGER keep_one BEFORE DELETE ON categories FOR EACH ROW EXECUTE FUNCTION keep_one_category();

CREATE FUNCTION prepare_calendar() RETURNS void
LANGUAGE sql
SET search_path = ''
BEGIN ATOMIC
    INSERT INTO calendar.categories (name, color)
    SELECT defaults.name, defaults.color
    FROM (VALUES ('Công việc', '#047857'), ('Cá nhân', '#0e7490'), ('Gia đình', '#b45309'), ('Ghi chú', '#475569')) AS defaults (name, color)
    WHERE core.uid() IS NOT NULL AND NOT EXISTS (SELECT FROM calendar.categories)
    ON CONFLICT DO NOTHING;
END;

GRANT SELECT, DELETE ON categories TO calendar_user;
GRANT INSERT (name, color), UPDATE (name, color) ON categories TO calendar_user;
GRANT EXECUTE ON FUNCTION prepare_calendar() TO calendar_user;
