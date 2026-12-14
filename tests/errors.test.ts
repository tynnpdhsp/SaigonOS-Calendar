// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { test } from "node:test";
import { explain } from "../web/src/services/errors.ts";

test("constraint errors of the app are told in plain Vietnamese", () => {
  const cases: [string, string, RegExp][] = [
    ["23505", 'duplicate key value violates unique constraint "category_names"', /danh mục cùng tên/],
    ["23505", 'duplicate key value violates unique constraint "place_names"', /địa điểm cùng tên/],
    ["23505", 'duplicate key value violates unique constraint "days_off_pkey"', /đã có trong lịch nghỉ/],
    ["23503", 'update or delete on table "categories" violates foreign key constraint "event_category" on table "events"', /còn sự kiện/],
    ["23514", 'new row for relation "events" violates check constraint "event_period"', /366 ngày/],
    ["23503", 'insert or update on table "events" violates foreign key constraint "event_category"', /không còn nữa/],
    ["23514", 'new row for relation "events" violates check constraint "event_repeat_until"', /ngày bắt đầu trở đi/],
    ["23514", 'new row for relation "events" violates check constraint "event_weekday"', /các ngày đã chọn/],
    ["23514", 'new row for relation "events" violates check constraint "event_reminders"', /tối đa 5 mốc nhắc/],
    ["23514", 'new row for relation "categories" violates check constraint "category_all_day_reminders"', /tối đa 5 mốc nhắc/],
    ["23505", 'duplicate key value violates unique constraint "skipped_day_key"', /đã được xóa trước đó/],
    ["23514", 'new row for relation "settings" violates check constraint "setting_email"', /không dùng được/],
    ["23503", 'update or delete on table "categories" violates foreign key constraint "task_category" on table "tasks"', /còn việc/],
    ["23503", 'insert or update on table "tasks" violates foreign key constraint "task_category"', /không còn nữa/],
    ["23514", 'new row for relation "tasks" violates check constraint "task_due"', /ngày hạn trước/],
    ["23514", 'new row for relation "tasks" violates check constraint "task_reminders"', /trước hạn/],
    ["23514", 'new row for relation "tasks" violates check constraint "task_rule"', /quy tắc lặp/],
    ["23514", 'new row for relation "tasks" violates check constraint "task_repeat_until"', /hạn đầu tiên trở đi/],
    ["23514", 'new row for relation "tasks" violates check constraint "task_weekday"', /các ngày đã chọn/],
  ];
  for (const [code, message, expected] of cases) {
    assert.match(explain(409, { code, message }), expected, message);
  }
});

test("messages raised by the app are shown as they are", () => {
  assert.equal(explain(400, { code: "23514", message: "Cần giữ lại ít nhất một danh mục" }), "Cần giữ lại ít nhất một danh mục");
});

test("gateway, rate limit and firewall answers have their own messages", () => {
  assert.match(explain(503), /đang bận/);
  assert.match(explain(429), /quá nhiều yêu cầu/);
  assert.match(explain(403, { code: "SGN03" }), /không được phép/);
  assert.match(explain(403, { code: "SGN04" }), /dấu hiệu tấn công/);
  assert.match(explain(404, { code: "PGRST116", message: "JSON object requested" }), /Không tìm thấy/);
});
