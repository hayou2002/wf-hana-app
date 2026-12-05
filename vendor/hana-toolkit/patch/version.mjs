/**
 * 注入脚本的版本号。
 *
 * 旧做法是人工维护 `VERSION = "9"`，改了脚本忘了 +1 时，浏览器会继续用
 * 缓存里的旧文件，补丁看起来「没生效」。现在默认用内容哈希：脚本内容不变
 * 就不换 URL，内容一变就自动换版本。
 */

import { createHash } from "node:crypto";

export function sourceVersion(source) {
  return createHash("sha256")
    .update(String(source ?? ""), "utf8")
    .digest("hex")
    .slice(0, 12);
}

export function resolveVersion(requested, source) {
  const value = requested === undefined || requested === null ? "" : String(requested).trim();
  if (!value || value === "auto") return sourceVersion(source);
  return value;
}
