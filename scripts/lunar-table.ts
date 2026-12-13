// SPDX-License-Identifier: Apache-2.0
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { FIRST_YEAR, fromJulianDay, LAST_YEAR, lunarYear, type SolarDay, solarTermDay } from "../web/src/utils/lunar.ts";

export const OUTPUT = fileURLToPath(new URL("../database/0005_lunar_months.sql", import.meta.url));
export const TERMS = [15];
const TAG = ["SPDX", "License", "Identifier"].join("-");

function iso(day: SolarDay): string {
  return `${day.year}-${String(day.month).padStart(2, "0")}-${String(day.day).padStart(2, "0")}`;
}

export function lunarTableSql(): string {
  const months: string[] = [];
  for (let year = FIRST_YEAR; year <= LAST_YEAR; year += 1) {
    for (const month of lunarYear(year)) {
      months.push(`    ('${iso(fromJulianDay(month.start))}', ${month.year}, ${month.month}, ${month.leap}, ${month.length})`);
    }
  }
  const terms: string[] = [];
  for (let year = FIRST_YEAR; year <= LAST_YEAR; year += 1) {
    for (const longitude of TERMS) {
      terms.push(`    ('${iso(solarTermDay(year, longitude))}', ${longitude})`);
    }
  }
  return `-- ${TAG}: Apache-2.0
CREATE TABLE lunar_months (
    starts_on date PRIMARY KEY,
    year smallint NOT NULL,
    month smallint NOT NULL CONSTRAINT lunar_month_number CHECK (month BETWEEN 1 AND 12),
    leap boolean NOT NULL,
    days smallint NOT NULL CONSTRAINT lunar_month_days CHECK (days IN (29, 30)),
    CONSTRAINT lunar_month_key UNIQUE (year, month, leap)
);

INSERT INTO lunar_months (starts_on, year, month, leap, days) VALUES
${months.join(",\n")};

CREATE TABLE solar_terms (
    day date PRIMARY KEY,
    longitude smallint NOT NULL CONSTRAINT solar_term_longitude CHECK (longitude BETWEEN 0 AND 345 AND longitude % 15 = 0)
);

INSERT INTO solar_terms (day, longitude) VALUES
${terms.join(",\n")};

ALTER TABLE lunar_months ENABLE ROW LEVEL SECURITY;
ALTER TABLE solar_terms ENABLE ROW LEVEL SECURITY;
CREATE POLICY everyone_reads ON lunar_months FOR SELECT USING (true);
CREATE POLICY everyone_reads ON solar_terms FOR SELECT USING (true);
GRANT SELECT ON lunar_months, solar_terms TO calendar_user;
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const text = lunarTableSql();
  if (process.argv.includes("--check")) {
    if (readFileSync(OUTPUT, "utf8") !== text) {
      console.error("database/0005_lunar_months.sql lệch với thuật toán âm lịch. Chạy npm run lunar-table rồi kiểm tra lại.");
      process.exit(1);
    }
    console.log("database/0005_lunar_months.sql khớp với thuật toán âm lịch.");
  } else {
    writeFileSync(OUTPUT, text);
    console.log("Đã tạo database/0005_lunar_months.sql.");
  }
}
