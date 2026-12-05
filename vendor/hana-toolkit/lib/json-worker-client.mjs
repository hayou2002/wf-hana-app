/**
 * json-worker-client.mjs — 调用 JSON Lines 子进程的通用客户端。
 *
 * 适用场景：
 * - App 不能直接读宿主目录，只能由子进程读取；
 * - 需要把同步但较慢的文件扫描、解析或渲染隔离出主事件循环；
 * - 多个请求可以复用同一个子进程，按 id 分发响应。
 */

import path from "node:path";
import os from "node:os";
import { spawn } from "node:child_process";

const liveWorkers = new Set();
let exitHooksInstalled = false;

function ensureExitHooks() {
  if (exitHooksInstalled) return;
  exitHooksInstalled = true;
  const closeAll = () => {
    for (const worker of liveWorkers) worker.close();
  };
  process.once("exit", closeAll);
  process.once("SIGTERM", closeAll);
  process.once("SIGINT", closeAll);
}

export function createJsonWorker({
  workerFile,
  appDir = path.dirname(workerFile),
  readRoots = [],
  args = [],
  env = process.env,
  cwd = os.tmpdir(),
  timeoutMs = 30_000,
  idleCloseMs = 45_000,
  sandbox = true,
  logger = null,
} = {}) {
  if (!workerFile) throw new TypeError("workerFile is required");

  let child = null;
  let nextId = 1;
  let stdout = "";
  let stderr = "";
  let closed = false;
  let idleTimer = null;
  const pending = new Map();

  function permissionModelEnabled() {
    return sandbox && typeof process.permission === "object" && process.permission !== null;
  }

  function rejectAll(message) {
    for (const { reject, timer } of pending.values()) {
      clearTimeout(timer);
      reject(new Error(message));
    }
    pending.clear();
  }

  function childArgs() {
    const out = ["--no-warnings"];
    if (permissionModelEnabled()) {
      const roots = new Set([appDir, path.dirname(workerFile), ...readRoots]);
      for (const root of roots) {
        if (root) out.push(`--allow-fs-read=${path.resolve(root)}`);
      }
    }
    out.push(path.resolve(workerFile), ...args);
    return out;
  }

  function ensureChild() {
    if (closed) throw new Error("worker is closed");
    if (child && !child.killed) return child;
    child = spawn(process.execPath, childArgs(), {
      windowsHide: true,
      cwd,
      stdio: ["pipe", "pipe", "pipe"],
      env,
    });
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
      let at;
      while ((at = stdout.indexOf("\n")) !== -1) {
        const line = stdout.slice(0, at).trim();
        stdout = stdout.slice(at + 1);
        if (!line) continue;
        let message;
        try {
          message = JSON.parse(line);
        } catch {
          continue;
        }
        const entry = pending.get(message.id);
        if (!entry) continue;
        clearTimeout(entry.timer);
        pending.delete(message.id);
        if (message.ok) entry.resolve(message.result);
        else entry.reject(new Error(message.error || "worker request failed"));
        armIdleClose();
      }
    });
    child.stderr.on("data", (chunk) => {
      stderr += String(chunk);
      if (stderr.length > 12_000) stderr = stderr.slice(-12_000);
      if (logger?.warn) {
        Promise.resolve(logger.warn(`json worker: ${String(chunk).trim().slice(0, 500)}`))
          .catch(() => {});
      }
    });
    child.once("error", (error) => {
      rejectAll(`worker failed to start: ${error.message}`);
      child = null;
    });
    child.once("exit", (code, signal) => {
      const suffix = stderr ? `:${stderr.slice(-500)}` : "";
      rejectAll(`worker exited (${signal || code || "unknown"})${suffix}`);
      child = null;
      stderr = "";
      clearIdleClose();
    });
    return child;
  }

  function request(action, payload = {}, requestTimeoutMs = timeoutMs) {
    if (closed) return Promise.reject(new Error("worker is closed"));
    clearIdleClose();
    let worker;
    try {
      worker = ensureChild();
    } catch (error) {
      return Promise.reject(error);
    }
    return new Promise((resolve, reject) => {
      const id = nextId++;
      const timer = setTimeout(() => {
        pending.delete(id);
        armIdleClose();
        reject(new Error(`worker timeout: ${action}`));
      }, requestTimeoutMs);
      pending.set(id, { resolve, reject, timer });
      worker.stdin.write(`${JSON.stringify({ id, action, payload })}\n`);
    });
  }

  function stopChild(reason) {
    clearIdleClose();
    if (child && !child.killed) {
      try {
        child.kill();
      } catch {
        // ignore
      }
    }
    child = null;
    rejectAll(reason);
  }

  function clearIdleClose() {
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = null;
  }

  function armIdleClose() {
    clearIdleClose();
    if (closed || pending.size > 0 || !child) return;
    if (!Number.isFinite(idleCloseMs) || idleCloseMs <= 0) return;
    idleTimer = setTimeout(() => {
      if (!closed && pending.size === 0) stopChild("worker idle timeout");
    }, idleCloseMs);
    idleTimer.unref?.();
  }

  function close() {
    closed = true;
    stopChild("worker is closed");
    liveWorkers.delete(api);
  }

  const api = { request, close };
  liveWorkers.add(api);
  ensureExitHooks();
  return api;
}
