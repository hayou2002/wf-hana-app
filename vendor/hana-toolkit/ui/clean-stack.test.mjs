import assert from "node:assert/strict";
import test from "node:test";
import {
  applyCleanStack,
  bindCleanStack,
  cleanStackOffset,
} from "./clean-stack.js";

function fakeLayer() {
  const properties = new Map();
  return {
    style: {
      translate: "",
      zIndex: "",
      setProperty(name, value) {
        properties.set(name, value);
      },
    },
    properties,
  };
}

function fakeStack() {
  const listeners = new Map();
  const attributes = new Set();
  return {
    listeners,
    toggleAttribute(name, force) {
      if (force) attributes.add(name);
      else attributes.delete(name);
    },
    addEventListener(name, callback) {
      listeners.set(name, callback);
    },
    removeEventListener(name, callback) {
      if (listeners.get(name) === callback) listeners.delete(name);
    },
    dispatch(name) {
      listeners.get(name)?.();
    },
    has(name) {
      return attributes.has(name);
    },
  };
}

test("top card stays centered and back cards use deterministic integer offsets", () => {
  assert.deepEqual(cleanStackOffset("voice", 0, 3, false), { x: 0, y: 0 });
  const first = cleanStackOffset("voice", 1, 3, false);
  assert.deepEqual(cleanStackOffset("voice", 1, 3, false), first);
  assert.equal(Number.isInteger(first.x), true);
  assert.equal(Number.isInteger(first.y), true);
  assert.notEqual(first.x, 0);
});

test("hover only moves layers up and outward", () => {
  const rest = cleanStackOffset("voice", 2, 3, false);
  const hovered = cleanStackOffset("voice", 2, 3, true);
  assert.ok(hovered.y <= rest.y);
  assert.ok(Math.abs(hovered.x) >= Math.abs(rest.x));
});

test("applyCleanStack writes translate, z-index and slot variables", () => {
  const layers = [fakeLayer(), fakeLayer(), fakeLayer()];
  applyCleanStack(layers, { key: "voice", hovered: false });
  assert.equal(layers[0].style.translate, "0px 0px");
  assert.equal(layers[0].style.zIndex, "3");
  assert.equal(layers[1].properties.get("--hana-stack-slot"), "1");
});

test("bindCleanStack toggles the hover state and can be removed", () => {
  const stack = fakeStack();
  const layers = [fakeLayer(), fakeLayer()];
  const dispose = bindCleanStack(stack, layers, "voice");
  stack.dispatch("pointerenter");
  assert.equal(stack.has("data-hana-stack-hovered"), true);
  stack.dispatch("pointerleave");
  assert.equal(stack.has("data-hana-stack-hovered"), false);
  dispose();
  assert.equal(stack.listeners.size, 0);
});
