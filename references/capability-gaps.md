# 能力缺口：从补丁到官方 issue

补丁不是终点，是能力缺口的证据。市场轨道默认不用补丁；只有官方确实没有入口、
又必须先做出来验证需求时，才进补丁试验轨道，并把缺口变成 issue。

## 先确认是不是真缺口

1. 读本机 `<HANA_HOME>/artifacts/server/<版本>/APPS.md`，以当前安装版本为准。
2. 查 [SDK 能力表](sdk-capability-table.md) 和官方 SDK 类型。
3. 搜 `liliMozi/openhanako` 现有 issue，避免重复。
4. 先尝试组合官方入口：卡片、`contributes.ui.*`、`sdk.routes`、`sdk.network.fetch`、
   `sdk.tasks`、`sdk.runtime`、`sdk.media`、`sdk.publicData`、`sdk.casualDriver`、
   `sdk.composer.insertText`、`sdk.audio`、`sdk.inputStatus`、`contributes.providers`。
5. 仍不够，才记录缺口；需要先验证时再做最小补丁。

## 补丁试验的边界

- 标记 `experimental` / `local-only`；不发布、不投市场、不发给普通用户。
- 不进 Release，不写进市场 README，不作为长期分支。
- 补丁只做最小验证；能拆成官方入口的部分先拆掉。
- 市场自检的「v2 宿主边界」「工程安全」「权限与网络最小化」三节，
  就是补丁审计表。

## 已落地能力（1.6.66）

下面两项已经不是缺口，直接用正式字段，不要再写绕路：

- `contributes.providers[].icon`：包内 `ui/` 相对路径静态图标；
- `contributes.providers[].capabilities.media.speechRecognition`：静态声明语音识别能力。

背景任务、托管运行时、跨 App 数据也已经有官方入口：分别查
`sdk.tasks`、`sdk.runtime`、`sdk.publicData`，不要再自建守护进程或私有 IPC。

## 记录到 App 的 `docs/CAPABILITY-GAPS.md`

| 功能 | 补丁碰到的宿主行为 | 需要的官方能力（词/入口） | 现有官方替代 | 现有 issue | 迁移条件 |
| --- | --- | --- | --- | --- | --- |
| 输入框旁加按钮 | 渲染层 DOM 注入 | `contributes.ui.inputStatus` 或 `messageActions`；顶栏入口暂无 | `inputStatus` 可放输入栏下方 | #2309（相关） | 官方开放顶栏/输入栏扩展点 |
| 隐藏原生话筒 | DOM 隐藏 + 状态同步 | `app/ui.microphone` + 自有录音 UI | 用官方麦克风权限 + 卡片录音 | 无 | 用官方入口替代 |
| 写入输入框 | DOM 操作 | `app/session.composer-write` | `sdk.composer.insertText` | 无 | 已官方，直接迁移 |
| 播放音频 | 自建播放器 | `app/audio.play` | `sdk.audio.enqueue` / `stop` | 无 | 已官方，直接迁移 |
| 后台常驻任务 | 自建守护进程 | `app/tasks.manage` | `sdk.tasks` | 无 | 已官方，直接迁移 |
| 跨 App 共享数据 | 自建文件/端口 | `app/public-data.publish` / `.read` | `sdk.publicData` | 无 | 已官方，直接迁移 |

表里每行都要能回答：**补丁碰了宿主什么、官方应该提供什么、现在有没有替代、
issue 在哪、什么条件下删补丁。**

## 提 issue：官方规则

`liliMozi/openhanako` 目前**不接受 PR**。所有 Issue 只描述问题或需求，
不接受代码实现，包括修复建议、补丁、diff、替换代码、实现方案和实现示例；
不符合规则的 Issue 会被直接关闭。

- **Feature**：按 Feature Request 模板，只写 Spec：想要什么、为什么需要、
  做到什么程度算完成。
- **Bug**：按 Bug Report 模板，让 Agent 在你的环境复现并排查；写环境、
  问题清单、复现步骤、期望与实际、证据、验收方式。可以指出出错位置，
  但不写应改成什么。
- **安全漏洞**：按 `SECURITY.md` 走私密渠道，不要公开 issue。

先搜现有 issue：

```bash
gh issue list --repo liliMozi/openhanako --state all \
  --search "<能力或场景关键词>" --limit 20
```

已有同类就补充使用场景，不重复开新 issue。

## Feature issue 草稿（只写 Spec）

```markdown
**想要什么**
用一两句话描述希望 Hana 能做到的事。

**为什么需要**
在什么场景下会用到？现在缺少它会遇到什么问题？为什么现有官方入口不够？

**做到什么程度算完成**
从使用者角度写可检查的结果，例如「在某处操作后，可以看到某个结果」。

**环境**
- Hana 版本：
- 操作系统：
- App / 版本：
- 安装来源：

**现有替代**
目前只能缩小范围 / 用卡片替代 / 暂不提供；不要写补丁实现细节。
```

不要写 API 签名、代码、diff、文件改法或技术方案。

## 提交与迁移

1. 先把 issue 正文给用户看；默认不自动提交。
2. 提交后把 issue 链接写进 `docs/CAPABILITY-GAPS.md`。
3. PR 的「已知问题或未测试部分」写清：该能力暂无官方入口，已提 issue。
4. issue 关闭或 `APPS.md` 出现新入口后：删补丁、改用官方入口、重跑
   [市场自检](market-self-check.md)、再回市场轨道。
