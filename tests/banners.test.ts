// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { BANNER_LICENSES, bannerFile, BANNERS } from "../web/src/model/banners.ts";

const ROOT = new URL("../", import.meta.url);

function webpSize(bytes: Buffer): { width: number; height: number } {
  assert.equal(bytes.toString("ascii", 0, 4), "RIFF");
  assert.equal(bytes.toString("ascii", 8, 12), "WEBP");
  const chunk = bytes.toString("ascii", 12, 16);
  if (chunk === "VP8 ") {
    return { width: bytes.readUInt16LE(26) & 0x3fff, height: bytes.readUInt16LE(28) & 0x3fff };
  }
  if (chunk === "VP8X") {
    return { width: bytes.readUIntLE(24, 3) + 1, height: bytes.readUIntLE(27, 3) + 1 };
  }
  const bits = bytes.readUInt32LE(21);
  return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
}

test("every month has one banner with an author, a source and an allowed licence", () => {
  assert.deepEqual(
    BANNERS.map((banner) => banner.month),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  );
  for (const banner of BANNERS) {
    assert.ok(banner.author.length > 0 && banner.subject.length > 0, String(banner.month));
    assert.match(banner.source, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    assert.ok(banner.license in BANNER_LICENSES, banner.license);
    assert.ok(existsSync(new URL(`LICENSES/${banner.license}.txt`, ROOT)), banner.license);
  }
});

test("every banner is a 1600 by 640 WebP file", () => {
  for (const banner of BANNERS) {
    const file = new URL(`web/public/${bannerFile(banner.month)}`, ROOT);
    assert.deepEqual(webpSize(readFileSync(file)), { width: 1600, height: 640 }, bannerFile(banner.month));
  }
});

test("REUSE.toml gives each banner the author and licence of the banner list", () => {
  const reuse = readFileSync(new URL("REUSE.toml", ROOT), "utf8");
  for (const banner of BANNERS) {
    const block = `path = "web/public/${bannerFile(banner.month)}"\nSPDX-FileCopyrightText = "${banner.year} ${banner.author}"\nSPDX-License-Identifier = "${banner.license}"`;
    assert.ok(reuse.includes(block), bannerFile(banner.month));
  }
});
