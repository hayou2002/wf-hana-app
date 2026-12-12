# Hana v2 App SDK 能力表

> 先查这张表，再读本机 `<HANA_HOME>/artifacts/server/<版本>/APPS.md` 和 SDK 类型。
> 表只做索引；与 APPS.md 冲突时，以 APPS.md 和当前安装版本为准。
> 快照：Hana `1.6.66-beta`（2026-12-12），SDK `packedVersion 1.6.66-beta`。
> Hana 升级后先复核本表与 [市场自检](market-self-check.md)，不要拿旧版文档硬套。

## 新代码的默认入口

- 服务端用 `defineApp(async sdk => ...)`，注册后 await 回执；新代码不直接写 `apply(ctx)`。
- 能用 `sdk.*` 领域方法就用领域方法；`ctx.*` 只用于兼容层或尚未封装的公开接口。
- 先声明 manifest `capabilities` 和 `network`，再调用；`AppSdkError` 不要静默吞掉。
- 卡片前端优先 `@hana/app-sdk/ui`、`app-ui` 或 `components`；不要改宿主 DOM。

## 核心入口

| 需要 | 官方入口 | capability 词 | 说明 |
| --- | --- | --- | --- |
| App 入口 | `defineApp(async sdk => ...)` | — | 从脚手架自带的 `sdk/app-contract/server-client.js` 导入，不依赖宿主 `node_modules` |
| UI 动作 / 模型工具 | `sdk.tools.register` | `app/tools.expose-to-model` | 模型主动调用需要单独授权；按钮点击走 ui-actions，不需要该词 |
| 斜杠命令 | `sdk.commands.register` / `listOwn` | `app/commands.read`（读全部） | 命令注册本身不需要能力词；`all` 目录读取才需要 |
| Hook / 决策 | `sdk.hooks.onDecision` / `sdk.hooks.on` | 每个决策词单独授权；`app/hooks.observe` | 观察生命周期与响应元数据；裁决类词没授权时宿主跳过该 App |
| 用户提问 | `sdk.userInteraction.ask` | — | 阻塞式确认卡，支持表单；`show` 自定义面板见下方输入面板 |
| 工具/命令目录 | `sdk.tools.list` / `sdk.commands.list` | `app/tools.read` / `app/commands.read`（读全部） | 默认 `own` 不需要授权；不返回 handler |
| 能力账本 | `sdk.capabilities.get` / `listAppCapabilities` | — | 只读本 App 的真实授予状态，不返回别的 App |

## 卡片与界面

| 需要 | 官方入口 | capability 词 | 说明 |
| --- | --- | --- | --- |
| 卡片 / 整页 / Function Panel | `contributes.cards`、`realization`、`functionPanel`、`contributes.settings.ui` | — | 卡片内容用 `route` / `embedUrl` / `service` 三选一；整页主卡有独立保护 |
| 打开卡片 / 业务实例 | `hana.cards.open` | — | 同 App 卡片导航；业务实例需要 `minAppVersion >= 0.1021.0` |
| 当前视图 Chrome | `hana.chrome` / `ctx.surfaces` | — | 页面写标题、Tab、动作；后端可写已持久化布局的卡片 |
| 视图状态恢复 | `hana.viewState` | — | 记住滚动、Tab、展开状态；不是业务数据存储 |
| 消息操作按钮 | `contributes.ui.messageActions` | — | 每个 App 至多 2 条；`messages` 只认 assistant/user/all |
| 首页动作 | `contributes.homeActions` | — | 最多 4 项；只调用本 App 的工具，参数静态声明 |
| 输入栏状态/按钮 | `contributes.ui.inputStatus` + `sdk.inputStatus` | `app/input.status` | 宿主负责布局；数量不固定，不要依赖某项一直内联 |
| 输入框上方精灵 | `contributes.ui.companions` | — | 每个 App 至多 2 条；当前锚点 `hana/composer` |
| 全局快捷键 | `contributes.ui.keybindings` / `sdk.shortcuts.register` | `app/ui.keybindings`（动态） | 静态声明不需要单独能力词；动态注册需要 |
| 右键菜单 | `contributes.ui.contextMenus` | `app/session.read-selection`（选中文字） | 只能挂已开放 surface；非法 surface 丢该条并警告 |
| 卡片外框按钮 | `contributes.ui.cardChrome` | — | 每个 App 至多 4 条 |
| 卡片槽 | `contributes.ui.slots` / `slotContributions` | — | `slots` 至多 8 条，`slotContributions` 至多 16 条 |
| 自定义消息卡 | `contributes.messageRenderers` / `sdk.messageRenderers` | `app/ui.message-renderers`（动态） | 静态映射写在 manifest；动态注册需要能力词 |
| 自定义输入面板 | `app/input.panels` + `sdk.userInteraction.show` | `app/input.panels` | 页面从 App 的 `ui/` 路由加载；宿主管确认/拒绝 |
| 输入框提示条 | `sdk.inputBanner.set/dismiss` | — | 非阻塞；每会话每 App 一条 |
| 桌面通知 | `sdk.notifications.show` | `app/notifications.show` | 默认关闭；只支持已连接桌面，不做离线推送 |
| 桌面观察 | `sdk.desktopObserve` | `app/desktop.observe` | 前台应用、窗口标题、去掉 query 的 URL、在场状态；默认拒绝 |
| 卡片录音 | `app/ui.microphone` | `app/ui.microphone` | 授权后宿主才给 iframe 开 `allow="microphone"` |
| 填入输入框 | `sdk.composer.insertText` | `app/session.composer-write` | 只填文本，不触发发送；上限 64 KiB |
| 播放语音/音频 | `sdk.audio.enqueue` / `stop` | `app/audio.play` | 消息按钮朗读时自动切停止态 |

## 会话、Agent 与协作

| 需要 | 官方入口 | capability 词 | 说明 |
| --- | --- | --- | --- |
| 会话操作 | `sdk.sessions`（create/list/get/history/send/append/fork/compact） | `app/sessions.read` / `app/sessions.manage`；跨 App 读还要对应 scope | 用稳定 `sessionId`；`sessionPath` 只是当前定位 |
| 首页会话 | `sdk.sessions.create({ namespace: "home" })` | `app/sessions.home` | 未授权明确失败，不静默退回私有会话 |
| 会话搜索 | `sdk.sessions.search` | `app/sessions.search`（`all`） | 只搜活跃、App 列表可见会话；不返回路径或完整转录 |
| 会话运行控制 | `sdk.sessions.update` / `switchModel` / `stageFile` | `app/session.thinking-level` / `.permission-mode` / `.switch-model` / `.stage-file` | 每项单独授权；一次调用缺任一项就整单失败，不会部分生效 |
| 会话工具选择 | `sdk.sessions.getToolSelection` / `setActiveTools` | `app/session.tools.configure` | 写入是下一轮控制，不打断进行中的请求 |
| 发消息 / 唤醒回合 | `sdk.sessions.send` / `session:send` | `app/session.post-message` / `app/session.start-turn` | 发消息会让模型运行；不要自动发送未确认内容 |
| 读选中文字 | ui-actions `selectionText` | `app/session.read-selection` | 只来自已声明 contextMenu 的点击 |
| Agent / 角色 | `sdk.agents` / `sdk.roles` / `contributes.agentTypes` | `app/agents.read` / `app/agents.manage` | App 创建的 Agent 默认私有；角色仅供参考，不复制到全局 |
| MCP 管理 | `sdk.mcp`（list/get/update/setEnabled/removeData） | `app/mcp.read` / `app/mcp.manage` / `app/mcp.provide` | 自有读取不需要跨 App 授权；写入都要 manage |
| 跨 App 数据 | `sdk.publicData` | `app/public-data.publish` / `.read` | 仅本地 Hana 内共享；不发布到互联网，停止后快照消失 |
| 跨 App 自定义服务 | `sdk.bus.handle` / `sdk.bus.request`（`app:<appId>/method`） | `app/services.provide` / `app/services.call` | 参数与结果是 JSON；跨 App 调用还要求被调方 `allowCrossApp: true` |
| ContextLoom | `sdk.loom.append` / `retract` | `app/loom.produce`；外发记忆另在桌面设置授权 | 事件流，不是 KV；样本与 schema 在 manifest 声明 |
| 外部闲聊桥 | `sdk.casualDriver` | `app/casual.driver.use` 等 | 适合 QQ/Telegram 等；不要自建第二套会话存储 |

## 窗口、实例与工作区

| 需要 | 官方入口 | capability 词 | 说明 |
| --- | --- | --- | --- |
| App 自有原生窗口 | `sdk.windows` | `app/windows.manage` | 页面先 `hana.ready()`；窗口消息是 App 自己的 JSON 协议 |
| 隔离多扩展环境 | `sdk.environments` | `app/environments.manage` | 暂存、审查、启停扩展；不是正式安装目录 |
| App 运行实例 | `sdk.instances` | 按具体入口申请 | 独立数据根；窗口和实例可以互不绑定 |
| 宿主工作区 / Chat / Preview | `sdk.surfaces` | 按具体入口申请 | `openHost` + `HostSurface`；不要重建宿主节点或猜 token |

## 模型、媒体与 Provider

| 需要 | 官方入口 | capability 词 | 说明 |
| --- | --- | --- | --- |
| 模型目录 | `sdk.models.listAvailable` | `app/models.read` | 只给公开元数据，不带凭据 |
| 工具型推理 | `sdk.models.utility` | `app/models.infer` | 替代已退役的 `model:sample-text` / `utility:call-text` |
| 流式推理 | `sdk.models.streamEvents` | `app/models.infer` | 保留 `done.assistant` 与连续性签名 |
| 图片/视频/语音/音频 | `sdk.media` / `ctx.media` | `app/media.generate` | 语音合成、音频生成、ASR 是不同能力，不要混用 |
| 媒体 Provider | `contributes.providers` + `sdk.media.registerAdapter` | `app/media.provide` | 静态声明只负责身份；真实模型运行期注册 |
| 媒体任务 | `sdk.media.listTasks` / `getTask` / `getTaskResources` / `updateTask` / `cancelTask` | `app/media.tasks.manage`；跨 App 加 `.read-all` / `.manage-all` | 自有任务默认可读；取文件资源仍要 `app/resources.read` |
| 原生模型 Provider | `contributes.nativeProviders` + `sdk.providers.register` | `app/provider.provide` / `.auth` / `.auth.environment` | 必须实现真实异步流，不碰宿主引擎 |
| Provider 凭据 | `sdk.providers.getCredentials` | `app/provider.credentials.read` | 只读自己 Provider 的可用凭据；刷新令牌不暴露 |
| 用量 | `sdk.usage.list` | `app/usage.read` | 只给归一化 token/费用；不含请求正文、头或路径 |
| HTML → PDF | `sdk.render.htmlToPdf` | `app/render.pdf` | 走宿主管线，不自己拉起无约束浏览器 |

## 任务、运行时与数据

| 需要 | 官方入口 | capability 词 | 说明 |
| --- | --- | --- | --- |
| 持久后台任务 | `sdk.tasks` | `app/tasks.manage`；唤醒回合再加 `app/session.start-turn` | 任务绑定稳定 handler；不要在 setup 里创建定时任务 |
| 托管 Node / 本机程序 | `sdk.runtime` / `connectAppRuntime` | `app/runtime.execute` + `app/runtime.native` 或 `.local-machine` + `app/runtime.network` | 新 App 优先 `activation.mode: "on-demand"`；`local-machine` 不是沙箱 |
| 调自己的托管服务 | `sdk.runtime.fetch` | — | origin 由宿主固定到本 App 服务，不是任意本机/外网请求 |
| 查外部可执行文件 | `sdk.process.resolveExecutable` | `app/process.spawn` | 只返回路径与 mtime/size，不扩大文件权限 |
| App 路由 | `sdk.routes.register` / `routes/` | — | 路由鉴权由宿主签发；不要自己造 token |
| 出站网络 | `sdk.network.fetch` + manifest `network` | — | 有 `allowedHosts` 闸门；没有声明就会拒绝 |
| App 存储 | `sdk.storage.global` / `sdk.storage.agent(id?)` | — | 只有 `global` 与 `agent` 两个 v2 scope；不要再写 v1 扁平 API |
| 配置 / 启动参数 | `sdk.config` / `sdk.launchArgs` + `contributes.settings` / `cliFlags` | — | 配置在 App loaded 后读；启动参数只读本 App 快照 |
| 资源与文档 | `sdk.resources` / `sdk.documents` / `hana.resources` / `hana.document` | `app/resources.read` / `app/resources.write` | 文档绑定的 `documentAccess` 由宿主签发，不能拿模型给的路径当授权 |
| 本地桌面事件 | `sdk.appEvents.emit` | `app/events.emit` | 只到本机桌面 `app_event` 通道，不到远端连接 |
| 主题 | `hana.themes.custom` | `app/themes.read` / `.manage` / `.apply` | 只允许宿主登记的 CSS 变量，不接受任意 CSS |

## 当前没有公开入口

| 能力 | 现状 | 替代 |
| --- | --- | --- |
| 顶栏按钮 | 没有公开 `topbarActions` | 用 `inputStatus` / `messageActions` / `companions`；确实需要再提 issue |
| 替换宿主原生话筒 | 没有官方替换入口 | 用 `app/ui.microphone` + 自己的卡片/输入栏 UI |
| 改宿主输入框结构 | 不属于公开 SDK | 用 `sdk.composer.insertText` 写入 |
| 静默安装技能/扩展 | 没有安装 API | 随包 `skills/` 或提示用户安装 |
| 修改宿主渲染层 | 不属于公开 SDK | 市场包禁止；补丁只用于试验/本地 |
| `contributes.sessionTabs` | 不存在 | 用卡片/整页/Function Panel 的现有入口 |
| `chat.surface` / `hana.native` | 永久退役，不是缺口 | 不要尝试恢复 |

## 高权限词（申请前先想清）

- `app/process.spawn`：能跑任意本机命令；市场 PR 要逐项说明用途。
- `app/runtime.execute` / `app/runtime.native` / `app/runtime.local-machine` / `app/runtime.network`：托管进程与外部网络边界不同，`local-machine` 没有文件系统隔离。
- `app/ui.microphone`：会打开 iframe 麦克风；README 要写录音用途和数据去向。
- `app/session.composer-write` / `app/session.post-message` / `app/session.start-turn`：会写输入框或触发模型回合，必须由明确用户动作触发。
- `app/models.infer` / `app/media.generate`：会消耗模型或媒体额度；要显式用户动作。
- `app/resources.read` / `app/resources.write`：文件读写；只申请实际需要的范围。
- `app/desktop.observe`：读取本机前台应用、窗口标题和网址；默认拒绝，必须单独授权。
- `app/windows.manage` / `app/environments.manage`：创建原生窗口或隔离环境；属于高影响 UI/进程能力。
- `app/tasks.manage` / `app/mcp.manage` / `app/agents.manage` / `app/public-data.publish`：能改长期状态或跨 App 数据，按最小权限申请。

## 常用搜索词

`defineApp`、`sdk.tools`、`sdk.routes`、`sdk.network.fetch`、`sdk.config`、`sdk.storage`、
`sdk.sessions.search`、`sdk.agents`、`sdk.tasks`、`sdk.runtime`、`sdk.runtime.fetch`、
`sdk.media`、`sdk.models.utility`、`sdk.providers`、`sdk.publicData`、`sdk.casualDriver`、
`sdk.mcp`、`sdk.documents`、`sdk.notifications`、`sdk.inputStatus`、`sdk.inputBanner`、
`contributes.cards`、`functionPanel`、`messageActions`、`inputStatus`、`companions`、
`app/input.panels`、`app/runtime.native`、`app/runtime.local-machine`、`app/process.spawn`、
`sdk.windows`、`sdk.environments`、`sdk.instances`、`sdk.surfaces`、`sdk.desktopObserve`、
`sdk.loom`、`contributes.homeActions`、`app/services.provide`、`activation.mode`、`minAppVersion`。

## 怎么用

1. 按功能或 API 名搜这张表。
2. 有官方入口：按 `hana-app-creator` 对应 reference 接，并声明 capability 词。
3. 没有官方入口：先组合现有入口；仍不够就按 [能力缺口流程](capability-gaps.md) 记录并提 issue，市场包不要用补丁绕过。
4. Hana 升级后：先读新 `APPS.md` 与 `hana-app-creator/assets/sdk/source-manifest.json`，再更新本表和 `market-self-check.md`。
