-- SPDX-License-Identifier: Apache-2.0
CREATE TABLE events (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    owner text NOT NULL DEFAULT core.uid(),
    category_id bigint NOT NULL,
    title text NOT NULL CONSTRAINT event_title CHECK (title = btrim(title) AND length(title) BETWEEN 1 AND 200 AND title !~ '[[:cntrl:]]'),
    all_day boolean NOT NULL DEFAULT false,
    starts_at timestamptz NOT NULL,
    ends_at timestamptz NOT NULL,
    place text CONSTRAINT event_place CHECK (place = btrim(place) AND length(place) BETWEEN 1 AND 300 AND place !~ '[[:cntrl:]]'),
    note text CONSTRAINT event_note CHECK (btrim(note) <> '' AND length(note) <= 4000),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT event_category FOREIGN KEY (category_id, owner) REFERENCES categories (id, owner),
    CONSTRAINT event_period CHECK (ends_at > starts_at AND ends_at - starts_at <= interval '366 days'),
    CONSTRAINT event_all_day CHECK (NOT all_day OR (
        (starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::time = '00:00'
        AND (ends_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::time = '00:00'
    ))
);
CREATE INDEX events_by_start ON events (owner, starts_at);
CREATE INDEX events_by_category ON events (category_id);

ALTER TABLE events ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_events ON events
    USING (owner = (SELECT core.uid()))
    WITH CHECK (owner = (SELECT core.uid()));

CREATE FUNCTION touch_event() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    NEW.updated_at := now();
    RETURN NEW;
END
$$;
CREATE TRIGGER touch BEFORE UPDATE ON events FOR EACH ROW EXECUTE FUNCTION touch_event();

GRANT SELECT, DELETE ON events TO calendar_user;
GRANT INSERT (category_id, title, all_day, starts_at, ends_at, place, note),
    UPDATE (category_id, title, all_day, starts_at, ends_at, place, note) ON events TO calendar_user;
