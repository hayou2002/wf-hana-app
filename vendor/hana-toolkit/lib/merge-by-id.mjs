/**
 * 按 id 合并两份列表，删除必须显式指定 removeId。
 *
 * 长期打开的卡片会保存一份旧 state；如果普通保存直接用整表覆盖，
 * 旧 state 会把刚保存的条目冲掉。这个函数区分「没带上」和「要求删除」。
 */
export function mergeById(current, incoming, { removeId = "" } = {}) {
  const map = new Map();
  for (const item of Array.isArray(current) ? current : []) {
    if (item?.id) map.set(item.id, item);
  }
  const source = Array.isArray(incoming) ? incoming : current;
  for (const item of Array.isArray(source) ? source : []) {
    if (item?.id) map.set(item.id, item);
  }
  if (removeId) map.delete(removeId);
  return [...map.values()];
}
