// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { test } from "node:test";
import { hiddenFrom, shown } from "../web/src/utils/filter.ts";

test("the hidden categories are read back from the browser and bad values are dropped", () => {
  assert.deepEqual(hiddenFrom(null), []);
  assert.deepEqual(hiddenFrom("[3, 5, 3]"), [3, 5]);
  assert.deepEqual(hiddenFrom('[1, "2", null, 2.5, 4]'), [1, 4]);
  assert.deepEqual(hiddenFrom("{}"), []);
  assert.deepEqual(hiddenFrom("không phải JSON"), []);
});

test("events of hidden categories are left out and the others keep their order", () => {
  const events = [{ category_id: 1, title: "A" }, { category_id: 2, title: "B" }, { category_id: 1, title: "C" }];
  assert.deepEqual(shown(events, []), events);
  assert.deepEqual(
    shown(events, [1]).map((event) => event.title),
    ["B"],
  );
  assert.deepEqual(shown(events, [1, 2]), []);
});
