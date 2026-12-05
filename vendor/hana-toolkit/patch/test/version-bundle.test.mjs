import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { resolveVersion, sourceVersion } from "../version.mjs";
import { bundleScripts, bundleSource } from "../bundle-script.mjs";

test("内容哈希版本稳定，内容变化才换版本", () => {
  const a = sourceVersion("window.__x = 1;");
  const b = sourceVersion("window.__x = 1;");
  const c = sourceVersion("window.__x = 2;");
  assert.equal(a, b);
  assert.notEqual(a, c);
  assert.equal(a.length, 12);
});

test("auto 用内容哈希，显式版本保持原样", () => {
  const source = "console.log('x');";
  assert.equal(resolveVersion("auto", source), sourceVersion(source));
  assert.equal(resolveVersion("", source), sourceVersion(source));
  assert.equal(resolveVersion("42", source), "42");
});

test("bundleSource 先放运行时再放业务脚本", () => {
  const source = bundleSource("RUNTIME\n", "APP\n", { banner: "/* test */" });
  assert.ok(source.startsWith("/* test */\n"));
  assert.ok(source.indexOf("RUNTIME") < source.indexOf("APP"));
  assert.ok(source.endsWith("APP\n"));
});

test("bundleScripts 读取文件并给出可复现的版本", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hana-bundle-"));
  const runtimeFile = path.join(dir, "runtime.js");
  const appFile = path.join(dir, "app.js");
  fs.writeFileSync(runtimeFile, "window.runtime = true;\n", "utf8");
  fs.writeFileSync(appFile, "window.app = true;\n", "utf8");

  const first = bundleScripts({ runtimeFile, appFile });
  const second = bundleScripts({ runtimeFile, appFile });
  assert.equal(first.source, second.source);
  assert.equal(first.version, second.version);
  assert.ok(first.source.includes("window.runtime = true;"));
  assert.ok(first.source.includes("window.app = true;"));
  assert.equal(first.bytes, Buffer.byteLength(first.source, "utf8"));
});

test("bundle-script 命令行能写文件并用 --check 发现过期", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hana-bundle-cli-"));
  const runtimeFile = path.join(dir, "runtime.js");
  const appFile = path.join(dir, "app.js");
  const outFile = path.join(dir, "out.js");
  fs.writeFileSync(runtimeFile, "window.runtime = true;\n", "utf8");
  fs.writeFileSync(appFile, "window.app = 1;\n", "utf8");
  const cli = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "..",
    "bundle-script.mjs",
  );
  const run = (...extra) =>
    spawnSync(
      process.execPath,
      [cli, "--runtime", runtimeFile, "--app", appFile, "--out", outFile, ...extra],
      { encoding: "utf8" },
    );

  const written = run();
  assert.equal(written.status, 0);
  assert.match(written.stdout, /"ok":true/);
  assert.ok(fs.existsSync(outFile));

  const current = run("--check");
  assert.equal(current.status, 0);
  assert.match(current.stdout, /"changed":false/);

  fs.writeFileSync(appFile, "window.app = 2;\n", "utf8");
  const stale = run("--check");
  assert.equal(stale.status, 1);
  assert.match(stale.stdout, /"changed":true/);
});
