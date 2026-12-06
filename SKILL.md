---
name: wf-hana-app
description: "开发 Hana 扩展应用时先走这条：从想清楚做什么、搭骨架、写卡片与后端，到改宿主界面、打包、发版、上商店。触发场景：做个 Hana 扩展、给 Hana 加个卡片/小喇叭/麦克风按钮、把本地脚本做成 Hana App、Hana 插件打包上架。不用于只改已有 App 的一行文案或一个样式。"
license: MIT
metadata:
  version: "0.0.15"
---

# Hana 扩展应用开发

从「想给 Hana 加个东西」到「别人能在商店装上」，一条完整的路。

工作流本身不写 SDK 用法细节，也不写某一类 App 的专用做法。它决定**先做哪一步、这一步算不算完、什么时候必须停下来问**。能力入口查 [SDK 能力表](references/sdk-capability-table.md)，具体怎么写交给对应技能和共用组件库。
> 开工先跑 `py -3 scripts/check_deps.py --bootstrap`：齐全只回一行，缺项按提示装；之后不重复全量检查，真正缺依赖时跑 `--need 名字`。

## 什么时候用

整段按这里走：

- 做一个新的 Hana 扩展应用（有卡片界面、要装进 Hana、可能要上商店）。
- 把已有的本地脚本或小工具改造成 Hana 扩展。
- 移植或复刻一个外部项目，需要持续跟随它的规则包更新。
- 给 Hana 自己的界面加东西：回复下面的按钮、顶栏开关、输入框旁的按钮。
- 已有扩展要发新版本、要上架或更新商店条目。

不走这里，直接找对应技能：

- 只改已有 App 的一行文案、一个颜色、一个间距 —— 直接改。
- 只查 Hana SDK 某个 API 怎么用 —— 读 `hana-app-creator`。
- 只做界面视觉设计，不涉及 Hana 打包与上架 —— 走 `wf-design`。
- 只整理 Git 或只发 Release —— 走 `wf-github-ops`。

## 两条路线，先判断走哪条

大部分扩展只做**卡片路线**：装进 Hana，用户在画布上打开一张卡片操作。
只有必须改动 Hana 自己界面时才走**界面改造路线**：回复下面加按钮、顶栏加开关、
输入框旁加麦克风；这条路多两个阶段，也更容易在 Hana 升级后失效。

判断方法：功能离开 Hana 对话界面也能用，就是卡片路线。只有「用户必须在聊天时顺手点到」才需要改界面。

**入口与界面先推荐，再实现。** 默认搭配：卡片中心放一张入口卡片，详细操作走 E 区
功能面板（`functionPanel.route`）；不要再往 `contributes.settings` 加一个同功能设置页。
纯自动工具可以没有入口，只读展示用卡片本身，必须嵌进聊天才走界面改造。阶段 1 就把
推荐、理由和不采用的其他入口写进方案，跟功能一起让用户确认。

## 开发时先查能力表

开发时先查 [SDK 能力表](references/sdk-capability-table.md)：有公开入口就直接用；
表里没有或不够用，再考虑自建子进程或补丁，并在方案里写清为什么原生不够、生命周期谁负责。

原生优先不是口号：App 自带 `skills/`、`contributes`、`sdk.tools` 都是原生入口；
但原生入口也有边界。比如自带 `skills/` 在 Windows 上会锁住 App 目录，导致更新失败，
所以技能默认独立成包，App 包不带 `skills/`。

## 阶段

| 阶段 | 做什么 | 用哪个技能 | 产出 |
| --- | --- | --- | --- |
| 1 | 想清楚要做什么 | `hana-app-creator` | 一句话目标 + 能力清单 |
| 2 | 搭骨架，先能装上打开 | `hana-app-creator` | 可安装的空壳 App |
| 3 | 定设计契约与承载形式 | `wf-design` + 卡片设计规范 | 界面结构、A1/B1/E/浮窗选择与窄画布方案 |
| 4 | 写后端与卡片 | 直接写，用卡片工具库 | 能跑通的完整功能 |
| 4a | 移植项目：先映射等价能力，再内置上游跟随 | `upstream-sync.mjs` + `UPSTREAM-SYNC.md` | 基线、更新路由、重放、升级 SOP |
| 5 | 改宿主界面（仅界面改造路线） | 智能补丁：`patch/index.mjs` + `patch/smart-patch.js` | 对话界面里的按钮/开关 |
| 6 | 打包并验证能装能用 | 打包与自检工具 | 可安装 zip + 运行页确认新版本 + 验证记录（商店包另带 `.entry.json`） |
| 7 | 上传仓库并发版 | `wf-github-ops` | GitHub 仓库 + Release |
| 8 | 上商店（可选） | `docs/MARKET.md` | `hana-marketplace` 登记 PR |
| 9 | 回沉复用资产（每轮必做） | `HARVEST.md` | 库/组件/脚本/文档更新或结论 |

阶段 1、2、3 结束都要停下来给用户看，确认后再往下。阶段 6 必须真装一次并确认运行页加载新版本，不能只看打包成功。
阶段 4a 只在移植或复刻外部项目时走。先用一个版本把「检查 → 内容覆盖 → 重放」跑通，再进入打包。
先找宿主等价能力（`run_code` / `tools.*` → `codemode`），找不到再缩小范围并写清边界。
上游专属内省换成“先查 Hana 公开 SDK、扩展/应用清单和工具目录”的等价段，加载时追加且不写进 `baseKey`；面板区分“本地基线/已同步上游”，网络失败自动用 `upstream-base.json` 兜底重建，不新增按钮。

## 开发之后：回沉（每轮必做）

做完不等于结束。总结、更新、发版之后都走这一段，把这次多花的时间变成下一次少花的时间：

1. **盘点**：这次新增或改动了哪些候选——可复用逻辑、UI 组件、脚本、排查方法、协议细节。
2. **判断**：只有「跨 App 可能再用」或「同类问题第二次出现」才进库；一次性业务留在 App 里。
3. **泛化**：去掉 App 名、固定路径、端口、用户数据；参数化差异，写清使用边界。
4. **落位**：按类型放进 `vendor/hana-toolkit` 的 `lib/`、`ui/`、`tools/`、`docs/`，不要复制进下一个 App。
5. **验证**：脚本和组件补测试；跑 `npm test`，不接受“应该没问题”。
6. **记账**：更新 `docs/REUSABLE-PARTS.md`；新坑写进 `docs/DEV-NOTES.md`；工具箱有实质变化就升版本。
7. **反哺工作流**：如果这次改变了「先做什么、怎么判断、哪里停」，改本工作流对应阶段，而不是只写一条笔记。

不沉淀：一次性数据、具体用户内容、只对某个 App 成立的配置、还没验证的猜想。

## 我的习惯与红线

见 [habits.md](references/habits.md)。最要紧的六条：

1. **补丁只插入，不改写宿主代码。** 改宿主 JS 会在 Hana 升级后白屏。
2. **一个扩展一套自己的标识。** 注入标记、脚本名、状态文件、端口都不能和别的扩展共用。
3. **没真装过就不算做完。** 打包成功、测试通过、文件已替换，都不等于用户那边加载了新版本。
4. **技能不塞进 App 包。** Windows 下宿主会监听 App 自带的 `skills/`，升级时目录改名报 `EPERM`；技能单独成包，App 才能正常覆盖更新。
5. **卡片破坏操作不用原生对话框。** 用两次点击确认，细节见 `habits-patching.md`。
6. **先判能力边界。** 宿主过滤的列表补丁改不了；见 `docs/STREAMING-TTS.md`。
7. **移植外部项目必须内置上游跟随。** 内容自动覆盖、机制变化只标人工、App 代码单独发版；首次就留基线，不写安装目录。见 `vendor/hana-toolkit/docs/UPSTREAM-SYNC.md`。
8. **入口不重复。** 默认卡片中心做入口、E 区做操作界面；设置中心不再加第二个同功能入口。
补丁碰到宿主输入框按钮时，读 `vendor/hana-toolkit/docs/SMART-PATCH.md`：按 `voice / send / stop`
分角色，只隐藏 `voice`；同一个可见性只留一个设置项；`status()` 要能报双话筒和失效。
计时/实时字数不要交给 `ensure()` 重绘；流式模型按 `protocolId` 判定。

## 共用组件

重复造轮子之前先看这里。这套组件已经内置在 `vendor/hana-toolkit`，
上游在 <https://github.com/hayou2002/hana-toolkit>；下表路径相对 `vendor/hana-toolkit/`。

**界面与卡片组件**

| 需要什么 | 用什么 |
| --- | --- |
| 管理卡片的样子 | `ui/hana-card.css` + `ui/DESIGN.md` |
| 调 App 路由、忙碌态、提示条、两次点击确认、按 id 合并列表 | `ui/hana-card.js` |
| 列表或画廊重渲染时保留节点与 iframe | `ui/keyed-list.js` |
| 缩略预览的缩放、居中与 fallback | `ui/preview-gallery.css` |
| 同类卡片/缩略图叠层，边缘不发毛 | `ui/clean-stack.js` + `ui/clean-stack.css` |
| 卡片中心/应用栈种子与原生悬停 | `lib/card-center-seed.mjs` |
| 只读扫描外部目录的 JSON 行子进程 | `lib/json-worker-client.mjs` + `lib/json-worker-host.mjs` |

**工具与发布**

| 需要什么 | 用什么 |
| --- | --- |
| 往 Hana 界面插按钮（注入） | `patch/index.mjs` + `patch/inject-script.mjs` |
| 输入框旁挂按钮、隐藏原生话筒、模式切换 | `patch/smart-patch.js` + `docs/SMART-PATCH.md` |
| 检查补丁还在不在 | `tools/verify-inject.mjs` |
| 检查应用图标、A/B 页面图标、封面和输入栏图标 | `tools/check-app-icons.mjs` + `docs/ICON-SLOTS.md` |
| 打安装包并预检文件清单 | `tools/pack-app.mjs`，先跑 `--list --json` |
| 打商店包、生成 `.entry.json` | 宿主自带打包脚本 + `docs/MARKET.md` |
| 跟随外部项目的版本、快照与标记段重放 | `lib/upstream-sync.mjs` + `docs/UPSTREAM-SYNC.md` |
| 卡片首屏先回缓存、后台再刷新 | `lib/state-cache.mjs` |
| 开发结束后回沉经验、脚本与组件 | `docs/HARVEST.md` |

更完整的库、组件、脚本和已验证经验见 `docs/REUSABLE-PARTS.md`。

## 资源导航

- [playbook.md](references/playbook.md)：阶段索引；每阶段一句话判据、细节跳转与停点
- [glossary.md](references/glossary.md)：Hana 扩展常用名词
- [RUNTIME-NOTES.md](vendor/hana-toolkit/docs/RUNTIME-NOTES.md)：安装目录、状态缓存、服务发现与回退
- [UI-NOTES.md](vendor/hana-toolkit/docs/UI-NOTES.md)：入口与 E 区搭配、窄面板、滚动条与破坏性操作
- [habits.md](references/habits.md)：补丁、隔离、验证、发布与 Git 检查点
- [environment.md](references/environment.md)：依赖与环境
- [aftercare.md](references/aftercare.md)：做完之后的回沉、沉淀、验证与提交清单
- [sdk-capability-table.md](references/sdk-capability-table.md)：公开 SDK 能力、常用搜索词与补丁缺口
- [UPSTREAM-SYNC.md](vendor/hana-toolkit/docs/UPSTREAM-SYNC.md)：移植外部项目后的版本检测、自动更新与人工适配边界
