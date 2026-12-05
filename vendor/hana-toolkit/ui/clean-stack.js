/**
 * clean-stack.js — 用小位移做出干净的卡片叠层。
 *
 * 不要旋转带圆角/阴影的卡片：旋转后的 squircle 边缘在 1.25x、2x DPR
 * 会出现肉眼可见的锯齿。这里只用整数像素 translate，保留叠层感。
 */

export const CLEAN_STACK_LIMIT = 3;

function hashNumber(value) {
  let hash = 2166136261;
  const text = String(value || "");
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function cleanStackSeed(key, salt) {
  return (hashNumber(`${key || ""}#${salt}`) % 10000) / 10000 * 2 - 1;
}

export function cleanStackOffset(key, slot, total, hovered = false) {
  if (slot <= 0) return { x: 0, y: hovered ? -3 : 0 };
  if (total <= 1) return { x: 0, y: 0 };
  const progress = slot / Math.max(total - 1, 1);
  const randomX = cleanStackSeed(key, "x");
  const randomY = cleanStackSeed(key, "y");
  let x = Math.round(randomX * 10);
  if (x === 0) x = randomX >= 0 ? 3 : -3;
  let y = Math.round(-slot * 3 + randomY * 5);
  if (hovered) {
    x += Math.round(Math.sign(randomX || 1) * (6 + 20 * 0.3) * progress);
    y -= Math.round(4 + 6 * 0.3 * progress);
  }
  return { x, y };
}

export function applyCleanStack(layers, { key, hovered = false } = {}) {
  const visible = Array.from(layers || []).slice(0, CLEAN_STACK_LIMIT);
  visible.forEach((layer, index) => {
    const offset = cleanStackOffset(key, index, visible.length, hovered);
    layer.style.translate = `${offset.x}px ${offset.y}px`;
    layer.style.zIndex = String(visible.length - index);
    layer.style.setProperty("--hana-stack-slot", String(index));
  });
  return visible;
}

export function bindCleanStack(stack, layers, key) {
  if (!stack || typeof stack.addEventListener !== "function") {
    throw new TypeError("stack must support addEventListener");
  }
  const update = (hovered) => {
    stack.toggleAttribute?.("data-hana-stack-hovered", hovered);
    applyCleanStack(layers, { key, hovered });
  };
  const onEnter = () => update(true);
  const onLeave = () => update(false);
  stack.addEventListener("pointerenter", onEnter);
  stack.addEventListener("pointerleave", onLeave);
  stack.addEventListener("focusin", onEnter);
  stack.addEventListener("focusout", onLeave);
  update(false);
  return () => {
    stack.removeEventListener?.("pointerenter", onEnter);
    stack.removeEventListener?.("pointerleave", onLeave);
    stack.removeEventListener?.("focusin", onEnter);
    stack.removeEventListener?.("focusout", onLeave);
  };
}
