# Hana v2 App SDK 能力表

> 先查这张表，再读本机 `<HANA_HOME>/artifacts/server/<版本>/APPS.md` 和 SDK 类型。
> 表只做索引；与 APPS.md 冲突时，以 APPS.md 和当前安装版本为准。
> 快照：Hana 1.6.30（2026-12-07）。Hana 升级后先复核，再使用。

## 官方能力（优先用）

| 需要 | 官方入口 | capability 词 | 说明 |
| --- | --- | --- | --- |
| 卡片界面 | `contributes.cards` + `ui/*.html` | — | App 主界面；卡片内可录音、展示结果、配置 |
| App 路由 | `ctx.routes.register()` | — | App 自己的后端 API、任务、配置、转发 |
| App 存储 | `ctx.storage.global` / `storage.agent()` | — | 保存方案、密钥、设置 |
| 出站请求 | `ctx.network.fetch` + `manifest.network.allowedHosts` | — | 调云端 ASR/TTS；域名写进白名单 |
| 子进程 | `ctx.process.resolveExecutable` + `app/process.spawn` | `app/process.spawn` | 高权限；默认关，授权后下次启动生效 |
| 消息操作按钮 | `contributes.ui.messageActions` | — | AI/用户消息下方按钮，至多 2 条 |
| 输入栏状态/按钮 | `contributes.ui.inputStatus` + `ctx.inputStatus.set/remove` | `app/input.status` | 输入栏下方状态或按钮；宿主负责布局 |
| 输入框上方精灵 | `contributes.ui.companions` | — | 锚点 `hana/composer`，至多 2 条 |
| 全局快捷键 | `contributes.ui.keybindings` | — | 命中后走 ui-actions 调工具 |
| 右键菜单 | `contributes.ui.contextMenus` | — | 只能挂已开放 surface |
| 卡片外框按钮 | `contributes.ui.cardChrome` | — | 至多 4 条 |
| 卡片槽 | `contributes.ui.slots` / `slotContributions` | — | `slots` 至多 8，`slotContributions` 至多 16 |
| 卡片内录音 | `app/ui.microphone` | `app/ui.microphone` | 授权后宿主给 iframe 开 `allow="microphone"` |
| 填输入框 | `ctx.composer.insertText` | `app/session.composer-write` | 只填文本，不触发发送；上限 64 KiB |
| 播放音频 | `ctx.audio.enqueue` / `stop` | `app/audio.play` | 朗读消息时按钮自动切停止态 |
| 发消息 | `ctx.bus.request("session:send")` / `sdk.sessions` | `app/session.post-message` | 会进模型，按会话权限检查 |
| 读选中文字 | ui-actions `selectionText` | `app/session.read-selection` | 首次携带会弹授权 |
| 读写资源 | `ctx.resources.*` | `app/resources.read` / `app/resources.write` | 文件打开、选择、保存 |
| 打开外链/剪贴板 | `hana.external.open` / `hana.clipboard.writeText` | `app/ui.open-external` / `app/ui.clipboard-write` | 卡片 iframe 宿主能力 |
| 媒体 Provider | `contributes.providers` + `ctx.media.registerAdapter` | `app/media.provide` | 图片/视频/语音/音频生成 |
| 媒体生成 | `ctx.media.*` | `app/media.generate` | 调宿主媒体管线 |
| 模型目录/推理 | `ctx.media` / `ctx.bus.request("model:list")` | `app/models.read` / `app/models.infer` | 只给公开元数据；推理要显式授权 |
| 供应商凭据 | `ctx.credentials` / `provider:credentials` | 新代码优先 `ctx.credentials` | 只给自己的 Provider |
| 通知 | `ctx.notifications.show` | `app/notifications.show` | 桌面系统通知，默认关 |
| 用量 | `ctx.bus.request("usage:list")` | `app/usage.read` | 只给归一化 token/费用 |
| 生命周期钩子 | `ctx.hooks.on("agent/settled", ...)` | — | 回复结束后自动处理 |
| 模型行为提示 | `sdk.hooks.onDecision("agent/before-start")` | `app/hooks.agent-before-start` | 每轮系统提示追加规则 |

## 官方 UI 入口边界

| 入口 | 限制 |
| --- | --- |
| `messageActions` | 至多 2 条；`messages` 只认 assistant/user/all；`toolName` 必须已注册 |
| `inputStatus` | 不接受 HTML、任意样式或 iframe；图标只认宿主名或 `ui/` 下静态图片 |
| `companions` | 至多 2 条；锚点由宿主定，不要自己找 DOM |
| `cardChrome` | 至多 4 条；目标二选一，不能同时写两种 |
| `slots` / `slotContributions` | 槽位位置由宿主定；`slot` 不能以 `hana/` 开头 |
| `contextMenus` | 只能挂已开放 surface；非法 surface 丢条并警告 |

## 当前没有官方入口

| 能力 | 现状 | 市场轨道怎么做 |
| --- | --- | --- |
| 顶栏按钮 | 没有公开 `topbarActions` | 用 `inputStatus` / `messageActions` / `companions` 替代；确实需要就提 issue |
| 替换宿主原生话筒按钮 | 没有官方替换入口 | 用 `app/ui.microphone` + 自己的卡片/输入栏 UI；不要改宿主 |
| 改宿主输入框结构 | 不属于公开 SDK | 不做；用 `ctx.composer.insertText` 写入 |
| 自定义 ASR Provider | 公开 adapter 类型不含 `speechRecognition` | 用宿主已有 ASR，或提 issue；不要伪造 adapter |
| 静默安装技能/扩展 | 没有安装 API，沙箱只写 `app-data` | 随包 `skills/` 或提示用户安装；见 `skills-packaging.md` |
| 修改宿主渲染层 | 不属于公开 SDK | 市场包禁止；补丁只用于试验/本地 |

## 官方开发中（关注更新）

| 能力 | 状态 | 现在怎么做 |
| --- | --- | --- |
| `contributes.providers[].icon` | 官方正在补：包内 `ui/` 相对路径静态图标 | 先不用；关注 Hana / App SDK 更新，更新后切正式写法 |
| `contributes.providers[].capabilities.media.speechRecognition` | 官方正在补：静态声明语音识别能力 | 先用宿主已有 ASR；不要伪造 adapter 或绕路 |

这两项来自 2026-12-06 的 PR #219 / #220 审核反馈；官方说会随近期宿主与 SDK
更新开放。开放后删掉绕路实现，按 `APPS.md` 的正式字段接入。

## 高权限词（申请前先想清）

- `app/process.spawn`：能跑任意本机命令；市场 PR 要逐项说明用途。
- `app/ui.microphone`：会打开 iframe 麦克风；README 要写录音用途和数据去向。
- `app/session.composer-write`：能写用户输入框；不要静默覆盖用户草稿。
- `app/session.post-message`：会触发模型回合；不要自动发送用户没确认的内容。
- `app/models.infer`：会消耗模型额度；要显式用户动作。
- `app/resources.read` / `app/resources.write`：文件读写；只申请实际需要的。

## 常用搜索词

`contributes.cards`、`ctx.routes`、`sdk.storage`、`sdk.network.fetch`、
`process.spawn`、`messageActions`、`inputStatus`、`keybindings`、`companions`、
`contextMenus`、`cardChrome`、`slots`、`slotContributions`、`inputPanel`、
`session:*`、`agent/settled`、`agent/before-start`、`registerAdapter`、
`registerCapabilitySource`、`transcribeAudio`、`listSpeechRecognitionProviders`、
`addModel`、`provider:credentials`、`ctx.composer.insertText`、`ctx.audio`、
`app/ui.microphone`、`app/session.composer-write`、`app/audio.play`。

## 怎么用

1. 按功能或 API 名搜这张表。
2. 有官方入口：直接按 `hana-app-creator` 的样例接，并声明对应 capability 词。
3. 没有官方入口：先试组合现有入口；仍不够就按 [能力缺口流程](capability-gaps.md)
   记录并提 issue；市场包不要用补丁绕过。
4. Hana 升级后：先读新 `APPS.md`，再更新本表和 `market-self-check.md`。
