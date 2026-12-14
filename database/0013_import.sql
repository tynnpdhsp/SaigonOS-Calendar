-- SPDX-License-Identifier: Apache-2.0
ALTER TABLE events
    ADD COLUMN uid text NOT NULL DEFAULT gen_random_uuid()::text CONSTRAINT event_uid CHECK (
        octet_length(uid) BETWEEN 1 AND 1000 AND uid !~ '[[:cntrl:]]'
    );
CREATE UNIQUE INDEX event_uids ON events (owner, uid);

CREATE OR REPLACE FUNCTION occurrences(from_at timestamptz, to_at timestamptz) RETURNS SETOF calendar.events
LANGUAGE sql STABLE
SET search_path = ''
BEGIN ATOMIC
    SELECT found.*
    FROM (
        SELECT e.*
        FROM calendar.events AS e
        WHERE e.repeat IS NULL AND e.starts_at < occurrences.to_at AND e.ends_at > occurrences.from_at
        UNION ALL
        SELECT e.id, e.owner, e.category_id, e.title, e.all_day,
            o.starts_at, o.starts_at + (e.ends_at - e.starts_at),
            e.place, e.note, e.created_at, e.updated_at,
            e.repeat, e.repeat_every, e.repeat_weekdays, e.repeat_count, e.repeat_until, e.repeat_last,
            e.series_id, e.replaces, e.reminders, e.time_unknown, e.uid
        FROM calendar.events AS e
        CROSS JOIN LATERAL (
            SELECT (d.day + (e.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::time) AT TIME ZONE 'Asia/Ho_Chi_Minh' AS starts_at
            FROM calendar.repeat_days(
                (e.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,
                e.repeat, e.repeat_every, e.repeat_weekdays, e.repeat_last,
                ((occurrences.from_at - (e.ends_at - e.starts_at)) AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,
                (occurrences.to_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
            ) AS d (day)
            WHERE NOT EXISTS (SELECT FROM calendar.skipped_days AS s WHERE s.event_id = e.id AND s.day = d.day)
        ) AS o
        WHERE e.repeat IS NOT NULL
            AND e.starts_at < occurrences.to_at
            AND (e.repeat_last IS NULL
                OR e.repeat_last >= ((occurrences.from_at - (e.ends_at - e.starts_at)) AT TIME ZONE 'Asia/Ho_Chi_Minh')::date)
            AND o.starts_at < occurrences.to_at
            AND o.starts_at + (e.ends_at - e.starts_at) > occurrences.from_at
    ) AS found
    ORDER BY found.starts_at, found.id;
END;

CREATE FUNCTION import_events(events jsonb) RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    item jsonb;
    change jsonb;
    master calendar.events;
    first_day date;
    added integer := 0;
    existing integer := 0;
    failed jsonb := '[]';
    problem text;
    culprit text;
BEGIN
    IF jsonb_typeof(import_events.events) IS DISTINCT FROM 'array' THEN
        RAISE EXCEPTION 'Danh sách sự kiện cần nhập không hợp lệ' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    IF jsonb_array_length(import_events.events) > 200 THEN
        RAISE EXCEPTION 'Mỗi lần chỉ nhập được tối đa 200 sự kiện' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    FOR item IN SELECT value FROM jsonb_array_elements(import_events.events) LOOP
        IF EXISTS (
            SELECT FROM calendar.events AS e
            WHERE e.uid = item ->> 'uid' OR e.uid = item ->> 'series_uid'
        ) THEN
            existing := existing + 1;
            CONTINUE;
        END IF;
        BEGIN
            INSERT INTO calendar.events AS e (uid, category_id, title, all_day, time_unknown, starts_at, ends_at, place, note,
                repeat, repeat_every, repeat_weekdays, repeat_count, repeat_until, reminders)
            SELECT r.uid, r.category_id, r.title, coalesce(r.all_day, false), coalesce(r.time_unknown, false),
                r.starts_at, r.ends_at, r.place, r.note, r.repeat, coalesce(r.repeat_every, 1), r.repeat_weekdays,
                r.repeat_count, r.repeat_until, coalesce(r.reminders, '{}')
            FROM jsonb_populate_record(NULL::calendar.events, item) AS r
            ON CONFLICT (owner, uid) DO NOTHING
            RETURNING e.* INTO master;
            IF master.id IS NULL THEN
                existing := existing + 1;
                CONTINUE;
            END IF;
            first_day := (master.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
            INSERT INTO calendar.skipped_days (event_id, day)
            SELECT DISTINCT master.id, picked.value::date
            FROM jsonb_array_elements_text(coalesce(item -> 'skipped', '[]')) AS picked
            WHERE EXISTS (
                SELECT FROM calendar.repeat_days(first_day, master.repeat, master.repeat_every, master.repeat_weekdays,
                    master.repeat_last, picked.value::date, picked.value::date)
            ) AND master.repeat IS NOT NULL;
            FOR change IN SELECT value FROM jsonb_array_elements(coalesce(item -> 'changed', '[]')) LOOP
                INSERT INTO calendar.events (category_id, title, all_day, time_unknown, starts_at, ends_at, place, note, reminders,
                    series_id, replaces)
                SELECT c.category_id, c.title, coalesce(c.all_day, false), coalesce(c.time_unknown, false), c.starts_at, c.ends_at,
                    c.place, c.note, coalesce(c.reminders, '{}'), CASE WHEN fits.ok THEN master.id END, CASE WHEN fits.ok THEN c.replaces END
                FROM jsonb_populate_record(NULL::calendar.events, change) AS c
                CROSS JOIN LATERAL (
                    SELECT master.repeat IS NOT NULL AND c.replaces IS NOT NULL AND EXISTS (
                        SELECT FROM calendar.repeat_days(first_day, master.repeat, master.repeat_every, master.repeat_weekdays,
                            master.repeat_last, c.replaces, c.replaces)
                    ) AS ok
                ) AS fits;
            END LOOP;
            added := added + 1;
        EXCEPTION WHEN data_exception OR integrity_constraint_violation THEN
            GET STACKED DIAGNOSTICS problem = MESSAGE_TEXT, culprit = CONSTRAINT_NAME;
            failed := failed || jsonb_build_object('uid', item ->> 'uid', 'error', problem, 'constraint', nullif(culprit, ''));
        END;
    END LOOP;
    RETURN jsonb_build_object('added', added, 'existing', existing, 'failed', failed);
END
$$;

GRANT INSERT (uid) ON events TO calendar_user;
GRANT EXECUTE ON FUNCTION import_events(jsonb) TO calendar_user;
