# wf-hana-app

> 当前版本：`0.0.8`（2026-12-06）

![wf-hana-app 工作流：九阶段从想法到上架，卡片路线与界面改造路线分岔](assets/readme/hero.svg)

做 Hana 扩展应用时先走这条。从「想给 Hana 加个东西」到「别人能在商店装上」，
一条完整的路；工作流本身决定先做哪一步、这一步算不算完、什么时候必须停下来问。

它是选路层，不重复具体技能的内容。写 SDK 细节交给 `hana-app-creator`，
做视觉交给 `wf-design`，发版交给 `wf-github-ops`。

## 两条路线

扩展分成卡片路线和界面改造路线两种形态。判断标准、阶段归属和各自的结束位置，
以 [SKILL.md 的「两条路线，先判断走哪条」](SKILL.md#两条路线先判断走哪条) 为准，
这里不重复。

一句话：功能离开对话界面也能用，走卡片路线；必须嵌进聊天界面才走界面改造路线。

## 入口与界面

默认搭配：卡片中心放入口卡片，详细操作走 E 区功能面板（`functionPanel`）。
不要再往 `contributes.settings` 加同功能设置页。纯自动工具可以没有入口，
只读展示用卡片本身，必须嵌进聊天才走界面改造。方案阶段就和功能一起推荐。

## SDK 能力表

开发时先查 [`references/sdk-capability-table.md`](references/sdk-capability-table.md)：
有公开入口就直接用；表里没有或不够用，再考虑自建子进程或补丁，并写清生命周期。

## 技能与更新

技能不放进 App 包。Windows 下宿主会监听 App 自带的 `skills/`，升级时目录改名报
`EPERM`，停用也不会释放；技能单独发 `.skill` 包，App 里只做首次使用提示。
细节见 [`references/habits.md`](references/habits.md) 与
`vendor/hana-toolkit/docs/APP-UPDATE-SAFETY.md`。

## 上商店

市场是审核制：Release 同时上传官方打包器生成的 `.entry.json` 与同名 zip，
再向 `liliMozi/hana-marketplace` 提交登记 PR。字段与常见失败见
[`vendor/hana-toolkit/docs/MARKET.md`](vendor/hana-toolkit/docs/MARKET.md)。

## 开发之后

每轮结束走阶段 9：按
[`vendor/hana-toolkit/docs/HARVEST.md`](vendor/hana-toolkit/docs/HARVEST.md)
盘点这一轮的可复用项，泛化后放进工具箱，并反哺本工作流。
市场版本只收三段式语义版本；四段版本本机能装，但会被同步器拒绝。
提交分支每次都从市场最新 `upstream/main` 重放两条登记记录，不基于旧 fork 的
`main`，也不写死条目数或 base SHA。

## 九个阶段

1. 想清楚要做什么
2. 搭骨架，先能装上打开
3. 定设计契约
4. 写后端与卡片
5. 改宿主界面（仅界面改造路线）
6. 打包并验证能装能用
7. 上传仓库并发版
8. 上商店（可选）
9. 回沉复用资产（每轮必做）

移植或复刻外部项目时，在阶段 4 后加走 4a：先映射宿主等价能力，再内置上游版本检测与升级。

每阶段用哪个技能、产出什么、在哪里停，见
[SKILL.md 的阶段表](SKILL.md#阶段)。

每阶段的一句话判据与细节跳转写在
[`references/playbook.md`](references/playbook.md)，停点与红线以
[`SKILL.md`](SKILL.md) 和 [`references/habits.md`](references/habits.md) 为准。

## 不绑定具体 App

流程里没有写死任何 App 的目录、端口、模型或仓库名。下次做完全不同的扩展，
用的是同一套阶段和判断。具体的值留在各 App 自己的文档里。

## 共用组件

重复造轮子之前先看内置的 [`vendor/hana-toolkit`](vendor/hana-toolkit/README.md)，
里面有卡片样式、前端工具、预览画廊、干净叠卡、卡片中心种子、只读子进程协议、智能补丁、注入自检和打包预检。对应关系见
[SKILL.md 的「共用组件」](SKILL.md#共用组件) 一节。

移植或复刻外部项目时，阶段 4a 要求同时交付宿主能力映射、上游基线、检查/更新路由和自动重放；
例如 `run_code` / `tools.*` 先找 Hana `codemode`。上游专属内省换成宿主等价段；面板区分
“本地基线”和“已同步上游”，网络失败时能从基线离线重建覆盖层。内容自动、机制人工、App 代码单独发版。边界与验收见
[`vendor/hana-toolkit/docs/UPSTREAM-SYNC.md`](vendor/hana-toolkit/docs/UPSTREAM-SYNC.md)。

## 安装

```bash
npx skills add hayou2002/wf-hana-app
```

也可以直接把整个目录放进你的技能目录（如 `~/.agents/skills/`）。

## 依赖

引用 `hana-app-creator`、`wf-design`、`wf-github-ops` 三个技能。没装也能用，
只是对应阶段要你自己找工具。工作流自己的组件库依赖 Node.js 20+。

## 同系列

- [wf-github-ops](https://github.com/hayou2002/wf-github-ops)：本地 Git 整理与 GitHub 上传
- [wf-design](https://github.com/hayou2002/wf-design)：网页、界面、交互与视觉设计
- [wf-maker](https://github.com/hayou2002/wf-maker)：创建工作流 Skill
- [wf-dsh-to-hana](https://github.com/hayou2002/wf-dsh-to-hana)：把 DSH 插件移植成 Hana 扩展应用
- 内置 `vendor/hana-toolkit`：Hana 扩展共用组件库（上游 <https://github.com/hayou2002/hana-toolkit>）
