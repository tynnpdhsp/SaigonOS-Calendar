-- SPDX-License-Identifier: Apache-2.0
ALTER TABLE categories
    ADD COLUMN reminders integer[] NOT NULL DEFAULT '{15}' CONSTRAINT category_reminders CHECK (
        cardinality(reminders) <= 5 AND array_position(reminders, NULL) IS NULL
        AND 0 <= ALL (reminders) AND 10080 >= ALL (reminders)
    ),
    ADD COLUMN all_day_reminders integer[] NOT NULL DEFAULT '{}' CONSTRAINT category_all_day_reminders CHECK (
        cardinality(all_day_reminders) <= 5 AND array_position(all_day_reminders, NULL) IS NULL
        AND -1440 < ALL (all_day_reminders) AND 10080 >= ALL (all_day_reminders)
    );
UPDATE categories SET reminders = '{}' WHERE name = 'Ghi chú';

ALTER TABLE events
    ADD COLUMN reminders integer[] NOT NULL DEFAULT '{}' CONSTRAINT event_reminders CHECK (
        cardinality(reminders) <= 5 AND array_position(reminders, NULL) IS NULL
        AND CASE WHEN all_day THEN -1440 ELSE -1 END < ALL (reminders) AND 10080 >= ALL (reminders)
    );
CREATE INDEX events_with_reminders ON events (starts_at) WHERE reminders <> '{}';

CREATE FUNCTION tidy_event_reminders() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF NEW.reminders IS NOT NULL THEN
        NEW.reminders := ARRAY(SELECT DISTINCT minutes FROM unnest(NEW.reminders) AS minutes ORDER BY minutes);
    END IF;
    RETURN NEW;
END
$$;
CREATE TRIGGER tidy_reminders BEFORE INSERT OR UPDATE OF reminders ON events
    FOR EACH ROW EXECUTE FUNCTION tidy_event_reminders();

CREATE FUNCTION tidy_category_reminders() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF NEW.reminders IS NOT NULL THEN
        NEW.reminders := ARRAY(SELECT DISTINCT minutes FROM unnest(NEW.reminders) AS minutes ORDER BY minutes);
    END IF;
    IF NEW.all_day_reminders IS NOT NULL THEN
        NEW.all_day_reminders := ARRAY(SELECT DISTINCT minutes FROM unnest(NEW.all_day_reminders) AS minutes ORDER BY minutes);
    END IF;
    RETURN NEW;
END
$$;
CREATE TRIGGER tidy_reminders BEFORE INSERT OR UPDATE OF reminders, all_day_reminders ON categories
    FOR EACH ROW EXECUTE FUNCTION tidy_category_reminders();

CREATE OR REPLACE FUNCTION prepare_calendar() RETURNS void
LANGUAGE sql
SET search_path = ''
BEGIN ATOMIC
    INSERT INTO calendar.categories (name, color, reminders)
    SELECT defaults.name, defaults.color, defaults.reminders
    FROM (VALUES
        ('Công việc', '#047857', '{15}'::integer[]),
        ('Cá nhân', '#0e7490', '{15}'::integer[]),
        ('Gia đình', '#b45309', '{15}'::integer[]),
        ('Ghi chú', '#475569', '{}'::integer[])
    ) AS defaults (name, color, reminders)
    WHERE core.uid() IS NOT NULL AND NOT EXISTS (SELECT FROM calendar.categories)
    ON CONFLICT DO NOTHING;
END;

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
            e.series_id, e.replaces, e.reminders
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

CREATE TABLE settings (
    owner text PRIMARY KEY DEFAULT core.uid(),
    morning_at time CONSTRAINT setting_morning_at CHECK (extract(second FROM morning_at) = 0),
    week_start smallint NOT NULL DEFAULT 1 CONSTRAINT setting_week_start CHECK (week_start IN (1, 7)),
    email_reminders boolean NOT NULL DEFAULT false,
    email text CONSTRAINT setting_email CHECK (
        length(email) <= 254 AND email ~ ('^[A-Za-z0-9.!#$%&''*+/=?^_`{|}~-]+'
            '@[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?(\.[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*$')
    ),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT setting_email_reminders CHECK (email_reminders = (email IS NOT NULL))
);

ALTER TABLE settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_settings ON settings
    USING (owner = (SELECT core.uid()))
    WITH CHECK (owner = (SELECT core.uid()));

CREATE FUNCTION take_email() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    claims jsonb := core.claims();
BEGIN
    NEW.updated_at := now();
    NEW.email := NULL;
    IF NEW.email_reminders THEN
        IF claims ->> 'email' IS NULL OR claims ->> 'email_verified' IS DISTINCT FROM 'true' THEN
            RAISE EXCEPTION 'Tài khoản chưa có email đã xác minh nên chưa nhận lời nhắc qua email được'
                USING ERRCODE = 'check_violation';
        END IF;
        NEW.email := claims ->> 'email';
    END IF;
    RETURN NEW;
END
$$;
CREATE TRIGGER take_email BEFORE INSERT OR UPDATE ON settings FOR EACH ROW EXECUTE FUNCTION take_email();

CREATE FUNCTION save_settings(morning_at time, week_start smallint, email_reminders boolean) RETURNS void
LANGUAGE sql
SET search_path = ''
BEGIN ATOMIC
    INSERT INTO calendar.settings AS s (morning_at, week_start, email_reminders)
    VALUES (save_settings.morning_at, save_settings.week_start, save_settings.email_reminders)
    ON CONFLICT ON CONSTRAINT settings_pkey DO UPDATE
    SET morning_at = excluded.morning_at, week_start = excluded.week_start, email_reminders = excluded.email_reminders;
END;

CREATE TABLE reminder_runs (
    single boolean PRIMARY KEY DEFAULT true CONSTRAINT reminder_run_single CHECK (single),
    ran_at timestamptz NOT NULL
);
ALTER TABLE reminder_runs ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION day_text(day date, today date) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
RETURN CASE day_text.day - day_text.today WHEN 0 THEN 'hôm nay, ' WHEN 1 THEN 'ngày mai, ' ELSE '' END
    || (ARRAY['thứ Hai', 'thứ Ba', 'thứ Tư', 'thứ Năm', 'thứ Sáu', 'thứ Bảy', 'Chủ Nhật'])[extract(isodow FROM day_text.day)::integer]
    || ', ' || to_char(day_text.day, 'DD/MM/YYYY');

CREATE FUNCTION when_text(starts_at timestamptz, ends_at timestamptz, all_day boolean, today date) RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    first_day date := (when_text.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
    last_day date := ((when_text.ends_at - interval '1 microsecond') AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
    opening text := calendar.day_text(first_day, when_text.today);
    begins text := to_char(when_text.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'HH24:MI');
    finishes text := to_char(when_text.ends_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'HH24:MI');
BEGIN
    RETURN upper(left(opening, 1)) || substr(opening, 2) || ': ' || CASE
        WHEN when_text.all_day AND last_day = first_day THEN 'cả ngày'
        WHEN when_text.all_day THEN 'cả ngày, đến hết ' || calendar.day_text(last_day, NULL)
        WHEN last_day = first_day THEN begins || '–' || finishes
        ELSE 'từ ' || begins || ' đến ' || finishes || ' ' || calendar.day_text(last_day, NULL)
    END || '.';
END
$$;

CREATE FUNCTION lunar_text(day date) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
RETURN (
    SELECT format(
        'Ngày %s tháng %s%s năm %s %s âm lịch',
        l.day,
        l.month,
        CASE WHEN l.leap THEN ' nhuận' ELSE '' END,
        (ARRAY['Canh', 'Tân', 'Nhâm', 'Quý', 'Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ'])[l.year % 10 + 1],
        (ARRAY['Thân', 'Dậu', 'Tuất', 'Hợi', 'Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi'])[l.year % 12 + 1]
    )
    FROM calendar.lunar_date(lunar_text.day) AS l
);

CREATE FUNCTION morning_text(person text, day date) RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    opens timestamptz := morning_text.day::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh';
    closes timestamptz := (morning_text.day + 1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh';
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
        SELECT e.title, e.place, e.all_day, o.starts_at, o.starts_at + (e.ends_at - e.starts_at) AS ends_at
        FROM calendar.events AS e
        CROSS JOIN LATERAL (
            SELECT e.starts_at WHERE e.repeat IS NULL
            UNION ALL
            SELECT (d.day + (e.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::time) AT TIME ZONE 'Asia/Ho_Chi_Minh'
            FROM calendar.repeat_days(
                (e.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,
                e.repeat, e.repeat_every, e.repeat_weekdays, e.repeat_last,
                ((opens - (e.ends_at - e.starts_at)) AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,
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
        ORDER BY (e.all_day OR o.starts_at < opens OR o.starts_at + (e.ends_at - e.starts_at) > closes) DESC, o.starts_at, e.id
    LOOP
        total := total + 1;
        line := CASE
            WHEN item.all_day OR (item.starts_at < opens AND item.ends_at > closes) THEN 'Cả ngày'
            WHEN item.starts_at >= opens AND item.ends_at <= closes THEN
                to_char(item.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'HH24:MI') || '–'
                    || to_char(item.ends_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'HH24:MI')
            WHEN item.starts_at >= opens THEN 'Từ ' || to_char(item.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'HH24:MI')
            ELSE 'Đến ' || to_char(item.ends_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'HH24:MI')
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

CREATE FUNCTION send_reminders_at(from_at timestamptz, to_at timestamptz) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    today date := (send_reminders_at.to_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
    due record;
    dedup text;
    heading text;
    message text;
    target text;
    sent_reminders integer := 0;
    sent_mornings integer := 0;
BEGIN
    FOR due IN
        SELECT e.id, e.owner, e.title, e.all_day, e.place, o.starts_at,
            o.starts_at + (e.ends_at - e.starts_at) AS ends_at, r.minutes, s.email
        FROM calendar.events AS e
        CROSS JOIN LATERAL (SELECT min(m) AS lo, max(m) AS hi FROM unnest(e.reminders) AS m) AS span
        CROSS JOIN LATERAL (
            SELECT e.starts_at WHERE e.repeat IS NULL
            UNION ALL
            SELECT (d.day + (e.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::time) AT TIME ZONE 'Asia/Ho_Chi_Minh'
            FROM calendar.repeat_days(
                (e.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,
                e.repeat, e.repeat_every, e.repeat_weekdays, e.repeat_last,
                ((send_reminders_at.from_at + make_interval(mins => span.lo)) AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,
                ((send_reminders_at.to_at + make_interval(mins => span.hi)) AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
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
        message := calendar.when_text(due.starts_at, due.ends_at, due.all_day, today)
            || coalesce(E'\nĐịa điểm: ' || due.place || '.', '');
        target := '/apps/calendar/?ngay=' || to_char(due.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD');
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
                (send_reminders_at.from_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date::timestamp,
                today::timestamp,
                interval '1 day'
            ) AS g
        ) AS d
        WHERE s.morning_at IS NOT NULL
            AND (d.day + s.morning_at) AT TIME ZONE 'Asia/Ho_Chi_Minh' > greatest(send_reminders_at.from_at, s.updated_at)
            AND (d.day + s.morning_at) AT TIME ZONE 'Asia/Ho_Chi_Minh' <= send_reminders_at.to_at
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

CREATE FUNCTION send_reminders(variables jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    moment timestamptz := now();
    previous timestamptz;
BEGIN
    INSERT INTO calendar.reminder_runs (ran_at) VALUES (moment - interval '1 minute')
    ON CONFLICT ON CONSTRAINT reminder_runs_pkey DO NOTHING;
    SELECT r.ran_at INTO previous FROM calendar.reminder_runs AS r FOR UPDATE;
    IF previous >= moment THEN
        RETURN jsonb_build_object('reminders', 0, 'mornings', 0);
    END IF;
    UPDATE calendar.reminder_runs SET ran_at = moment;
    RETURN calendar.send_reminders_at(greatest(previous, moment - interval '6 hours'), moment);
END
$$;

GRANT SELECT ON settings TO calendar_user;
GRANT INSERT (morning_at, week_start, email_reminders), UPDATE (morning_at, week_start, email_reminders) ON settings TO calendar_user;
GRANT INSERT (reminders), UPDATE (reminders) ON events TO calendar_user;
GRANT INSERT (reminders, all_day_reminders), UPDATE (reminders, all_day_reminders) ON categories TO calendar_user;
GRANT EXECUTE ON FUNCTION save_settings(time, smallint, boolean) TO calendar_user;
GRANT EXECUTE ON FUNCTION send_reminders(jsonb) TO workflow;
