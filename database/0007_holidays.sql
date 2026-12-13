-- SPDX-License-Identifier: Apache-2.0
CREATE TABLE holidays (
    id smallint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name text NOT NULL CONSTRAINT holiday_name CHECK (name = btrim(name) AND length(name) BETWEEN 1 AND 120),
    kind text NOT NULL CONSTRAINT holiday_kind CHECK (kind IN ('nghi-le', 'le-lon', 'ky-niem', 'truyen-thong')),
    day_off boolean NOT NULL DEFAULT false,
    solar_month smallint CONSTRAINT holiday_solar_month CHECK (solar_month BETWEEN 1 AND 12),
    solar_day smallint CONSTRAINT holiday_solar_day CHECK (solar_day BETWEEN 1 AND 31),
    lunar_month smallint CONSTRAINT holiday_lunar_month CHECK (lunar_month BETWEEN 1 AND 12),
    lunar_day smallint CONSTRAINT holiday_lunar_day CHECK (lunar_day BETWEEN 1 AND 30),
    term smallint CONSTRAINT holiday_term CHECK (term BETWEEN 0 AND 345 AND term % 15 = 0),
    from_year smallint,
    to_year smallint,
    basis text NOT NULL CONSTRAINT holiday_basis CHECK (basis = btrim(basis) AND length(basis) BETWEEN 1 AND 300),
    CONSTRAINT holiday_rule CHECK (
        (solar_month IS NOT NULL AND solar_day IS NOT NULL AND lunar_month IS NULL AND lunar_day IS NULL AND term IS NULL)
        OR (solar_month IS NULL AND solar_day IS NULL AND lunar_month IS NOT NULL AND lunar_day IS NOT NULL AND term IS NULL)
        OR (solar_month IS NULL AND solar_day IS NULL AND lunar_month IS NULL AND lunar_day IS NULL AND term IS NOT NULL)
    ),
    CONSTRAINT holiday_years CHECK (from_year IS NULL OR to_year IS NULL OR from_year <= to_year)
);

INSERT INTO holidays (name, kind, day_off, solar_month, solar_day, lunar_month, lunar_day, term, from_year, to_year, basis) VALUES
    ('Tết Dương lịch', 'nghi-le', true, 1, 1, NULL, NULL, NULL, NULL, NULL, 'Điểm a khoản 1 Điều 112 Bộ luật Lao động'),
    ('Ngày Quốc tế lao động', 'nghi-le', true, 5, 1, NULL, NULL, NULL, NULL, NULL, 'Điểm d khoản 1 Điều 112 Bộ luật Lao động'),
    ('Ngày Tổ quốc tri ân và Ngày Thương binh, liệt sĩ', 'nghi-le', true, 7, 27, NULL, NULL, NULL, 2027, NULL, 'Điểm g khoản 1 Điều 112 Bộ luật Lao động, bổ sung bởi Luật số 52/2026/QH16'),
    ('Ngày Văn hóa Việt Nam', 'nghi-le', true, 11, 24, NULL, NULL, NULL, 2027, NULL, 'Điểm h khoản 1 Điều 112 Bộ luật Lao động, bổ sung bởi Luật số 52/2026/QH16'),
    ('Tết Nguyên đán', 'le-lon', true, NULL, NULL, 1, 1, NULL, NULL, NULL, 'Khoản 1 Điều 4 Nghị định số 145/2013/NĐ-CP, điểm b khoản 1 Điều 112 Bộ luật Lao động'),
    ('Ngày thành lập Đảng Cộng sản Việt Nam', 'le-lon', false, 2, 3, NULL, NULL, NULL, NULL, NULL, 'Khoản 2 Điều 4 Nghị định số 145/2013/NĐ-CP'),
    ('Giỗ Tổ Hùng Vương', 'le-lon', true, NULL, NULL, 3, 10, NULL, NULL, NULL, 'Khoản 3 Điều 4 Nghị định số 145/2013/NĐ-CP, điểm e khoản 1 Điều 112 Bộ luật Lao động'),
    ('Ngày Giải phóng miền Nam, thống nhất đất nước', 'le-lon', true, 4, 30, NULL, NULL, NULL, NULL, NULL, 'Khoản 4 Điều 4 Nghị định số 145/2013/NĐ-CP, điểm c khoản 1 Điều 112 Bộ luật Lao động'),
    ('Ngày Chiến thắng Điện Biên Phủ', 'le-lon', false, 5, 7, NULL, NULL, NULL, NULL, NULL, 'Khoản 5 Điều 4 Nghị định số 145/2013/NĐ-CP'),
    ('Ngày sinh Chủ tịch Hồ Chí Minh', 'le-lon', false, 5, 19, NULL, NULL, NULL, NULL, NULL, 'Khoản 6 Điều 4 Nghị định số 145/2013/NĐ-CP'),
    ('Ngày Cách mạng Tháng Tám', 'le-lon', false, 8, 19, NULL, NULL, NULL, NULL, NULL, 'Khoản 7 Điều 4 Nghị định số 145/2013/NĐ-CP'),
    ('Quốc khánh', 'le-lon', true, 9, 2, NULL, NULL, NULL, NULL, NULL, 'Khoản 7 Điều 4 Nghị định số 145/2013/NĐ-CP, điểm đ khoản 1 Điều 112 Bộ luật Lao động'),
    ('Ngày Thầy thuốc Việt Nam', 'ky-niem', false, 2, 27, NULL, NULL, NULL, NULL, NULL, 'Quyết định số 39-HĐBT ngày 06/02/1985 của Hội đồng Bộ trưởng'),
    ('Ngày Quốc tế Phụ nữ', 'ky-niem', false, 3, 8, NULL, NULL, NULL, NULL, NULL, 'Ngày quốc tế'),
    ('Ngày thành lập Đoàn Thanh niên Cộng sản Hồ Chí Minh', 'ky-niem', false, 3, 26, NULL, NULL, NULL, NULL, NULL, 'Ngày thành lập Đoàn, 26/3/1931'),
    ('Ngày Quốc tế Thiếu nhi', 'ky-niem', false, 6, 1, NULL, NULL, NULL, NULL, NULL, 'Ngày quốc tế'),
    ('Ngày Báo chí cách mạng Việt Nam', 'ky-niem', false, 6, 21, NULL, NULL, NULL, NULL, NULL, 'Ngày ra số đầu báo Thanh Niên, 21/6/1925'),
    ('Ngày Gia đình Việt Nam', 'ky-niem', false, 6, 28, NULL, NULL, NULL, NULL, NULL, 'Quyết định số 72/2001/QĐ-TTg ngày 04/5/2001 của Thủ tướng Chính phủ'),
    ('Ngày Thương binh, liệt sĩ', 'ky-niem', false, 7, 27, NULL, NULL, NULL, NULL, 2026, 'Ngày Thương binh, liệt sĩ, 27/7/1947'),
    ('Ngày Phụ nữ Việt Nam', 'ky-niem', false, 10, 20, NULL, NULL, NULL, NULL, NULL, 'Ngày thành lập Hội Liên hiệp Phụ nữ Việt Nam, 20/10/1930'),
    ('Ngày Nhà giáo Việt Nam', 'ky-niem', false, 11, 20, NULL, NULL, NULL, NULL, NULL, 'Quyết định số 167-HĐBT năm 1982 của Hội đồng Bộ trưởng'),
    ('Ngày thành lập Quân đội nhân dân Việt Nam', 'ky-niem', false, 12, 22, NULL, NULL, NULL, NULL, NULL, 'Ngày thành lập Quân đội nhân dân Việt Nam, 22/12/1944'),
    ('Tết Nguyên tiêu', 'truyen-thong', false, NULL, NULL, 1, 15, NULL, NULL, NULL, 'Lễ, tết truyền thống'),
    ('Tết Hàn thực', 'truyen-thong', false, NULL, NULL, 3, 3, NULL, NULL, NULL, 'Lễ, tết truyền thống'),
    ('Tiết Thanh minh', 'truyen-thong', false, NULL, NULL, NULL, NULL, 15, NULL, NULL, 'Lễ, tết truyền thống'),
    ('Lễ Phật đản', 'truyen-thong', false, NULL, NULL, 4, 15, NULL, NULL, NULL, 'Lễ, tết truyền thống'),
    ('Tết Đoan ngọ', 'truyen-thong', false, NULL, NULL, 5, 5, NULL, NULL, NULL, 'Lễ, tết truyền thống'),
    ('Lễ Vu Lan', 'truyen-thong', false, NULL, NULL, 7, 15, NULL, NULL, NULL, 'Lễ, tết truyền thống'),
    ('Tết Trung thu', 'truyen-thong', false, NULL, NULL, 8, 15, NULL, NULL, NULL, 'Lễ, tết truyền thống'),
    ('Ông Công ông Táo', 'truyen-thong', false, NULL, NULL, 12, 23, NULL, NULL, NULL, 'Lễ, tết truyền thống'),
    ('Giao thừa', 'truyen-thong', false, NULL, NULL, 12, 30, NULL, NULL, NULL, 'Lễ, tết truyền thống');

CREATE TABLE days_off (
    day date PRIMARY KEY,
    off boolean NOT NULL,
    label text NOT NULL CONSTRAINT day_off_label CHECK (label = btrim(label) AND length(label) BETWEEN 1 AND 120 AND label !~ '[[:cntrl:]]'),
    basis text NOT NULL CONSTRAINT day_off_basis CHECK (basis = btrim(basis) AND length(basis) BETWEEN 1 AND 300 AND basis !~ '[[:cntrl:]]')
);

INSERT INTO days_off (day, off, label, basis) VALUES
    ('2026-01-02', true, 'Nghỉ hoán đổi dịp Tết Dương lịch', 'Thông báo số 12590/TB-BNV ngày 25/12/2025 của Bộ Nội vụ'),
    ('2026-01-03', true, 'Nghỉ Tết Dương lịch', 'Thông báo số 12590/TB-BNV ngày 25/12/2025 của Bộ Nội vụ'),
    ('2026-01-04', true, 'Nghỉ Tết Dương lịch', 'Thông báo số 12590/TB-BNV ngày 25/12/2025 của Bộ Nội vụ'),
    ('2026-01-10', false, 'Làm bù cho ngày 02/01/2026', 'Thông báo số 12590/TB-BNV ngày 25/12/2025 của Bộ Nội vụ'),
    ('2026-02-14', true, 'Nghỉ Tết Nguyên đán', 'Thông báo số 9441/TB-BNV ngày 16/10/2025 của Bộ Nội vụ'),
    ('2026-02-15', true, 'Nghỉ Tết Nguyên đán', 'Thông báo số 9441/TB-BNV ngày 16/10/2025 của Bộ Nội vụ'),
    ('2026-02-16', true, 'Nghỉ Tết Nguyên đán', 'Thông báo số 9441/TB-BNV ngày 16/10/2025 của Bộ Nội vụ'),
    ('2026-02-17', true, 'Nghỉ Tết Nguyên đán', 'Thông báo số 9441/TB-BNV ngày 16/10/2025 của Bộ Nội vụ'),
    ('2026-02-18', true, 'Nghỉ Tết Nguyên đán', 'Thông báo số 9441/TB-BNV ngày 16/10/2025 của Bộ Nội vụ'),
    ('2026-02-19', true, 'Nghỉ Tết Nguyên đán', 'Thông báo số 9441/TB-BNV ngày 16/10/2025 của Bộ Nội vụ'),
    ('2026-02-20', true, 'Nghỉ Tết Nguyên đán', 'Thông báo số 9441/TB-BNV ngày 16/10/2025 của Bộ Nội vụ'),
    ('2026-02-21', true, 'Nghỉ Tết Nguyên đán', 'Thông báo số 9441/TB-BNV ngày 16/10/2025 của Bộ Nội vụ'),
    ('2026-02-22', true, 'Nghỉ Tết Nguyên đán', 'Thông báo số 9441/TB-BNV ngày 16/10/2025 của Bộ Nội vụ'),
    ('2026-04-27', true, 'Nghỉ bù Giỗ Tổ Hùng Vương', 'Công văn số 3383/BNV-CVL của Bộ Nội vụ'),
    ('2026-08-22', false, 'Làm bù cho ngày 31/8/2026', 'Thông báo số 9441/TB-BNV ngày 16/10/2025 của Bộ Nội vụ'),
    ('2026-08-29', true, 'Nghỉ lễ Quốc khánh', 'Thông báo số 9441/TB-BNV ngày 16/10/2025 của Bộ Nội vụ'),
    ('2026-08-30', true, 'Nghỉ lễ Quốc khánh', 'Thông báo số 9441/TB-BNV ngày 16/10/2025 của Bộ Nội vụ'),
    ('2026-08-31', true, 'Nghỉ hoán đổi dịp Quốc khánh', 'Thông báo số 9441/TB-BNV ngày 16/10/2025 của Bộ Nội vụ'),
    ('2026-09-01', true, 'Nghỉ lễ Quốc khánh', 'Thông báo số 9441/TB-BNV ngày 16/10/2025 của Bộ Nội vụ'),
    ('2026-11-24', true, 'Nghỉ nhân Ngày Văn hóa Việt Nam', 'Công văn số 10065/VPCP-KGVX ngày 02/10/2026 của Văn phòng Chính phủ'),
    ('2027-02-04', true, 'Nghỉ Tết Nguyên đán', 'Công văn số 10065/VPCP-KGVX ngày 02/10/2026 của Văn phòng Chính phủ và thông báo của Bộ Nội vụ'),
    ('2027-02-05', true, 'Nghỉ Tết Nguyên đán', 'Công văn số 10065/VPCP-KGVX ngày 02/10/2026 của Văn phòng Chính phủ và thông báo của Bộ Nội vụ'),
    ('2027-02-07', true, 'Nghỉ Tết Nguyên đán', 'Công văn số 10065/VPCP-KGVX ngày 02/10/2026 của Văn phòng Chính phủ và thông báo của Bộ Nội vụ'),
    ('2027-02-08', true, 'Nghỉ Tết Nguyên đán', 'Công văn số 10065/VPCP-KGVX ngày 02/10/2026 của Văn phòng Chính phủ và thông báo của Bộ Nội vụ'),
    ('2027-02-09', true, 'Nghỉ bù Tết Nguyên đán', 'Công văn số 10065/VPCP-KGVX ngày 02/10/2026 của Văn phòng Chính phủ và thông báo của Bộ Nội vụ'),
    ('2027-02-10', true, 'Nghỉ bù Tết Nguyên đán', 'Công văn số 10065/VPCP-KGVX ngày 02/10/2026 của Văn phòng Chính phủ và thông báo của Bộ Nội vụ'),
    ('2027-09-03', true, 'Nghỉ lễ Quốc khánh', 'Công văn số 10065/VPCP-KGVX ngày 02/10/2026 của Văn phòng Chính phủ và thông báo của Bộ Nội vụ'),
    ('2027-09-04', true, 'Nghỉ lễ Quốc khánh', 'Công văn số 10065/VPCP-KGVX ngày 02/10/2026 của Văn phòng Chính phủ và thông báo của Bộ Nội vụ'),
    ('2027-09-05', true, 'Nghỉ lễ Quốc khánh', 'Công văn số 10065/VPCP-KGVX ngày 02/10/2026 của Văn phòng Chính phủ và thông báo của Bộ Nội vụ');

ALTER TABLE holidays ENABLE ROW LEVEL SECURITY;
ALTER TABLE days_off ENABLE ROW LEVEL SECURITY;
CREATE POLICY everyone_reads ON holidays FOR SELECT USING (true);
CREATE POLICY everyone_reads ON days_off FOR SELECT USING (true);
CREATE POLICY admins_add ON days_off FOR INSERT WITH CHECK ((SELECT core.has_role('calendar.quan-tri')));
CREATE POLICY admins_change ON days_off FOR UPDATE
    USING ((SELECT core.has_role('calendar.quan-tri')))
    WITH CHECK ((SELECT core.has_role('calendar.quan-tri')));
CREATE POLICY admins_remove ON days_off FOR DELETE USING ((SELECT core.has_role('calendar.quan-tri')));
CREATE TRIGGER audit AFTER INSERT OR UPDATE OR DELETE ON days_off FOR EACH ROW EXECUTE FUNCTION core.audit();

CREATE FUNCTION holidays_between(from_day date, to_day date)
RETURNS TABLE (day date, name text, kind text, day_off boolean)
LANGUAGE sql STABLE
SET search_path = ''
BEGIN ATOMIC
    WITH years AS (
        SELECT generate_series(extract(year FROM holidays_between.from_day)::integer - 1, extract(year FROM holidays_between.to_day)::integer) AS year
    ),
    found AS (
        SELECT make_date(y.year, h.solar_month, h.solar_day) AS day, h.name, h.kind, h.day_off
        FROM calendar.holidays AS h CROSS JOIN years AS y
        WHERE h.solar_month IS NOT NULL
            AND y.year >= coalesce(h.from_year, y.year) AND y.year <= coalesce(h.to_year, y.year)
        UNION ALL
        SELECT m.starts_on + least(h.lunar_day, m.days) - 1, h.name, h.kind, h.day_off
        FROM calendar.holidays AS h
        CROSS JOIN years AS y
        JOIN calendar.lunar_months AS m ON m.year = y.year AND m.month = h.lunar_month AND NOT m.leap
        WHERE h.lunar_month IS NOT NULL
            AND y.year >= coalesce(h.from_year, y.year) AND y.year <= coalesce(h.to_year, y.year)
        UNION ALL
        SELECT t.day, h.name, h.kind, h.day_off
        FROM calendar.holidays AS h
        JOIN calendar.solar_terms AS t ON t.longitude = h.term
        WHERE h.term IS NOT NULL
            AND extract(year FROM t.day) >= coalesce(h.from_year, extract(year FROM t.day))
            AND extract(year FROM t.day) <= coalesce(h.to_year, extract(year FROM t.day))
        UNION ALL
        SELECT d.day, d.label, CASE WHEN d.off THEN 'nghi' ELSE 'lam-bu' END, d.off
        FROM calendar.days_off AS d
    )
    SELECT found.day, found.name, found.kind, found.day_off
    FROM found
    WHERE found.day BETWEEN holidays_between.from_day AND holidays_between.to_day
    ORDER BY found.day, found.day_off DESC, found.kind, found.name;
END;

GRANT SELECT ON holidays, days_off TO calendar_user;
GRANT INSERT, UPDATE, DELETE ON days_off TO calendar_user;
GRANT EXECUTE ON FUNCTION holidays_between(date, date) TO calendar_user;
