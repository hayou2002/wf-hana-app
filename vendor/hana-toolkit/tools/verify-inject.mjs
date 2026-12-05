#!/usr/bin/env node
/**
 * verify-inject.mjs — 检查 Hana 渲染层里各扩展的注入状态。
 *
 * 只读，不改任何文件。适合在 Hana 升级后、发布前、或用户反馈
 * 「按钮不见了」时快速确认补丁还在不在。
 *
 * 用法：
 *   node verify-inject.mjs --home ~/.hanako \
 *     --check voice-input=data-hana-voice-input-mic \
 *     --check voice-reader=data-hana-voice-reader-icon
 *
 * 也可以不给 --check，脚本会把 index.html 里所有
 * `<script ... data-hana-*>` 的标记都列出来。
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

function parseArgs(argv) {
  const args = { home: null, checks: [], json: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--home") args.home = argv[++i];
    else if (arg === "--check") {
      const [name, marker] = String(argv[++i] || "").split("=");
      if (name && marker) args.checks.push({ name, marker });
    } else if (arg === "--json") args.json = true;
    else if (arg === "--help" || arg === "-h") args.help = true;
  }
  return args;
}

/** 渲染器目录按修改时间倒序，最新版本排最前。 */
function findRenderers(hanaHome) {
  const root = path.join(hanaHome, "artifacts", "renderer");
  if (!fs.existsSync(root)) return [];
  return fs
    .readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(root, entry.name))
    .map((dir) => ({ dir, mtime: fs.statSync(dir).mtimeMs }))
    .sort((a, b) => b.mtime - a.mtime)
    .map((item) => item.dir);
}

/**
 * 聊天页判定不依赖文件名：有 </body>，且有指向 assets/main-*.js 的 module 入口。
 * 这样 Hana 换 hash、换 chunk 名都不影响。
 */
function isChatPage(dir) {
  const page = path.join(dir, "index.html");
  if (!fs.existsSync(page)) return false;
  const html = fs.readFileSync(page, "utf8");
  return /<\/body>/i.test(html) && /type=["']module["'][^>]*src=["'][^"']*assets\/main-[^"']+\.js/i.test(html);
}

/** 从 HTML 里抓出所有 data-hana-* 注入标记。 */
function readMarkers(html) {
  const markers = new Map();
  for (const match of html.matchAll(/<script[^>]*>/gi)) {
    const tag = match[0];
    const marker = tag.match(/\b(data-hana-[a-z0-9-]+)/i)?.[1];
    if (!marker) continue;
    const src = tag.match(/\bsrc=["']([^"']+)["']/i)?.[1] || "";
    markers.set(marker, src);
  }
  return markers;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(fs.readFileSync(new URL(import.meta.url), "utf8").split("\n").slice(1, 18).join("\n"));
    return 0;
  }

  const home = args.home || path.join(os.homedir(), ".hanako");
  const renderers = findRenderers(home).filter(isChatPage);
  if (!renderers.length) {
    console.error(`没有找到聊天页渲染器：${path.join(home, "artifacts", "renderer")}`);
    return 1;
  }

  const report = { home, renderers: [] };
  let missing = 0;

  for (const dir of renderers) {
    const html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
    const markers = readMarkers(html);
    const entry = {
      renderer: path.basename(dir),
      markers: Object.fromEntries(markers),
      checks: {},
    };

    for (const { name, marker } of args.checks) {
      const src = markers.get(marker) || "";
      const scriptFile = src ? path.join(dir, src.split("?")[0].replace(/^\.\//, "")) : "";
      const exists = Boolean(scriptFile) && fs.existsSync(scriptFile);
      const bytes = exists ? fs.statSync(scriptFile).size : 0;
      entry.checks[name] = { injected: Boolean(src), script: src || null, scriptExists: exists, bytes };
      if (!src || !exists) missing += 1;
    }
    report.renderers.push(entry);
  }

  if (args.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    for (const entry of report.renderers) {
      console.log(`renderer: ${entry.renderer}`);
      const markers = Object.keys(entry.markers);
      console.log(`  注入标记: ${markers.length ? markers.join(", ") : "（无）"}`);
      for (const [name, state] of Object.entries(entry.checks)) {
        const flag = state.injected && state.scriptExists ? "OK  " : "FAIL";
        console.log(
          `  ${flag} ${name.padEnd(14)} ${state.injected ? "已注入" : "未注入"}` +
            (state.script ? `  ${state.script} (${state.bytes} B)` : ""),
        );
      }
    }
  }

  return missing ? 1 : 0;
}

process.exitCode = main();
