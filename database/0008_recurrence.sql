-- SPDX-License-Identifier: Apache-2.0
CREATE FUNCTION repeat_days(
    first_day date,
    repeat text,
    every integer,
    weekdays smallint[],
    last_day date,
    from_day date,
    to_day date
) RETURNS SETOF date
LANGUAGE plpgsql STABLE
SET search_path = ''
AS $$
DECLARE
    lo date := greatest(repeat_days.from_day, repeat_days.first_day);
    hi date := least(repeat_days.to_day, coalesce(repeat_days.last_day, DATE '2100-12-31'), DATE '2100-12-31');
    monday date := repeat_days.first_day - (extract(isodow FROM repeat_days.first_day)::integer - 1);
    first_month integer := (extract(year FROM repeat_days.first_day) * 12 + extract(month FROM repeat_days.first_day) - 1)::integer;
    start calendar.lunar_months;
    lunar_day integer;
    passed integer;
BEGIN
    IF lo > hi OR repeat_days.every IS NULL OR repeat_days.every < 1 THEN
        RETURN;
    END IF;
    IF repeat_days.repeat IS NULL THEN
        IF lo = repeat_days.first_day THEN
            RETURN NEXT repeat_days.first_day;
        END IF;
    ELSIF repeat_days.repeat = 'day' THEN
        RETURN QUERY
        SELECT repeat_days.first_day + step * repeat_days.every
        FROM generate_series(
            ceil((lo - repeat_days.first_day)::numeric / repeat_days.every)::integer,
            floor((hi - repeat_days.first_day)::numeric / repeat_days.every)::integer
        ) AS step;
    ELSIF repeat_days.repeat = 'week' THEN
        RETURN QUERY
        SELECT found.d
        FROM (
            SELECT monday + 7 * week + wd - 1 AS d
            FROM generate_series(
                ceil(floor((lo - monday)::numeric / 7) / repeat_days.every)::integer * repeat_days.every,
                floor((hi - monday)::numeric / 7)::integer,
                repeat_days.every
            ) AS week
            CROSS JOIN unnest(repeat_days.weekdays) AS wd
        ) AS found
        WHERE found.d BETWEEN lo AND hi
        ORDER BY found.d;
    ELSIF repeat_days.repeat = 'month' THEN
        RETURN QUERY
        SELECT found.d
        FROM (
            SELECT make_date(idx / 12, idx % 12 + 1, 1) + extract(day FROM repeat_days.first_day)::integer - 1 AS d, idx
            FROM generate_series(
                first_month + ceil(
                    ((extract(year FROM lo) * 12 + extract(month FROM lo) - 1) - first_month) / repeat_days.every
                )::integer * repeat_days.every,
                (extract(year FROM hi) * 12 + extract(month FROM hi) - 1)::integer,
                repeat_days.every
            ) AS idx
        ) AS found
        WHERE extract(month FROM found.d) = found.idx % 12 + 1 AND found.d BETWEEN lo AND hi
        ORDER BY found.d;
    ELSIF repeat_days.repeat = 'year' THEN
        RETURN QUERY
        SELECT found.d
        FROM (
            SELECT make_date(y, extract(month FROM repeat_days.first_day)::integer, 1)
                + extract(day FROM repeat_days.first_day)::integer - 1 AS d
            FROM generate_series(
                extract(year FROM repeat_days.first_day)::integer + ceil(
                    (extract(year FROM lo) - extract(year FROM repeat_days.first_day)) / repeat_days.every
                )::integer * repeat_days.every,
                extract(year FROM hi)::integer,
                repeat_days.every
            ) AS y
        ) AS found
        WHERE extract(month FROM found.d) = extract(month FROM repeat_days.first_day) AND found.d BETWEEN lo AND hi
        ORDER BY found.d;
    ELSIF repeat_days.repeat IN ('lunar-month', 'lunar-year') THEN
        SELECT * INTO start
        FROM calendar.lunar_months AS m
        WHERE m.starts_on <= repeat_days.first_day
        ORDER BY m.starts_on DESC
        LIMIT 1;
        IF NOT FOUND OR repeat_days.first_day >= start.starts_on + start.days THEN
            RETURN;
        END IF;
        lunar_day := repeat_days.first_day - start.starts_on + 1;
        IF repeat_days.repeat = 'lunar-month' THEN
            SELECT count(*) INTO passed
            FROM calendar.lunar_months AS m
            WHERE m.starts_on >= start.starts_on AND m.starts_on < greatest(start.starts_on, lo - 30);
            RETURN QUERY
            SELECT found.d
            FROM (
                SELECT m.starts_on + least(lunar_day, m.days) - 1 AS d,
                    passed + row_number() OVER (ORDER BY m.starts_on) - 1 AS step
                FROM calendar.lunar_months AS m
                WHERE m.starts_on BETWEEN greatest(start.starts_on, lo - 30) AND hi
            ) AS found
            WHERE found.step % repeat_days.every = 0 AND found.d BETWEEN lo AND hi
            ORDER BY found.d;
        ELSE
            RETURN QUERY
            SELECT found.d
            FROM (
                SELECT repeat_days.first_day AS d
                UNION
                SELECT m.starts_on + least(lunar_day, m.days) - 1
                FROM calendar.lunar_months AS m
                WHERE m.month = start.month AND NOT m.leap AND m.year > start.year
                    AND (m.year - start.year) % repeat_days.every = 0
                    AND m.starts_on BETWEEN lo - 30 AND hi
            ) AS found
            WHERE found.d BETWEEN lo AND hi
            ORDER BY found.d;
        END IF;
    END IF;
END
$$;

ALTER TABLE events
    ADD COLUMN repeat text CONSTRAINT event_repeat CHECK (repeat IN ('day', 'week', 'month', 'year', 'lunar-month', 'lunar-year')),
    ADD COLUMN repeat_every smallint NOT NULL DEFAULT 1 CONSTRAINT event_repeat_every CHECK (repeat_every BETWEEN 1 AND 99),
    ADD COLUMN repeat_weekdays smallint[] CONSTRAINT event_repeat_weekdays CHECK (
        cardinality(repeat_weekdays) BETWEEN 1 AND 7 AND repeat_weekdays <@ '{1,2,3,4,5,6,7}'
    ),
    ADD COLUMN repeat_count smallint CONSTRAINT event_repeat_count CHECK (repeat_count BETWEEN 2 AND 999),
    ADD COLUMN repeat_until date CONSTRAINT event_repeat_until CHECK (
        repeat_until BETWEEN (starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AND DATE '2100-12-31'
    ),
    ADD COLUMN repeat_last date,
    ADD COLUMN series_id bigint,
    ADD COLUMN replaces date,
    ADD CONSTRAINT event_owner UNIQUE (id, owner),
    ADD CONSTRAINT event_series FOREIGN KEY (series_id, owner) REFERENCES events (id, owner) ON DELETE CASCADE,
    ADD CONSTRAINT event_rule CHECK (
        CASE WHEN repeat IS NULL
            THEN repeat_every = 1 AND repeat_weekdays IS NULL AND repeat_count IS NULL AND repeat_until IS NULL
            ELSE (repeat = 'week') = (repeat_weekdays IS NOT NULL)
                AND (repeat_count IS NULL OR repeat_until IS NULL)
                AND series_id IS NULL
        END
    ),
    ADD CONSTRAINT event_weekday CHECK (
        repeat_weekdays IS NULL
        OR extract(isodow FROM starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::smallint = ANY (repeat_weekdays)
    ),
    ADD CONSTRAINT event_replaces CHECK ((series_id IS NULL) = (replaces IS NULL));
CREATE INDEX events_by_series ON events (series_id) WHERE series_id IS NOT NULL;

CREATE FUNCTION plan_repeat() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    first_day date := (NEW.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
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
CREATE TRIGGER plan_repeat BEFORE INSERT OR UPDATE OF starts_at, repeat, repeat_every, repeat_weekdays, repeat_count, repeat_until
    ON events FOR EACH ROW EXECUTE FUNCTION plan_repeat();

CREATE TABLE skipped_days (
    event_id bigint NOT NULL,
    owner text NOT NULL DEFAULT core.uid(),
    day date NOT NULL,
    CONSTRAINT skipped_day_key PRIMARY KEY (event_id, day),
    CONSTRAINT skipped_day_event FOREIGN KEY (event_id, owner) REFERENCES events (id, owner) ON DELETE CASCADE
);

ALTER TABLE skipped_days ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_skipped_days ON skipped_days
    USING (owner = (SELECT core.uid()))
    WITH CHECK (owner = (SELECT core.uid()));

CREATE FUNCTION check_skipped_day() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    series calendar.events;
BEGIN
    SELECT * INTO series FROM calendar.events AS e WHERE e.id = NEW.event_id;
    IF series.repeat IS NULL OR NOT EXISTS (
        SELECT FROM calendar.repeat_days(
            (series.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,
            series.repeat, series.repeat_every, series.repeat_weekdays, series.repeat_last, NEW.day, NEW.day
        )
    ) THEN
        RAISE EXCEPTION 'Sự kiện lặp lại không có lần nào vào ngày %', to_char(NEW.day, 'DD/MM/YYYY')
            USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END
$$;
CREATE TRIGGER check_day BEFORE INSERT ON skipped_days FOR EACH ROW EXECUTE FUNCTION check_skipped_day();

CREATE FUNCTION detach_occurrence() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    INSERT INTO calendar.skipped_days (event_id, owner, day)
    VALUES (NEW.series_id, NEW.owner, NEW.replaces)
    ON CONFLICT ON CONSTRAINT skipped_day_key DO NOTHING;
    RETURN NULL;
END
$$;
CREATE TRIGGER detach AFTER INSERT ON events FOR EACH ROW WHEN (NEW.series_id IS NOT NULL)
    EXECUTE FUNCTION detach_occurrence();

CREATE FUNCTION occurrences(from_at timestamptz, to_at timestamptz) RETURNS SETOF calendar.events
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
            e.series_id, e.replaces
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

GRANT SELECT ON skipped_days TO calendar_user;
GRANT INSERT (event_id, day) ON skipped_days TO calendar_user;
GRANT INSERT (repeat, repeat_every, repeat_weekdays, repeat_count, repeat_until, series_id, replaces),
    UPDATE (repeat, repeat_every, repeat_weekdays, repeat_count, repeat_until) ON events TO calendar_user;
GRANT EXECUTE ON FUNCTION repeat_days(date, text, integer, smallint[], date, date, date),
    occurrences(timestamptz, timestamptz) TO calendar_user;
