-- SPDX-License-Identifier: Apache-2.0
CREATE TABLE tasks (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    owner text NOT NULL DEFAULT core.uid(),
    category_id bigint NOT NULL,
    title text NOT NULL CONSTRAINT task_title CHECK (title = btrim(title) AND length(title) BETWEEN 1 AND 200 AND title !~ '[[:cntrl:]]'),
    due_date date CONSTRAINT task_due_date CHECK (due_date BETWEEN DATE '1900-01-01' AND DATE '2100-12-31'),
    due_time time CONSTRAINT task_due_time CHECK (extract(second FROM due_time) = 0),
    note text CONSTRAINT task_note CHECK (btrim(note) <> '' AND length(note) <= 4000),
    reminders integer[] NOT NULL DEFAULT '{}',
    repeat text CONSTRAINT task_repeat CHECK (repeat IN ('day', 'week', 'month', 'year', 'lunar-month', 'lunar-year')),
    repeat_every smallint NOT NULL DEFAULT 1 CONSTRAINT task_repeat_every CHECK (repeat_every BETWEEN 1 AND 99),
    repeat_weekdays smallint[] CONSTRAINT task_repeat_weekdays CHECK (
        cardinality(repeat_weekdays) BETWEEN 1 AND 7 AND repeat_weekdays <@ '{1,2,3,4,5,6,7}'
    ),
    repeat_count smallint CONSTRAINT task_repeat_count CHECK (repeat_count BETWEEN 2 AND 999),
    repeat_until date,
    repeat_start date,
    repeat_last date,
    done_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT task_owner UNIQUE (id, owner),
    CONSTRAINT task_category FOREIGN KEY (category_id, owner) REFERENCES categories (id, owner),
    CONSTRAINT task_due CHECK (due_time IS NULL OR due_date IS NOT NULL),
    CONSTRAINT task_reminders CHECK (
        cardinality(reminders) <= 5 AND array_position(reminders, NULL) IS NULL
        AND CASE
            WHEN due_date IS NULL THEN cardinality(reminders) = 0
            WHEN due_time IS NULL THEN -1440 < ALL (reminders) AND 10080 >= ALL (reminders)
            ELSE 0 <= ALL (reminders) AND 10080 >= ALL (reminders)
        END
    ),
    CONSTRAINT task_rule CHECK (
        CASE WHEN repeat IS NULL
            THEN repeat_every = 1 AND repeat_weekdays IS NULL AND repeat_count IS NULL AND repeat_until IS NULL AND repeat_start IS NULL
            ELSE due_date IS NOT NULL AND repeat_start IS NOT NULL AND due_date >= repeat_start
                AND (repeat = 'week') = (repeat_weekdays IS NOT NULL)
                AND (repeat_count IS NULL OR repeat_until IS NULL)
        END
    ),
    CONSTRAINT task_repeat_until CHECK (repeat_until BETWEEN repeat_start AND DATE '2100-12-31'),
    CONSTRAINT task_weekday CHECK (repeat_weekdays IS NULL OR extract(isodow FROM repeat_start)::smallint = ANY (repeat_weekdays))
);
CREATE INDEX tasks_open ON tasks (owner, due_date) WHERE done_at IS NULL;
CREATE INDEX tasks_with_reminders ON tasks (due_date) WHERE reminders <> '{}' AND done_at IS NULL;
CREATE INDEX tasks_by_category ON tasks (category_id);

ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_tasks ON tasks
    USING (owner = (SELECT core.uid()))
    WITH CHECK (owner = (SELECT core.uid()));

CREATE TRIGGER touch BEFORE UPDATE ON tasks FOR EACH ROW EXECUTE FUNCTION touch_event();
CREATE TRIGGER tidy_reminders BEFORE INSERT OR UPDATE OF reminders ON tasks FOR EACH ROW EXECUTE FUNCTION tidy_event_reminders();

CREATE FUNCTION plan_task() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF NEW.repeat IS NULL THEN
        NEW.repeat_start := NULL;
        NEW.repeat_last := NULL;
        RETURN NEW;
    END IF;
    NEW.repeat_start := coalesce(NEW.repeat_start, NEW.due_date);
    IF NEW.repeat_weekdays IS NOT NULL THEN
        NEW.repeat_weekdays := ARRAY(SELECT DISTINCT weekday FROM unnest(NEW.repeat_weekdays) AS weekday ORDER BY weekday);
    END IF;
    IF NEW.repeat IN ('lunar-month', 'lunar-year') AND NOT EXISTS (SELECT FROM calendar.lunar_date(NEW.repeat_start)) THEN
        RAISE EXCEPTION 'Lặp theo âm lịch chỉ dùng được cho ngày từ năm 1900 đến năm 2100'
            USING ERRCODE = 'check_violation';
    END IF;
    NEW.repeat_last := CASE
        WHEN NEW.repeat_until IS NOT NULL THEN NEW.repeat_until
        WHEN NEW.repeat_count IS NOT NULL THEN (
            SELECT max(counted.day)
            FROM (
                SELECT day
                FROM calendar.repeat_days(
                    NEW.repeat_start, NEW.repeat, NEW.repeat_every, NEW.repeat_weekdays, NULL, NEW.repeat_start, DATE '2100-12-31'
                ) AS day
                ORDER BY day
                LIMIT NEW.repeat_count
            ) AS counted
        )
    END;
    RETURN NEW;
END
$$;
CREATE TRIGGER plan BEFORE INSERT OR UPDATE OF due_date, repeat, repeat_every, repeat_weekdays, repeat_count, repeat_until, repeat_start
    ON tasks FOR EACH ROW EXECUTE FUNCTION plan_task();

CREATE TABLE task_completions (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    task_id bigint NOT NULL,
    owner text NOT NULL DEFAULT core.uid(),
    due_date date,
    due_time time,
    done_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT task_completion_task FOREIGN KEY (task_id, owner) REFERENCES tasks (id, owner) ON DELETE CASCADE
);
CREATE INDEX task_completions_by_task ON task_completions (task_id, id);
CREATE INDEX task_completions_by_time ON task_completions (owner, done_at);

ALTER TABLE task_completions ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_task_completions ON task_completions
    USING (owner = (SELECT core.uid()))
    WITH CHECK (owner = (SELECT core.uid()));

CREATE FUNCTION complete_task(task_id bigint, due_date date) RETURNS SETOF calendar.task_completions
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    task calendar.tasks;
    done calendar.task_completions;
    next_due date;
BEGIN
    SELECT t.* INTO task
    FROM calendar.tasks AS t
    WHERE t.id = complete_task.task_id AND t.owner = core.uid()
    FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Không tìm thấy việc' USING ERRCODE = 'foreign_key_violation';
    END IF;
    IF task.done_at IS NOT NULL OR task.due_date IS DISTINCT FROM complete_task.due_date THEN
        RETURN;
    END IF;
    INSERT INTO calendar.task_completions (task_id, owner, due_date, due_time)
    VALUES (task.id, task.owner, task.due_date, task.due_time)
    RETURNING * INTO done;
    IF task.repeat IS NOT NULL THEN
        SELECT min(d.day) INTO next_due
        FROM calendar.repeat_days(
            task.repeat_start, task.repeat, task.repeat_every, task.repeat_weekdays, task.repeat_last,
            task.due_date + 1, DATE '2100-12-31'
        ) AS d (day);
    END IF;
    UPDATE calendar.tasks AS t
    SET due_date = coalesce(next_due, t.due_date),
        done_at = CASE WHEN next_due IS NULL THEN now() END
    WHERE t.id = task.id;
    RETURN NEXT done;
END
$$;

CREATE FUNCTION reopen_task(completion_id bigint) RETURNS calendar.tasks
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    done calendar.task_completions;
    task calendar.tasks;
BEGIN
    SELECT c.* INTO done
    FROM calendar.task_completions AS c
    WHERE c.id = reopen_task.completion_id AND c.owner = core.uid()
    FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Không tìm thấy lần đánh dấu xong này' USING ERRCODE = 'foreign_key_violation';
    END IF;
    PERFORM FROM calendar.tasks AS t WHERE t.id = done.task_id FOR UPDATE;
    IF EXISTS (SELECT FROM calendar.task_completions AS c WHERE c.task_id = done.task_id AND c.id > done.id) THEN
        RAISE EXCEPTION 'Chỉ bỏ đánh dấu được lần xong gần nhất của việc' USING ERRCODE = 'check_violation';
    END IF;
    DELETE FROM calendar.task_completions AS c WHERE c.id = done.id;
    UPDATE calendar.tasks AS t
    SET done_at = NULL,
        due_date = CASE WHEN t.repeat IS NOT NULL AND done.due_date >= t.repeat_start THEN done.due_date ELSE t.due_date END
    WHERE t.id = done.task_id
    RETURNING t.* INTO task;
    RETURN task;
END
$$;

GRANT SELECT, DELETE ON tasks TO calendar_user;
GRANT INSERT (category_id, title, due_date, due_time, note, reminders, repeat, repeat_every, repeat_weekdays, repeat_count, repeat_until, repeat_start),
    UPDATE (category_id, title, due_date, due_time, note, reminders, repeat, repeat_every, repeat_weekdays, repeat_count, repeat_until, repeat_start)
    ON tasks TO calendar_user;
GRANT SELECT ON task_completions TO calendar_user;
GRANT EXECUTE ON FUNCTION complete_task(bigint, date), reopen_task(bigint) TO calendar_user;
