import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import {
  applyMarkedBlock,
  buildMarkedBlock,
  checkGithubUpstream,
  diffHashes,
  diffTextSets,
  fetchUpstreamFiles,
  findMarkedBlocks,
  hashText,
  inferMarkedMode,
  stripMarkedBlocks,
} from "./upstream-sync.mjs";

const BLOCK = buildMarkedBlock({
  namespace: "demo",
  id: "base",
  version: "1.0.0",
  mode: "overlay",
  body: "## 新规则\n- 先验证再交付",
});

test("标记段能定位、剥离并重复覆盖", () => {
  const first = applyMarkedBlock("我的原提示词", BLOCK, "overlay");
  assert.match(first, /^我的原提示词/);
  assert.equal(findMarkedBlocks(first, "demo").length, 1);
  assert.equal(findMarkedBlocks(first, "demo")[0].mode, "overlay");

  const second = applyMarkedBlock(first, BLOCK.replace("1.0.0", "1.0.1"), "overlay");
  assert.equal(findMarkedBlocks(second, "demo").length, 1);
  assert.equal((second.match(/我的原提示词/g) || []).length, 1);
  assert.equal(stripMarkedBlocks(second, "demo"), "我的原提示词");
});

test("replace 模式整段替换，overlay 模式保留原文", () => {
  const replaced = applyMarkedBlock("旧内容", BLOCK, "replace");
  assert.equal(replaced, BLOCK);

  const overlaid = applyMarkedBlock("", BLOCK, "overlay");
  assert.equal(overlaid, BLOCK);
});

test("旧标记没有 mode 时按标记外是否有内容推断", () => {
  const legacy = "原文\n\n<!-- demo:base:begin v1 -->\n规则\n<!-- demo:base:end -->";
  assert.equal(inferMarkedMode(legacy, findMarkedBlocks(legacy, "demo")), "overlay");
  const only = "<!-- demo:base:begin v1 -->\n规则\n<!-- demo:base:end -->";
  assert.equal(inferMarkedMode(only, findMarkedBlocks(only, "demo")), "replace");
});

test("行尾差异不会造成哈希或文本差异", () => {
  assert.equal(hashText("a\r\nb  \r\n"), hashText("a\nb"));
  assert.deepEqual(diffTextSets("a\nb\n", "a\nc\n"), { added: ["c"], removed: ["b"] });
});

test("哈希清单能分辨新增、缺失与变化", () => {
  assert.deepEqual(
    diffHashes({ a: "1", b: "2" }, { b: "3", c: "4" }),
    { added: ["c"], removed: ["a"], changed: ["b"] },
  );
});

test("GitHub 接口限流时退回 Release 页与 atom", async () => {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(url);
    if (url.includes("api.github.com/repos/o/r/releases/latest")) {
      return { ok: false, status: 403, headers: { get: () => null } };
    }
    if (url.includes("github.com/o/r/releases/latest")) {
      return {
        ok: true,
        status: 302,
        headers: { get: () => "https://github.com/o/r/releases/tag/v2.1.0" },
      };
    }
    if (url.includes("api.github.com/repos/o/r/commits/main")) {
      return { ok: false, status: 403, headers: { get: () => null } };
    }
    return {
      ok: true,
      status: 200,
      text: async () => "<updated>2026-01-01T00:00:00Z</updated><link href=\"https://github.com/o/r/Commit/0123456789abcdef0123456789abcdef01234567\"/>",
    };
  };
  const result = await checkGithubUpstream({ repo: "o/r", fetchImpl });
  assert.equal(result.tag, "v2.1.0");
  assert.equal(result.commit, "0123456789abcdef0123456789abcdef01234567");
  assert.ok(calls.some((url) => url.endsWith("commits/main.atom")));
});

test("抓取快照会写文件并生成归一化哈希", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hana-upstream-"));
  const fetchImpl = async (url) => ({
    ok: true,
    status: 200,
    text: async () => (url.includes("b.md") ? "b\r\n" : "a\n"),
  });
  const snapshot = await fetchUpstreamFiles({
    repo: "o/r",
    ref: "main",
    files: ["a.md", "nested/b.md"],
    destDir: dir,
    fetchImpl,
  });
  assert.equal(fs.readFileSync(path.join(dir, "nested/b.md"), "utf8"), "b\r\n");
  assert.equal(snapshot.files["nested/b.md"].hash, hashText("b"));
  fs.rmSync(dir, { recursive: true, force: true });
});
