import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";
import { createJsonWorker } from "./json-worker-client.mjs";

test("json worker reuses one child process and maps responses by request id", async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "hana-json-worker-"));
  const host = pathToFileURL(path.resolve("lib/json-worker-host.mjs")).href;
  const workerFile = path.join(root, "worker.mjs");
  fs.writeFileSync(workerFile, `
import { serveJsonLines } from ${JSON.stringify(host)};
serveJsonLines({
  handle: async ({ action, payload }) => {
    if (action === "echo") return payload;
    if (action === "cwd") return process.cwd();
    if (action === "slow") return new Promise((resolve) => setTimeout(() => resolve("late"), 100));
    throw new Error("未知动作:" + action);
  },
});
`, "utf8");

  const worker = createJsonWorker({
    workerFile,
    appDir: root,
    sandbox: false,
    timeoutMs: 1_000,
  });
  t.after(() => worker.close());

  assert.deepEqual(await worker.request("echo", { value: 7 }), { value: 7 });
  assert.deepEqual(await worker.request("echo", { value: 8 }), { value: 8 });
  await assert.rejects(() => worker.request("missing"), /未知动作/);
  await assert.rejects(() => worker.request("slow", {}, 20), /worker timeout/);
});

test("json worker starts outside the app dir and restarts after idling", async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "hana-json-worker-idle-"));
  const host = pathToFileURL(path.resolve("lib/json-worker-host.mjs")).href;
  const workerFile = path.join(root, "worker.mjs");
  fs.writeFileSync(workerFile, `
import { serveJsonLines } from ${JSON.stringify(host)};
serveJsonLines({ handle: async ({ action }) => process.cwd() });
`, "utf8");

  const worker = createJsonWorker({
    workerFile,
    appDir: root,
    sandbox: false,
    idleCloseMs: 30,
  });
  t.after(() => worker.close());

  const firstCwd = await worker.request("cwd");
  assert.notEqual(path.resolve(firstCwd), path.resolve(root));
  assert.equal(path.basename(path.resolve(firstCwd)), path.basename(path.resolve(os.tmpdir())));
  await new Promise((resolve) => setTimeout(resolve, 120));
  assert.equal(await worker.request("cwd"), firstCwd);
});
