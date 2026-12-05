#!/usr/bin/env node
/**
 * check-app-icons.mjs — 检查 Hana App 各图标槽位的文件是否存在。
 *
 * 用法：
 *   node check-app-icons.mjs --app <app-dir> [--json]
 */

import fs from "node:fs";
import path from "node:path";

const IMAGE_RE = /\.(svg|png|webp|jpe?g|gif)$/i;

function parseArgs(argv) {
  const args = { app: null, json: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--app") args.app = argv[++i];
    else if (arg === "--json") args.json = true;
    else if (arg === "--help" || arg === "-h") args.help = true;
  }
  return args;
}

function collectSlots(manifest) {
  const slots = [];
  if (manifest.icon) {
    slots.push({ slot: "icon", label: "应用图标", base: "app", value: manifest.icon });
  }
  for (const card of manifest.contributes?.cards ?? []) {
    const cardLabel = card.title || card.id || "card";
    if (card.pageIcon) {
      slots.push({
        slot: "pageIcon",
        label: `A/B 页面图标（${cardLabel}）`,
        base: "ui",
        value: card.pageIcon,
      });
    }
    if (card.face?.image) {
      slots.push({
        slot: "face.image",
        label: `卡片封面（${cardLabel}）`,
        base: "ui",
        value: card.face.image,
      });
    }
  }
  for (const item of manifest.contributes?.ui?.inputStatus ?? []) {
    if (item.icon) {
      slots.push({
        slot: "inputStatus.icon",
        label: `输入栏按钮（${item.title || item.id || "input"}）`,
        base: "ui",
        value: item.icon,
      });
    }
  }
  for (const item of manifest.contributes?.ui?.messageActions ?? []) {
    if (item.icon) {
      slots.push({
        slot: "messageActions.icon",
        label: `消息操作按钮（${item.title || item.id || "action"}）`,
        base: "ui",
        value: item.icon,
      });
    }
  }
  return slots;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || !args.app) {
    console.error("用法：node check-app-icons.mjs --app <app-dir> [--json]");
    return 2;
  }
  const appDir = path.resolve(args.app);
  const uiDir = path.join(appDir, "ui");
  const manifestPath = path.join(appDir, "manifest.json");
  if (!fs.existsSync(manifestPath)) {
    console.error(`缺少 manifest：${manifestPath}`);
    return 1;
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const slots = collectSlots(manifest);
  const results = slots.map((entry) => {
    const root = entry.base === "app" ? appDir : uiDir;
    const rel = String(entry.value).replace(/^[/\\]+/, "");
    const file = path.resolve(root, rel);
    let ok = false;
    let error = "";
    if (!file.startsWith(root + path.sep)) error = "路径越出解析根";
    else if (!fs.existsSync(file)) error = "文件不存在";
    else if (!fs.statSync(file).isFile()) error = "不是普通文件";
    else if (!IMAGE_RE.test(file)) error = "不是图片文件";
    else ok = true;
    return {
      ...entry,
      resolved: file,
      ok,
      error,
    };
  });

  if (args.json) {
    console.log(JSON.stringify({
      ok: results.every((entry) => entry.ok),
      appDir,
      count: results.length,
      slots: results,
    }, null, 2));
  } else {
    for (const entry of results) {
      const state = entry.ok ? "OK" : "FAIL";
      console.log(`${state} ${entry.slot} ${entry.value} -> ${entry.resolved}${entry.error ? ` (${entry.error})` : ""}`);
    }
  }
  return results.every((entry) => entry.ok) ? 0 : 1;
}

process.exitCode = main();
