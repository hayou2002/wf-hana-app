import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const PACKER = fileURLToPath(new URL("./pack-app.mjs", import.meta.url));

function write(file, text = "x") {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text, "utf8");
}

test("pack list excludes generated audits, tests and release folders", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "hana-pack-app-"));
  write(path.join(root, "manifest.json"), JSON.stringify({
    manifestVersion: 2,
    id: "sample-app",
    name: "Sample",
    version: "0.0.1",
    entry: "index.js",
  }));
  write(path.join(root, "index.js"));
  write(path.join(root, "README.md"));
  write(path.join(root, "ui", "panel.js"));
  write(path.join(root, "scripts", "runtime-helper.js"));
  write(path.join(root, ".gitignore"));
  write(path.join(root, "assets", "readme", "hero.svg"));
  write(path.join(root, ".preview-audit", "state.json"));
  write(path.join(root, "test", "one.test.mjs"));
  write(path.join(root, "tests", "two.test.mjs"));
  write(path.join(root, "coverage", "report.json"));
  write(path.join(root, "dist", "old.zip"));
  write(path.join(root, "release", "old.zip"));

  const output = execFileSync(
    process.execPath,
    [PACKER, "--app", root, "--list", "--json"],
    { encoding: "utf8" },
  );
  const result = JSON.parse(output);
  const files = new Set(result.files);

  assert.equal(result.appId, "sample-app");
  assert.equal(result.version, "0.0.1");
  assert.equal(files.has("manifest.json"), true);
  assert.equal(files.has("index.js"), true);
  assert.equal(files.has("ui/panel.js"), true);
  assert.equal(files.has("scripts/runtime-helper.js"), true);
  for (const excluded of [
    ".gitignore",
    "assets/readme/hero.svg",
    ".preview-audit/state.json",
    "test/one.test.mjs",
    "tests/two.test.mjs",
    "coverage/report.json",
    "dist/old.zip",
    "release/old.zip",
  ]) {
    assert.equal(files.has(excluded), false, excluded);
  }
});
