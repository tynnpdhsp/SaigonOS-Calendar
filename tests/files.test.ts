// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { test } from "node:test";
import { FILE_ACCEPT, fileKind, fileType, LONGEST_TEXT, readText, sameFiles, sizeText, viewKind } from "../web/src/utils/files.ts";
import { coverBand, fitWidth } from "../web/src/utils/image.ts";
import { NBSP } from "../web/src/utils/text.ts";

test("the type of a file comes from its extension, as the core expects it", () => {
  assert.equal(fileType("Giấy mời.PDF"), "application/pdf");
  assert.equal(fileType("anh.chup.jpeg"), "image/jpeg");
  assert.equal(fileType("Danh sách.csv"), "text/csv");
  assert.equal(fileType("Báo cáo.docx"), "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
  assert.equal(fileType("Báo cáo.doc"), undefined);
  assert.equal(fileType(".pdf"), undefined);
  assert.equal(fileType("khong-duoi"), undefined);
  assert.equal(FILE_ACCEPT, ".pdf,.jpg,.jpeg,.png,.webp,.txt,.csv,.docx,.xlsx");
});

test("each type has a kind for its icon", () => {
  assert.equal(fileKind("application/pdf"), "pdf");
  assert.equal(fileKind("image/webp"), "image");
  assert.equal(fileKind("application/vnd.openxmlformats-officedocument.wordprocessingml.document"), "word");
  assert.equal(fileKind("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"), "excel");
  assert.equal(fileKind("text/csv"), "excel");
  assert.equal(fileKind("text/plain"), "text");
});

test("images and text open in a dialog, PDF in a new tab, Word and Excel only download", () => {
  assert.equal(viewKind("image/jpeg"), "image");
  assert.equal(viewKind("image/webp"), "image");
  assert.equal(viewKind("text/plain"), "text");
  assert.equal(viewKind("text/csv"), "text");
  assert.equal(viewKind("application/pdf"), "pdf");
  assert.equal(viewKind("application/vnd.openxmlformats-officedocument.wordprocessingml.document"), undefined);
  assert.equal(viewKind("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"), undefined);
});

test("text files read as UTF-8 without the byte order mark, long ones are cut", () => {
  const bom = new Uint8Array([0xef, 0xbb, 0xbf, ...new TextEncoder().encode("Nội dung,Số tiền")]);
  assert.deepEqual(readText(bom.buffer), { text: "Nội dung,Số tiền", cut: false });
  const long = readText(new TextEncoder().encode("ă".repeat(LONGEST_TEXT + 5)).buffer);
  assert.equal(long.text.length, LONGEST_TEXT);
  assert.equal(long.cut, true);
});

test("sizes read in B, KB and MB with a decimal comma", () => {
  assert.equal(sizeText(512), `512${NBSP}B`);
  assert.equal(sizeText(250_880), `245${NBSP}KB`);
  assert.equal(sizeText(1_258_291), `1,2${NBSP}MB`);
  assert.equal(sizeText(10 * 1024 * 1024), `10,0${NBSP}MB`);
});

test("two lists of files are the same only with the same order", () => {
  assert.equal(sameFiles(["a", "b"], ["a", "b"]), true);
  assert.equal(sameFiles(["a", "b"], ["b", "a"]), false);
  assert.equal(sameFiles([], ["a"]), false);
});

test("a large photo is shrunk to 1600 pixels wide, a small one keeps its size", () => {
  assert.deepEqual(fitWidth({ width: 4032, height: 3024 }), { width: 1600, height: 1200 });
  assert.deepEqual(fitWidth({ width: 1200, height: 800 }), { width: 1200, height: 800 });
  assert.deepEqual(fitWidth({ width: 9000, height: 3 }), { width: 1600, height: 1 });
});

test("the band shown on the calendar moves from the top to the bottom of the photo", () => {
  const photo = { width: 1600, height: 640 };
  assert.deepEqual(coverBand(photo, 10, 0), { top: 0, height: 0.25 });
  assert.deepEqual(coverBand(photo, 10, 50), { top: 0.375, height: 0.25 });
  assert.deepEqual(coverBand(photo, 10, 100), { top: 0.75, height: 0.25 });
  assert.deepEqual(coverBand(photo, 2, 30), { top: 0, height: 1 });
  assert.deepEqual(coverBand(photo, 10, 140), { top: 0.75, height: 0.25 });
});
