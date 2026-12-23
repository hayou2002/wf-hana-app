---
name: wf-hana-app
description: "开发 Hana 扩展应用时先走这条：先判定市场轨道或补丁试验轨道，再查官方能力、搭骨架、写卡片与后端、接入官方界面、打包自检、发版上商店。触发场景：做个 Hana 扩展、给 Hana 加个卡片/小喇叭/麦克风按钮、把本地脚本做成 Hana App、Hana 插件打包上架。不用于只改已有 App 的一行文案或一个样式。"
license: MIT
metadata:
  version: "0.0.17"
---

# Hana 扩展应用开发

从「想给 Hana 加个东西」到「别人能在商店装上」，一条完整的路。

工作流不写 SDK 用法细节，也不写某一类 App 的专用做法。它决定**先做哪一步、这一步算不算完、什么时候必须停下来问**。能力入口查 [SDK 能力表](references/sdk-capability-table.md)，具体写法交给 `hana-app-creator` 和共用组件库。

> 当前基线：Hana `1.6.66-beta`，App SDK `packedVersion 1.6.66-beta`。Hana 升级后先读本机 `<HANA_HOME>/artifacts/server/<版本>/APPS.md` 和 `hana-app-creator/assets/sdk/source-manifest.json`，再复核能力表；不要拿旧版 SDK 文档硬套。
> 首次使用本工作流时可跑一次 `py -3 scripts/check_deps.py --bootstrap`；之后按命中的阶段检查缺失依赖，不重复全量扫描，真正缺依赖时跑 `--need 名字`。

## 什么时候用

整段按这里走：

- 做一个新的 Hana 扩展应用（有卡片界面、要装进 Hana、可能上市场）。
- 把已有本地脚本或小工具改造成 Hana 扩展。
- 移植或复刻外部项目，需要持续跟随它的规则包更新。
- 给 Hana 自己的界面加东西：回复下面的按钮、输入栏状态、输入框旁的按钮。
- 已有扩展要发新版本、要上架、要处理审核反馈。

不走这里，直接找对应技能：只改文案/颜色/间距直接改；只查 SDK API 读 `hana-app-creator`；只做视觉设计走 `wf-design`；只整理 Git 或只发 Release 走 `wf-github-ops`。

## 先选轨道：市场优先，补丁例外

**默认市场轨道。** 先按官方能力做；能上市场、能分享、能发 Release。只有官方确实没有、又必须先做出来验证需求时，才进补丁试验轨道。

| 轨道 | 什么时候走 | 规则 | 出口 |
| --- | --- | --- | --- |
| 市场轨道（默认） | 要上架、分享、发 Release | 只用官方 `contributes` / SDK；禁止补丁、`server-info.json`、绕过隔离 | 市场自检通过 → 打包 → Release → PR |
| 补丁试验轨道（例外） | 官方入口缺失或不够，需要先做出来 | 补丁只做最小验证；标 `experimental`；不进 Release / 市场 | 记录缺口 → 提 issue → 官方入口落地后迁回市场 |

判断只看一句：**官方 `APPS.md` / SDK 里有没有能完成这件事的入口？** 有就直接用；没有就记录缺口，必要时先用补丁验证，再把缺口变成 issue。补丁不是终点，是能力缺口的证据。

## 开发前先查官方能力

1. 读本机 `<HANA_HOME>/artifacts/server/<版本>/APPS.md`，以当前安装版本为准；Hana 升级后先复核。
2. 查 [SDK 能力表](references/sdk-capability-table.md)，按功能或 API 名搜索。
3. 搜 `liliMozi/openhanako` 现有 issue，避免重复提缺口。
4. 先按功能域找官方入口：工具/命令/Hooks；卡片/整页/Function Panel；消息按钮/输入栏/companions/输入面板/横幅/通知；会话/Agent/角色/MCP；模型/媒体/Provider；后台任务/托管运行时；资源/文档/跨 App 数据；原生窗口/隔离实例/工作区。
5. 新代码默认 `defineApp(async sdk => ...)` + `sdk.*` 领域方法；`ctx.*` 只用于兼容层或尚未封装的公开接口。
6. 仍不够：按 [能力缺口流程](references/capability-gaps.md) 记录、提 issue；市场包不得用补丁绕过。官方 Creator 的分层参考按需读，路由见 [官方参考路由](references/official-references.md)；窗口/实例/Builder 看 `builder.md`，不要整本加载。

## 阶段

**核心阶段**

| 阶段 | 做什么 | 用哪个技能 | 产出 |
| --- | --- | --- | --- |
| 1 | 想清楚要做什么 | `hana-app-creator` | 一句话目标 + 能力映射表（入口/capability/缺口）+ 轨道判断 |
| 2 | 搭骨架，先能装上打开 | `hana-app-creator` | 可安装的空壳 App |
| 3 | 定设计契约与承载形式 | `wf-design` + 卡片设计规范 | 界面结构、A1/B1/E/浮窗选择与窄画布方案 |
| 4 | 写后端与卡片 | 直接写，用官方 SDK + 卡片工具库 | 能跑通的完整功能 |
| 4a | 移植项目：先映射等价能力，再内置上游跟随 | `upstream-sync.mjs` + `UPSTREAM-SYNC.md` | 基线、更新路由、重放、升级 SOP |

**交付阶段**

| 阶段 | 做什么 | 用哪个技能 | 产出 |
| --- | --- | --- | --- |
| 5 | 接入宿主界面：市场轨道只用官方入口；补丁试验仅在例外时做 | [阶段 5](references/stages/5-host-ui.md) | 官方按钮/状态/麦克风/输入框/音频/通知/输入面板，或标记清楚的补丁原型 |
| 5b | 补丁轨道：把补丁碰到的宿主能力反向映射成 issue | [能力缺口流程](references/capability-gaps.md) | `docs/CAPABILITY-GAPS.md` + issue 链接 + 迁移条件 |
| 6 | 打包并验证能装能用 | 打包与自检工具 | 可安装 zip + 运行页确认新版本 + 市场自检记录（商店包另带 `.entry.json`） |
| 7 | 上传仓库并发版 | `wf-github-ops` | GitHub 仓库 + 正式 Release |
| 8 | 上商店（可选） | [市场自检](references/market-self-check.md) + `docs/MARKET.md` | `hana-marketplace` 登记 PR |
| 8b | 处理审核反馈邮件（用户粘贴；可选 IMAP 只读拉取），改完仍走 PR | [审核反馈](references/review-feedback.md) | 逐条修改记录 + 新 Release + PR 更新/回复 |
| 9 | 回沉复用资产（每轮必做） | `HARVEST.md` | 库/组件/脚本/文档更新或结论 |

阶段 1、2、3 在目标、轨道或界面方向仍未定时分别停下来给用户看；用户已经明确这些决定时可以合并阶段，不重复停顿。阶段 6 必须真装一次并确认运行页加载新版本，不能只看打包成功；阶段 4a 只在移植时走，阶段 5 的补丁分支只在阶段 1 记录缺口并经用户同意后使用。
## 补丁轨道闭环

- **允许**：官方确实没有入口，先做最小补丁验证功能；补丁只在本机/试验环境使用。
- **必须**：标记 `experimental`；不发布、不投市场、不发给普通用户；记录 [能力缺口表](references/capability-gaps.md)。
- **提 issue**：按官方 `CONTRIBUTING.md` 的 Issue 规则，只写 Spec（想要什么、为什么、验收），不写实现、补丁、diff、技术方案或代码；Feature/Bug/安全漏洞分开走。
- **迁移**：issue 关闭或 `APPS.md` 出现官方入口后，删补丁、改用官方入口、重跑 [市场自检](references/market-self-check.md)，再回市场轨道。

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

见 [habits.md](references/habits.md)。最要紧的九条：

**市场与隔离**

1. 市场包不碰宿主：不改宿主文件、不注入、不读 `server-info.json`。
2. 补丁包不进市场：只做试验/本地，记录缺口并提 issue。
3. 一个扩展一套标识：注入标记、脚本名、状态文件、端口不共用。

**交付与组件**

4. 没真装过不算做完：打包/测试/替换都不等于用户加载新版本。
5. 技能优先独立；随包用 `skills/`，不静默写全局。
6. 卡片破坏操作不用原生对话框，用两次点击确认。
7. 先判能力边界；宿主过滤的列表补丁改不了。
8. 移植外部项目必须内置上游跟随。
9. 入口不重复：卡片中心 + E 区，不再加设置页。

## 共用组件

重复造轮子之前先看这里。这套组件已经内置在 `vendor/hana-toolkit`，上游在 <https://github.com/hayou2002/hana-toolkit>；下表路径相对 `vendor/hana-toolkit/`。

| 需要什么 | 用什么 |
| --- | --- |
| 管理卡片的样子 | `ui/hana-card.css` + `ui/DESIGN.md` |
| 调 App 路由、忙碌态、提示条、两次点击确认、按 id 合并列表 | `ui/hana-card.js` |
| 同类卡片/缩略图叠层，边缘不发毛 | `ui/clean-stack.js` + `ui/clean-stack.css` |
| 卡片首屏先回缓存、后台再刷新 | `lib/state-cache.mjs` |
| 跟随外部项目的版本、快照与标记段重放 | `lib/upstream-sync.mjs` + `docs/UPSTREAM-SYNC.md` |
| 打商店包、生成 `.entry.json` | 宿主自带打包器 + `docs/MARKET.md` |
| 市场投稿自检 | `scripts/check_market_ready.py` + [市场自检](references/market-self-check.md) |
| 补丁试验与能力缺口记录 | `patch/` + [能力缺口流程](references/capability-gaps.md) |

## 资源导航

**阶段与习惯**

- [playbook.md](references/playbook.md)：阶段索引；每阶段一句话判据、细节跳转与停点
- [glossary.md](references/glossary.md)：Hana 扩展常用名词
- [RUNTIME-NOTES.md](vendor/hana-toolkit/docs/RUNTIME-NOTES.md)：安装目录、状态缓存、服务发现与回退
- [UI-NOTES.md](vendor/hana-toolkit/docs/UI-NOTES.md)：入口与 E 区搭配、窄面板、滚动条与破坏性操作
- [habits.md](references/habits.md)：补丁、隔离、验证、发布与 Git 检查点
- [environment.md](references/environment.md)：依赖与环境
- [aftercare.md](references/aftercare.md)：做完之后的回沉、沉淀、验证与提交清单

**市场与发布**

- [sdk-capability-table.md](references/sdk-capability-table.md)：公开 SDK 能力、常用搜索词与补丁缺口
- [market-self-check.md](references/market-self-check.md)：市场投稿自检、PR 材料与常见失败
- [capability-gaps.md](references/capability-gaps.md)：官方能力缺口、issue 规则与迁移闭环
- [skills-packaging.md](references/skills-packaging.md)：技能随包还是独立发布
- [review-feedback.md](references/review-feedback.md)：审核反馈邮件拆解、修改与回复
- [review-mail-intake.md](references/review-mail-intake.md)：邮件粘贴或本机只读 IMAP 拉取
- [UPSTREAM-SYNC.md](vendor/hana-toolkit/docs/UPSTREAM-SYNC.md)：移植外部项目后的版本检测、自动更新与人工适配边界
