export const DETAIL_LAYOUT_DEFAULTS = {
  detailMode: "float",
  floatWidth: 820,
  floatHeight: 86,
};

const DETAIL_MODES = new Set(["float", "right"]);

function clamp(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.max(min, Math.min(max, Math.round(number)));
}

export function normalizeDetailLayout(value = {}) {
  return {
    detailMode: DETAIL_MODES.has(value.detailMode) ? value.detailMode : DETAIL_LAYOUT_DEFAULTS.detailMode,
    floatWidth: clamp(value.floatWidth, 560, 1200, DETAIL_LAYOUT_DEFAULTS.floatWidth),
    floatHeight: clamp(value.floatHeight, 56, 96, DETAIL_LAYOUT_DEFAULTS.floatHeight),
  };
}

export function readDetailLayout(storage, key) {
  try {
    return normalizeDetailLayout(JSON.parse(storage.getItem(key) || "{}"));
  } catch {
    return { ...DETAIL_LAYOUT_DEFAULTS };
  }
}

export function saveDetailLayout(storage, key, value) {
  const next = normalizeDetailLayout(value);
  try {
    storage.setItem(key, JSON.stringify(next));
  } catch {
    // Storage may be unavailable in a sandboxed surface; the current run still works.
  }
  return next;
}

export function applyDetailLayout(root, value) {
  const settings = normalizeDetailLayout(value);
  root.style.setProperty("--dl-float-width", `${settings.floatWidth}px`);
  root.style.setProperty("--dl-float-height", `${settings.floatHeight}vh`);
  root.dataset.detailMode = settings.detailMode;
  return settings;
}

export function updateDetailLayoutPreview(element, value) {
  const settings = normalizeDetailLayout(value);
  element.dataset.mode = settings.detailMode;
  element.style.setProperty("--dl-preview-width", `${Math.min(92, Math.round((settings.floatWidth / 1200) * 100))}%`);
  element.style.setProperty("--dl-preview-height", `${Math.min(94, settings.floatHeight)}%`);
  return settings;
}

export function detailLayoutNotice(value) {
  return normalizeDetailLayout(value).detailMode === "float"
    ? "详情将以浮窗打开"
    : "详情将钉在右侧";
}
