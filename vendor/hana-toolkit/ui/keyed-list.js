/**
 * keyed-list.js — 按稳定 key 复用现有 DOM。
 *
 * 适合卡片画廊、列表、带 iframe 的缩略预览。每次重渲染只增删变化项，
 * 已加载的 iframe 不会被替换重载。视觉顺序通过 CSS order 控制，不移动节点。
 */

export function syncKeyedChildren(
  container,
  items,
  {
    keyOf = (item) => String(item.id),
    create,
    update = () => {},
    dispose = null,
    dataKey = "hanaKey",
    applyOrder = true,
  } = {},
) {
  if (!container || typeof create !== "function") {
    throw new TypeError("container and create are required");
  }

  const existing = new Map();
  for (const child of Array.from(container.children || [])) {
    const key = child?.dataset?.[dataKey];
    if (key) existing.set(String(key), child);
  }

  const wanted = new Set();
  const fresh = [];
  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    const key = String(keyOf(item));
    wanted.add(key);
    let child = existing.get(key);
    if (!child) {
      child = create(item, index);
      child.dataset[dataKey] = key;
      existing.set(key, child);
      fresh.push(child);
    }
    update(child, item, index);
    if (applyOrder && child.style) child.style.order = String(index);
  }

  for (const [key, child] of existing) {
    if (wanted.has(key)) continue;
    if (typeof dispose === "function") dispose(child, key);
    child.remove?.();
    existing.delete(key);
  }

  if (fresh.length) container.append(...fresh);
  return {
    get size() {
      return existing.size;
    },
    get(key) {
      return existing.get(String(key)) || null;
    },
  };
}
