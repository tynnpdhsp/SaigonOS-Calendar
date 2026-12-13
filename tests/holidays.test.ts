// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { TestDatabase } from "./support/database.ts";

const USER = { sub: "user-an", roles: ["calendar.nguoi-dung"] };
const ADMIN = { sub: "admin-binh", roles: ["calendar.nguoi-dung", "calendar.quan-tri"] };
const LIST = "SELECT day::text, name, kind, day_off FROM holidays_between($1, $2)";
const REFERENCE_2026_2027 = [
    ["2026-01-01", "Tết Dương lịch", "nghi-le", true],
    ["2026-01-02", "Nghỉ hoán đổi dịp Tết Dương lịch", "nghi", true],
    ["2026-01-03", "Nghỉ Tết Dương lịch", "nghi", true],
    ["2026-01-04", "Nghỉ Tết Dương lịch", "nghi", true],
    ["2026-01-10", "Làm bù cho ngày 02/01/2026", "lam-bu", false],
    ["2026-02-03", "Ngày thành lập Đảng Cộng sản Việt Nam", "le-lon", false],
    ["2026-02-10", "Ông Công ông Táo", "truyen-thong", false],
    ["2026-02-14", "Nghỉ Tết Nguyên đán", "nghi", true],
    ["2026-02-15", "Nghỉ Tết Nguyên đán", "nghi", true],
    ["2026-02-16", "Nghỉ Tết Nguyên đán", "nghi", true],
    ["2026-02-16", "Giao thừa", "truyen-thong", false],
    ["2026-02-17", "Tết Nguyên đán", "le-lon", true],
    ["2026-02-17", "Nghỉ Tết Nguyên đán", "nghi", true],
    ["2026-02-18", "Nghỉ Tết Nguyên đán", "nghi", true],
    ["2026-02-19", "Nghỉ Tết Nguyên đán", "nghi", true],
    ["2026-02-20", "Nghỉ Tết Nguyên đán", "nghi", true],
    ["2026-02-21", "Nghỉ Tết Nguyên đán", "nghi", true],
    ["2026-02-22", "Nghỉ Tết Nguyên đán", "nghi", true],
    ["2026-02-27", "Ngày Thầy thuốc Việt Nam", "ky-niem", false],
    ["2026-03-03", "Tết Nguyên tiêu", "truyen-thong", false],
    ["2026-03-08", "Ngày Quốc tế Phụ nữ", "ky-niem", false],
    ["2026-03-26", "Ngày thành lập Đoàn Thanh niên Cộng sản Hồ Chí Minh", "ky-niem", false],
    ["2026-04-05", "Tiết Thanh minh", "truyen-thong", false],
    ["2026-04-19", "Tết Hàn thực", "truyen-thong", false],
    ["2026-04-26", "Giỗ Tổ Hùng Vương", "le-lon", true],
    ["2026-04-27", "Nghỉ bù Giỗ Tổ Hùng Vương", "nghi", true],
    ["2026-04-30", "Ngày Giải phóng miền Nam, thống nhất đất nước", "le-lon", true],
    ["2026-05-01", "Ngày Quốc tế lao động", "nghi-le", true],
    ["2026-05-07", "Ngày Chiến thắng Điện Biên Phủ", "le-lon", false],
    ["2026-05-19", "Ngày sinh Chủ tịch Hồ Chí Minh", "le-lon", false],
    ["2026-05-31", "Lễ Phật đản", "truyen-thong", false],
    ["2026-06-01", "Ngày Quốc tế Thiếu nhi", "ky-niem", false],
    ["2026-06-19", "Tết Đoan ngọ", "truyen-thong", false],
    ["2026-06-21", "Ngày Báo chí cách mạng Việt Nam", "ky-niem", false],
    ["2026-06-28", "Ngày Gia đình Việt Nam", "ky-niem", false],
    ["2026-07-27", "Ngày Thương binh, liệt sĩ", "ky-niem", false],
    ["2026-08-19", "Ngày Cách mạng Tháng Tám", "le-lon", false],
    ["2026-08-22", "Làm bù cho ngày 31/8/2026", "lam-bu", false],
    ["2026-08-27", "Lễ Vu Lan", "truyen-thong", false],
    ["2026-08-29", "Nghỉ lễ Quốc khánh", "nghi", true],
    ["2026-08-30", "Nghỉ lễ Quốc khánh", "nghi", true],
    ["2026-08-31", "Nghỉ hoán đổi dịp Quốc khánh", "nghi", true],
    ["2026-09-01", "Nghỉ lễ Quốc khánh", "nghi", true],
    ["2026-09-02", "Quốc khánh", "le-lon", true],
    ["2026-09-25", "Tết Trung thu", "truyen-thong", false],
    ["2026-10-20", "Ngày Phụ nữ Việt Nam", "ky-niem", false],
    ["2026-11-20", "Ngày Nhà giáo Việt Nam", "ky-niem", false],
    ["2026-11-24", "Nghỉ nhân Ngày Văn hóa Việt Nam", "nghi", true],
    ["2026-12-22", "Ngày thành lập Quân đội nhân dân Việt Nam", "ky-niem", false],
    ["2027-01-01", "Tết Dương lịch", "nghi-le", true],
    ["2027-01-30", "Ông Công ông Táo", "truyen-thong", false],
    ["2027-02-03", "Ngày thành lập Đảng Cộng sản Việt Nam", "le-lon", false],
    ["2027-02-04", "Nghỉ Tết Nguyên đán", "nghi", true],
    ["2027-02-05", "Nghỉ Tết Nguyên đán", "nghi", true],
    ["2027-02-05", "Giao thừa", "truyen-thong", false],
    ["2027-02-06", "Tết Nguyên đán", "le-lon", true],
    ["2027-02-07", "Nghỉ Tết Nguyên đán", "nghi", true],
    ["2027-02-08", "Nghỉ Tết Nguyên đán", "nghi", true],
    ["2027-02-09", "Nghỉ bù Tết Nguyên đán", "nghi", true],
    ["2027-02-10", "Nghỉ bù Tết Nguyên đán", "nghi", true],
    ["2027-02-20", "Tết Nguyên tiêu", "truyen-thong", false],
    ["2027-02-27", "Ngày Thầy thuốc Việt Nam", "ky-niem", false],
    ["2027-03-08", "Ngày Quốc tế Phụ nữ", "ky-niem", false],
    ["2027-03-26", "Ngày thành lập Đoàn Thanh niên Cộng sản Hồ Chí Minh", "ky-niem", false],
    ["2027-04-05", "Tiết Thanh minh", "truyen-thong", false],
    ["2027-04-09", "Tết Hàn thực", "truyen-thong", false],
    ["2027-04-16", "Giỗ Tổ Hùng Vương", "le-lon", true],
    ["2027-04-30", "Ngày Giải phóng miền Nam, thống nhất đất nước", "le-lon", true],
    ["2027-05-01", "Ngày Quốc tế lao động", "nghi-le", true],
    ["2027-05-07", "Ngày Chiến thắng Điện Biên Phủ", "le-lon", false],
    ["2027-05-19", "Ngày sinh Chủ tịch Hồ Chí Minh", "le-lon", false],
    ["2027-05-20", "Lễ Phật đản", "truyen-thong", false],
    ["2027-06-01", "Ngày Quốc tế Thiếu nhi", "ky-niem", false],
    ["2027-06-09", "Tết Đoan ngọ", "truyen-thong", false],
    ["2027-06-21", "Ngày Báo chí cách mạng Việt Nam", "ky-niem", false],
    ["2027-06-28", "Ngày Gia đình Việt Nam", "ky-niem", false],
    ["2027-07-27", "Ngày Tổ quốc tri ân và Ngày Thương binh, liệt sĩ", "nghi-le", true],
    ["2027-08-16", "Lễ Vu Lan", "truyen-thong", false],
    ["2027-08-19", "Ngày Cách mạng Tháng Tám", "le-lon", false],
    ["2027-09-02", "Quốc khánh", "le-lon", true],
    ["2027-09-03", "Nghỉ lễ Quốc khánh", "nghi", true],
    ["2027-09-04", "Nghỉ lễ Quốc khánh", "nghi", true],
    ["2027-09-05", "Nghỉ lễ Quốc khánh", "nghi", true],
    ["2027-09-15", "Tết Trung thu", "truyen-thong", false],
    ["2027-10-20", "Ngày Phụ nữ Việt Nam", "ky-niem", false],
    ["2027-11-20", "Ngày Nhà giáo Việt Nam", "ky-niem", false],
    ["2027-11-24", "Ngày Văn hóa Việt Nam", "nghi-le", true],
    ["2027-12-22", "Ngày thành lập Quân đội nhân dân Việt Nam", "ky-niem", false],
];

let db: TestDatabase;

before(async () => {
  db = await TestDatabase.create();
});

after(async () => {
  await db.drop();
});

test("the holidays and days off of 2026 and 2027 match the notices, the law and the lunar calendar", async () => {
  const rows = await db.as(USER, LIST, ["2026-01-01", "2027-12-31"]);
  assert.deepEqual(
    rows.map((row) => [row.day, row.name, row.kind, row.day_off]),
    REFERENCE_2026_2027,
  );
});

test("a range keeps only its own days, including the lunar days of the year before", async () => {
  const rows = await db.as(USER, LIST, ["2027-01-25", "2027-02-07"]);
  assert.deepEqual(
    rows.map((row) => `${row.day} ${row.name}`),
    [
      "2027-01-30 Ông Công ông Táo",
      "2027-02-03 Ngày thành lập Đảng Cộng sản Việt Nam",
      "2027-02-04 Nghỉ Tết Nguyên đán",
      "2027-02-05 Nghỉ Tết Nguyên đán",
      "2027-02-05 Giao thừa",
      "2027-02-06 Tết Nguyên đán",
      "2027-02-07 Nghỉ Tết Nguyên đán",
    ],
  );
});

test("Giao thừa is the last day of the twelfth lunar month, whether it has 29 or 30 days", async () => {
  const rows = await db.as(
    USER,
    `SELECT h.day::text, m.days FROM holidays_between('2029-01-01', '2033-12-31') AS h
     JOIN lunar_months AS m ON m.starts_on <= h.day AND h.day < m.starts_on + m.days
     WHERE h.name = 'Giao thừa' ORDER BY h.day`,
  );
  assert.equal(rows.length, 5);
  const lengths = new Set(rows.map((row) => row.days));
  assert.deepEqual([...lengths].sort(), [29, 30]);
  for (const row of rows) {
    const [next] = await db.as(USER, "SELECT l.month, l.day FROM lunar_date($1::date + 1) AS l", [row.day]);
    assert.deepEqual(next, { month: 1, day: 1 }, String(row.day));
  }
});

test("new paid holidays start in the year the law gives", async () => {
  const names = async (day: string) => (await db.as(USER, LIST, [day, day])).map((row) => `${row.name} ${row.day_off}`);
  assert.deepEqual(await names("2026-07-27"), ["Ngày Thương binh, liệt sĩ false"]);
  assert.deepEqual(await names("2027-07-27"), ["Ngày Tổ quốc tri ân và Ngày Thương binh, liệt sĩ true"]);
  assert.deepEqual(await names("2028-11-24"), ["Ngày Văn hóa Việt Nam true"]);
  assert.deepEqual(await names("2025-11-24"), []);
});

test("only the admin role changes the days off, and every change goes to the audit log", async () => {
  await assert.rejects(
    db.as(USER, "INSERT INTO days_off (day, off, label, basis) VALUES ('2028-01-24', true, 'Nghỉ Tết Nguyên đán', 'Thông báo thử')"),
    /row-level security/,
  );
  assert.deepEqual(await db.as(USER, "UPDATE days_off SET label = 'Sửa' WHERE day = '2027-09-03' RETURNING day"), []);
  assert.deepEqual(await db.as(USER, "DELETE FROM days_off WHERE day = '2027-09-03' RETURNING day"), []);
  await db.as(ADMIN, "INSERT INTO days_off (day, off, label, basis) VALUES ('2028-01-24', true, 'Nghỉ Tết Nguyên đán', 'Thông báo thử')");
  await db.as(ADMIN, "UPDATE days_off SET basis = 'Thông báo số 1/TB-BNV' WHERE day = '2028-01-24'");
  await db.as(ADMIN, "DELETE FROM days_off WHERE day = '2028-01-24'");
  const audit = await db.superuser(
    "SELECT actor, operation FROM core.audit_log WHERE table_name = 'days_off' ORDER BY id",
  );
  assert.deepEqual(
    audit.map((row) => `${row.actor} ${row.operation}`),
    ["admin-binh INSERT", "admin-binh UPDATE", "admin-binh DELETE"],
  );
  await assert.rejects(
    db.as(ADMIN, "INSERT INTO days_off (day, off, label, basis) VALUES ('2028-01-25', true, ' Nghỉ', 'Thông báo')"),
    /day_off_label/,
  );
});

test("nobody changes the holiday catalog through the api", async () => {
  await assert.rejects(db.as(ADMIN, "UPDATE holidays SET day_off = true WHERE name = 'Tết Trung thu'"), /permission denied/);
  await assert.rejects(db.as(ADMIN, "DELETE FROM holidays"), /permission denied/);
});
