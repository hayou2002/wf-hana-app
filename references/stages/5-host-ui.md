# 阶段 5 · 接入宿主界面（市场轨道）/ 补丁试验（例外）

**接手**：功能已跑通的 App，阶段 1 已记录轨道判断和能力清单。

**交出**：

- 市场轨道：通过官方贡献点出现在对话界面或输入栏，点击有效，权限被拒时有可解释状态。
- 补丁试验轨道：一个标记为 `experimental` 的最小补丁原型，外加能力缺口记录。

**判据**：

- 市场轨道：没有改宿主文件、没有注入脚本；`GET /api/apps/ui-contributions` 能看到声明；
  重启后入口还在；权限撤销后不崩。
- 补丁试验轨道：补丁只在本机生效；`docs/CAPABILITY-GAPS.md` 写清碰到的宿主行为、
  需要的官方能力、issue 链接和迁移条件。

**停点**：市场轨道入口在真实对话里点一次；补丁原型单独给用户确认，并明确“不可投稿”。

## 市场轨道：只用官方入口

先读本机 `<HANA_HOME>/artifacts/server/<版本>/APPS.md` 的「贡献一个 UI 入口」
和「输入栏按钮与状态」两节，再按需要选入口：

| 需要 | 官方入口 | 边界 |
| --- | --- | --- |
| 消息操作行按钮 | `contributes.ui.messageActions` | 每个 App 至多 2 条；`messages` 只认 assistant/user/all |
| 输入栏状态或按钮 | `contributes.ui.inputStatus` + `sdk.inputStatus.set/remove`，能力 `app/input.status` | 宿主负责布局与主题；不接受 HTML / 任意样式 / iframe；数量不固定，不要依赖某项一直内联 |
| 输入框上方精灵 | `contributes.ui.companions` | 每个 App 至多 2 条；锚点 `hana/composer` |
| 全局快捷键 | `contributes.ui.keybindings` 或 `sdk.shortcuts.register` | 命中后走同一条 ui-actions 通道 |
| 右键菜单 | `contributes.ui.contextMenus` | 只能挂宿主已开放的 surface |
| 卡片外框按钮 | `contributes.ui.cardChrome` | 每个 App 至多 4 条 |
| 自己卡片上的槽 | `contributes.ui.slots` / `slotContributions` | `slots` 至多 8 条，`slotContributions` 至多 16 条 |
| 卡片内录音 | `app/ui.microphone` | 授权后宿主才给 iframe 开 `allow="microphone"` |
| 把听写/草稿填入输入框 | `sdk.composer.insertText` + `app/session.composer-write` | 只填文本，不触发发送；文本上限 64 KiB |
| 播放语音/音频 | `sdk.audio.enqueue` / `stop` + `app/audio.play` | 消息按钮朗读时会自动切停止态 |
| 自定义输入面板 | `app/input.panels` + `sdk.userInteraction.ask/show` | 页面从 App 的 `ui/` 路由加载；宿主管确认/拒绝 |
| 输入框上方提示条 | `sdk.inputBanner.set/dismiss` | 不阻塞；每会话每 App 一条 |
| 桌面通知 | `sdk.notifications.show` + `app/notifications.show` | 默认关闭，只支持已连接桌面 |
| 首页动作 | `contributes.homeActions` | 最多 4 项；只调用本 App 的工具，参数静态声明 |
| 设置页 | `contributes.settings.schema` 或 `contributes.settings.ui` | 基础开关优先用 schema，不要为开关单开路由 |

实现要点：

- 新代码用 `sdk.inputStatus` / `sdk.notifications` / `sdk.userInteraction` / `sdk.composer` / `sdk.audio`；`ctx.*` 旧写法只用于兼容层。
- 声明了能力词才调用对应 API；被拒时显示“缺少哪个权限、去哪里开”，不要静默失败。
- 入口文案、图标、禁用态和权限态都要有；不要只做 happy path。
- 同一功能不要同时放输入栏、消息按钮和设置页三个入口；默认卡片中心 + E 区。
- 需要顶栏按钮、替换宿主原生话筒按钮、改宿主输入框结构：这些没有官方入口，
  走 [能力缺口流程](../capability-gaps.md)，不要补丁上市场。

## 补丁试验轨道（例外）

只有同时满足下面三条才允许：

1. 官方 `APPS.md` / SDK 确实没有入口，现有官方组合也不够；
2. 阶段 1 已记录缺口，用户明确同意先用补丁验证；
3. 补丁只在本机/试验环境使用，不发布、不投市场、不发给普通用户。

补丁仍按 [habits-patching.md](../habits-patching.md) 的技术红线做：

- 只插入，不改写宿主 JS/HTML/CSS；按锚点定位，不认带 hash 的文件名。
- 一个扩展一套标识：注入标记、脚本名、状态文件、端口都不共用。
- 观察 DOM 要幂等；按稳定标识记状态；替换脚本后完全退出 Hana 再验收。
- 破坏性操作不用原生 `confirm` / `prompt`。

补丁做完必须补三件事：

1. 在 App 的 `docs/CAPABILITY-GAPS.md` 填一行：功能、碰到的宿主行为、
   需要的官方能力词/入口、现有替代、issue、迁移条件。
2. 按 [能力缺口流程](../capability-gaps.md) 提 issue；只写 Spec，不写实现或代码。
3. 在补丁入口和 README 标 `experimental` / `local-only`，写清“不可上市场”。

## 迁移回市场轨道

官方入口落地后：

1. 删除补丁注入、状态文件和相关启动逻辑。
2. 改用官方 `contributes.ui.*`、`sdk.composer.insertText`、`sdk.audio`、`sdk.inputStatus`、`sdk.notifications`。
3. 重跑 [市场自检](../market-self-check.md) 和 `check_market_ready.py`。
4. 更新 `docs/CAPABILITY-GAPS.md` 的状态和 issue 链接，再发新版本。

## 验收命令

市场轨道看贡献表：

```bash
curl http://127.0.0.1:<端口>/api/apps/ui-contributions
```

补丁试验轨道才用：

```bash
node <技能目录>/vendor/hana-toolkit/tools/probe-renderer.mjs
node <技能目录>/vendor/hana-toolkit/tools/verify-inject.mjs --check <app-id>=data-hana-<app-id>-ui
```
