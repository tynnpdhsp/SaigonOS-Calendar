// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { test } from "node:test";
import { type Component, parseComponents } from "../web/src/ical/text.ts";
import { findZone, parseWall, utcOf, type Zone } from "../web/src/ical/zones.ts";

function iso(zone: Zone, value: string): string {
  return new Date(utcOf(zone, parseWall(value)!)).toISOString();
}

function definitions(lines: string[]): Map<string, Component> {
  const [zone] = parseComponents(lines);
  return new Map([[zone!.props.find((property) => property.name === "TZID")!.value, zone!]]);
}

const SYDNEY_LIKE = definitions([
  "BEGIN:VTIMEZONE",
  "TZID:Customized Time Zone",
  "BEGIN:STANDARD",
  "DTSTART:16010405T030000",
  "RRULE:FREQ=YEARLY;BYDAY=1SU;BYMONTH=4",
  "TZOFFSETFROM:+1100",
  "TZOFFSETTO:+1000",
  "END:STANDARD",
  "BEGIN:DAYLIGHT",
  "DTSTART:16011004T020000",
  "RRULE:FREQ=YEARLY;BYDAY=1SU;BYMONTH=10",
  "TZOFFSETFROM:+1000",
  "TZOFFSETTO:+1100",
  "END:DAYLIGHT",
  "END:VTIMEZONE",
]);

test("IANA names follow the summer time of their region", () => {
  const vietnam = findZone("Asia/Ho_Chi_Minh", new Map())!;
  const newYork = findZone("America/New_York", new Map())!;
  assert.equal(iso(vietnam, "20261216T140000"), "2026-12-16T07:00:00.000Z");
  assert.equal(iso(newYork, "20270105T210000"), "2027-01-06T02:00:00.000Z");
  assert.equal(iso(newYork, "20270705T210000"), "2027-07-06T01:00:00.000Z");
  assert.equal(iso(findZone("/mozilla.org/20070129_1/Europe/London", new Map())!, "20270705T090000"), "2027-07-05T08:00:00.000Z");
});

test("Vietnam time is always UTC+7 like the rest of the app, also before 13/6/1975", () => {
  for (const name of ["Asia/Ho_Chi_Minh", "Asia/Saigon"]) {
    assert.equal(iso(findZone(name, new Map())!, "19700104T080000"), "1970-01-04T01:00:00.000Z", name);
  }
});

test("common Windows names map to the matching IANA region", () => {
  assert.equal(iso(findZone("SE Asia Standard Time", new Map())!, "20270115T090000"), "2027-01-15T02:00:00.000Z");
  assert.equal(iso(findZone("Pacific Standard Time", new Map())!, "20270615T090000"), "2027-06-15T16:00:00.000Z");
  assert.equal(iso(findZone("UTC", new Map())!, "20270615T090000"), "2027-06-15T09:00:00.000Z");
});

test("an unknown name uses the time zone written in the file, summer time included", () => {
  const zone = findZone("Customized Time Zone", SYDNEY_LIKE)!;
  assert.equal(iso(zone, "20270120T100000"), "2027-01-19T23:00:00.000Z");
  assert.equal(iso(zone, "20270720T100000"), "2027-07-20T00:00:00.000Z");
  assert.equal(iso(zone, "20271004T100000"), "2027-10-03T23:00:00.000Z");
  assert.equal(iso(zone, "20270403T100000"), "2027-04-02T23:00:00.000Z");
  assert.equal(iso(zone, "20270405T100000"), "2027-04-05T00:00:00.000Z");
});

test("a display name with a UTC offset is read when the file has no definition", () => {
  assert.equal(iso(findZone("(UTC+07:00) Bangkok, Hanoi, Jakarta", new Map())!, "20270124T140000"), "2027-01-24T07:00:00.000Z");
  assert.equal(iso(findZone("(UTC-03:30) Newfoundland", new Map())!, "20270124T140000"), "2027-01-24T17:30:00.000Z");
  assert.equal(findZone("Mars Standard Time", new Map()), null);
  assert.equal(findZone("Customized Time Zone", new Map()), null);
});

test("a date or time that does not exist is not read", () => {
  assert.equal(parseWall("20270230"), null);
  assert.equal(parseWall("20270115T250000"), null);
  assert.equal(parseWall("2027-01-15"), null);
  assert.deepEqual(parseWall("20270115T0930"), { year: 2027, month: 1, day: 15, hour: 9, minute: 30, second: 0 });
});
