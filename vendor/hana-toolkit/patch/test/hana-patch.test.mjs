import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import {
  applyInjection,
  findChatRenderers,
  hasMarker,
  injectScriptTag,
  isChatPage,
  removeInjection,
  removeScriptTag,
  scriptTag,
} from "../index.mjs";

const CHAT_PAGE = `<!doctype html><html><body><div id="root"></div>
<script type="module" src="./assets/main-ABC123.js"></script>
</body></html>`;

const MOBILE_PAGE = `<!doctype html><html><body><div id="root"></div>
<script type="module" src="./assets/mobile-XYZ.js"></script>
</body></html>`;

function makeHome({ pages = { "index.html": CHAT_PAGE }, version = "1.0.0" } = {}) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "hana-patch-"));
  const dir = path.join(home, "artifacts", "renderer", `${version}-win32-x64-hash`);
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, html] of Object.entries(pages)) {
    fs.writeFileSync(path.join(dir, name), html, "utf8");
  }
  return { home, dir };
}

test("聊天页按锚点识别，不看文件名", () => {
  assert.equal(isChatPage(CHAT_PAGE), true);
  assert.equal(isChatPage(MOBILE_PAGE), false);
  assert.equal(isChatPage("<html><body></body></html>"), false, "没有 module 入口不算聊天页");
  assert.equal(
    isChatPage(MOBILE_PAGE, { entryPrefixes: ["main", "mobile"] }),
    true,
    "入口前缀可配置",
  );
});

test("注入插在 </body> 前，并且只插一行", () => {
  const options = { scriptName: "x.js", marker: "data-x", version: "1" };
  const once = injectScriptTag(CHAT_PAGE, options);
  assert.ok(once.includes(scriptTag(options)));
  assert.ok(once.indexOf(scriptTag(options)) < once.indexOf("</body>"));

  const twice = injectScriptTag(once, options);
  assert.equal(twice, once, "重复注入不应产生第二行");
});

test("已注入时只推版本号，不重复插入", () => {
  const v1 = injectScriptTag(CHAT_PAGE, { scriptName: "x.js", marker: "data-x", version: "1" });
  const v2 = injectScriptTag(v1, { scriptName: "x.js", marker: "data-x", version: "2" });
  assert.equal(v2.split("<script").length, v1.split("<script").length);
  assert.ok(v2.includes("?v=2"));
  assert.ok(!v2.includes("?v=1"));
});

test("移除是幂等的", () => {
  const options = { scriptName: "x.js", marker: "data-x", version: "1" };
  const injected = injectScriptTag(CHAT_PAGE, options);
  const removed = removeScriptTag(injected, options);
  assert.equal(removeScriptTag(removed, options), removed);
  assert.ok(!hasMarker(removed, options.marker));
});

test("渲染器目录按 mtime 取最新，且全部返回", () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "hana-patch-"));
  const root = path.join(home, "artifacts", "renderer");
  for (const [name, mtime] of [["old", 1000], ["new", 5000]]) {
    const dir = path.join(root, name);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "index.html"), CHAT_PAGE, "utf8");
    fs.utimesSync(dir, mtime, mtime);
  }
  const renderers = findChatRenderers(home);
  assert.equal(renderers.length, 2);
  assert.equal(path.basename(renderers[0].dir), "new");
});

test("applyInjection 写入脚本并注入，removeInjection 全部还原", () => {
  const { home, dir } = makeHome();
  const appDir = fs.mkdtempSync(path.join(os.tmpdir(), "hana-app-"));
  const sourceFile = path.join(appDir, "src.js");
  fs.writeFileSync(sourceFile, "window.__x = true;", "utf8");

  const result = applyInjection({
    hanaHome: home,
    appDir,
    sourceFile,
    scriptName: "x.js",
    marker: "data-x",
    version: "7",
  });
  assert.equal(result.renderers, 1);
  assert.ok(result.changed > 0);

  const page = fs.readFileSync(path.join(dir, "index.html"), "utf8");
  assert.ok(page.includes("data-x"));
  assert.equal(
    fs.readFileSync(path.join(dir, "x.js"), "utf8"),
    "window.__x = true;",
  );

  const again = applyInjection({
    hanaHome: home,
    appDir,
    sourceFile,
    scriptName: "x.js",
    marker: "data-x",
    version: "7",
  });
  assert.equal(again.changed, 0, "第二次执行应无改动");

  removeInjection({ hanaHome: home, scriptName: "x.js", marker: "data-x" });
  const after = fs.readFileSync(path.join(dir, "index.html"), "utf8");
  assert.ok(!after.includes("data-x"));
  assert.ok(!fs.existsSync(path.join(dir, "x.js")));
});

test("没有聊天页时报错，而不是静默成功", () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "hana-patch-"));
  fs.mkdirSync(path.join(home, "artifacts", "renderer"), { recursive: true });
  assert.throws(
    () =>
      applyInjection({
        hanaHome: home,
        appDir: home,
        sourceFile: path.join(home, "missing.js"),
        scriptName: "x.js",
        marker: "data-x",
        version: "1",
      }),
    /补丁脚本不存在/,
  );
});

test("两个 App 的注入标记互不覆盖", () => {
  const mic = { scriptName: "hana-voice-input-mic.js", marker: "data-hana-voice-input-mic", version: "6" };
  const reader = { scriptName: "voice-reader-icon.js", marker: "data-hana-voice-reader-icon", version: "44" };
  let page = injectScriptTag(CHAT_PAGE, mic);
  page = injectScriptTag(page, reader);
  assert.ok(page.includes(mic.marker));
  assert.ok(page.includes(reader.marker));

  page = removeScriptTag(page, reader);
  assert.ok(page.includes(mic.marker), "移除朗读不应带走语音输入");
  assert.ok(!page.includes(reader.marker));
});
