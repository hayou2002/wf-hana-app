/**
 * Hana 卡片中心：原生应用栈种子与悬停位移。
 *
 * 卡片中心把同一应用的卡片收成一个栈。原生栈用卡片 id 做随机种子；
 * 列表增强如果拿 entityId 或 definitionId 直接算，悬停方向会和原生对不上。
 *
 * - 内置卡：definitionId 去掉 `builtin:` 前缀
 * - 插件卡：`plugin:<pluginId>:card:<cardId>`
 * - 插件页面/侧栏：`plugin:<pluginId>:<surface>`，surface 是 page / widget
 *
 * 注意：卡片中心的 `data-card-center-surface` 会把 widget 写成 card，
 * 必须读 `data-card-center-plugin-surface`。
 */

export const NATIVE_STACK_LIMIT = 3;

function text(value) {
  return typeof value === "string" ? value.trim() : "";
}

export function hashNumber(value) {
  let hash = 2166136261;
  const source = String(value || "");
  for (let index = 0; index < source.length; index += 1) {
    hash ^= source.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function cardCenterSeedId({
  definitionId = "",
  entityId = "",
  pluginId = "",
  pluginCardId = "",
  pluginSurface = "",
  surface = "",
} = {}) {
  const plugin = text(pluginId);
  const card = text(pluginCardId);
  if (plugin && card) return `plugin:${plugin}:card:${card}`;
  if (plugin) {
    const rawSurface = text(pluginSurface);
    const fallbackSurface = text(surface) === "page" ? "page" : "widget";
    return `plugin:${plugin}:${rawSurface || fallbackSurface}`;
  }
  const definition = text(definitionId);
  if (definition.startsWith("builtin:")) {
    return definition.slice("builtin:".length);
  }
  return text(entityId) || definition;
}

export function nativeStackSeed(key, salt) {
  return (hashNumber(`${key || ""}#${salt}`) % 10000) / 10000 * 2 - 1;
}

export function nativeStackOffset(
  key,
  slot,
  total,
  { hovered = false, mess = 1, spread = 0.3, crispRest = true } = {},
) {
  const size = Number(total) || 0;
  const index = Number(slot) || 0;
  if (size <= 1) {
    return { rotate: 0, x: 0, y: hovered ? -3 : 0 };
  }
  const randomRotate = nativeStackSeed(key, "r");
  const randomX = nativeStackSeed(key, "x");
  const randomY = nativeStackSeed(key, "y");
  const top = index === 0;
  const progress = index / Math.max(size - 1, 1);
  let rotate = randomRotate * (1.5 + 7 * mess) * (top ? 0.45 : 1);
  let x = randomX * (2 + 9 * mess) * (top ? 0.3 : 1);
  let y = -index * 3 + randomY * (1 + 4 * mess);
  if (hovered) {
    rotate += (index - (size - 1) / 2) * (4 + 10 * spread);
    x += top ? 0 : Math.sign(randomX || 1) * (6 + 22 * spread) * progress;
    y -= 4 + 6 * spread * progress;
  } else if (crispRest) {
    rotate = 0;
    x = Math.round(x);
    y = Math.round(y);
  }
  return { rotate, x, y };
}
