/**
 * 细滚动条：静止隐藏，滚动时出现，停止滚动后自动淡出。
 *
 * 配套样式 `quiet-scrollbar.css` 通过 `.is-scrolling` 切换可见性。
 * 默认监听 document，也可以在指定滚动容器上创建。
 */

export const QUIET_SCROLLBAR_CLASS = "is-scrolling";

export function createQuietScrollbar({
  root,
  idleMs = 700,
  schedule = setTimeout,
  cancel = clearTimeout,
} = {}) {
  if (!root?.classList || typeof root.addEventListener !== "function") {
    throw new TypeError("quiet-scrollbar 需要一个带 classList 和 addEventListener 的根节点");
  }
  let timer = null;

  const show = () => {
    root.classList.add(QUIET_SCROLLBAR_CLASS);
    if (timer !== null) cancel(timer);
    timer = schedule(() => {
      root.classList.remove(QUIET_SCROLLBAR_CLASS);
      timer = null;
    }, idleMs);
  };

  const listener = () => show();
  root.addEventListener("scroll", listener, { capture: true, passive: true });

  return {
    show,
    listener,
    destroy() {
      root.removeEventListener?.("scroll", listener, { capture: true });
      if (timer !== null) cancel(timer);
      timer = null;
      root.classList.remove(QUIET_SCROLLBAR_CLASS);
    },
  };
}
