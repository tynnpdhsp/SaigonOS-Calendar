// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { type Caller, sqlFiles, TestDatabase } from "./support/database.ts";

const AN = { sub: "user-an", roles: ["calendar.nguoi-dung"] };
const BINH = { sub: "user-binh", roles: ["calendar.nguoi-dung"] };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SHOWN = `SELECT title, to_char(starts_at, 'YYYY-MM-DD HH24:MI') AS starts, series_id IS NOT NULL AS detached
    FROM occurrences($1, $2)`;

interface Result {
  added: number;
  existing: number;
  failed: { uid: string | null; error: string; constraint: string | null }[];
}

let db: TestDatabase;
let work: number;
let family: number;

before(async () => {
  db = await TestDatabase.create();
  await db.as(AN, "SELECT prepare_calendar()");
  await db.as(BINH, "SELECT prepare_calendar()");
  const rows = await db.as(AN, "SELECT id, name FROM categories ORDER BY id");
  work = Number(rows.find((row) => row.name === "Công việc")!.id);
  family = Number(rows.find((row) => row.name === "Gia đình")!.id);
});

after(async () => {
  await db.drop();
});

async function load(caller: Caller, events: unknown[], target = db): Promise<Result> {
  const [row] = await target.as(caller, "SELECT import_events($1::jsonb) AS result", [JSON.stringify(events)]);
  return row!.result as Result;
}

function timed(uid: string, title: string, starts: string, ends: string, extra: object = {}): object {
  return { uid, category_id: work, title, starts_at: `${starts}+07:00`, ends_at: `${ends}+07:00`, ...extra };
}

test("imported events keep the uid of the file and all their fields", async () => {
  const result = await load(AN, [
    timed("hop-1@example.com", "Họp hội đồng", "2027-01-05T14:00:00", "2027-01-05T16:30:00", {
      place: "Phòng họp 2",
      note: "Mang theo biên bản",
      reminders: [60, 15, 60],
    }),
    { uid: "nghi-1", category_id: family, title: "Về quê", all_day: true, starts_at: "2027-01-08T00:00:00+07:00", ends_at: "2027-01-10T00:00:00+07:00" },
    {
      uid: "tiem-1",
      category_id: family,
      title: "Đưa con đi tiêm",
      all_day: true,
      time_unknown: true,
      starts_at: "2027-01-12T00:00:00+07:00",
      ends_at: "2027-01-13T00:00:00+07:00",
      reminders: [-420],
    },
  ]);
  assert.deepEqual(result, { added: 3, existing: 0, failed: [] });
  assert.deepEqual(
    await db.as(
      AN,
      `SELECT uid, category_id::int AS category, title, all_day, time_unknown, to_char(starts_at, 'YYYY-MM-DD HH24:MI') AS starts,
          to_char(ends_at, 'YYYY-MM-DD HH24:MI') AS ends, place, note, reminders
       FROM events WHERE uid IN ('hop-1@example.com', 'nghi-1', 'tiem-1') ORDER BY starts_at`,
    ),
    [
      {
        uid: "hop-1@example.com",
        category: work,
        title: "Họp hội đồng",
        all_day: false,
        time_unknown: false,
        starts: "2027-01-05 14:00",
        ends: "2027-01-05 16:30",
        place: "Phòng họp 2",
        note: "Mang theo biên bản",
        reminders: [15, 60],
      },
      {
        uid: "nghi-1",
        category: family,
        title: "Về quê",
        all_day: true,
        time_unknown: false,
        starts: "2027-01-08 00:00",
        ends: "2027-01-10 00:00",
        place: null,
        note: null,
        reminders: [],
      },
      {
        uid: "tiem-1",
        category: family,
        title: "Đưa con đi tiêm",
        all_day: true,
        time_unknown: true,
        starts: "2027-01-12 00:00",
        ends: "2027-01-13 00:00",
        place: null,
        note: null,
        reminders: [-420],
      },
    ],
  );
});

test("a series keeps its rule, its deleted times and its changed times", async () => {
  const result = await load(AN, [
    timed("giao-ban@example.com", "Giao ban", "2027-03-01T08:00:00", "2027-03-01T09:00:00", {
      repeat: "week",
      repeat_weekdays: [3, 1],
      repeat_count: 6,
      skipped: ["2027-03-03", "2027-03-04", "2027-03-03"],
      changed: [
        { category_id: work, title: "Giao ban dời sang thứ Ba", replaces: "2027-03-08", starts_at: "2027-03-09T14:00:00+07:00", ends_at: "2027-03-09T15:00:00+07:00" },
        { category_id: work, title: "Giao ban thêm", replaces: "2027-03-05", starts_at: "2027-03-05T08:00:00+07:00", ends_at: "2027-03-05T09:00:00+07:00" },
      ],
    }),
  ]);
  assert.deepEqual(result, { added: 1, existing: 0, failed: [] });
  assert.deepEqual(await db.as(AN, SHOWN, ["2027-03-01 00:00+07", "2027-04-01 00:00+07"]), [
    { title: "Giao ban", starts: "2027-03-01 08:00", detached: false },
    { title: "Giao ban thêm", starts: "2027-03-05 08:00", detached: false },
    { title: "Giao ban dời sang thứ Ba", starts: "2027-03-09 14:00", detached: true },
    { title: "Giao ban", starts: "2027-03-10 08:00", detached: false },
    { title: "Giao ban", starts: "2027-03-15 08:00", detached: false },
    { title: "Giao ban", starts: "2027-03-17 08:00", detached: false },
  ]);
  assert.deepEqual(
    await db.as(
      AN,
      "SELECT s.day::text AS day FROM skipped_days AS s JOIN events AS e ON e.id = s.event_id WHERE e.uid = 'giao-ban@example.com' ORDER BY s.day",
    ),
    [{ day: "2027-03-03" }, { day: "2027-03-08" }],
  );
});

test("importing the same file again adds nothing", async () => {
  const items = [
    timed("lap-lai-1", "Họp tổ", "2027-04-05T08:00:00", "2027-04-05T09:00:00"),
    timed("lap-lai-2", "Họp khoa", "2027-04-06T08:00:00", "2027-04-06T09:00:00"),
  ];
  assert.deepEqual(await load(AN, items), { added: 2, existing: 0, failed: [] });
  const [before] = await db.as(AN, "SELECT count(*)::int AS count FROM events");
  assert.deepEqual(await load(AN, [...items, items[0]]), { added: 0, existing: 3, failed: [] });
  const [after] = await db.as(AN, "SELECT count(*)::int AS count FROM events");
  assert.equal(after!.count, before!.count);
});

test("a time of a lunar series exported by the app is skipped while the series exists", async () => {
  const [series] = await db.as(
    AN,
    `INSERT INTO events (category_id, title, all_day, starts_at, ends_at, repeat)
     VALUES ($1, 'Giỗ ông nội', true, '2027-05-20 00:00+07', '2027-05-21 00:00+07', 'lunar-year') RETURNING uid`,
    [family],
  );
  const instance = {
    uid: `${series!.uid}-20280508`,
    series_uid: series!.uid,
    category_id: family,
    title: "Giỗ ông nội",
    all_day: true,
    starts_at: "2028-05-08T00:00:00+07:00",
    ends_at: "2028-05-09T00:00:00+07:00",
  };
  assert.deepEqual(await load(AN, [instance]), { added: 0, existing: 1, failed: [] });
  assert.deepEqual(await load(BINH, [{ ...instance, category_id: (await db.as(BINH, "SELECT id FROM categories ORDER BY id LIMIT 1"))[0]!.id }]), {
    added: 1,
    existing: 0,
    failed: [],
  });
});

test("an event that breaks a rule is reported and the others are still imported", async () => {
  const [theirs] = await db.as(BINH, "SELECT id FROM categories ORDER BY id LIMIT 1");
  const result = await load(AN, [
    timed("tot-1", "Họp chi bộ", "2027-06-01T14:00:00", "2027-06-01T15:00:00"),
    timed("dai-qua", "x".repeat(201), "2027-06-02T14:00:00", "2027-06-02T15:00:00"),
    { ...timed("cua-nguoi-khac", "Họp", "2027-06-03T14:00:00", "2027-06-03T15:00:00"), category_id: theirs!.id },
    timed("nguoc-gio", "Họp", "2027-06-04T15:00:00", "2027-06-04T14:00:00"),
    timed("ngay-sai", "Họp", "2027-02-30T14:00:00", "2027-02-30T15:00:00"),
    timed("lan-sua-loi", "Trực", "2027-06-07T08:00:00", "2027-06-07T09:00:00", {
      repeat: "day",
      repeat_count: 3,
      changed: [{ category_id: work, title: " ", replaces: "2027-06-08", starts_at: "2027-06-08T10:00:00+07:00", ends_at: "2027-06-08T11:00:00+07:00" }],
    }),
  ]);
  assert.equal(result.added, 1);
  assert.equal(result.existing, 0);
  assert.deepEqual(
    result.failed.map((item) => [item.uid, item.constraint]),
    [
      ["dai-qua", "event_title"],
      ["cua-nguoi-khac", "event_category"],
      ["nguoc-gio", "event_period"],
      ["ngay-sai", null],
      ["lan-sua-loi", "event_title"],
    ],
  );
  assert.match(result.failed[3]!.error, /out of range/);
  assert.deepEqual(await db.as(AN, "SELECT uid FROM events WHERE uid IN ('tot-1', 'lan-sua-loi') OR title = 'Trực'"), [{ uid: "tot-1" }]);
});

test("each person imports into their own calendar only", async () => {
  const item = { ...timed("chung@example.com", "Hội thảo", "2027-07-01T08:00:00", "2027-07-01T11:00:00"), category_id: undefined };
  const [mine] = await db.as(BINH, "SELECT id FROM categories ORDER BY id LIMIT 1");
  assert.deepEqual(await load(AN, [{ ...item, category_id: work }]), { added: 1, existing: 0, failed: [] });
  assert.deepEqual(await load(BINH, [{ ...item, category_id: mine!.id }]), { added: 1, existing: 0, failed: [] });
  assert.deepEqual(await db.as(BINH, "SELECT title FROM events WHERE uid = 'chung@example.com'"), [{ title: "Hội thảo" }]);
  assert.deepEqual(await db.as(BINH, "SELECT uid FROM events WHERE uid IN ('hop-1@example.com', 'giao-ban@example.com')"), []);
  assert.deepEqual(await db.as(null, "SELECT count(*)::int AS count FROM events"), [{ count: 0 }]);
});

test("more than 200 events in one call are refused", async () => {
  const items = Array.from({ length: 201 }, (_, index) => timed(`nhieu-${index}`, "Họp", "2027-08-01T08:00:00", "2027-08-01T09:00:00"));
  await assert.rejects(load(AN, items), /tối đa 200 sự kiện/);
  await assert.rejects(db.as(AN, "SELECT import_events('{}'::jsonb)"), /không hợp lệ/);
  assert.deepEqual(await db.as(AN, "SELECT count(*)::int AS count FROM events WHERE uid LIKE 'nhieu-%'"), [{ count: 0 }]);
});

test("every event has its own uid that cannot be changed later", async () => {
  const [added] = await db.as(
    AN,
    "INSERT INTO events (category_id, title, starts_at, ends_at) VALUES ($1, 'Sự kiện mới', '2027-09-01 08:00+07', '2027-09-01 09:00+07') RETURNING id, uid",
    [work],
  );
  assert.match(String(added!.uid), UUID);
  await assert.rejects(db.as(AN, "UPDATE events SET uid = 'khac' WHERE id = $1", [added!.id]), /permission denied/);
  await assert.rejects(
    db.as(AN, "INSERT INTO events (uid, category_id, title, starts_at, ends_at) VALUES ($1, $2, 'Trùng', '2027-09-02 08:00+07', '2027-09-02 09:00+07')", [
      added!.uid,
      work,
    ]),
    /event_uids/,
  );
  await assert.rejects(
    db.as(AN, "INSERT INTO events (uid, category_id, title, starts_at, ends_at) VALUES ($1, $2, 'Lạ', '2027-09-02 08:00+07', '2027-09-02 09:00+07')", [
      "a\nb",
      work,
    ]),
    /event_uid/,
  );
});

test("updating from 0.5.0 gives every old event its own uid and keeps the month view working", async () => {
  const old = await TestDatabase.create("0012_agent.sql");
  try {
    await old.as(AN, "SELECT prepare_calendar()");
    await old.as(
      AN,
      `INSERT INTO events (category_id, title, starts_at, ends_at, repeat, repeat_weekdays)
       VALUES ((SELECT id FROM categories ORDER BY id LIMIT 1), 'Giao ban', '2027-03-01 08:00+07', '2027-03-01 09:00+07', 'week', '{1}'),
           ((SELECT id FROM categories ORDER BY id LIMIT 1), 'Họp tổ', '2027-03-02 08:00+07', '2027-03-02 09:00+07', NULL, NULL)`,
    );
    for (const file of sqlFiles().filter((url) => /\/0013_/.test(url.pathname))) {
      await old.apply(file);
    }
    const rows = await old.as(AN, "SELECT title, uid FROM events ORDER BY id");
    assert.equal(rows.length, 2);
    assert.ok(rows.every((row) => UUID.test(String(row.uid))));
    assert.notEqual(rows[0]!.uid, rows[1]!.uid);
    assert.deepEqual(
      (await old.as(AN, "SELECT title, uid FROM occurrences('2027-03-01 00:00+07', '2027-03-09 00:00+07')")).map((row) => row.title),
      ["Giao ban", "Họp tổ", "Giao ban"],
    );
    assert.deepEqual(await load(AN, [{ ...rows[0], category_id: (await old.as(AN, "SELECT id FROM categories ORDER BY id LIMIT 1"))[0]!.id }], old), {
      added: 0,
      existing: 1,
      failed: [],
    });
  } finally {
    await old.drop();
  }
});
