import test from "node:test";
import assert from "node:assert/strict";
import { createArmedAction, createCardKit } from "./hana-card.js";

/* 最小 DOM 模拟：只实现被测函数用到的部分。 */
function fakeElement(id, textContent = "") {
  const classes = new Set();
  return {
    id,
    textContent,
    hidden: false,
    disabled: false,
    dataset: {},
    handlers: {},
    attributes: new Map(),
    classList: {
      add: (...names) => names.forEach((n) => classes.add(n)),
      remove: (...names) => names.forEach((n) => classes.delete(n)),
      contains: (n) => classes.has(n),
    },
    setAttribute(name, value) {
      this.attributes.set(name, value);
    },
    removeAttribute(name) {
      this.attributes.delete(name);
    },
    addEventListener(type, handler) {
      this.handlers[type] = handler;
    },
    click() {
      this.handlers.click?.();
    },
  };
}

function installDom(elements = {}) {
  globalThis.document = {
    elements,
    getElementById: (id) => elements[id] ?? null,
    createElement(tag) {
      const element = fakeElement(tag);
      element.tagName = tag;
      return element;
    },
    querySelector: () => null,
  };
  globalThis.window = { setTimeout, clearTimeout };
}

test("api 在 ok:false 时抛业务错误，不静默返回", async () => {
  installDom();
  const kit = createCardKit({
    route: "/api/apps/x/routes",
    hana: {
      api: {
        fetch: async () => ({
          ok: true,
          status: 200,
          json: async () => ({ ok: false, error: "缺少密钥" }),
        }),
      },
    },
  });
  await assert.rejects(() => kit.get("/state"), /缺少密钥/);
});

test("api 在 HTTP 失败时带上状态码", async () => {
  installDom();
  const kit = createCardKit({
    route: "/r",
    hana: {
      api: {
        fetch: async () => ({ ok: false, status: 502, json: async () => ({}) }),
      },
    },
  });
  await assert.rejects(() => kit.get("/state"), /HTTP 502/);
});

test("api 优先走 hana.api.fetch，不带 /api/apps 前缀也能用", async () => {
  installDom();
  const calls = [];
  const kit = createCardKit({
    route: "/api/apps/x/routes",
    hana: {
      api: {
        fetch: async (path, options) => {
          calls.push([path, options]);
          return { ok: true, status: 200, json: async () => ({ ok: true }) };
        },
      },
    },
  });
  await kit.post("/save", { a: 1 });
  assert.equal(calls[0][0], "/save");
  assert.equal(calls[0][1].method, "POST");
  assert.equal(calls[0][1].headers["Content-Type"], "application/json");
});

test("setBusy 进入和退出都还原原始文案", () => {
  installDom();
  const button = fakeElement("btn", "保存");
  const kit = createCardKit({ route: "/r" });

  kit.setBusy(button, true, "保存中…");
  assert.equal(button.textContent, "保存中…");
  assert.equal(button.disabled, true);
  assert.equal(button.attributes.get("aria-busy"), "true");

  kit.setBusy(button, false);
  assert.equal(button.textContent, "保存");
  assert.equal(button.disabled, false);
  assert.equal(button.attributes.has("aria-busy"), false);
});

test("setBusy 重复进入不会把「处理中」当成原文案", () => {
  installDom();
  const button = fakeElement("btn", "测试");
  const kit = createCardKit({ route: "/r" });
  kit.setBusy(button, true, "合成中…");
  kit.setBusy(button, true, "合成中…");
  kit.setBusy(button, false);
  assert.equal(button.textContent, "测试");
});

test("setHint 空文字时隐藏", () => {
  installDom({ hint: fakeElement("hint", "旧提示") });
  const kit = createCardKit({ route: "/r" });
  kit.setHint("hint", "", "bad");
  assert.equal(document.elements.hint.hidden, true);
  kit.setHint("hint", "出错了", "bad");
  assert.equal(document.elements.hint.hidden, false);
  assert.equal(document.elements.hint.textContent, "出错了");
  assert.ok(document.elements.hint.classList.contains("bad"));
});

test("formatBytes 用 1024 进制", () => {
  installDom();
  const kit = createCardKit({ route: "/r" });
  assert.equal(kit.formatBytes(512), "512 B");
  assert.equal(kit.formatBytes(2048), "2.0 KB");
  assert.equal(kit.formatBytes(5 * 1024 * 1024), "5.0 MB");
  assert.equal(kit.formatBytes(0), "0 B");
});

test("displayDate 对非法值给破折号", () => {
  installDom();
  const kit = createCardKit({ route: "/r" });
  assert.equal(kit.displayDate(null), "—");
  assert.equal(kit.displayDate("not-a-date"), "—");
  // zh-CN 的 toLocaleString 用 11/29 12:05 这种形式，不强求分隔符。
  assert.match(kit.displayDate("2026-11-29T12:05:00+08:00"), /\d{2}[/-]\d{2}.*\d{2}:\d{2}/);
});

test("guard 捕获同步异常，不让补丁打崩宿主", () => {
  installDom();
  const kit = createCardKit({ route: "/r" });
  const original = console.error;
  console.error = () => {};
  try {
    const fn = kit.guard(() => {
      throw new Error("boom");
    });
    assert.doesNotThrow(() => fn());
  } finally {
    console.error = original;
  }
});

test("破坏性操作两次点击才执行", () => {
  const button = fakeElement("delete");
  button.textContent = "删除";
  let confirmed = 0;
  const action = createArmedAction(button, {
    armedLabel: "确认删除",
    timeoutMs: 60000,
    onConfirm: () => {
      confirmed += 1;
    },
  });

  button.click();
  assert.equal(button.textContent, "确认删除");
  assert.equal(button.dataset.armed, "1");
  assert.equal(confirmed, 0);

  button.click();
  assert.equal(confirmed, 1);
  assert.equal(button.textContent, "删除");
  assert.equal(button.dataset.armed, "");

  button.click();
  action.disarm();
  assert.equal(button.textContent, "删除");
});
