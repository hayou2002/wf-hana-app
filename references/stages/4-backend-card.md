# 阶段 4 · 写后端与卡片（详细步骤）

**接手**：确认过的结构方案 + 空壳 App。

**交出**：后端路由、卡片界面、密钥与配置的存取。

**判据**：路由能单独调通并返回 `ok`；按钮都有忙碌态和失败提示；密钥不进前端与日志；
关掉重开 Hana 后配置还在。

**停点**：用户试用一次，确认行为对再进入打包。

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
4. 浮层或下拉菜单用页面级 `scroll` 关闭时，监听里先排除 `menu.contains(event.target)`，
   并给菜单加 `overscroll-behavior: contain`；否则用户滚菜单会被当成外部滚动，菜单立刻关闭。

密钥存在 App 自己的数据目录，不进前端、不进日志、不进仓库。

如果 App 要扫描大量外部文件或生成很多 HTML 预览：

- 把扫描和解析放进只读子进程，目录结果与解析结果在子进程内缓存；
- 一个模板只读一次，解析、健康检查和体积统计共用同一份内容；
- 列表重渲染按稳定 id 复用 DOM，已加载的 iframe 不要跟着重建；
- 同一预览的并发请求合并，详情预览按内容键去重；
- 缩略图预取范围按首屏调整，并给浏览器侧预览缓存设上限。

## 移植 PTC / run_code 类项目

先做能力映射，再决定移植范围：

- 上游的 `run_code` + `tools.*` 先找 Hana `codemode`：QuickJS 脚本、`tools.<name>`、
  `searchTools()`、`Promise.allSettled`、`store()` / `load()` 都是同类能力。
- 上游 600 秒审批超时不能照搬；Hana 默认 60 秒、最长 120 秒，交互式工具直接调用。
- `tool_call_mode` 是 Agent 配置，不是提示词；PTC 类底板在创建、套用、重放时都要写 `full`。
- 派生底板复用基础底板时，同步先更新基础覆盖层，再重算派生 `baseKey`，否则覆盖层会判过期。
- 单个 `codemode` 脚本控制在 120 秒内；长任务拆成多个脚本，每个脚本先落盘中间结果，
  下一次从结果继续。交互式工具直接调用，不要塞进脚本。
- 上游专属内省（如 `cordis` / `dsh-doc`）清洗时保留“交付/内省”纪律，换成宿主等价段：
  先查 Hana 公开 SDK、扩展/应用清单和工具目录，不猜 API。
- 等价段在加载底板时追加，不写进上游基线或 `baseKey`；这样改等价段不会让已有覆盖层失效。
- 面板区分「只有安装包基线」和「已同步上游」：前者显示“本地基线 · 待同步上游”，
  后者才显示“已对齐”。网络失败时做成自动兜底：用 `upstream-base.json` 重建覆盖层，
  不重放角色；覆盖层缺失或损坏才显示“网络不可用 · 本地基线”，本来有效时只在本次提示，
  不改面板状态；不新增按钮。
