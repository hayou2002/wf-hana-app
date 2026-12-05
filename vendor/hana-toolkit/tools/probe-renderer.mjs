#!/usr/bin/env node
/**
 * probe-renderer.mjs — 在写补丁前先看清 Hana 当前渲染器长什么样。
 *
 * 回答三个问题：
 *   1. 现在用的是哪个渲染器版本？
 *   2. 哪个 HTML 是聊天页（按锚点判断，不看文件名）？
 *   3. 这些页面里有哪些可挂载的稳定锚点（聊天页与卡片中心）？
 *
 * 用法：
 *   node probe-renderer.mjs [--home ~/.hanako] [--json]
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/** 写补丁时常用的稳定锚点。只报告「在哪个文件里出现过」，不保证运行时可见。 */
const ANCHORS = [
  ["顶栏右侧动作岛", "data-titlebar-action-island"],
  ["窗口标题栏", "data-window-titlebar"],
  ["消息容器", "data-message-id"],
  ["消息操作行", "data-message-actions"],
  ["会话根", "data-chat-selection-root"],
  ["用户气泡", "data-user-bubble"],
  ["输入编辑器类名", "_composer-editor_"],
  ["助手正文类名", "assistantReading"],
  ["卡片中心根", "data-card-center-grid"],
  ["卡片中心分类导航", "data-card-center-manager-nav"],
  ["卡片中心总览页头", "data-card-center-overview-header"],
  ["卡片中心应用页头", "data-card-center-app-header"],
  ["卡片中心应用返回", "data-card-center-app-back"],
  ["卡片中心应用栈", "data-card-center-app-stack"],
];

function parseArgs(argv) {
  const args = { home: null, json: false };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--home") args.home = argv[++i];
    else if (argv[i] === "--json") args.json = true;
  }
  return args;
}

function walkFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(abs, out);
    else if (/\.(html|js)$/.test(entry.name)) out.push(abs);
  }
  return out;
}

/**
 * 注入脚本自己也会写这些锚点字符串，统计锚点时要排除掉，
 * 否则会误以为宿主里到处都是挂载点。
 */
function injectedScriptNames(versionDir) {
  const names = new Set();
  for (const file of walkFiles(versionDir)) {
    if (!file.endsWith(".html")) continue;
    const html = fs.readFileSync(file, "utf8");
    for (const match of html.matchAll(/<script[^>]*\bdata-hana-[a-z0-9-]+[^>]*>/gi)) {
      const src = match[0].match(/\bsrc=["']([^"']+)["']/i)?.[1];
      if (src) names.add(path.basename(src.split("?")[0]));
    }
  }
  return names;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const home = args.home || path.join(os.homedir(), ".hanako");
  const root = path.join(home, "artifacts", "renderer");
  if (!fs.existsSync(root)) {
    console.error(`渲染器目录不存在：${root}`);
    return 1;
  }

  const versions = fs
    .readdirSync(root, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => {
      const dir = path.join(root, e.name);
      return { name: e.name, dir, mtime: fs.statSync(dir).mtimeMs };
    })
    .sort((a, b) => b.mtime - a.mtime);

  const report = { home, renderers: [] };
  for (const version of versions) {
    const allFiles = walkFiles(version.dir);
    const injected = injectedScriptNames(version.dir);
    const files = allFiles.filter((f) => !injected.has(path.basename(f)));
    const pages = files
      .filter((f) => f.endsWith(".html"))
      .map((file) => {
        const html = fs.readFileSync(file, "utf8");
        return {
          file: path.relative(version.dir, file).split(path.sep).join("/"),
          isChatPage:
            /<\/body>/i.test(html) &&
            /type=["']module["'][^>]*src=["'][^"']*assets\/main-[^"']+\.js/i.test(html),
          entry: html.match(/src=["']([^"']*assets\/main-[^"']+\.js)["']/i)?.[1] || null,
          bytes: html.length,
        };
      });
    const anchors = ANCHORS.map(([label, token]) => {
      const hits = files.filter((f) => fs.readFileSync(f, "utf8").includes(token));
      return {
        label,
        token,
        files: hits.slice(0, 4).map((f) => path.relative(version.dir, f).split(path.sep).join("/")),
        count: hits.length,
      };
    }).filter((item) => item.count > 0);

    report.renderers.push({
      version: version.name,
      mtime: new Date(version.mtime).toISOString(),
      pages,
      anchors,
    });
  }

  if (args.json) {
    console.log(JSON.stringify(report, null, 2));
    return 0;
  }

  const latest = report.renderers[0];
  console.log(`最新渲染器：${latest.version}`);
  console.log(`修改时间：${latest.mtime}`);
  console.log("\n页面：");
  for (const page of latest.pages) {
    console.log(`  ${page.isChatPage ? "[聊天页]" : "[其他]  "} ${page.file}  ${page.bytes} B`);
    if (page.entry) console.log(`           入口 ${page.entry}`);
  }
  console.log("\n可用锚点：");
  for (const anchor of latest.anchors) {
    console.log(`  ${anchor.label.padEnd(16)} ${anchor.token}`);
    console.log(`      ${anchor.files.join(", ")}`);
  }
  return 0;
}

process.exitCode = main();
