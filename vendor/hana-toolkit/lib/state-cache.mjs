/**
 * 文件态状态缓存：让卡片首屏先用上次结果，签名或 TTL 变化后再重读。
 *
 * 只做「读、写、是否仍新鲜」三件事，不关心业务字段。
 */

import fs from "node:fs";
import path from "node:path";

export function readStateCache(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

export function writeStateCache(file, record) {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const temp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(temp, `${JSON.stringify(record, null, 2)}\n`, "utf8");
    fs.renameSync(temp, file);
    return true;
  } catch {
    return false;
  }
}

export function isStateCacheFresh(record, {
  schema,
  ttlMs = 60_000,
  signature,
  meta = {},
  now = Date.now(),
} = {}) {
  if (!record || typeof record !== "object") return false;
  if (schema !== undefined && record.schema !== schema) return false;
  const at = Date.parse(record.at);
  if (!Number.isFinite(at)) return false;
  const age = now - at;
  if (age < 0 || age >= ttlMs) return false;
  if (signature !== undefined && record.signature !== signature) return false;
  for (const [key, value] of Object.entries(meta)) {
    if (record.meta?.[key] !== value) return false;
  }
  return true;
}
