# wf-hana-app

> 当前版本：`0.0.17`（2026-12-12）

<p align="center">
  <img src="assets/readme/hero.svg" width="100%"
       alt="wf-hana-app：Hana 扩展应用开发工作流，先判断市场轨道或补丁试验轨道，再经打包自检、发版与回沉推进">
</p>

做 Hana 扩展应用时先走这条。它不教你 SDK 的每个 API，而是替你判断：
**现在该做哪一步、这一步算不算完、什么时候必须停下来问。**

它是工作流，不是组件库。写 SDK 细节交给 `hana-app-creator`，做视觉交给
`wf-design`，整理仓库与发版交给 `wf-github-ops`。脚手架、补丁、卡片样式、
打包和自检工具已经内置在 `vendor/`；后两个技能不装也能走，只是对应阶段要你自己找工具。

> 当前适配 Hana `1.6.66-beta` / App SDK `1.6.66`。内置 `hana-app-creator` 已同步
> 官方最新分层参考，覆盖 `sdk.tasks`、`sdk.runtime`、`sdk.publicData`、
> `sdk.notifications`、`sdk.windows`、`sdk.environments`、输入面板、托管服务卡、
> HostSurface 工作区与预览文档等新版能力；交互验收可走 Hana Builder。

## 先选轨道

| 轨道 | 什么时候走 | 最后落在哪 |
| --- | --- | --- |
| 市场轨道（默认） | 要上架、分享、发 Release | 官方入口、市场自检、正式 Release、登记 PR |
| 补丁试验轨道（例外） | 官方没有入口，但必须先做出来验证 | 标记 experimental、记录缺口、提 issue，官方入口落地后迁回 |

判断只看一句话：**官方 `APPS.md` / SDK 里有没有能完成这件事的入口？** 有就用官方入口；
没有就记录缺口，必要时先用最小补丁验证，再把缺口变成 issue。补丁不是终点，
是能力缺口的证据；市场包出现补丁标记即判失败。

## 按阶段推进

工作流按阶段走，不按文件走。每个阶段都有明确产出和停点：目标、空壳和结构要先给你看，
打包后必须真装一次，发版前先看文件清单。

| 阶段 | 你拿到什么 | 什么时候停 |
| --- | --- | --- |
| 想清楚 | 一句话目标、能力清单、路线与入口推荐 | 目标给你确认 |
| 搭骨架 | 能装进 Hana、能打开的空壳 | 空壳给你看 |
| 定设计 | 承载形式、区块、窄画布与状态方案 | 结构给你确认 |
| 写功能 | 官方 SDK + 卡片工具库；路由、卡片、配置持久化都能跑通 | 你试用一次 |
| 接入宿主界面 | 官方按钮/状态/麦克风/输入框/音频/通知/输入面板，或标记清楚的补丁原型 | 官方入口真实点一次 |
| 打包验证 | 干净 zip + 市场自检无 FAIL + 运行页确认新版本 | 你实际装一遍 |
| 发版 / 上商店 | Release 附件一致；市场登记 PR；开放 PR 直接更新 | 推送前看清单 |
| 审核反馈 | 用户粘贴审核邮件，逐条拆解、修改、重新发版 | 回复前给你看 |
| 回沉 | 组件、脚本、经验进工具箱 | 没回沉也要留痕 |

移植或复刻外部项目时，在「写功能」后加一段「移植项目」：先映射宿主等价能力，
再留基线、检查更新、自动重放。只有官方确实没有入口时才进补丁试验轨道，
并记录能力缺口、提 issue；补丁不进入市场包。

阶段细节、每步用哪个技能、失败怎么处理，见
[`SKILL.md`](SKILL.md) 和 [`references/playbook.md`](references/playbook.md)。

## 它替你守住几条红线

- **市场包不碰宿主。** 不改宿主 HTML/JS/CSS，不注入脚本，不读 `server-info.json`，不绕过隔离。
- **补丁包不进市场。** 补丁只做试验/本地；必须记录能力缺口、提 issue、写迁移条件。
- **一个扩展一套标识。** 注入标记、脚本名、状态文件、端口都不和别的扩展共用。
- **没真装过就不算做完。** 打包成功、测试通过、文件已替换，都不等于用户那边加载了新版本。
- **技能优先独立；随包用 `skills/`。** 不要静默写 `<HANA_HOME>/skills/`；Windows 先做覆盖更新测试。
- **入口不重复。** 卡片中心做入口，E 区做操作界面，设置中心不再加同功能入口。
- **移植必须能跟随上游。** 内容自动覆盖、机制变化只标人工、App 代码单独发版；
  首次留基线，不写死安装目录。
- **市场投稿前先自检。** `check_market_ready.py` 有 FAIL 不打包；自检通过不等于审核通过。
- **版本每级 1–99，满 100 进位。** `0.0.99` → `0.1.0`，`0.99.0` → `1.0.0`。

完整清单见 [`references/habits.md`](references/habits.md)。

## 内置工具箱

`vendor/hana-toolkit` 是这套工作流的共用组件库，重复造轮子之前先看它：

| 你要做什么 | 直接用什么 |
| --- | --- |
| 卡片外壳、区块、开关、按钮 | `ui/hana-card.css` + `ui/DESIGN.md` |
| 路由、忙碌态、提示条、两次点击确认 | `ui/hana-card.js` |
| 补丁试验（仅本地，不可投稿） | `patch/` + `docs/SMART-PATCH.md` |
| 检查补丁还在不在（仅补丁轨道） | `tools/verify-inject.mjs` |
| 打安装包、预检清单、检查图标槽位 | `tools/pack-app.mjs` + `tools/check-app-icons.mjs` |
| 查新版 SDK 能力与 capability 词 | [`references/sdk-capability-table.md`](references/sdk-capability-table.md) |
| 官方脚手架与分层 SDK 参考 | `vendor/hana-app-creator/ENTRY.md` + `vendor/hana-app-creator/references/` |
| 官方参考按需路由 | `references/official-references.md`（只读当前任务需要的一份） |
| 后台任务、托管运行时、跨 App 数据 | `sdk.tasks`、`sdk.runtime`、`sdk.publicData`（先查能力表） |
| 原生窗口、隔离实例、HostSurface 工作区 | `sdk.windows`、`sdk.environments`、`sdk.instances`、`sdk.surfaces`（先查能力表 + `builder.md`） |
| 市场投稿自检 | `scripts/check_market_ready.py` + `references/market-self-check.md` |
| 能力缺口与 issue | `references/capability-gaps.md` |
| 审核反馈邮件 | `references/review-feedback.md` + `references/review-mail-intake.md` |
| 上商店与 `.entry.json` | `docs/MARKET.md` |
| 跟随外部项目的版本与内容更新 | `lib/upstream-sync.mjs` + `docs/UPSTREAM-SYNC.md` |
| 开发结束回沉经验与组件 | `docs/HARVEST.md` |

完整索引见 [`vendor/hana-toolkit/README.md`](vendor/hana-toolkit/README.md)。

## 装上

```bash
npx skills add hayou2002/wf-hana-app
```

也可以把整个目录放进技能目录（如 `~/.agents/skills/`）。第一次用可以直接说：

> 用 wf-hana-app 帮我把这个本地脚本做成 Hana 扩展。先别写代码，先判断走市场轨道
> 还是补丁试验轨道，再给我阶段计划和每步的停点。

## 什么时候不用

- 只改已有 App 的一行文案、一个颜色、一个间距——直接改。
- 只查 Hana SDK 的某个 API——读 `hana-app-creator`。
- 只做界面视觉设计，不涉及 Hana 打包与上架——走 `wf-design`。
- 只整理 Git 或只发 Release——走 `wf-github-ops`。

## 依赖与环境

内置 `hana-app-creator` 与 `hana-toolkit`；`wf-design`、`wf-github-ops` 是可选引用。
打包验证阶段需要 Hana 桌面版（当前适配 1.6.66-beta）；工具箱测试需要 Node.js 20+，
Hana 1.6.66 服务端自带运行 Node；市场自检建议 Node 26.13.1；静态检查和邮件工具需要 Python 3.10+：

```bash
cd vendor/hana-toolkit && npm test
```

## 同系列

- [wf-github-ops](https://github.com/hayou2002/wf-github-ops)：本地 Git 整理与 GitHub 上传
- [wf-design](https://github.com/hayou2002/wf-design)：网页、界面、交互与视觉设计
- [wf-maker](https://github.com/hayou2002/wf-maker)：创建工作流 Skill
- [wf-dsh-to-hana](https://github.com/hayou2002/wf-dsh-to-hana)：把 DSH 插件移植成 Hana 扩展应用
- 内置 `vendor/hana-toolkit`：Hana 扩展共用组件库（只读镜像 <https://github.com/hayou2002/hana-toolkit>，由 Actions 自动同步）

## 许可

[MIT](LICENSE)
