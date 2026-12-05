import assert from "node:assert/strict";
import test from "node:test";
import { syncKeyedChildren } from "./keyed-list.js";

class FakeNode {
  constructor(key, parent = null) {
    this.dataset = { hanaKey: key };
    this.style = {};
    this.parent = parent;
    this.removed = false;
  }

  remove() {
    this.removed = true;
    if (this.parent) this.parent.children = this.parent.children.filter((item) => item !== this);
    this.parent = null;
  }
}

class FakeContainer {
  constructor() {
    this.children = [];
  }

  append(...nodes) {
    for (const node of nodes) {
      node.parent = this;
      this.children.push(node);
    }
  }
}

test("keyed list reuses matching nodes and preserves their state", () => {
  const container = new FakeContainer();
  let createCount = 0;
  const nodes = new Map();
  const visible = {};
  const options = {
    create(item) {
      createCount += 1;
      const node = new FakeNode(item.id);
      node.value = item.value;
      node.visible = visible[item.id];
      nodes.set(item.id, node);
      return node;
    },
    update(node, item) {
      node.value = item.value;
    },
  };

  syncKeyedChildren(container, [
    { id: "a", value: 1 },
    { id: "b", value: 2 },
  ], options);
  const a = nodes.get("a");
  a.visible = "iframe-still-loaded";
  visible.a = a.visible;

  syncKeyedChildren(container, [
    { id: "b", value: 3 },
    { id: "a", value: 4 },
  ], options);

  assert.equal(createCount, 2);
  assert.equal(container.children.length, 2);
  assert.equal(nodes.get("a"), a);
  assert.equal(nodes.get("a").visible, "iframe-still-loaded");
  assert.equal(nodes.get("b").value, 3);
  assert.equal(nodes.get("a").style.order, "1");
});

test("keyed list removes missing nodes and reports size", () => {
  const container = new FakeContainer();
  const disposed = [];
  const result = syncKeyedChildren(container, [{ id: "a" }, { id: "b" }], {
    create: (item) => new FakeNode(item.id),
    dispose: (_node, key) => disposed.push(key),
  });
  assert.equal(result.size, 2);
  assert.equal(result.get("a")?.dataset.hanaKey, "a");

  syncKeyedChildren(container, [{ id: "a" }], {
    create: (item) => new FakeNode(item.id),
    dispose: (_node, key) => disposed.push(key),
  });
  assert.deepEqual(disposed, ["b"]);
  assert.equal(container.children.length, 1);
});
