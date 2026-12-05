/**
 * 测试用极简 DOM。
 *
 * 只实现 smart-patch 用到的选择器与树操作，不追求浏览器兼容性。
 */

function parseSelector(selector) {
  return String(selector)
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const tag = part.match(/^([a-z][a-z0-9-]*)/i)?.[1]?.toLowerCase() || "";
      const attrs = [...part.matchAll(/\[([^\]=]+)(?:=(?:"([^"]*)"|'([^']*)'))?\]/g)].map(
        (match) => ({
          name: match[1].trim(),
          value: match[2] ?? match[3],
        }),
      );
      return { tag, attrs };
    });
}

export class FakeElement {
  constructor(tagName, ownerDocument) {
    this.tagName = String(tagName).toLowerCase();
    this.ownerDocument = ownerDocument;
    this.attributes = new Map();
    this.children = [];
    this.parentElement = null;
    this.isConnected = false;
    this.textContent = "";
    this.innerHTML = "";
    this.title = "";
    this.disabled = false;
    this.id = "";
    this.type = "";
    this.style = { display: "" };
    this._rect = { top: 0, left: 0, width: 100, height: 20 };
  }

  getAttribute(name) {
    return this.attributes.has(name) ? this.attributes.get(name) : null;
  }

  setAttribute(name, value) {
    const text = String(value);
    this.attributes.set(name, text);
    if (name === "id") this.id = text;
    if (name === "title") this.title = text;
  }

  hasAttribute(name) {
    return this.attributes.has(name);
  }

  removeAttribute(name) {
    this.attributes.delete(name);
  }

  setConnected(value) {
    this.isConnected = value;
    for (const child of this.children) child.setConnected(value);
  }

  appendChild(child) {
    if (child.parentElement) child.remove();
    child.parentElement = this;
    child.setConnected(this.isConnected);
    this.children.push(child);
    return child;
  }

  insertBefore(child, anchor) {
    if (!anchor) return this.appendChild(child);
    const index = this.children.indexOf(anchor);
    if (index < 0) return this.appendChild(child);
    if (child.parentElement) child.remove();
    child.parentElement = this;
    child.setConnected(this.isConnected);
    this.children.splice(index, 0, child);
    return child;
  }

  remove() {
    if (this.parentElement) {
      this.parentElement.children = this.parentElement.children.filter(
        (child) => child !== this,
      );
    }
    this.parentElement = null;
    this.setConnected(false);
  }

  matches(selector) {
    return parseSelector(selector).some(({ tag, attrs }) => {
      if (tag && tag !== this.tagName) return false;
      if (!tag && !attrs.length) return false;
      return attrs.every(({ name, value }) => {
        if (!this.hasAttribute(name)) return false;
        if (value === undefined) return true;
        return this.getAttribute(name) === value;
      });
    });
  }

  closest(selector) {
    let node = this;
    while (node) {
      if (node.matches(selector)) return node;
      node = node.parentElement;
    }
    return null;
  }

  querySelectorAll(selector) {
    const result = [];
    const walk = (node) => {
      for (const child of node.children) {
        if (child.matches(selector)) result.push(child);
        walk(child);
      }
    };
    walk(this);
    return result;
  }

  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }

  getBoundingClientRect() {
    return this._rect;
  }

  setRect(rect) {
    this._rect = { ...this._rect, ...rect };
    return this;
  }

  addEventListener() {}

  removeEventListener() {}
}

export class FakeDocument {
  constructor() {
    this.readyState = "complete";
    this.visibilityState = "visible";
    this.documentElement = new FakeElement("html", this);
    this.head = new FakeElement("head", this);
    this.body = new FakeElement("body", this);
    this.documentElement.appendChild(this.head);
    this.documentElement.appendChild(this.body);
    this.documentElement.setConnected(true);
  }

  createElement(tag) {
    return new FakeElement(tag, this);
  }

  getElementById(id) {
    return this.querySelector(`[id="${id}"]`);
  }

  querySelector(selector) {
    return this.documentElement.querySelector(selector);
  }

  querySelectorAll(selector) {
    return this.documentElement.querySelectorAll(selector);
  }

  addEventListener() {}

  removeEventListener() {}
}

export function makeFakeWindow(doc) {
  const warnings = [];
  return {
    document: doc,
    console: {
      warn: (...args) => warnings.push(args),
      info: () => {},
    },
    addEventListener() {},
    removeEventListener() {},
    requestAnimationFrame: (callback) => {
      callback();
      return 1;
    },
    setInterval: null,
    clearInterval: null,
    warnings,
  };
}

export function makeStyle(doc, id) {
  return (element) => {
    const root = doc.documentElement;
    if (
      element.getAttribute("data-hana-smart-button") === id &&
      root.getAttribute(`data-hana-smart-${id}-button-visible`) === "false"
    ) {
      return { display: "none" };
    }
    if (
      element.getAttribute("data-hana-smart-native") === id &&
      element.getAttribute("data-hana-smart-native-role") === "voice" &&
      root.getAttribute(`data-hana-smart-${id}-native-hidden`) === "true"
    ) {
      return { display: "none" };
    }
    return { display: "inline-flex" };
  };
}

export function makeComposerDoc() {
  const doc = new FakeDocument();
  const composer = doc.createElement("div");
  composer.setAttribute("data-composer", "1");
  const editor = doc.createElement("textarea");
  editor.setRect({ top: 100, width: 300, height: 40 });
  const toolbar = doc.createElement("div");
  const native = doc.createElement("button");
  native.setAttribute("data-mode", "voice");
  native.setAttribute("aria-label", "语音输入");
  native.setRect({ top: 120, width: 32, height: 32 });
  const send = doc.createElement("button");
  send.setAttribute("data-mode", "send");
  send.setAttribute("aria-label", "发送");
  send.setRect({ top: 120, width: 32, height: 32 });
  toolbar.appendChild(native);
  toolbar.appendChild(send);
  composer.appendChild(editor);
  composer.appendChild(toolbar);
  doc.body.appendChild(composer);
  return { doc, composer, editor, toolbar, native, send };
}
