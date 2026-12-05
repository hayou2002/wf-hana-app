# Hana 管理卡片设计规范

语音输入、语音朗读两张管理卡片是同一套视觉系统的两个实例。第三张卡片照着做
就能保持统一，不需要重新发明样式。

界面区域、A1/B1 页面关系与承载形式见
[`docs/LAYOUT-MODEL.md`](../docs/LAYOUT-MODEL.md)。默认顺序是：

1. 常驻状态、开关和轻量配置：优先 E 区小面板，按 `320–420px` 验收。
2. 主任务需要大工作区或多列信息：做 D 区单独页（B1 主页面），不要压缩成窄卡片。
3. 临时任务、多实例对照或需要拖出画板：做浮窗卡片，并给合理默认尺寸。

钉住卡片位于无限画板，可能有多个实例；不要假设只有一张固定卡片。

## 文件分工

```
ui/
├── hana-card.css     共用原语：外壳、顶部、区块、开关、字段、按钮
├── hana-card.js      共用前端工具：路由请求、状态写入、格式化
├── clean-stack.css   干净叠卡布局
├── clean-stack.js    整数像素错位与悬停
└── card.html/css/js  各 App 自己的结构与业务样式
```

`hana-card.css` 只放**与业务无关**的结构。方案列表、模型选择、服务面板这类
只属于某个 App 的样式，写在自己的 `card.css` 里，通过后加载覆盖。

## 色彩

所有颜色走 CSS 变量，跟随 Hana 主题，不写死。

| 变量 | 用途 | 回退值 |
|---|---|---|
| `--vi-bg` | 卡片底色 | `#f7f4ee` |
| `--vi-surface` | 输入框、列表项 | `#fffdf9` |
| `--vi-text` | 主文字 | `#292823` |
| `--vi-muted` | 说明文字 | `#7b766b` |
| `--vi-border` | 分隔线、描边 | `#e5dfd3` |
| `--vi-accent` | 主色（墨绿） | `#3d7a5e` |
| `--vi-danger` | 错误 | `#b4514a` |

优先级是 `Hana 变量 → 卡片回退值`，所以浅色、深色主题都能直接用。

## 排版

- 正文 `13.5px / 1.55`，字体栈 `Segoe UI → PingFang SC → 微软雅黑 → system-ui`。
- 等宽只用于模型名、密钥、路径：`Cascadia Mono → SF Mono → Consolas`。
- 卡片最大宽度 `420px`，居中，**最外层不留圆角、边框、阴影**——圆角由宿主卡片壳负责，
  自己再画一圈会出现双层边框。
- 区块内边距 `12px`，区块之间 `10px`，标题与内容之间 `8px`。

## 结构

```html
<main class="card">
  <header class="card-head">
    <div class="identity">          <!-- 图标 + 标题 + 状态点 + 一句话摘要 -->
    <button class="refresh-button"> <!-- 刷新 -->
  </header>
  <div class="card-scroll">
    <p id="banner" class="banner" role="status" hidden></p>
    <section class="block">…</section>
  </div>
</main>
```

固定的 id 约定（`hana-card.js` 依赖它们）：

- `#banner`：顶部横幅，`setBanner` / `notify` 写这里
- `#statusDot`：状态点，`data-tone="ok|bad|busy|idle"`
- `#summary`：标题下的一句话状态
- `#refreshBtn`：刷新按钮

## 交互约定

- 状态点三态：绿=正常、红=异常、灰=检查中。不要用彩色大色块表达状态。
- 危险操作（删除、重置）按钮用 `--vi-danger` 描边，不用填充红底。
- 所有异步按钮走 `setBusy()`：进入禁用 + `aria-busy`，退出还原原文案。
- 提示分两级：顶部 `banner` 放全局结果，字段下方 `hint` 放局部校验。
- 空状态写「还没有…」，不要留空白区块。

## 窄画布

卡片会被拖到很窄的宽度，必须能用：

- `380px` 以下：方案名、模型名不截断成省略号，操作行换行。
- `360px` 以下：试听等次要按钮只留图标。
- `340px` 以下：区块内边距收到 `11px`，表单栅格改单列。

## 缩略预览画廊

需要展示多个可滚动页面、卡片或模板时，使用 `preview-gallery.css`，不要给每个预览
重复写缩放与遮罩逻辑。

- 预览区固定 `16 / 10`，桌面页面宽度由调用方写入 `--hana-preview-page-width`。
- 缩放值按「实际卡片宽度 ÷ 页面宽度」计算，写入 `--hana-preview-scale`。
- 竖向长页面顶部对齐；缩放后高度不足时给容器加 `is-center-y`，整体上下居中。
- iframe 用 `loading="lazy"` 和视口观察器加载，首屏外不要提前初始化。
- 列表重渲染时按稳定 id 复用卡片 DOM，不要让已加载 iframe 跟着重建。
- 表单、操作按钮放预览区外；预览 iframe 本身不应成为主点击目标。

## 叠卡

需要把同类卡片、缩略图或应用栈叠在一起时，使用 `clean-stack.css` +
`clean-stack.js`：

- 图层只做整数像素 `translate`，不要旋转带圆角/阴影的卡片。旋转后的 squircle
  在 1.25x / 2x DPR 会出现毛边。
- 顶层卡片保持居中，底层向左上或右上错位；悬停只增加平移，不改变角度。
- 随机偏移由稳定 key 的哈希种子决定，换封面或改标题时不要让整叠卡片跳动。
- 发布前在 1.25x 与 2x 设备像素比下各看一次边缘。

## 图标

- 线性图标，`viewBox="0 0 24 24"`，`stroke-width` 1.8–1.9，圆头圆角。
- 只用 `currentColor`，跟随文字色。
- 应用图标是实心色块 + 单一负形，卡片封面单独设计，不复用图标。
- `manifest.icon` 是应用图标；A 区页签和 B 区页面入口用
  `contributes.cards[].pageIcon`，文件放 `ui/assets/`，两者不要混用。
- 卡片封面用 `face.image`，输入栏按钮用 `contributes.ui.inputStatus[].icon`。

## 反面清单

- 不要堆卡片套卡片。
- 不要给每个字段加独立边框。
- 不要用纯黑纯白，也不要用高饱和渐变。
- 不要在卡片里再放一层标题栏。
- 不要写死 `px` 字号体系，正文只有一档。
