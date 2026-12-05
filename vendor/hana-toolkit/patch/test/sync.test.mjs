import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const libraryRoot = path.resolve(here, "..", "..");
const workspaceRoot = path.resolve(libraryRoot, "..", "..");
const source = fs
  .readFileSync(path.join(libraryRoot, "patch", "index.mjs"), "utf8")
  .replace(/\r\n/g, "\n");

/**
 * App 安装后只有自己的目录，所以组件要复制一份进各 App。
 * 这里断言副本与库里的源码一致——改了组件忘记跑同步脚本会立刻失败。
 *
 * 本测试属于工作区级校验：在组件库单独运行时找不到 App 就跳过，
 * 这样库本身仍然可以独立跑测试。
 */
test("各 App 的 hana-patch 副本与组件库源码一致", (t) => {
  const apps = ["voice-reader", "voice-input"].filter((appId) =>
    fs.existsSync(path.join(workspaceRoot, "projects", appId, "repo", "patch", "hana-patch.mjs")),
  );
  if (!apps.length) {
    t.skip("工作区内没有安装这两个 App，跳过副本一致性校验");
    return;
  }

  for (const appId of apps) {
    const copy = path.join(workspaceRoot, "projects", appId, "repo", "patch", "hana-patch.mjs");
    const text = fs.readFileSync(copy, "utf8").replace(/\r\n/g, "\n");
    assert.ok(
      text.includes(source.trim()),
      `${appId} 的 hana-patch.mjs 与 vendor/hana-toolkit/patch/index.mjs 不一致，请跑 sync-hana-patch.mjs`,
    );
  }
});
