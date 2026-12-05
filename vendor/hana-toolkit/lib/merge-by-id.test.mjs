import test from "node:test";
import assert from "node:assert/strict";

import { mergeById } from "./merge-by-id.mjs";

test("旧 state 的空列表不会清掉已保存条目", () => {
  const current = [{ id: "a", name: "A" }];
  assert.deepEqual(mergeById(current, []).map((item) => item.id), ["a"]);
});

test("新条目追加，同 id 以后到的为准", () => {
  const merged = mergeById(
    [{ id: "a", value: 1 }],
    [{ id: "a", value: 2 }, { id: "b", value: 3 }],
  );
  assert.deepEqual(merged, [
    { id: "a", value: 2 },
    { id: "b", value: 3 },
  ]);
});

test("删除只在显式给 removeId 时发生", () => {
  const current = [{ id: "a" }, { id: "b" }];
  assert.deepEqual(mergeById(current, []).map((item) => item.id), ["a", "b"]);
  assert.deepEqual(
    mergeById(current, [], { removeId: "a" }).map((item) => item.id),
    ["b"],
  );
});
