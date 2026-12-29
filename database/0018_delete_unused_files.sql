-- SPDX-License-Identifier: Apache-2.0
CREATE INDEX attachments_by_file ON attachments (file_id);

CREATE FUNCTION discard_files(files uuid[]) RETURNS void
LANGUAGE sql
SET search_path = ''
BEGIN ATOMIC
    SELECT pg_advisory_xact_lock(hashtextextended(picked.id::text, 0))
    FROM (SELECT DISTINCT unnest(discard_files.files) AS id ORDER BY id) AS picked;
    SELECT core.delete_file(picked.id)
    FROM unnest(discard_files.files) AS picked (id)
    WHERE NOT EXISTS (SELECT FROM calendar.attachments AS a WHERE a.file_id = picked.id)
        AND NOT EXISTS (SELECT FROM calendar.banners AS b WHERE b.file_id = picked.id);
END;

CREATE FUNCTION discard_old_file() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    PERFORM calendar.discard_files(ARRAY[OLD.file_id]);
    RETURN NULL;
END
$$;
CREATE CONSTRAINT TRIGGER discard_file AFTER DELETE ON attachments
    DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION discard_old_file();
CREATE CONSTRAINT TRIGGER discard_file AFTER DELETE OR UPDATE OF file_id ON banners
    DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION discard_old_file();

CREATE OR REPLACE FUNCTION take_attachment() RETURNS trigger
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
    PERFORM pg_advisory_xact_lock(hashtextextended(NEW.file_id::text, 0));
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

CREATE OR REPLACE FUNCTION check_banner() RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    stored record;
BEGIN
    NEW.updated_at := now();
    PERFORM pg_advisory_xact_lock(hashtextextended(NEW.file_id::text, 0));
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

GRANT EXECUTE ON FUNCTION discard_files(uuid[]) TO calendar_user;
