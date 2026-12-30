// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { api, BASE, login, type Person, read, send, TemporaryUsers } from "./support/stack.ts";

const EICAR = ["X5O!P%@AP[4\\PZX54(P^)7CC)7}$", "EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*"].join("");
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

const users = new TemporaryUsers();
let owner: Person;
let other: Person;

before(async () => {
  owner = await users.create("dinh-kem", ["calendar.nguoi-dung"]);
  other = await users.create("nguoi-khac", ["calendar.nguoi-dung"]);
  for (const person of [owner, other]) {
    assert.equal((await api("POST", "/rpc/prepare_calendar", person.token, {})).status, 204);
  }
});

after(async () => {
  await users.removeAll();
});

async function fresh(person: Person): Promise<string> {
  person.token = await login(person.username, person.password);
  return person.token;
}

async function declare(person: Person, name: string, type: string, size: number): Promise<{ id: string; upload_url: string }> {
  const reply = await read(await send("POST", `${BASE}/core/files`, { token: await fresh(person), json: { name, type, size } }));
  assert.equal(reply.status, 201, reply.body);
  return reply.json() as { id: string; upload_url: string };
}

async function upload(person: Person, name: string, type: string, content: Buffer): Promise<string> {
  const declared = await declare(person, name, type, content.length);
  const sent = await read(
    await fetch(declared.upload_url, {
      method: "PUT",
      headers: { Authorization: `Bearer ${person.token}`, "Content-Type": "application/octet-stream" },
      body: new Uint8Array(content),
    }),
  );
  assert.equal(sent.status, 200, sent.body);
  for (let attempt = 0; attempt < 90; attempt += 1) {
    const reply = await read(await send("GET", `${BASE}/core/files/${declared.id}`, { token: await fresh(person) }));
    const status = (reply.json() as { status: string }).status;
    if (status === "clean" || status === "infected") {
      return declared.id;
    }
    await sleep(1000);
  }
  assert.fail(`ClamAV chưa quét xong file ${name} sau 90 giây`);
}

async function event(person: Person, title: string): Promise<number> {
  const [category] = (await api("GET", "/categories?select=id&name=eq.Công việc", await fresh(person))).json() as { id: number }[];
  const reply = await api("POST", "/events", person.token, {
    category_id: category!.id,
    title,
    starts_at: "2027-03-18T14:00:00+07:00",
    ends_at: "2027-03-18T16:30:00+07:00",
  });
  assert.equal(reply.status, 201, reply.body);
  return (reply.json() as { id: number }[])[0]!.id;
}

async function downloadUrl(person: Person, id: string): Promise<{ status: number; url?: string }> {
  const reply = await read(await send("POST", `${BASE}/core/files/${id}/download-url`, { token: await fresh(person) }));
  return { status: reply.status, url: reply.status === 200 ? (reply.json() as { download_url: string }).download_url : undefined };
}

test("a scanned file attaches to an event, and only its owner reads the list and downloads the file", async () => {
  const content = Buffer.from("Chuẩn bị báo cáo quý I và danh sách đại biểu.\n");
  const file = await upload(owner, "Việc cần chuẩn bị.txt", "text/plain", content);
  const meeting = await event(owner, "Họp giao ban quý I");
  const saved = await api("POST", "/rpc/save_attachments", await fresh(owner), { event_id: meeting, files: [file] });
  assert.equal(saved.status, 200, saved.body);
  assert.deepEqual(
    (saved.json() as Record<string, unknown>[]).map((row) => [row.file_id, row.name, row.type, row.size]),
    [[file, "Việc cần chuẩn bị.txt", "text/plain", content.length]],
  );
  const mine = await downloadUrl(owner, file);
  assert.equal(mine.status, 200);
  const downloaded = await fetch(mine.url!);
  assert.equal(downloaded.status, 200);
  assert.deepEqual(Buffer.from(await downloaded.arrayBuffer()), content);

  assert.deepEqual((await api("GET", `/attachments?event_id=eq.${meeting}`, await fresh(other))).json(), []);
  assert.equal((await downloadUrl(other, file)).status, 404);
  const theirs = await api("POST", "/rpc/save_attachments", await fresh(other), { event_id: meeting, files: [] });
  assert.match(theirs.body, /Không tìm thấy sự kiện/);
  assert.equal(((await api("GET", `/attachments?event_id=eq.${meeting}`, await fresh(owner))).json() as unknown[]).length, 1);
});

test("a file that is not scanned yet or that has malware does not attach", async () => {
  const meeting = await event(owner, "Họp chi bộ tháng 3");
  const waiting = await declare(owner, "Chưa gửi nội dung.pdf", "application/pdf", 2048);
  const early = await api("POST", "/rpc/save_attachments", await fresh(owner), { event_id: meeting, files: [waiting.id] });
  assert.equal(early.status, 400, early.body);
  assert.match(early.body, /chưa quét mã độc xong/);
  const infected = await upload(owner, "Mẫu thử mã độc.txt", "text/plain", Buffer.from(EICAR));
  const refused = await api("POST", "/rpc/save_attachments", await fresh(owner), { event_id: meeting, files: [infected] });
  assert.equal(refused.status, 400, refused.body);
  assert.match(refused.body, /có mã độc/);
  assert.deepEqual((await api("GET", `/attachments?event_id=eq.${meeting}`, owner.token)).json(), []);
});

test("a custom banner takes only an image of the caller and stays private", async () => {
  const image = await upload(owner, "Ảnh bìa tháng 3.png", "image/png", PNG);
  const note = await upload(owner, "Ghi chú.txt", "text/plain", Buffer.from("Không phải ảnh"));
  const saved = await api("POST", "/rpc/save_banner", await fresh(owner), { month: 3, file_id: image, focus: 30 });
  assert.equal(saved.status, 204, saved.body);
  const text = await api("POST", "/rpc/save_banner", owner.token, { month: 4, file_id: note, focus: 50 });
  assert.equal(text.status, 400, text.body);
  assert.match(text.body, /Ảnh bìa phải là ảnh JPEG, PNG hoặc WebP/);
  assert.deepEqual((await api("GET", "/banners?select=month,file_id,focus", owner.token)).json(), [{ month: 3, file_id: image, focus: 30 }]);
  assert.deepEqual((await api("GET", "/banners", await fresh(other))).json(), []);
  const stolen = await api("POST", "/rpc/save_banner", other.token, { month: 3, file_id: image, focus: 30 });
  assert.match(stolen.body, /Không tìm thấy file đã chọn/);
  assert.equal((await downloadUrl(other, image)).status, 404);
});

async function known(person: Person, id: string): Promise<boolean> {
  const reply = await read(await send("GET", `${BASE}/core/files/${id}`, { token: await fresh(person) }));
  assert.ok(reply.status === 200 || reply.status === 404, reply.body);
  return reply.status === 200;
}

test("a file goes away with its last use and its download link stops working", async () => {
  const agenda = await upload(owner, "Chương trình.txt", "text/plain", Buffer.from("Chương trình họp"));
  const list = await upload(owner, "Danh sách.txt", "text/plain", Buffer.from("Danh sách đại biểu"));
  const first = await event(owner, "Họp phòng");
  const second = await event(owner, "Họp phòng lần hai");
  for (const [id, files] of [
    [first, [agenda, list]],
    [second, [agenda]],
  ] as const) {
    const saved = await api("POST", "/rpc/save_attachments", await fresh(owner), { event_id: id, files });
    assert.equal(saved.status, 200, saved.body);
  }
  const link = await downloadUrl(owner, list);
  assert.equal((await fetch(link.url!)).status, 200);
  assert.equal((await api("POST", "/rpc/save_attachments", await fresh(owner), { event_id: first, files: [agenda] })).status, 200);
  assert.equal(await known(owner, list), false);
  assert.equal((await fetch(link.url!)).status, 404);
  assert.equal((await api("DELETE", `/events?id=eq.${first}`, await fresh(owner))).status, 200);
  assert.equal(await known(owner, agenda), true);
  assert.equal((await api("DELETE", `/events?id=eq.${second}`, await fresh(owner))).status, 200);
  assert.equal(await known(owner, agenda), false);
});

test("a replaced banner and a file of a closed form are deleted, only by their owner", async () => {
  const old = await upload(owner, "Ảnh bìa cũ.png", "image/png", PNG);
  const next = await upload(owner, "Ảnh bìa mới.png", "image/png", PNG);
  for (const id of [old, next]) {
    const saved = await api("POST", "/rpc/save_banner", await fresh(owner), { month: 9, file_id: id, focus: 50 });
    assert.equal(saved.status, 204, saved.body);
  }
  assert.deepEqual([await known(owner, old), await known(owner, next)], [false, true]);

  const cancelled = await upload(owner, "Bỏ form.txt", "text/plain", Buffer.from("Không dùng nữa"));
  assert.equal((await api("POST", "/rpc/discard_files", await fresh(other), { files: [cancelled, next] })).status, 204);
  assert.deepEqual([await known(owner, cancelled), await known(owner, next)], [true, true]);
  assert.equal((await api("POST", "/rpc/discard_files", await fresh(owner), { files: [cancelled, next] })).status, 204);
  assert.deepEqual([await known(owner, cancelled), await known(owner, next)], [false, true]);
  assert.equal((await api("DELETE", "/banners?month=eq.9", await fresh(owner))).status, 200);
  assert.equal(await known(owner, next), false);
});
