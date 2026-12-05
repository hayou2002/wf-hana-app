import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import {
  isStateCacheFresh,
  readStateCache,
  writeStateCache,
} from "./state-cache.mjs";

test("缓存写入后可读回，签名或 TTL 变了就失效", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hana-cache-"));
  const file = path.join(dir, "state.json");
  const record = {
    schema: 2,
    at: new Date(1000).toISOString(),
    signature: "agents-a",
    meta: { appVersion: "0.0.1" },
    value: { ok: true },
  };
  assert.equal(writeStateCache(file, record), true);
  assert.deepEqual(readStateCache(file), record);

  const base = { schema: 2, ttlMs: 60_000, now: 10_000 };
  assert.equal(isStateCacheFresh(record, { ...base, signature: "agents-a", meta: { appVersion: "0.0.1" } }), true);
  assert.equal(isStateCacheFresh(record, { ...base, signature: "agents-b" }), false);
  assert.equal(isStateCacheFresh(record, { ...base, meta: { appVersion: "0.0.2" } }), false);
  assert.equal(isStateCacheFresh(record, { ...base, now: 999_999 }), false);
  fs.rmSync(dir, { recursive: true, force: true });
});

test("坏文件返回 null，不抛异常", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hana-cache-"));
  const file = path.join(dir, "state.json");
  fs.writeFileSync(file, "{broken", "utf8");
  assert.equal(readStateCache(file), null);
  fs.rmSync(dir, { recursive: true, force: true });
});
