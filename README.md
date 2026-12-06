# wf-hana-app

> 当前版本：`0.0.13`（2026-12-06）

<p align="center">
  <img src="assets/readme/hero.svg" width="100%"
       alt="wf-hana-app：Hana 扩展应用开发工作流，先判断卡片路线或界面改造路线，再经打包验证、发版与回沉推进">
</p>

做 Hana 扩展应用时先走这条。它不教你 SDK 的每个 API，而是替你判断：
**现在该做哪一步、这一步算不算完、什么时候必须停下来问。**

它是工作流，不是组件库。写 SDK 细节交给 `hana-app-creator`，做视觉交给
`wf-design`，整理仓库与发版交给 `wf-github-ops`。脚手架、补丁、卡片样式、
打包和自检工具已经内置在 `vendor/`；后两个技能不装也能走，只是对应阶段要你自己找工具。

## 先选路线

| 路线 | 什么时候走 | 最后落在哪 |
| --- | --- | --- |
| 卡片路线 | 功能离开对话界面也能用：用户在画布上打开卡片操作 | 卡片能打开、功能能跑、可打包发版 |
| 界面改造路线 | 必须把按钮或开关嵌进聊天界面才成立 | 按钮出现、点击有效、重启还在、升级后可恢复 |

判断只看一句话：**功能离开 Hana 对话界面还能不能用？** 能用就走卡片路线；
只有「用户必须在聊天时顺手点到」才改宿主界面。默认入口是卡片中心，详细操作放
E 区功能面板，不再往设置中心加第二个同功能入口。

## 按阶段推进

工作流按阶段走，不按文件走。每个阶段都有明确产出和停点：目标、空壳和结构要先给你看，
打包后必须真装一次，发版前先看文件清单。

| 阶段 | 你拿到什么 | 什么时候停 |
| --- | --- | --- |
| 想清楚 | 一句话目标、能力清单、路线与入口推荐 | 目标给你确认 |
| 搭骨架 | 能装进 Hana、能打开的空壳 | 空壳给你看 |
| 定设计 | 承载形式、区块、窄画布与状态方案 | 结构给你确认 |
| 写功能 | 路由、卡片、配置持久化都能跑通 | 你试用一次 |
| 打包验证 | 干净 zip + 运行页确认新版本 | 你实际装一遍 |
| 发版 / 上商店 | Release 附件一致；可选市场登记 PR | 推送前看清单 |
| 回沉 | 组件、脚本、经验进工具箱 | 没回沉也要留痕 |

移植或复刻外部项目时，在「写功能」后加一段「移植项目」：先映射宿主等价能力，
再留基线、检查更新、自动重放。只有必须改聊天界面时才加「改宿主界面」：
按钮出现、点击有效、重启还在、升级后可恢复。

阶段细节、每步用哪个技能、失败怎么处理，见
[`SKILL.md`](SKILL.md) 和 [`references/playbook.md`](references/playbook.md)。

## 它替你守住几条红线

- **补丁只插入，不改写宿主。** 改宿主 JS 会在 Hana 升级后白屏；界面改造只在运行时注入。
- **一个扩展一套标识。** 注入标记、脚本名、状态文件、端口都不和别的扩展共用。
- **没真装过就不算做完。** 打包成功、测试通过、文件已替换，都不等于用户那边加载了新版本。
- **技能不塞进 App 包。** Windows 下宿主会锁住 App 自带的 `skills/`，升级时报 `EPERM`；
  技能单独发 `.skill` 包，App 里只做首次使用提示。
- **入口不重复。** 卡片中心做入口，E 区做操作界面，设置中心不再加同功能入口。
- **移植必须能跟随上游。** 内容自动覆盖、机制变化只标人工、App 代码单独发版；
  首次留基线，不写死安装目录。

完整清单见 [`references/habits.md`](references/habits.md)。

## 内置工具箱

`vendor/hana-toolkit` 是这套工作流的共用组件库，重复造轮子之前先看它：

| 你要做什么 | 直接用什么 |
| --- | --- |
| 卡片外壳、区块、开关、按钮 | `ui/hana-card.css` + `ui/DESIGN.md` |
| 路由、忙碌态、提示条、两次点击确认 | `ui/hana-card.js` |
| 往聊天界面插按钮、隐藏原生话筒、模式同步 | `patch/` + `docs/SMART-PATCH.md` |
| 检查补丁还在不在 | `tools/verify-inject.mjs` |
| 打安装包、预检清单、检查图标槽位 | `tools/pack-app.mjs` + `tools/check-app-icons.mjs` |
| 上商店与 `.entry.json` | `docs/MARKET.md` |
| 跟随外部项目的版本与内容更新 | `lib/upstream-sync.mjs` + `docs/UPSTREAM-SYNC.md` |
| 开发结束回沉经验与组件 | `docs/HARVEST.md` |

完整索引见 [`vendor/hana-toolkit/README.md`](vendor/hana-toolkit/README.md)。

## 装上

```bash
npx skills add hayou2002/wf-hana-app
```

也可以把整个目录放进技能目录（如 `~/.agents/skills/`）。第一次用可以直接说：

> 用 wf-hana-app 帮我把这个本地脚本做成 Hana 扩展。先别写代码，先判断走卡片路线
> 还是界面改造路线，再给我阶段计划和每步的停点。

## 什么时候不用

- 只改已有 App 的一行文案、一个颜色、一个间距——直接改。
- 只查 Hana SDK 的某个 API——读 `hana-app-creator`。
- 只做界面视觉设计，不涉及 Hana 打包与上架——走 `wf-design`。
- 只整理 Git 或只发 Release——走 `wf-github-ops`。

## 依赖与环境

内置 `hana-app-creator` 与 `hana-toolkit`；`wf-design`、`wf-github-ops` 是可选引用。
打包验证阶段需要 Hana 桌面版，工具箱测试需要 Node.js 20+：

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
