-- SPDX-License-Identifier: Apache-2.0
CREATE TABLE attachments (
    event_id bigint NOT NULL,
    owner text NOT NULL DEFAULT core.uid(),
    file_id uuid NOT NULL,
    ordinal smallint NOT NULL DEFAULT 0 CONSTRAINT attachment_ordinal CHECK (ordinal BETWEEN 0 AND 9),
    name text NOT NULL,
    type text NOT NULL,
    size bigint NOT NULL,
    CONSTRAINT attachment_key PRIMARY KEY (event_id, file_id),
    CONSTRAINT attachment_event FOREIGN KEY (event_id, owner) REFERENCES events (id, owner) ON DELETE CASCADE
);

ALTER TABLE attachments ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_attachments ON attachments
    USING (owner = (SELECT core.uid()))
    WITH CHECK (owner = (SELECT core.uid()));

CREATE FUNCTION take_attachment() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    stored record;
BEGIN
    PERFORM FROM calendar.events AS e WHERE e.id = NEW.event_id FOR NO KEY UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Không tìm thấy sự kiện' USING ERRCODE = 'foreign_key_violation';
    END IF;
    SELECT f.name, f.type, f.size, f.status INTO stored
    FROM core.files AS f
    WHERE f.id = NEW.file_id AND f.owner = core.uid();
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Không tìm thấy file đã chọn' USING ERRCODE = 'foreign_key_violation';
    ELSIF stored.status = 'infected' THEN
        RAISE EXCEPTION 'File % có mã độc nên không đính kèm được', stored.name USING ERRCODE = 'check_violation';
    ELSIF stored.status <> 'clean' THEN
        RAISE EXCEPTION 'File % chưa quét mã độc xong', stored.name USING ERRCODE = 'check_violation';
    END IF;
    IF (SELECT count(*) FROM calendar.attachments AS a WHERE a.event_id = NEW.event_id AND a.file_id <> NEW.file_id) >= 10 THEN
        RAISE EXCEPTION 'Mỗi sự kiện có tối đa 10 file đính kèm' USING ERRCODE = 'check_violation';
    END IF;
    NEW.name := stored.name;
    NEW.type := stored.type;
    NEW.size := stored.size;
    RETURN NEW;
END
$$;
CREATE TRIGGER take_file BEFORE INSERT ON attachments FOR EACH ROW EXECUTE FUNCTION take_attachment();

CREATE FUNCTION save_attachments(event_id bigint, files uuid[]) RETURNS SETOF calendar.attachments
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    wanted uuid[] := ARRAY(
        SELECT picked.id
        FROM unnest(coalesce(save_attachments.files, '{}')) WITH ORDINALITY AS picked (id, place)
        WHERE picked.id IS NOT NULL
        GROUP BY picked.id
        ORDER BY min(picked.place)
    );
BEGIN
    IF NOT EXISTS (SELECT FROM calendar.events AS e WHERE e.id = save_attachments.event_id) THEN
        RAISE EXCEPTION 'Không tìm thấy sự kiện' USING ERRCODE = 'foreign_key_violation';
    END IF;
    IF cardinality(wanted) > 10 THEN
        RAISE EXCEPTION 'Mỗi sự kiện có tối đa 10 file đính kèm' USING ERRCODE = 'check_violation';
    END IF;
    DELETE FROM calendar.attachments AS a WHERE a.event_id = save_attachments.event_id;
    INSERT INTO calendar.attachments (event_id, file_id, ordinal)
    SELECT save_attachments.event_id, picked.id, picked.place - 1
    FROM unnest(wanted) WITH ORDINALITY AS picked (id, place);
    RETURN QUERY
    SELECT a.* FROM calendar.attachments AS a WHERE a.event_id = save_attachments.event_id ORDER BY a.ordinal;
END
$$;

CREATE TABLE banners (
    owner text NOT NULL DEFAULT core.uid(),
    month smallint NOT NULL CONSTRAINT banner_month CHECK (month BETWEEN 1 AND 12),
    file_id uuid NOT NULL,
    focus smallint NOT NULL DEFAULT 50 CONSTRAINT banner_focus CHECK (focus BETWEEN 0 AND 100),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT banner_key PRIMARY KEY (owner, month)
);

ALTER TABLE banners ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_banners ON banners
    USING (owner = (SELECT core.uid()))
    WITH CHECK (owner = (SELECT core.uid()));

CREATE FUNCTION check_banner() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    stored record;
BEGIN
    NEW.updated_at := now();
    SELECT f.name, f.type, f.status INTO stored
    FROM core.files AS f
    WHERE f.id = NEW.file_id AND f.owner = core.uid();
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Không tìm thấy file đã chọn' USING ERRCODE = 'foreign_key_violation';
    ELSIF stored.status = 'infected' THEN
        RAISE EXCEPTION 'File % có mã độc nên không dùng được', stored.name USING ERRCODE = 'check_violation';
    ELSIF stored.status <> 'clean' THEN
        RAISE EXCEPTION 'File % chưa quét mã độc xong', stored.name USING ERRCODE = 'check_violation';
    ELSIF stored.type NOT IN ('image/jpeg', 'image/png', 'image/webp') THEN
        RAISE EXCEPTION 'Ảnh bìa phải là ảnh JPEG, PNG hoặc WebP' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END
$$;
CREATE TRIGGER check_file BEFORE INSERT OR UPDATE ON banners FOR EACH ROW EXECUTE FUNCTION check_banner();

CREATE FUNCTION save_banner(month smallint, file_id uuid, focus smallint) RETURNS void
LANGUAGE sql
SET search_path = ''
BEGIN ATOMIC
    INSERT INTO calendar.banners AS b (month, file_id, focus)
    VALUES (save_banner.month, save_banner.file_id, save_banner.focus)
    ON CONFLICT ON CONSTRAINT banner_key DO UPDATE SET file_id = excluded.file_id, focus = excluded.focus;
END;

GRANT SELECT, DELETE ON attachments TO calendar_user;
GRANT INSERT (event_id, file_id, ordinal) ON attachments TO calendar_user;
GRANT SELECT, DELETE ON banners TO calendar_user;
GRANT INSERT (month, file_id, focus), UPDATE (file_id, focus) ON banners TO calendar_user;
GRANT EXECUTE ON FUNCTION save_attachments(bigint, uuid[]), save_banner(smallint, uuid, smallint) TO calendar_user;
