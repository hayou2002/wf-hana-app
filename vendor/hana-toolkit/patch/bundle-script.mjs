#!/usr/bin/env node
/**
 * 把「smart-patch 运行时 + App 业务脚本」合成一个自包含脚本。
 *
 * 注入器仍然只插一行 <script>，但源码可以分成两层维护：
 *   patch/smart-patch.js      通用运行时
 *   <app>/patch/my-patch.js   业务逻辑
 *
 * 用法：
 *   node patch/bundle-script.mjs \
 *     --runtime patch/smart-patch.js \
 *     --app <app>/patch/my-patch.js \
 *     --out <app>/installer/assets/my-patch.js \
 *     [--check]
 *
 * `--check` 只比较不写盘；输出不一致时退出码 1。
 */

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { sourceVersion } from "./version.mjs";

function readSource(file) {
  const text = fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "");
  return text.endsWith("\n") ? text : `${text}\n`;
}

export function bundleSource(runtime, app, options = {}) {
  const banner =
    options.banner ||
    "/* 由 hana-toolkit patch/bundle-script.mjs 生成；请改源文件，不要手改本文件。 */";
  return `${banner}\n${runtime}\n${app}`;
}

export function bundleScripts({ runtimeFile, appFile, banner } = {}) {
  if (!runtimeFile || !appFile) {
    throw new Error("bundleScripts 需要 runtimeFile 和 appFile");
  }
  const runtime = readSource(runtimeFile);
  const app = readSource(appFile);
  const source = bundleSource(runtime, app, { banner });
  return {
    source,
    version: sourceVersion(source),
    bytes: Buffer.byteLength(source, "utf8"),
    runtimeFile,
    appFile,
  };
}

function main() {
  const args = process.argv.slice(2);
  const value = (name) => {
    const index = args.indexOf(name);
    return index >= 0 ? args[index + 1] || "" : "";
  };
  const runtimeFile = value("--runtime");
  const appFile = value("--app");
  const outFile = value("--out");
  const check = args.includes("--check");

  if (!runtimeFile || !appFile) {
    console.error(
      "用法: node bundle-script.mjs --runtime <file> --app <file> [--out <file>] [--check]",
    );
    process.exit(2);
  }

  try {
    const result = bundleScripts({
      runtimeFile: path.resolve(runtimeFile),
      appFile: path.resolve(appFile),
      banner: value("--banner") || undefined,
    });
    if (!outFile) {
      process.stdout.write(
        `BUNDLE_RESULT ${JSON.stringify({
          ok: true,
          check,
          out: null,
          version: result.version,
          bytes: result.bytes,
        })}\n`,
      );
      return;
    }
    const target = path.resolve(outFile);
    const previous = fs.existsSync(target) ? fs.readFileSync(target, "utf8") : null;
    const changed = previous !== result.source;
    if (!check && changed) {
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, result.source, "utf8");
    }
    process.stdout.write(
      `BUNDLE_RESULT ${JSON.stringify({
        ok: check ? !changed : true,
        check,
        out: target,
        changed,
        version: result.version,
        bytes: result.bytes,
      })}\n`,
    );
    if (check && changed) process.exit(1);
  } catch (error) {
    process.stderr.write(`bundle failed: ${error instanceof Error ? error.message : error}\n`);
    process.exit(1);
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  main();
}
