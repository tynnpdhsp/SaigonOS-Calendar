-- SPDX-License-Identifier: Apache-2.0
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
    line := CASE
        WHEN total = 0 THEN 'Chưa có sự kiện'
        WHEN shown < total THEN format('Và %s sự kiện khác', total - shown)
    END;
    IF line IS NOT NULL THEN
        lines := lines || line;
        used := used + 1 + length(line);
    END IF;
    total := 0;
    shown := 0;
    crowded := false;
    FOR item IN
        SELECT t.title, t.due_date, t.due_time
        FROM calendar.tasks AS t
        WHERE t.owner = morning_text.person AND t.done_at IS NULL AND t.due_date <= morning_text.day
        ORDER BY t.due_date = morning_text.day DESC, t.due_date, t.due_time NULLS LAST, t.id
    LOOP
        total := total + 1;
        line := CASE
            WHEN item.due_date < morning_text.day THEN 'Trễ hạn từ ' || to_char(
                item.due_date,
                CASE WHEN extract(year FROM item.due_date) = extract(year FROM morning_text.day) THEN 'DD/MM' ELSE 'DD/MM/YYYY' END
            )
            WHEN item.due_time IS NULL THEN 'Hạn hôm nay'
            ELSE 'Hạn ' || to_char(item.due_time, 'HH24:MI')
        END || ': ' || item.title;
        IF NOT crowded AND used + 1 + length(line) <= 1900 THEN
            lines := lines || line;
            used := used + 1 + length(line);
            shown := shown + 1;
        ELSE
            crowded := true;
        END IF;
    END LOOP;
    IF shown < total THEN
        lines := lines || format('Và %s việc khác', total - shown);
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
        SELECT t.id, t.owner, t.title, t.due_date, t.due_time, b.due_at, r.minutes, s.email
        FROM calendar.tasks AS t
        CROSS JOIN LATERAL (SELECT (t.due_date + coalesce(t.due_time, TIME '00:00')) AT TIME ZONE INTERVAL '07:00' AS due_at) AS b
        CROSS JOIN LATERAL unnest(t.reminders) AS r (minutes)
        LEFT JOIN calendar.settings AS s ON s.owner = t.owner AND s.email_reminders
        WHERE t.done_at IS NULL
            AND t.reminders <> '{}'
            AND t.due_date BETWEEN (send_reminders_at.from_at AT TIME ZONE INTERVAL '07:00')::date - 2
                AND (send_reminders_at.to_at AT TIME ZONE INTERVAL '07:00')::date + 8
            AND b.due_at - make_interval(mins => r.minutes) > greatest(send_reminders_at.from_at, t.updated_at)
            AND b.due_at - make_interval(mins => r.minutes) <= send_reminders_at.to_at
        ORDER BY b.due_at - make_interval(mins => r.minutes), t.id, r.minutes
    LOOP
        dedup := format('viec:%s:%s:%s', due.id, to_char(due.due_at AT TIME ZONE 'UTC', 'YYYYMMDD"T"HH24MI'), due.minutes);
        heading := left('Nhắc việc: ' || due.title, 200);
        message := 'Hạn: ' || coalesce(to_char(due.due_time, 'HH24:MI') || ' ', '') || calendar.day_text(due.due_date, today) || '.';
        target := '/apps/calendar/tasks?viec=' || due.id;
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
