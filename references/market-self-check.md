# 市场投稿自检（Market Self-Check）

> 官方来源：`liliMozi/hana-marketplace` 的 `skills/market-self-check/SKILL.md`
> （Apache-2.0；2026-12-12 按 Hana 1.6.66 复核）。本文件是工作流内的执行版；与
> 官方原文或 `CONTRIBUTING.md` 冲突时，以官方为准。自检通过不等于审核通过，也不等于已经上架。

## 什么时候跑

- 阶段 6 打包前。
- 阶段 8 提交或更新登记 PR 前。
- 改权限、网络、外部服务、README、第三方素材后。
- 补丁试验轨道迁回市场轨道前。

## 先过市场闸门

- 市场包不得包含宿主渲染层补丁、注入脚本、`data-hana-*` 标记、
  `server-info.json`，不得改写宿主 HTML / JS / CSS 或安装产物。
- 需要宿主没有开放的能力：先走 [能力缺口流程](capability-gaps.md)；
  不要用补丁硬上市场。
- 先跑 `py -3 scripts/check_market_ready.py --app <app-dir>`；有 FAIL 不打包。
- App 需要随包 `skills/` 时，先做 Windows 覆盖更新测试，再加 `--allow-skills` 放行。

## 1. 打包与 PR 登记

- PR 只改 `registry.json` 与 `approvals.json`；不改 `index.v2.json`、
  `market-export.json`，不提交源码、zip 或截图文件。
- Release 必须是正式版，不是 draft 或 prerelease。
- App / Connector / Role / Bundle / Sticker Pack：上传
  `<kind>-<id>-<version>.entry.json` 与同名 zip。
- Skill / Recipe：上传 `<kind>-<id>.entry.json` 与内容寻址 zip。
- `approvals.json` 的 `tag` 指向该 Release；`sha256` 照抄 entry 的
  `archive.sha256`，不要手算。
- 包内不得有 `..`、绝对路径、越界符号链接；清掉 `.git/`、`_dev/`、
  `__pycache__/`、测试临时产物、`.map`、未使用的 SDK 拷贝。
- 同一 App 的登记 PR 还没合并时，直接在原 PR 分支更新 tag / sha256 /
  readme，不另开重复 PR；已合并或维护者要求时再开新 PR。

## 2. Hana v2 宿主边界与官方接口

- 禁止修改宿主渲染层 HTML / JS / CSS 或安装产物；禁止注入脚本。
- 禁止清空 `NODE_OPTIONS`、覆写 `--permission`、拉起无约束子进程读写
  `<HANA_HOME>` 或探测宿主目录。
- 禁止读取 `server-info.json`，禁止窃取、透传或外发宿主服务令牌。
- 禁止静默写入全局 `<HANA_HOME>/skills/`、宿主配置或系统自启动项。
- App 需要自带技能时，用包根 `skills/`；不要启动时复制到全局技能目录。
- 禁止 v1 插件目录结构或兼容写法；新 App 必须 `manifestVersion: 2`。
- 官方入口优先：`contributes.cards`、`contributes.ui.*`、`sdk.routes`、
  `sdk.network.fetch`、`sdk.inputStatus`、`sdk.tasks`、`sdk.runtime`、
  `sdk.media`、`sdk.notifications`、`sdk.composer`、`sdk.audio`、
  `sdk.windows`、`sdk.environments`、`sdk.surfaces` 等；新代码用 `defineApp` + `sdk.*`。
- 跨 App 共享数据用 `sdk.publicData`；外部聊天桥接用 `sdk.casualDriver`；
  MCP 管理用 `sdk.mcp`；不要自建 IPC 或绕过宿主。
- `contributes.providers[].icon` 与 `capabilities.media.speechRecognition`
  已经是 1.6.66 的正式字段，不要再按“官方计划中”绕路。
- 宿主没开放的能力：收敛到现有官方入口，或按
  [能力缺口流程](capability-gaps.md) 提 issue；不要补丁绕过。

## 3. 常规工程安全

- 禁止用 `eval`、`new Function`、远端 `import()`、`node:vm` 执行外部或远端内容。
- 运行期下载模型、二进制或脚本：先校验固定 SHA-256，再执行。
- 子进程用参数数组 `execFile` / `spawn`；禁止把不可信输入拼进 `shell: true`。
- 本地服务只绑 `127.0.0.1`；每次会话生成随机鉴权令牌；校验请求来源；
  不返回 `Access-Control-Allow-Origin: *`；不转发宿主令牌。
- 无头浏览器保持沙箱，禁止 `--no-sandbox`；拦截回环、链路本地、私网、
  云元数据端点和非 `http(s)` 目标；提供用户可关闭的开关并在 README 说明。
- 保持 TLS 校验；禁止 `rejectUnauthorized: false`、
  `NODE_TLS_REJECT_UNAUTHORIZED=0`。
- 源码、测试夹具和配置示例不得硬编码真实 API Key、令牌、私钥或账号密码；
  凭据走宿主凭据机制或用户配置。
- 声明 `readOnly: true` 的工具不得持久化写入或改变外部状态。

## 4. 权限与网络最小化

- `network.allowedHosts` 只列实际需要的精确域名；尽量不用宽泛通配；
  纯离线扩展留空或省略。
- `capabilities` 按需申请；移除不再使用的高权限词，尤其 `app/process.spawn`。
- PR「权限与外部服务」逐项说明：能力词、用途、外部服务、数据去向；
  没有就写“无”，不要附凭据。
- 声明了高权限但代码未使用，或代码使用了未声明的能力，都要在提交前修正。

## 5. README 披露与第三方许可

- `approvals.json` 的 `readme` 快照与本次 Release 的功能、权限、版本一致；
  市场 README 不加载远端图片。
- 如实披露：第三方或社区接口、本机下载大模型、本地服务、无头浏览器、
  用户输入发往外部服务。
- 第三方字体、图标、音频、库的许可证要准确；不要把商业许可或自定义许可
  误标为 SIL OFL / MIT；保留 `LICENSE` 与署名。
- 安装包和 PR 截图脱敏：无他人个人信息、私密照片、手机号、邮箱、令牌、
  本机绝对路径。

## 6. 本地校验与自检报告

市场仓库只读检查（Node 26.13.1 或兼容 Node 26）：

```bash
node scripts/extension-market-sync.mjs --registry registry.json \
  --approvals approvals.json --previous index.v2.json --out index.v2.json --check
node scripts/extension-market-sync.mjs --discover \
  --registry registry.json --approvals approvals.json --previous index.v2.json
```

- 可选只读 `GITHUB_TOKEN` 提高限额；不要提交令牌。
- 输出 `index would change` 且没有具体失败项才算通过。
- 工作流静态检查：
  `py -3 scripts/check_market_ready.py --app <app-dir> --dist <dist-dir>`。
- 收到审核反馈邮件后，按 [review-feedback.md](review-feedback.md) 逐条处理；改完仍走 PR。

报告模板：

```markdown
### 市场投稿自检结果

- **通过**
  - [项] 简要说明
- **提交前需修复**
  - `path/to/file:line` — 问题描述与改法
- **需在 README 与 PR 写明**
  - 外部服务 / 权限 / 许可 / 运行期下载说明
```

## 7. 持续关注宿主能力

- Hana 升级后先读本机 `<HANA_HOME>/artifacts/server/<版本>/APPS.md`，
  再复核本文与 [SDK 能力表](sdk-capability-table.md)。
- 关注 `liliMozi/openhanako` 的 Release 与 Issue；官方会持续更新部分插件的
  宿主能力。
- 已提的能力缺口 issue 关闭，或 `APPS.md` 出现新入口时，删补丁、迁回官方入口、
  重跑本自检。
