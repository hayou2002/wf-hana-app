# 阶段 4 · 写后端与卡片（详细步骤）

接手、交出、判据、停点见 [playbook.md](../playbook.md)。

后端按 Hana App 的约定写路由。卡片前端用共用工具，不要自己再写一遍：

写功能前先在 [SDK 能力表](../sdk-capability-table.md) 搜一次能力名或 API 名：
有公开入口就直接用；没有或不够用，就用补丁补足，不要因为表里没有就停住。

```js
import { createCardKit } from "./hana-card.js";
import { hana } from "./assets/sdk.js";

const kit = createCardKit({
  route: "/api/apps/<你的-app-id>/routes",
  hana,
  errorText: "无法连接到 <你的 App 名>",
});
```

它给到：`get/post/put/del` 调路由（自动把业务错误抛成 Error）、
`setBusy` 按钮忙碌态、`notify` 顶部提示、`setHint` 字段校验、`formatBytes` 等格式化。

三条容易返工的规则：

1. `hana.api.fetch(path)` 里的 path 是**相对 App 路由**的，写 `/state`，
   不要带 `/api/apps/...` 前缀。
2. 后端返回业务失败时用 `{ ok: false, error }`，不要用 HTTP 200 假装成功。
3. 卡片上任何异步按钮都要有忙碌态和失败提示，否则用户会连点。

密钥存在 App 自己的数据目录，不进前端、不进日志、不进仓库。

如果 App 要扫描大量外部文件或生成很多 HTML 预览：

- 把扫描和解析放进只读子进程，目录结果与解析结果在子进程内缓存；
- 一个模板只读一次，解析、健康检查和体积统计共用同一份内容；
- 列表重渲染按稳定 id 复用 DOM，已加载的 iframe 不要跟着重建；
- 同一预览的并发请求合并，详情预览按内容键去重；
- 缩略图预取范围按首屏调整，并给浏览器侧预览缓存设上限。
