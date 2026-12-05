#!/usr/bin/env node
/**
 * pack-app.mjs — 把 Hana v2 App 打成可安装 zip。
 *
 * 与 Compress-Archive 相比，这个脚本在长路径、大量小文件、中文文件名下
 * 更稳，并且支持「排除运行期不需要的目录」和「不覆盖已发布包」。
 *
 * 用法：
 *   node pack-app.mjs --app <app-dir> --out <out-dir> [--force]
 *   node pack-app.mjs --app <app-dir> --list [--json]
 *
 * 默认排除：.git / node_modules / work / outputs / _temp / tests / docs /
 * test / .preview-audit / coverage / dist / release / assets/readme /
 * *.log / *.tmp / *.bak / .gitignore
 * 需要保留 node_modules 时加：--keep-node-modules service
 */

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { execFileSync } from "node:child_process";

const EXCLUDE_DIRS = new Set([
  ".git",
  "node_modules",
  "work",
  "outputs",
  "_temp",
  "test",
  "tests",
  "docs",
  ".preview-audit",
  "coverage",
  "dist",
  "release",
  ".release",
  ".cache",
  ".nyc_output",
]);
const EXCLUDE_DIR_RELS = new Set(["assets/readme", "patch/hana-asar-work"]);
const EXCLUDE_FILE_RE = /\.(log|tmp|bak)$|\.share-backup-|\.part$/i;
const EXCLUDE_FILE_NAMES = new Set([".gitignore"]);

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buffer) {
  let crc = -1;
  for (let i = 0; i < buffer.length; i += 1) {
    crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ buffer[i]) & 0xff];
  }
  return (crc ^ -1) >>> 0;
}

function parseArgs(argv) {
  const args = {
    app: null,
    out: null,
    force: false,
    list: false,
    json: false,
    keepModules: new Set(),
    quiet: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--app") args.app = argv[++i];
    else if (arg === "--out") args.out = argv[++i];
    else if (arg === "--force") args.force = true;
    else if (arg === "--list") args.list = true;
    else if (arg === "--json") args.json = true;
    else if (arg === "--quiet") args.quiet = true;
    else if (arg === "--keep-node-modules") args.keepModules.add(argv[++i]);
    else if (arg === "--help" || arg === "-h") args.help = true;
  }
  return args;
}

function collect(dir, base, keepModules, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    const rel = path.relative(base, abs).split(path.sep).join("/");
    if (entry.isDirectory()) {
      const relParent = path.relative(base, dir).split(path.sep).join("/");
      const keep = entry.name === "node_modules" && keepModules.has(relParent);
      if (!keep && (EXCLUDE_DIRS.has(entry.name) || EXCLUDE_DIR_RELS.has(rel))) continue;
      collect(abs, base, keepModules, out);
      continue;
    }
    if (!entry.isFile()) continue;
    if (EXCLUDE_FILE_RE.test(entry.name) || EXCLUDE_FILE_NAMES.has(entry.name)) continue;
    out.push({ abs, rel });
  }
  return out;
}

function dosDateTime(date) {
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2),
    day: ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  };
}

function buildZip(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;

  for (const entry of entries) {
    const data = fs.readFileSync(entry.abs);
    const deflated = zlib.deflateRawSync(data, { level: 9 });
    const useDeflate = deflated.length < data.length;
    const payload = useDeflate ? deflated : data;
    const method = useDeflate ? 8 : 0;
    const crc = crc32(data);
    const { time, day } = dosDateTime(fs.statSync(entry.abs).mtime);
    const name = Buffer.from(entry.rel, "utf8");

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(time, 10);
    local.writeUInt16LE(day, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(payload.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, name, payload);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt16LE(time, 12);
    central.writeUInt16LE(day, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(payload.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, name);

    offset += local.length + name.length + payload.length;
  }

  const centralBuffer = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralBuffer.length, 12);
  end.writeUInt32LE(offset, 16);

  return Buffer.concat([...locals, centralBuffer, end]);
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || !args.app || (!args.out && !args.list)) {
    console.error(
      "用法：node pack-app.mjs --app <app-dir> --out <out-dir> [--force]\n" +
        "      node pack-app.mjs --app <app-dir> --list [--json]",
    );
    return 2;
  }
  const appDir = path.resolve(args.app);
  const manifestPath = path.join(appDir, "manifest.json");
  if (!fs.existsSync(manifestPath)) {
    console.error(`缺少 manifest：${manifestPath}`);
    return 1;
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const appId = manifest.id || path.basename(appDir);

  if (fs.existsSync(path.join(appDir, "skills"))) {
    console.error(
      "警告：App 目录含 skills/。Windows 下宿主会监听该目录，升级时目录改名报 EPERM，" +
        "停用 App 也不会释放。技能请拆成独立技能包；详见 docs/APP-UPDATE-SAFETY.md。",
    );
  }

  // 仓库工作副本必须干净，否则打出来的包和仓库对不上。
  if (fs.existsSync(path.join(appDir, ".git"))) {
    const dirty = execFileSync("git", ["-C", appDir, "status", "--porcelain"], {
      encoding: "utf8",
    }).trim();
    if (dirty) {
      console.error(`工作副本有未提交改动：\n${dirty}`);
      return 1;
    }
  }

  const files = collect(appDir, appDir, args.keepModules);
  if (!files.some((file) => file.rel === "manifest.json")) {
    console.error("打包内容缺少根目录 manifest.json");
    return 1;
  }

  if (args.list) {
    if (args.json) {
      console.log(JSON.stringify({
        appId,
        name: manifest.name || appId,
        version: manifest.version,
        count: files.length,
        files: files.map((file) => file.rel),
      }, null, 2));
    } else {
      for (const file of files) console.log(file.rel);
    }
    return 0;
  }

  const outDir = path.resolve(args.out);
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, `${appId}-${manifest.version}.zip`);
  if (fs.existsSync(outFile) && !args.force) {
    console.error(
      `已存在发布包，拒绝覆盖：${outFile}\n` +
        "如果确实要重打同一版本，请先确认线上资产后再加 --force。",
    );
    return 1;
  }

  const buffer = buildZip(files);
  fs.writeFileSync(outFile, buffer);
  if (!args.quiet) {
    console.log(
      `${manifest.name || appId} ${manifest.version} → ${path.basename(outFile)}：` +
        `${files.length} 个文件，${(buffer.length / 1024).toFixed(0)} KB`,
    );
  }
  return 0;
}

process.exitCode = main();
