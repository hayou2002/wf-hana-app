import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const CHECKER = fileURLToPath(new URL("./check-app-icons.mjs", import.meta.url));

function write(file, text = "x") {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text, "utf8");
}

function makeApp(manifest) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "hana-icons-"));
  write(path.join(root, "manifest.json"), JSON.stringify(manifest));
  return root;
}

test("checks app icon, pageIcon, cover, input and message icons", () => {
  const root = makeApp({
    id: "sample",
    version: "0.0.1",
    icon: "assets/icon.png",
    contributes: {
      cards: [{
        id: "panel",
        title: "Sample",
        pageIcon: "assets/nav.svg",
        face: { image: "assets/cover.svg" },
      }],
      ui: {
        inputStatus: [{ id: "compose", title: "Compose", icon: "assets/input.svg" }],
        messageActions: [{ id: "speak", title: "Speak", icon: "assets/speaker.svg" }],
      },
    },
  });
  write(path.join(root, "assets", "icon.png"));
  for (const name of ["nav.svg", "cover.svg", "input.svg", "speaker.svg"]) {
    write(path.join(root, "ui", "assets", name));
  }

  const result = spawnSync(process.execPath, [CHECKER, "--app", root, "--json"], {
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.ok, true);
  assert.equal(report.count, 5);
  assert.deepEqual(
    report.slots.map((entry) => entry.slot),
    ["icon", "pageIcon", "face.image", "inputStatus.icon", "messageActions.icon"],
  );
});

test("reports a missing A/B page icon instead of passing silently", () => {
  const root = makeApp({
    id: "sample",
    version: "0.0.1",
    icon: "assets/icon.png",
    contributes: {
      cards: [{ id: "panel", title: "Sample", pageIcon: "assets/nav.svg" }],
    },
  });
  write(path.join(root, "assets", "icon.png"));

  const result = spawnSync(process.execPath, [CHECKER, "--app", root], {
    encoding: "utf8",
  });
  assert.equal(result.status, 1);
  assert.match(result.stdout, /FAIL pageIcon/);
  assert.match(result.stdout, /文件不存在/);
});
