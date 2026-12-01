---
name: wf-hana-app
description: "开发 Hana 扩展应用时先走这条：从想清楚做什么、搭骨架、写卡片与后端，到改宿主界面、打包、发版、上商店。触发场景：做个 Hana 扩展、给 Hana 加个卡片/小喇叭/麦克风按钮、把本地脚本做成 Hana App、Hana 插件打包上架。不用于只改已有 App 的一行文案或一个样式。"
license: MIT
metadata:
  version: "0.2.3"
---

# Hana 扩展应用开发

从「想给 Hana 加个东西」到「别人能在商店装上」，一条完整的路。

工作流本身不写 SDK 用法细节，也不写某一类 App 的专用做法。它决定**先做哪一步、
这一步算不算完、什么时候必须停下来问**；能力入口查
[SDK 能力表](references/sdk-capability-table.md)，具体怎么写交给对应技能和共用组件库。

## 什么时候用

整段按这里走：

- 做一个新的 Hana 扩展应用（有卡片界面、要装进 Hana、可能要上商店）。
- 把已有的本地脚本或小工具改造成 Hana 扩展。
- 给 Hana 自己的界面加东西：回复下面的按钮、顶栏开关、输入框旁的按钮。
- 已有扩展要发新版本、要上架或更新商店条目。

不走这里，直接找对应技能：

- 只改已有 App 的一行文案、一个颜色、一个间距 —— 直接改。
- 只查 Hana SDK 某个 API 怎么用 —— 读 `hana-app-creator`。
- 只做界面视觉设计，不涉及 Hana 打包与上架 —— 走 `wf-design`。
- 只整理 Git 或只发 Release —— 走 `wf-github-ops`。

## 两条路线，先判断走哪条

大部分扩展只做**卡片路线**：装进 Hana，用户在画布上打开一张卡片操作。

只有必须改动 Hana 自己界面时才走**界面改造路线**：回复下面加按钮、顶栏加开关、输入框旁加麦克风。这条路多两个阶段，也更容易在 Hana 升级后失效。

| 你要的效果 | 路线 | 走到哪结束 |
| --- | --- | --- |
| 用户打开一张卡片，配置和使用 | 卡片路线 | 阶段 6 |
| 要把按钮/开关嵌进 Hana 对话界面 | 界面改造路线 | 阶段 8 |

判断方法：如果功能离开 Hana 对话界面也能用，就是卡片路线。只有「用户必须在聊天时顺手点到」才需要改界面。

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
| 5 | 改宿主界面（仅界面改造路线） | 智能补丁组件 | 对话界面里的按钮/开关 |
| 6 | 打包并验证能装能用 | 打包与自检工具 | 可安装 zip + 验证记录（商店包另带 `.entry.json`） |
| 7 | 上传仓库并发版 | `wf-github-ops` | GitHub 仓库 + Release |
| 8 | 上商店（可选） | `docs/MARKET.md` | `hana-marketplace` 登记 PR |

阶段 1、2、3 结束都要停下来给用户看，确认后再往下。阶段 6 必须真装一次，不能只看打包成功。

## 我的习惯与红线

见 [habits.md](references/habits.md)。最要紧的三条：

1. **补丁只插入，不改写宿主代码。** 改宿主 JS 会在 Hana 升级后白屏。
2. **一个扩展一套自己的标识。** 注入标记、脚本名、状态文件、端口都不能和别的扩展共用。
3. **没真装过就不算做完。** 打包成功、测试通过都不等于用户那边能用。
4. **技能不塞进 App 包。** Windows 下宿主会监听 App 自带的 `skills/`，升级时目录改名报 `EPERM`；技能单独成包，App 才能正常覆盖更新。

## 依赖与环境

见 [environment.md](references/environment.md)。核心依赖是 Node 20+ 和本机的 Hana 安装目录。

## 共用组件

重复造轮子之前先看这里。这套组件已经抽出来单独维护，源码在 `toast/HANA`，
远端在 <https://github.com/hayou2002/hana-toolkit>。

| 需要什么 | 用什么 |
| --- | --- |
| 管理卡片的样子 | `ui/hana-card.css` + `ui/DESIGN.md` |
| 调 App 路由、按钮忙碌态、提示条 | `ui/hana-card.js` |
| 列表或画廊重渲染时保留节点与 iframe | `ui/keyed-list.js` |
| 缩略预览的缩放、居中与 fallback | `ui/preview-gallery.css` |
| 同类卡片/缩略图叠层，边缘不发毛 | `ui/clean-stack.js` + `ui/clean-stack.css` |
| 卡片中心/应用栈种子与原生悬停 | `lib/card-center-seed.mjs` |
| 只读扫描外部目录的 JSON 行子进程 | `lib/json-worker-client.mjs` + `lib/json-worker-host.mjs` |
| 往 Hana 界面插按钮 | `patch/` |
| 检查补丁还在不在 | `tools/verify-inject.mjs` |
| 看 Hana 现在的界面结构 | `tools/probe-renderer.mjs` |
| 检查应用图标、A/B 页面图标、封面和输入栏图标 | `tools/check-app-icons.mjs` + `docs/ICON-SLOTS.md` |
| 打安装包并预检文件清单 | `tools/pack-app.mjs`，先跑 `--list --json` |
| 打商店包、生成 `.entry.json` | 宿主 `scripts/extension-pack.mjs` + `toast/HANA/docs/MARKET.md` |
| 避免 App 更新被锁、技能分发与子进程生命周期 | `toast/HANA/docs/APP-UPDATE-SAFETY.md` |

更完整的库、组件、脚本和已验证经验见 `toast/HANA/docs/REUSABLE-PARTS.md`。

## 资源导航

- [playbook.md](references/playbook.md)：每个阶段的接手、交出、判据、停点与具体命令
- [habits.md](references/habits.md)：补丁、隔离、验证、发布与 Git 检查点
- [environment.md](references/environment.md)：依赖与环境
- [sdk-capability-table.md](references/sdk-capability-table.md)：公开 SDK 能力、常用搜索词与补丁缺口
