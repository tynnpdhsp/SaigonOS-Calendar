// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  FIRST_YEAR,
  fromJulianDay,
  julianDay,
  LAST_YEAR,
  lunarYear,
  solarTermDay,
  toLunar,
  toSolar,
  yearName,
} from "../web/src/utils/lunar.ts";

const HONG_KONG_NEW_YEARS = [
  "0210 0130 0217 0206 0126 0214 0204 0124 0211 0131 0219 0208 0127 0215 0205 0125 0213 0202 0122 0210",
  "0129 0217 0206 0127 0214 0203 0124 0212 0131 0218 0208 0128 0215 0205 0125 0213 0202 0121 0209 0130",
  "0217 0206 0127 0215 0203 0123 0211 0131 0218 0207 0128 0216 0205 0125 0213 0202 0220 0209 0129 0217",
  "0206 0127 0215 0204 0123 0210 0131 0219 0207 0128 0216 0205 0124 0212 0201 0122 0209 0129 0218 0207",
  "0126 0214 0203 0123 0210 0131 0219 0208 0128 0216 0205 0125 0212 0201 0122 0210 0129 0217 0206 0126",
  "0213 0203 0123 0211 0131 0219 0208 0128 0215 0204 0124 0212 0201 0122 0210 0130 0217 0206 0126 0214",
  "0202 0123 0211 0201 0219 0208 0128 0215 0204 0124 0212 0202 0121 0209 0129 0217 0205 0126 0214 0203",
  "0123 0211 0131 0219 0207 0127 0215 0205 0124 0212 0202 0122 0209 0129 0217 0206 0126 0214 0203 0124",
  "0210 0130 0218 0207 0127 0215 0205 0125 0212 0201 0121 0209",
]
  .join(" ")
  .split(" ");
const HONG_KONG_LEAP_MONTHS =
  "1930:6 1933:5 1936:3 1938:7 1941:6 1944:4 1947:2 1949:7 1952:5 1955:3 1957:8 1960:6 1963:4 1966:3 1968:7 1971:5 " +
  "1974:4 1976:8 1979:6 1982:4 1984:10 1987:6 1990:5 1993:3 1995:8 1998:5 2001:4 2004:2 2006:7 2009:5 2012:4 2014:9 " +
  "2017:6 2020:4 2023:2 2025:6 2028:5 2031:3 2033:11 2036:6 2039:5 2042:2 2044:7 2047:5 2050:3 2052:8 2055:6 2058:4 " +
  "2061:3 2063:7 2066:5 2069:4 2071:8 2074:6 2077:4 2080:3 2082:7 2085:5 2088:4 2090:8 2093:6 2096:4 2099:2";
const NASA_NEW_MOONS = [
  "2025-12-20T01:43Z", "2026-01-18T19:52Z", "2026-02-17T12:01Z", "2026-03-19T01:23Z", "2026-04-17T11:52Z",
  "2026-05-16T20:01Z", "2026-06-15T02:54Z", "2026-07-14T09:43Z", "2026-08-12T17:37Z", "2026-09-11T03:27Z",
  "2026-10-10T15:50Z", "2026-11-09T07:02Z", "2026-12-09T00:52Z", "2027-01-07T20:24Z", "2027-02-06T15:56Z",
  "2027-03-08T09:29Z", "2027-04-06T23:51Z", "2027-05-06T10:58Z", "2027-06-04T19:40Z", "2027-07-04T03:02Z",
  "2027-08-02T10:05Z", "2027-08-31T17:41Z", "2027-09-30T02:36Z", "2027-10-29T13:36Z", "2027-11-28T03:24Z",
  "2027-12-27T20:12Z", "2028-01-26T15:12Z",
];

function day(text: string): number {
  const [year, month, date] = text.split("-").map(Number) as [number, number, number];
  return julianDay(year, month, date);
}

function iso(jdn: number): string {
  const { year, month, day: date } = fromJulianDay(jdn);
  return `${year}-${String(month).padStart(2, "0")}-${String(date).padStart(2, "0")}`;
}

function lunar(text: string, offset?: number): string {
  const [year, month, date] = text.split("-").map(Number) as [number, number, number];
  const value = toLunar({ year, month, day: date }, offset);
  return `${value.day}/${value.month}${value.leap ? " nhuận" : ""}/${value.year}`;
}

function differingDays(year: number): string[] {
  const days: string[] = [];
  for (let jdn = day(`${year}-01-01`); jdn <= day(`${year}-12-31`); jdn += 1) {
    if (lunar(iso(jdn)) !== lunar(iso(jdn), 8)) {
      days.push(iso(jdn));
    }
  }
  return days;
}

function range(from: string, to: string): string[] {
  const days: string[] = [];
  for (let jdn = day(from); jdn <= day(to); jdn += 1) {
    days.push(iso(jdn));
  }
  return days;
}

test("at UTC+8 the calendar gives the new years and leap months of the Hong Kong Observatory tables from 1929 to 2100", () => {
  const leaps = new Set(HONG_KONG_LEAP_MONTHS.split(" "));
  for (let year = 1929; year <= 2100; year += 1) {
    const months = lunarYear(year, 8);
    const expected = HONG_KONG_NEW_YEARS[year - 1929]!;
    assert.equal(iso(months[0]!.start), `${year}-${expected.slice(0, 2)}-${expected.slice(2)}`, String(year));
    const leap = months.find((month) => month.leap);
    assert.equal(leap ? leaps.has(`${year}:${leap.month}`) : ![...leaps].some((item) => item.startsWith(`${year}:`)), true, String(year));
  }
});

test("lunar months of 2026 and 2027 start on the day of the new moon in Vietnam time", () => {
  const newMoonDays = NASA_NEW_MOONS.map((time) => iso(Math.floor(Date.parse(time) / 86400000 + 2440587.5 + 0.5 + 7 / 24)));
  const starts = [...lunarYear(2026), ...lunarYear(2027)].map((month) => iso(month.start));
  assert.deepEqual(starts, newMoonDays.slice(2, 26));
  assert.equal(lunarYear(2026).length, 12);
  assert.equal(lunarYear(2027).length, 12);
});

test("the notices on days off for 2026 and 2027 name the same lunar dates", () => {
  assert.equal(lunar("2026-02-17"), "1/1/2026");
  assert.equal(lunar("2026-04-26"), "10/3/2026");
  assert.equal(lunar("2027-02-04"), "28/12/2026");
  assert.equal(lunar("2027-02-06"), "1/1/2027");
  assert.equal(lunar("2027-02-10"), "5/1/2027");
  assert.equal(yearName(2026), "Bính Ngọ");
  assert.equal(yearName(2027), "Đinh Mùi");
});

test("Vietnam time gives the published differences from the Chinese calendar", () => {
  assert.equal(lunar("1968-01-29"), "1/1/1968");
  assert.equal(lunar("1968-01-30", 8), "1/1/1968");
  assert.equal(lunarYear(1984).some((month) => month.leap), false);
  assert.equal(lunarYear(1984, 8).find((month) => month.leap)?.month, 10);
  assert.equal(lunar("1984-11-23"), "1/11/1984");
  assert.equal(lunar("1984-12-21"), "29/11/1984");
  assert.equal(lunar("1985-01-21"), "1/1/1985");
  assert.equal(lunar("1985-02-20", 8), "1/1/1985");
  assert.equal(lunar("1985-03-21"), "1/2 nhuận/1985");
  assert.equal(lunar("1985-04-19"), "30/2 nhuận/1985");
  assert.equal(lunar("1985-04-20"), "1/3/1985");
  assert.equal(lunar("2006-06-25"), "1/6/2006");
  assert.equal(lunar("2006-06-26", 8), "1/6/2006");
  assert.deepEqual(differingDays(2006), range("2006-06-25", "2006-07-24"));
  assert.equal(lunar("2007-02-17"), "1/1/2007");
  assert.equal(lunar("2007-02-18", 8), "1/1/2007");
  assert.deepEqual(differingDays(2007), range("2007-02-17", "2007-03-18"));
  assert.deepEqual(differingDays(2008), range("2008-11-27", "2008-12-26"));
});

test("every lunar year from 1900 to 2100 is well formed in Vietnam time", () => {
  let next: number | undefined;
  for (let year = FIRST_YEAR; year <= LAST_YEAR; year += 1) {
    const months = lunarYear(year);
    const leaps = months.filter((month) => month.leap);
    assert.ok(months.length === 12 + leaps.length && leaps.length <= 1, String(year));
    assert.deepEqual(
      months.filter((month) => !month.leap).map((month) => month.month),
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    );
    for (const month of months) {
      assert.ok(month.length === 29 || month.length === 30, `${year}/${month.month}`);
      assert.equal(month.start, next ?? month.start, `${year}/${month.month}`);
      next = month.start + month.length;
    }
    const newYear = fromJulianDay(months[0]!.start);
    assert.ok(day(`${year}-01-21`) <= months[0]!.start && months[0]!.start <= day(`${year}-02-20`), `${year}: ${newYear.day}/${newYear.month}`);
    const solstice = solarTermDay(year, 270);
    const eleventh = lunar(`${solstice.year}-${solstice.month}-${solstice.day}`);
    assert.match(eleventh, new RegExp(`^\\d+/11( nhuận)?/${year}$`), String(year));
  }
});

test("a lunar date converts back to the same solar day and impossible dates give nothing", () => {
  for (let jdn = day("2025-01-01"); jdn <= day("2028-12-31"); jdn += 1) {
    const solar = fromJulianDay(jdn);
    assert.deepEqual(toSolar(toLunar(solar)), solar);
  }
  assert.deepEqual(toSolar({ year: 2025, month: 6, day: 1, leap: true }), { year: 2025, month: 7, day: 25 });
  assert.equal(toSolar({ year: 2026, month: 6, day: 1, leap: true }), null);
  assert.equal(toSolar({ year: 2026, month: 12, day: 30, leap: false }), null);
  assert.equal(toSolar({ year: 2026, month: 1, day: 0, leap: false }), null);
});

test("Thanh minh falls between 4 and 6 April every year", () => {
  for (let year = FIRST_YEAR; year <= LAST_YEAR; year += 1) {
    const term = solarTermDay(year, 15);
    assert.ok(term.month === 4 && term.day >= 4 && term.day <= 6, `${year}: ${term.day}/${term.month}`);
  }
  assert.deepEqual(solarTermDay(2026, 15), { year: 2026, month: 4, day: 5 });
  assert.deepEqual(solarTermDay(2027, 15), { year: 2027, month: 4, day: 5 });
});
