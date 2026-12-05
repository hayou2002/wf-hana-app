# 详情与布局组件

配方工坊 0.2.5 的「详情与布局」抽离备份，供后续 Hana 卡片直接复用。

当前只保留两种详情查看方式：

- `float`：浮窗，居中显示。
- `right`：钉在右侧，窄窗口时回退浮窗。

组件负责：

- 读写 `detailMode / floatWidth / floatHeight`。
- 用 CSS 变量驱动浮窗宽高。
- 驱动设置里的缩略布局示意。
- 给设置变更提供一致的中文提示。

## 用法

```html
<link rel="stylesheet" href="./detail-layout.css" />
<script type="module">
  import {
    DETAIL_LAYOUT_DEFAULTS,
    readDetailLayout,
    saveDetailLayout,
    applyDetailLayout,
    updateDetailLayoutPreview,
    detailLayoutNotice,
  } from "./detail-layout.js";

  const settings = readDetailLayout(localStorage, "my-app:detail-layout");
  applyDetailLayout(document.documentElement, settings);
  updateDetailLayoutPreview(document.getElementById("settingsPreview"), settings);

  select.addEventListener("change", () => {
    settings.detailMode = select.value === "right" ? "right" : "float";
    saveDetailLayout(localStorage, "my-app:detail-layout", settings);
    applyDetailLayout(document.documentElement, settings);
    updateDetailLayoutPreview(document.getElementById("settingsPreview"), settings);
    toast(detailLayoutNotice(settings));
  });
</script>
```

完整的设置浮层、布局示意和滑块示例见 `example.html`。

## 边界

- 只处理设置与布局变量，不创建详情内容。
- `left` 旧值会回退成 `float`；不再提供“钉在左侧”。
- `floatWidth` 限制在 `560–1200px`，`floatHeight` 限制在 `56–96vh`。
