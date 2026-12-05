import test from "node:test";
import assert from "node:assert/strict";

import {
  QUIET_SCROLLBAR_CLASS,
  createQuietScrollbar,
} from "./quiet-scrollbar.js";

function fakeRoot() {
  const classes = new Set();
  const listeners = new Map();
  return {
    classes,
    classList: {
      add: (name) => classes.add(name),
      remove: (name) => classes.delete(name),
      contains: (name) => classes.has(name),
    },
    addEventListener(type, handler) {
      listeners.set(type, handler);
    },
    removeEventListener(type) {
      listeners.delete(type);
    },
    fire(type, event) {
      listeners.get(type)?.(event);
    },
    has: (type) => listeners.has(type),
  };
}

test("滚动时出现，停止后自动隐藏", () => {
  const root = fakeRoot();
  let scheduled = null;
  let cancelled = null;
  const bar = createQuietScrollbar({
    root,
    idleMs: 500,
    schedule: (callback) => {
      scheduled = callback;
      return 1;
    },
    cancel: () => {
      cancelled = true;
    },
  });

  root.fire("scroll");
  assert.equal(root.classList.contains(QUIET_SCROLLBAR_CLASS), true);
  scheduled();
  assert.equal(root.classList.contains(QUIET_SCROLLBAR_CLASS), false);

  root.fire("scroll");
  bar.destroy();
  assert.equal(cancelled, true);
  assert.equal(root.has("scroll"), false);
});
