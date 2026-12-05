/**
 * 跟随上游项目：版本检测、快照抓取、带标记的文本段更新。
 *
 * 适合「把外部项目的人格 / 规则包移植进本机应用」这一类场景：
 * 上游内容可以自动覆盖，上游机制变化交给人工适配，本地用户原文不动。
 *
 * 标记格式（namespace 由调用方定，通常等于 App id）：
 *   <!-- ns:id:begin v1.0.0 mode=overlay -->
 *   ...
 *   <!-- ns:id:end -->
 *
 * mode=overlay 保留标记外的原文，mode=replace 整段替换。
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const NAME_RE = /^[A-Za-z0-9_-]+$/;

export function normalizeText(text) {
  return String(text || "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((line) => line.replace(/\s+$/g, ""))
    .join("\n")
    .trimEnd();
}

export function hashText(text) {
  return crypto.createHash("sha256").update(normalizeText(text)).digest("hex");
}

function assertName(value, label) {
  if (!NAME_RE.test(String(value || ""))) {
    throw new Error(`${label} 只能包含字母、数字、下划线或短横线：${value}`);
  }
}

export function buildMarkedBlock({
  namespace,
  id,
  version = "",
  mode = "overlay",
  body = "",
  note = "",
} = {}) {
  assertName(namespace, "namespace");
  assertName(id, "id");
  if (!["overlay", "replace"].includes(mode)) {
    throw new Error(`未知写入方式：${mode}`);
  }
  const versionAttr = version ? ` v${String(version).replace(/^v/, "")}` : "";
  const lines = [
    `<!-- ${namespace}:${id}:begin${versionAttr} mode=${mode} -->`,
  ];
  if (note) lines.push(`<!-- ${note} -->`);
  const trimmed = String(body || "").trim();
  if (trimmed) lines.push("", trimmed, "");
  lines.push(`<!-- ${namespace}:${id}:end -->`);
  return `${lines.join("\n")}\n`;
}

function blockPattern(namespace) {
  assertName(namespace, "namespace");
  return new RegExp(
    `<!--\\s*${namespace}:([A-Za-z0-9_-]+):begin([^>]*)-->[\\s\\S]*?<!--\\s*${namespace}:\\1:end\\s*-->`,
    "g",
  );
}

export function findMarkedBlocks(text, namespace) {
  const source = String(text || "");
  const pattern = blockPattern(namespace);
  const found = [];
  let match;
  while ((match = pattern.exec(source))) {
    found.push({
      namespace,
      id: match[1],
      version: /v([^\s]+)/.exec(match[2])?.[1] || null,
      mode: /mode=([a-z]+)/.exec(match[2])?.[1] || null,
      start: match.index,
      end: match.index + match[0].length,
      raw: match[0],
    });
  }
  return found;
}

export function stripMarkedBlocks(text, namespace) {
  return String(text || "")
    .replace(blockPattern(namespace), "")
    .replace(/\n{3,}/g, "\n\n")
    .trimEnd();
}

export function inferMarkedMode(text, blocks = null, namespace = "") {
  const found = blocks || (namespace ? findMarkedBlocks(text, namespace) : []);
  const declared = found[0]?.mode;
  if (declared === "overlay" || declared === "replace") return declared;
  const ns = namespace || found[0]?.namespace || "";
  return found.length > 0 && ns && stripMarkedBlocks(text, ns) ? "overlay" : "replace";
}

export function applyMarkedBlock(text, block, mode = "overlay") {
  const source = String(text || "");
  const next = String(block || "");
  if (mode === "replace") return next.endsWith("\n") ? next : `${next}\n`;
  const marker = /<!--\s*([A-Za-z0-9_-]+):[A-Za-z0-9_-]+:begin/.exec(next);
  const namespace = marker?.[1] || "";
  const base = namespace ? stripMarkedBlocks(source, namespace) : normalizeText(source);
  return base ? `${base}\n\n${next.trimEnd()}\n` : `${next.trimEnd()}\n`;
}

export function diffTextSets(baseText, nextText) {
  const lines = (text) => [...new Set(
    normalizeText(text).split("\n").filter((line) => line.trim()),
  )];
  const base = lines(baseText);
  const next = lines(nextText);
  const baseSet = new Set(base);
  const nextSet = new Set(next);
  return {
    added: next.filter((line) => !baseSet.has(line)),
    removed: base.filter((line) => !nextSet.has(line)),
  };
}

export function diffHashes(previous, next) {
  const before = previous || {};
  const after = next || {};
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  const added = [];
  const removed = [];
  const changed = [];
  for (const key of [...keys].sort()) {
    if (!(key in before)) added.push(key);
    else if (!(key in after)) removed.push(key);
    else if (before[key] !== after[key]) changed.push(key);
  }
  return { added, removed, changed };
}

function requestUrl(fetchImpl, url, init = {}) {
  return (fetchImpl || fetch)(url, init);
}

async function releaseTag({ repo, fetchImpl, timeoutMs }) {
  const headers = { "User-Agent": "hana-upstream-sync", Accept: "application/vnd.github+json" };
  try {
    const response = await requestUrl(fetchImpl, `https://api.github.com/repos/${repo}/releases/latest`, {
      headers,
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    return {
      tag: data.tag_name || null,
      releaseName: data.name || null,
      publishedAt: data.published_at || null,
    };
  } catch {
    const response = await requestUrl(fetchImpl, `https://github.com/${repo}/releases/latest`, {
      headers: { "User-Agent": "hana-upstream-sync", Accept: "text/html" },
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs),
    });
    const location = response.headers?.get?.("location") || response.headers?.location || response.url || "";
    const tag = /\/releases\/tag\/([^/?#]+)/.exec(location)?.[1];
    return {
      tag: tag ? decodeURIComponent(tag) : null,
      releaseName: null,
      publishedAt: null,
    };
  }
}

async function headCommit({ repo, fetchImpl, timeoutMs }) {
  try {
    const response = await requestUrl(fetchImpl, `https://api.github.com/repos/${repo}/commits/main`, {
      headers: { "User-Agent": "hana-upstream-sync", Accept: "application/vnd.github+json" },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    return {
      commit: data.sha || null,
      commitDate: data.commit?.committer?.date || null,
    };
  } catch {
    const response = await requestUrl(fetchImpl, `https://github.com/${repo}/commits/main.atom`, {
      headers: { "User-Agent": "hana-upstream-sync", Accept: "application/atom+xml" },
      signal: AbortSignal.timeout(timeoutMs),
    });
    const text = await response.text();
    return {
      commit: /Commit\/([0-9a-f]{40})/.exec(text)?.[1] || null,
      commitDate: /<updated>([^<]+)<\/updated>/.exec(text)?.[1] || null,
    };
  }
}

export async function checkGithubUpstream({ repo, fetchImpl = null, timeoutMs = 20000 } = {}) {
  if (!/^[^/\s]+\/[^/\s]+$/.test(String(repo || ""))) {
    throw new Error(`GitHub 仓库名应形如 owner/repo：${repo}`);
  }
  const [release, head] = await Promise.all([
    releaseTag({ repo, fetchImpl, timeoutMs }),
    headCommit({ repo, fetchImpl, timeoutMs }),
  ]);
  return {
    repo,
    ...release,
    ...head,
    checkedAt: new Date().toISOString(),
  };
}

export async function fetchUpstreamFiles({
  repo,
  ref = "main",
  files = [],
  destDir,
  fetchImpl = null,
  timeoutMs = 30000,
} = {}) {
  if (!destDir) throw new Error("fetchUpstreamFiles 需要 destDir");
  const root = path.resolve(destDir);
  fs.mkdirSync(root, { recursive: true });
  const written = {};
  for (const relative of files) {
    const destination = path.resolve(root, relative);
    if (!destination.startsWith(`${root}${path.sep}`)) {
      throw new Error(`拒绝写到快照目录之外：${relative}`);
    }
    const url = `https://raw.githubusercontent.com/${repo}/${ref}/${relative}`;
    const response = await requestUrl(fetchImpl, url, {
      headers: { "User-Agent": "hana-upstream-sync" },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
      throw new Error(`上游文件读取失败：${relative}（HTTP ${response.status}）`);
    }
    const text = await response.text();
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.writeFileSync(destination, text, "utf8");
    written[relative] = {
      bytes: Buffer.byteLength(text),
      hash: hashText(text),
    };
  }
  return {
    repo,
    ref,
    dir: root,
    fetchedAt: new Date().toISOString(),
    files: written,
  };
}
