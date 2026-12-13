-- SPDX-License-Identifier: Apache-2.0
CREATE FUNCTION lunar_date(solar date) RETURNS TABLE (year smallint, month smallint, day smallint, leap boolean)
LANGUAGE sql STABLE
SET search_path = ''
BEGIN ATOMIC
    SELECT m.year, m.month, (lunar_date.solar - m.starts_on + 1)::smallint, m.leap
    FROM calendar.lunar_months AS m
    WHERE m.starts_on <= lunar_date.solar AND lunar_date.solar < m.starts_on + m.days
    ORDER BY m.starts_on DESC
    LIMIT 1;
END;

CREATE FUNCTION solar_date(year integer, month integer, day integer, leap boolean DEFAULT false) RETURNS date
LANGUAGE sql STABLE
SET search_path = ''
BEGIN ATOMIC
    SELECT m.starts_on + solar_date.day - 1
    FROM calendar.lunar_months AS m
    WHERE m.year = solar_date.year AND m.month = solar_date.month AND m.leap = solar_date.leap
        AND solar_date.day BETWEEN 1 AND m.days;
END;

GRANT EXECUTE ON FUNCTION lunar_date(date), solar_date(integer, integer, integer, boolean) TO calendar_user;
