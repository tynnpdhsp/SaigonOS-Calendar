-- SPDX-License-Identifier: Apache-2.0
ALTER TABLE events
    DROP CONSTRAINT event_all_day,
    DROP CONSTRAINT event_repeat_until,
    DROP CONSTRAINT event_weekday;
ALTER TABLE events
    ADD CONSTRAINT event_all_day CHECK (NOT all_day OR (
        (starts_at AT TIME ZONE INTERVAL '07:00')::time = '00:00'
        AND (ends_at AT TIME ZONE INTERVAL '07:00')::time = '00:00'
    )),
    ADD CONSTRAINT event_repeat_until CHECK (
        repeat_until BETWEEN (starts_at AT TIME ZONE INTERVAL '07:00')::date AND DATE '2100-12-31'
    ),
    ADD CONSTRAINT event_weekday CHECK (
        repeat_weekdays IS NULL
        OR extract(isodow FROM starts_at AT TIME ZONE INTERVAL '07:00')::smallint = ANY (repeat_weekdays)
    );

CREATE OR REPLACE FUNCTION plan_repeat() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    first_day date := (NEW.starts_at AT TIME ZONE INTERVAL '07:00')::date;
BEGIN
    IF NEW.repeat_weekdays IS NOT NULL THEN
        NEW.repeat_weekdays := ARRAY(SELECT DISTINCT weekday FROM unnest(NEW.repeat_weekdays) AS weekday ORDER BY weekday);
    END IF;
    IF NEW.repeat IN ('lunar-month', 'lunar-year') AND NOT EXISTS (SELECT FROM calendar.lunar_date(first_day)) THEN
        RAISE EXCEPTION 'Lặp theo âm lịch chỉ dùng được cho ngày từ năm 1900 đến năm 2100'
            USING ERRCODE = 'check_violation';
    END IF;
    NEW.repeat_last := CASE
        WHEN NEW.repeat IS NULL THEN NULL
        WHEN NEW.repeat_until IS NOT NULL THEN NEW.repeat_until
        WHEN NEW.repeat_count IS NOT NULL THEN (
            SELECT max(counted.day)
            FROM (
                SELECT day
                FROM calendar.repeat_days(
                    first_day, NEW.repeat, NEW.repeat_every, NEW.repeat_weekdays, NULL, first_day, DATE '2100-12-31'
                ) AS day
                ORDER BY day
                LIMIT NEW.repeat_count
            ) AS counted
        )
    END;
    RETURN NEW;
END
$$;

CREATE OR REPLACE FUNCTION check_skipped_day() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    series calendar.events;
BEGIN
    SELECT * INTO series FROM calendar.events AS e WHERE e.id = NEW.event_id;
    IF series.repeat IS NULL OR NOT EXISTS (
        SELECT FROM calendar.repeat_days(
            (series.starts_at AT TIME ZONE INTERVAL '07:00')::date,
            series.repeat, series.repeat_every, series.repeat_weekdays, series.repeat_last, NEW.day, NEW.day
        )
    ) THEN
        RAISE EXCEPTION 'Sự kiện lặp lại không có lần nào vào ngày %', to_char(NEW.day, 'DD/MM/YYYY')
            USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END
$$;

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
            SELECT (d.day + (e.starts_at AT TIME ZONE INTERVAL '07:00')::time) AT TIME ZONE INTERVAL '07:00' AS starts_at
            FROM calendar.repeat_days(
                (e.starts_at AT TIME ZONE INTERVAL '07:00')::date,
                e.repeat, e.repeat_every, e.repeat_weekdays, e.repeat_last,
                ((occurrences.from_at - (e.ends_at - e.starts_at)) AT TIME ZONE INTERVAL '07:00')::date,
                (occurrences.to_at AT TIME ZONE INTERVAL '07:00')::date
            ) AS d (day)
            WHERE NOT EXISTS (SELECT FROM calendar.skipped_days AS s WHERE s.event_id = e.id AND s.day = d.day)
        ) AS o
        WHERE e.repeat IS NOT NULL
            AND e.starts_at < occurrences.to_at
            AND (e.repeat_last IS NULL
                OR e.repeat_last >= ((occurrences.from_at - (e.ends_at - e.starts_at)) AT TIME ZONE INTERVAL '07:00')::date)
            AND o.starts_at < occurrences.to_at
            AND o.starts_at + (e.ends_at - e.starts_at) > occurrences.from_at
    ) AS found
    ORDER BY found.starts_at, found.id;
END;

CREATE OR REPLACE FUNCTION when_text(starts_at timestamptz, ends_at timestamptz, all_day boolean, time_unknown boolean, today date) RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    first_day date := (when_text.starts_at AT TIME ZONE INTERVAL '07:00')::date;
    last_day date := ((when_text.ends_at - interval '1 microsecond') AT TIME ZONE INTERVAL '07:00')::date;
    opening text := calendar.day_text(first_day, when_text.today);
    begins text := to_char(when_text.starts_at AT TIME ZONE INTERVAL '07:00', 'HH24:MI');
    finishes text := to_char(when_text.ends_at AT TIME ZONE INTERVAL '07:00', 'HH24:MI');
BEGIN
    RETURN upper(left(opening, 1)) || substr(opening, 2) || ': ' || CASE
        WHEN when_text.time_unknown THEN 'chưa rõ giờ'
        WHEN when_text.all_day AND last_day = first_day THEN 'cả ngày'
        WHEN when_text.all_day THEN 'cả ngày, đến hết ' || calendar.day_text(last_day, NULL)
        WHEN last_day = first_day THEN begins || '–' || finishes
        ELSE 'từ ' || begins || ' đến ' || finishes || ' ' || calendar.day_text(last_day, NULL)
    END || '.';
END
$$;

CREATE OR REPLACE FUNCTION morning_text(person text, day date) RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    opens timestamptz := morning_text.day::timestamp AT TIME ZONE INTERVAL '07:00';
    closes timestamptz := (morning_text.day + 1)::timestamp AT TIME ZONE INTERVAL '07:00';
    lines text[] := ARRAY[calendar.lunar_text(morning_text.day)];
    used integer;
    total integer := 0;
    shown integer := 0;
    crowded boolean := false;
    item record;
    line text;
BEGIN
    FOR item IN SELECT h.name, h.kind, h.day_off FROM calendar.holidays_between(morning_text.day, morning_text.day) AS h LOOP
        lines := lines || format('%s (%s)', item.name, CASE
            WHEN item.day_off THEN 'Ngày nghỉ'
            WHEN item.kind = 'le-lon' THEN 'Ngày lễ lớn'
            WHEN item.kind = 'ky-niem' THEN 'Ngày kỷ niệm'
            WHEN item.kind = 'truyen-thong' THEN 'Lễ, tết truyền thống'
            ELSE 'Ngày đi làm'
        END);
    END LOOP;
    used := length(array_to_string(lines, E'\n'));
    FOR item IN
        SELECT e.title, e.place, e.all_day, e.time_unknown, o.starts_at, o.starts_at + (e.ends_at - e.starts_at) AS ends_at
        FROM calendar.events AS e
        CROSS JOIN LATERAL (
            SELECT e.starts_at WHERE e.repeat IS NULL
            UNION ALL
            SELECT (d.day + (e.starts_at AT TIME ZONE INTERVAL '07:00')::time) AT TIME ZONE INTERVAL '07:00'
            FROM calendar.repeat_days(
                (e.starts_at AT TIME ZONE INTERVAL '07:00')::date,
                e.repeat, e.repeat_every, e.repeat_weekdays, e.repeat_last,
                ((opens - (e.ends_at - e.starts_at)) AT TIME ZONE INTERVAL '07:00')::date,
                morning_text.day
            ) AS d (day)
            WHERE e.repeat IS NOT NULL
                AND NOT EXISTS (SELECT FROM calendar.skipped_days AS s WHERE s.event_id = e.id AND s.day = d.day)
        ) AS o (starts_at)
        WHERE e.owner = morning_text.person
            AND e.starts_at < closes
            AND (e.repeat IS NOT NULL OR e.ends_at > opens)
            AND o.starts_at < closes
            AND o.starts_at + (e.ends_at - e.starts_at) > opens
        ORDER BY ((e.all_day AND NOT e.time_unknown) OR o.starts_at < opens OR o.starts_at + (e.ends_at - e.starts_at) > closes) DESC,
            e.time_unknown DESC, o.starts_at, e.id
    LOOP
        total := total + 1;
        line := CASE
            WHEN item.time_unknown THEN 'Chưa rõ giờ'
            WHEN item.all_day OR (item.starts_at < opens AND item.ends_at > closes) THEN 'Cả ngày'
            WHEN item.starts_at >= opens AND item.ends_at <= closes THEN
                to_char(item.starts_at AT TIME ZONE INTERVAL '07:00', 'HH24:MI') || '–'
                    || to_char(item.ends_at AT TIME ZONE INTERVAL '07:00', 'HH24:MI')
            WHEN item.starts_at >= opens THEN 'Từ ' || to_char(item.starts_at AT TIME ZONE INTERVAL '07:00', 'HH24:MI')
            ELSE 'Đến ' || to_char(item.ends_at AT TIME ZONE INTERVAL '07:00', 'HH24:MI')
        END || ': ' || item.title || coalesce(', ' || item.place, '');
        IF NOT crowded AND used + 1 + length(line) <= 1900 THEN
            lines := lines || line;
            used := used + 1 + length(line);
            shown := shown + 1;
        ELSE
            crowded := true;
        END IF;
    END LOOP;
    IF total = 0 THEN
        lines := lines || 'Chưa có sự kiện'::text;
    ELSIF shown < total THEN
        lines := lines || format('Và %s sự kiện khác', total - shown);
    END IF;
    RETURN array_to_string(lines, E'\n');
END
$$;

CREATE OR REPLACE FUNCTION send_reminders_at(from_at timestamptz, to_at timestamptz) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    today date := (send_reminders_at.to_at AT TIME ZONE INTERVAL '07:00')::date;
    due record;
    dedup text;
    heading text;
    message text;
    target text;
    sent_reminders integer := 0;
    sent_mornings integer := 0;
BEGIN
    FOR due IN
        SELECT e.id, e.owner, e.title, e.all_day, e.time_unknown, e.place, o.starts_at,
            o.starts_at + (e.ends_at - e.starts_at) AS ends_at, r.minutes, s.email
        FROM calendar.events AS e
        CROSS JOIN LATERAL (SELECT min(m) AS lo, max(m) AS hi FROM unnest(e.reminders) AS m) AS span
        CROSS JOIN LATERAL (
            SELECT e.starts_at WHERE e.repeat IS NULL
            UNION ALL
            SELECT (d.day + (e.starts_at AT TIME ZONE INTERVAL '07:00')::time) AT TIME ZONE INTERVAL '07:00'
            FROM calendar.repeat_days(
                (e.starts_at AT TIME ZONE INTERVAL '07:00')::date,
                e.repeat, e.repeat_every, e.repeat_weekdays, e.repeat_last,
                ((send_reminders_at.from_at + make_interval(mins => span.lo)) AT TIME ZONE INTERVAL '07:00')::date,
                ((send_reminders_at.to_at + make_interval(mins => span.hi)) AT TIME ZONE INTERVAL '07:00')::date
            ) AS d (day)
            WHERE e.repeat IS NOT NULL
                AND NOT EXISTS (SELECT FROM calendar.skipped_days AS k WHERE k.event_id = e.id AND k.day = d.day)
        ) AS o (starts_at)
        CROSS JOIN LATERAL unnest(e.reminders) AS r (minutes)
        LEFT JOIN calendar.settings AS s ON s.owner = e.owner AND s.email_reminders
        WHERE e.reminders <> '{}'
            AND e.starts_at <= send_reminders_at.to_at + interval '7 days'
            AND (e.repeat IS NOT NULL OR e.starts_at > send_reminders_at.from_at - interval '1 day')
            AND o.starts_at - make_interval(mins => r.minutes) > greatest(send_reminders_at.from_at, e.updated_at)
            AND o.starts_at - make_interval(mins => r.minutes) <= send_reminders_at.to_at
        ORDER BY o.starts_at - make_interval(mins => r.minutes), e.id, r.minutes
    LOOP
        dedup := format('nhac:%s:%s:%s', due.id, to_char(due.starts_at AT TIME ZONE 'UTC', 'YYYYMMDD"T"HH24MI'), due.minutes);
        heading := left('Nhắc lịch: ' || due.title, 200);
        message := calendar.when_text(due.starts_at, due.ends_at, due.all_day, due.time_unknown, today)
            || coalesce(E'\nĐịa điểm: ' || due.place || '.', '');
        target := '/apps/calendar/?ngay=' || to_char(due.starts_at AT TIME ZONE INTERVAL '07:00', 'YYYY-MM-DD');
        PERFORM core.notify(due.owner, dedup, heading, message, target, telegram_personal => true);
        IF due.email IS NOT NULL THEN
            PERFORM core.send_email(due.email, dedup, heading, message, target);
        END IF;
        sent_reminders := sent_reminders + 1;
    END LOOP;
    FOR due IN
        SELECT s.owner, d.day
        FROM calendar.settings AS s
        CROSS JOIN LATERAL (
            SELECT g::date AS day
            FROM generate_series(
                (send_reminders_at.from_at AT TIME ZONE INTERVAL '07:00')::date::timestamp,
                today::timestamp,
                interval '1 day'
            ) AS g
        ) AS d
        WHERE s.morning_at IS NOT NULL
            AND (d.day + s.morning_at) AT TIME ZONE INTERVAL '07:00' > greatest(send_reminders_at.from_at, s.updated_at)
            AND (d.day + s.morning_at) AT TIME ZONE INTERVAL '07:00' <= send_reminders_at.to_at
        ORDER BY s.owner, d.day
    LOOP
        PERFORM core.notify(
            due.owner,
            'sang:' || to_char(due.day, 'YYYY-MM-DD'),
            'Lịch ' || calendar.day_text(due.day, today),
            calendar.morning_text(due.owner, due.day),
            '/apps/calendar/?ngay=' || to_char(due.day, 'YYYY-MM-DD'),
            telegram_personal => true
        );
        sent_mornings := sent_mornings + 1;
    END LOOP;
    RETURN jsonb_build_object('reminders', sent_reminders, 'mornings', sent_mornings);
END
$$;

CREATE OR REPLACE FUNCTION agent_usage(month date)
RETURNS TABLE (feature text, calls bigint, errors bigint, prompt_tokens bigint, completion_tokens bigint, cost numeric)
LANGUAGE sql STABLE
SET search_path = ''
BEGIN ATOMIC
    SELECT c.feature, count(*), count(*) FILTER (WHERE c.status = 'error'), coalesce(sum(c.prompt_tokens), 0),
        coalesce(sum(c.completion_tokens), 0), coalesce(sum(c.cost), 0)
    FROM calendar.agent_calls AS c
    WHERE c.called_at >= date_trunc('month', agent_usage.month::timestamp) AT TIME ZONE INTERVAL '07:00'
        AND c.called_at < (date_trunc('month', agent_usage.month::timestamp) + interval '1 month') AT TIME ZONE INTERVAL '07:00'
    GROUP BY c.feature
    ORDER BY c.feature;
END;

CREATE OR REPLACE FUNCTION import_events(events jsonb) RETURNS jsonb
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
            first_day := (master.starts_at AT TIME ZONE INTERVAL '07:00')::date;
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
