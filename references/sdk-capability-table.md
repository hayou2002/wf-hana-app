# Hana v2 App SDK 能力表

> 开发时先在这里搜能力名或 API 名：有公开入口就直接用；表里没有、或公开入口
> 不够用，就用补丁补足。具体用法回 `hana-app-creator`，本表只做索引。
>
> 快照：Hana 1.6.7（2026-12-01），依据随宿主分发的 `APPS.md` 与 App 侧
> `sdk/` 公开类型。Hana 升级后先复核，再按新版本改表。

## 公开能力

| 能力 | 公开入口 | 说明 |
| --- | --- | --- |
| 卡片界面 | `manifest.contributes.cards` + `ui/*.html` | App 主界面；卡片内可录音、展示结果、配置 |
| App 路由 | `ctx.routes.register()` | App 自己的后端 API、任务、配置、转写 |
| App 存储 | `sdk.storage.global` / `storage.agent()` | 保存方案、密钥、设置 |
| App 自带技能目录 | `skills/<id>/SKILL.md`（随包） | 宿主自动注册为 `app:<appId>`，对普通列表隐藏。**Windows 下会为该目录挂监听，升级时目录改名报 `EPERM`，停用也不释放**；默认改用独立技能包 |
| App 可写范围 | 沙箱只放行 `app-data/<appId>` | 不能写 `~/.hanako/skills`，也就不能静默装技能；首次使用提示用户安装，别伪造安装成功 |
| 扩展市场登记 | `liliMozi/hana-marketplace` 的 `registry.json` / `approvals.json` + 官方 `.entry.json` | 审核制，不是 SDK API；Release 必须带 entry 与同名 zip |
| 出站请求 | `sdk.network.fetch` + `manifest.network.allowedHosts` | 调云端 ASR / TTS；域名写进清单 |
| 子进程 | `ctx.process.resolveExecutable` + `app/process.spawn` | 用户点按后播放音频、运行本地工具 |
| App 自建本机服务 | App 自己起 HTTP / WebSocket | 只给卡片和 App 后端用；鉴权与来源由 App 自己做 |
| 消息操作按钮 | `contributes.ui.messageActions` | AI 消息下方按钮，点击调用本 App 工具 |
| 输入栏状态/按钮 | `contributes.ui.inputStatus` | 输入栏旁显示状态或按钮，点击调用工具 |
| 快捷键 | `contributes.ui.keybindings` | 全局快捷键调用工具 |
| 输入框上方提示 | `ctx.inputBanner` / `contributes.ui.companions` | 提示条、精灵图、点击调用工具；companion 锚点为 `hana/composer` |
| 输入面板 | `ctx.userInteraction` / `sdk.inputPanel` | 向用户提问、收集结构化回答 |
| 会话读写 / 发送 | `ctx.bus.request("session:*")` / `sdk.sessions` | 读写会话、发送消息、读历史 |
| 生命周期钩子 | `ctx.hooks.on("agent/settled", ...)` | 回复结束后做自动处理 |
| 模型行为提示注入 | `sdk.hooks.onDecision("agent/before-start")` + `app/hooks.agent-before-start` | 在每轮系统提示追加规则，让主模型知道何时调用某个工具；工具描述不够时用这个 |
| TTS / 语音合成 | `ctx.media.registerAdapter` / `registerCapabilitySource` / `contributes.providers` | 图片、视频、语音合成、音频生成 Provider；可声明静态 Provider |
| 宿主已有 ASR 转写 | `ctx.media.transcribeAudio` / `listSpeechRecognitionProviders` | 用宿主已有 ASR 模型目录和转写管线 |
| 模型目录补记录 | `ctx.media.addModel(providerId, "speech_recognition", ...)` | 给已有供应商补模型记录；执行仍要求宿主已有对应 adapter |
| 宿主供应商凭据 | `ctx.credentials` / `provider:credentials` | 在 Provider adapter 或后端内部使用；请求绑定供应商的 `baseUrl` |
| 音频播放 | 子进程或宿主播放能力 | 播放本地音频、TTS 生成音频 |
| 自动朗读 | `agent/settled` + 语音合成 + 本地播放 | 回复结束后自动合成并播放；会有一拍延迟 |

## 当前没有公开入口

| 能力 | 现状 | 常见补足方式 |
| --- | --- | --- |
| 顶栏按钮 | 没有公开的 `topbarActions` | 渲染层补丁，或等宿主扩展点 |
| 输入框旁原生话筒 | 没有公开录音入口；`Mod+Shift+M` 是宿主保留键 | 渲染层补丁，或等宿主扩展点 |
| 写当前输入框草稿 | 没有公开 composer API | 渲染层补丁，或等宿主扩展点 |
| 自定义 ASR Provider | 公开 adapter 类型不含 `speechRecognition`；`addModel` 只补目录 | `provider-plugins/` 或补丁，或等宿主扩展点 |
| 修改宿主渲染层 | 不属于公开 SDK | 补丁 |
| 让 App 静默安装技能或扩展 | 没有安装 API，且沙箱只写 `app-data` | 首次使用提示 + 用户走 Hana 技能安装入口 |

## 常用搜索词

`contributes.cards`、`ctx.routes`、`sdk.storage`、`sdk.network.fetch`、
`process.spawn`、`messageActions`、`inputStatus`、`keybindings`、`inputBanner`、
`companions`、`inputPanel`、`session:*`、`agent/settled`、`agent/before-start`、`registerAdapter`、
`registerCapabilitySource`、`transcribeAudio`、`listSpeechRecognitionProviders`、
`addModel`、`provider:credentials`。

## 怎么用

1. 开发前按功能或 API 名搜这张表。
2. 有公开入口，就直接按 `hana-app-creator` 的样例接。
3. 没有公开入口，或公开入口不够用，就用补丁补足；补丁实现和边界按项目现有方式处理。

## 复核

1. Hana 升级后先读随宿主分发的 `APPS.md`，再对 `sdk/` 的公开类型。
2. 用 `hana-app-creator` 的实际样例确认入口还在，不只凭表里的名字判断。
3. 上游新增 composer、原生录音或 ASR Provider 扩展点后，先更新本表再使用。
