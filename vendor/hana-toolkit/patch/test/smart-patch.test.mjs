import test from "node:test";
import assert from "node:assert/strict";

import "../smart-patch.js";
import {
  FakeDocument,
  FakeElement,
  makeComposerDoc,
  makeFakeWindow,
  makeStyle,
} from "./fake-dom.mjs";

const {
  classifyHostButton,
  buttonLabel,
  createSmartPatch,
} = globalThis.HanaSmartPatch;

function button(attrs = {}, text = "") {
  const element = new FakeElement("button", new FakeDocument());
  for (const [name, value] of Object.entries(attrs)) {
    element.setAttribute(name, value);
  }
  element.textContent = text;
  return element;
}

test("宿主按钮按角色分类，停止/录音不能当成话筒", () => {
  assert.equal(classifyHostButton(button({ "data-mode": "voice" })), "voice");
  assert.equal(classifyHostButton(button({ "data-mode": "send" })), "send");
  assert.equal(classifyHostButton(button({ "data-mode": "stop" })), "stop");
  assert.equal(classifyHostButton(button({ "data-mode": "recording" })), "stop");
  assert.equal(
    classifyHostButton(button({ "data-mode": "voice", "aria-label": "发送" })),
    "send",
    "宿主没换 data-mode 但按钮已经变成发送时，不能再把它当话筒藏掉",
  );
  assert.equal(classifyHostButton(button({ "aria-label": "停止录音" })), "stop");
  assert.equal(classifyHostButton(button({ "aria-label": "语音输入" })), "voice");
  assert.equal(classifyHostButton(button({ "aria-label": "发送" })), "send");
  assert.equal(
    classifyHostButton(button({ "data-hana-smart-button": "x" }), {
      excludeAttribute: "data-hana-smart-button",
    }),
    "self",
  );
});

test("按钮标签合并 aria-label、title 和文本", () => {
  const element = button({ "aria-label": "语音输入", title: "麦克风" }, "按住说话");
  assert.equal(buttonLabel(element), "语音输入 麦克风 按住说话");
});

test("split 模式只显示自己的按钮，native 模式只显示宿主按钮", async () => {
  const { doc, native } = makeComposerDoc();
  const win = makeFakeWindow(doc);
  const patch = createSmartPatch({
    id: "test-toggle",
    document: doc,
    window: win,
    requestAnimationFrame: (callback) => callback(),
    MutationObserver: null,
    setInterval: null,
    getComputedStyle: makeStyle(doc, "test-toggle"),
    settings: {
      initialValue: { mode: "split" },
      load: async () => ({ mode: "split" }),
      normalize: (raw) => ({ mode: raw.mode }),
    },
    button: {
      initialState: "idle",
      labels: { idle: "语音输入", recording: "停止录音" },
      visible: (settings) => settings.mode !== "native",
      onClick() {},
    },
    native: { hideWhen: (settings) => settings.mode === "split" },
  });

  patch.start();
  await patch.refreshSettings();

  let status = patch.status();
  assert.equal(status.mounted, true);
  assert.equal(status.visibleVoiceButtons, 1);
  assert.equal(status.native.find((item) => item.role === "voice").display, "none");
  assert.equal(status.native.find((item) => item.role === "send").display, "inline-flex");
  assert.deepEqual(status.warnings, []);

  patch.setSettings({ mode: "native" });
  status = patch.status();
  assert.equal(status.buttonVisible, false);
  assert.equal(status.mounted, false);
  assert.equal(status.visibleVoiceButtons, 1);
  assert.equal(
    status.native.find((item) => item.role === "voice").display,
    "inline-flex",
  );

  patch.setSettings({ mode: "split" });
  status = patch.status();
  assert.equal(status.mounted, true);
  assert.equal(status.visibleVoiceButtons, 1);

  patch.stop();
  assert.equal(doc.querySelector('[data-hana-smart-button="test-toggle"]'), null);
  assert.equal(native.hasAttribute("data-hana-smart-native"), false);
  assert.equal(doc.getElementById("hana-smart-patch-style-test-toggle"), null);
});

test("正在录音的宿主按钮归为 stop，split 模式也不隐藏", () => {
  const { doc, native } = makeComposerDoc();
  const win = makeFakeWindow(doc);
  const patch = createSmartPatch({
    id: "test-stop",
    document: doc,
    window: win,
    requestAnimationFrame: (callback) => callback(),
    MutationObserver: null,
    setInterval: null,
    getComputedStyle: makeStyle(doc, "test-stop"),
    settings: { initialValue: { mode: "split" } },
    button: { onClick() {} },
    native: { hideWhen: () => true },
  });

  patch.start();
  native.setAttribute("data-mode", "recording");
  native.setAttribute("aria-label", "停止录音");
  patch.ensure();

  const status = patch.status();
  assert.equal(status.native.find((item) => item.role === "stop").display, "inline-flex");
  assert.equal(status.warnings.includes("duplicate-voice"), false);
  patch.stop();
});

test("同一状态下 ensure 不覆盖业务脚本写的计时文字", () => {
  const { doc } = makeComposerDoc();
  const win = makeFakeWindow(doc);
  const patch = createSmartPatch({
    id: "test-timer-render",
    document: doc,
    window: win,
    requestAnimationFrame: (callback) => callback(),
    MutationObserver: null,
    setInterval: null,
    getComputedStyle: makeStyle(doc, "test-timer-render"),
    settings: { initialValue: { mode: "split" } },
    button: {
      onClick() {},
      html: (state) =>
        state === "recording"
          ? '<span data-timer>0:00</span>'
          : '<span data-idle>mic</span>',
      visible: () => true,
    },
    native: { hideWhen: () => true },
  });

  patch.start();
  patch.setState("recording");
  const button = patch.button;
  assert.ok(button);
  button.innerHTML = '<span data-timer>0:03</span>';

  patch.ensure();
  patch.ensure();
  assert.equal(button.innerHTML, '<span data-timer>0:03</span>');
  patch.stop();
});

test("原生话筒没被隐藏时，status 报 duplicate-voice", () => {
  const { doc } = makeComposerDoc();
  const win = makeFakeWindow(doc);
  const patch = createSmartPatch({
    id: "test-duplicate",
    document: doc,
    window: win,
    requestAnimationFrame: (callback) => callback(),
    MutationObserver: null,
    setInterval: null,
    getComputedStyle: makeStyle(doc, "test-duplicate"),
    settings: { initialValue: { mode: "split" } },
    button: { onClick() {} },
    native: { hideWhen: () => false },
  });

  patch.start();
  const status = patch.status();
  assert.ok(status.warnings.includes("duplicate-voice"));
  assert.equal(status.visibleVoiceButtons, 2);
  patch.stop();
});

test("误配成两个都隐藏时，宿主按钮优先显示", () => {
  const { doc } = makeComposerDoc();
  const win = makeFakeWindow(doc);
  const patch = createSmartPatch({
    id: "test-both-hidden",
    document: doc,
    window: win,
    requestAnimationFrame: (callback) => callback(),
    MutationObserver: null,
    setInterval: null,
    getComputedStyle: makeStyle(doc, "test-both-hidden"),
    settings: { initialValue: { mode: "off" } },
    button: { visible: () => false, onClick() {} },
    native: { hideWhen: () => true },
  });

  patch.start();
  const status = patch.status();
  assert.equal(status.buttonVisible, false);
  assert.equal(status.nativeHidden, false);
  assert.equal(status.visibleVoiceButtons, 1);
  assert.equal(status.native.find((item) => item.role === "voice").display, "inline-flex");
  patch.stop();
});

test("按钮被宿主重渲染冲掉时，status 报 button-missing", () => {
  const { doc } = makeComposerDoc();
  const win = makeFakeWindow(doc);
  const patch = createSmartPatch({
    id: "test-missing",
    document: doc,
    window: win,
    requestAnimationFrame: (callback) => callback(),
    MutationObserver: null,
    setInterval: null,
    getComputedStyle: makeStyle(doc, "test-missing"),
    settings: { initialValue: { mode: "split" } },
    button: { onClick() {} },
    native: { hideWhen: () => true },
  });

  patch.start();
  doc.querySelector('[data-hana-smart-button="test-missing"]').remove();
  const status = patch.status();
  assert.ok(status.warnings.includes("button-missing"));
  patch.stop();
});

test("设置读取失败时报 settings-error，但不影响按钮挂载", async () => {
  const { doc } = makeComposerDoc();
  const win = makeFakeWindow(doc);
  const patch = createSmartPatch({
    id: "test-settings-error",
    document: doc,
    window: win,
    requestAnimationFrame: (callback) => callback(),
    MutationObserver: null,
    setInterval: null,
    getComputedStyle: makeStyle(doc, "test-settings-error"),
    settings: {
      initialValue: { mode: "split" },
      load: async () => {
        throw new Error("boom");
      },
      normalize: (raw) => raw,
    },
    button: { onClick() {} },
    native: { hideWhen: (settings) => settings.mode === "split" },
  });

  patch.start();
  await patch.refreshSettings();
  const status = patch.status();
  assert.ok(status.warnings.includes("settings-error"));
  assert.equal(status.mounted, true);
  assert.equal(status.visibleVoiceButtons, 1);
  patch.stop();
});

test("生产环境默认使用 window.setInterval 做 2 秒兜底", () => {
  const { doc } = makeComposerDoc();
  const win = makeFakeWindow(doc);
  const timers = [];
  win.setInterval = (callback, ms) => {
    timers.push({ callback, ms });
    return 1;
  };
  win.clearInterval = () => {};
  const patch = createSmartPatch({
    id: "test-timer",
    document: doc,
    window: win,
    requestAnimationFrame: (callback) => callback(),
    MutationObserver: null,
    getComputedStyle: makeStyle(doc, "test-timer"),
    settings: { initialValue: { mode: "split" } },
    button: { onClick() {} },
    native: { hideWhen: () => true },
  });

  patch.start();
  assert.equal(timers.length, 1);
  assert.equal(timers[0].ms, 2000);
  patch.stop();
});
