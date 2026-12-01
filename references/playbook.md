# Hana 扩展应用开发 · 详细步骤

## 目录

- [名词速查](#名词速查)
- [开工前先确认三件事](#开工前先确认三件事)
- [阶段 1 · 想清楚要做什么](#阶段-1--想清楚要做什么)
- [阶段 2 · 搭骨架](#阶段-2--搭骨架)
- [阶段 3 · 定设计契约](#阶段-3--定设计契约)
- [阶段 4 · 写后端与卡片](#阶段-4--写后端与卡片)
- [阶段 5 · 改宿主界面（仅界面改造路线）](#阶段-5--改宿主界面仅界面改造路线)
- [阶段 6 · 打包并验证能装能用](#阶段-6--打包并验证能装能用)
- [阶段 7 · 上传仓库并发版](#阶段-7--上传仓库并发版)
- [阶段 8 · 上商店（可选）](#阶段-8--上商店可选)
- [做完之后](#做完之后)

## 名词速查

| 词 | 一句话解释 |
| --- | --- |
| Hana 扩展 / App | 装进 Hana 的一个小应用，能带卡片界面，也能给 Hana 加按钮。v1 叫插件，v2 叫 App，都指这个。 |
| 卡片 | App 在 Hana 画布上打开的那块界面，用来配置和使用功能。 |
| 渲染层 | Hana 显示界面的那一层网页。改 Hana 自己的界面就是往这层插东西。 |
| 注入 / 补丁 | 往渲染层页面里插一行脚本，让脚本在运行时改界面。宿主文件不动。 |
| 锚点 | 页面上用来定位的稳定标记，比如 `data-message-actions`。按锚点找位置，不按文件名。 |
| 宿主代码 | Hana 自己的 JS 和 HTML。我们不修改它。 |
| 打包 | 把 App 目录压成一个 zip，Hana 能用它安装。 |
| Release | GitHub 上的一次正式发布，带版本号和下载文件。 |
| 商店 | Hana 的扩展商店，用户在里面搜索安装。 |

## 开工前先确认三件事

不管走哪条路线，先问清楚：

1. **功能是什么**：用户用它做什么，一句话能说完。
2. **要不要界面**：纯后台自动跑，还是用户要打开卡片配置。
3. **要不要碰 Hana 界面**：功能离开对话界面还能不能用。能用就是卡片路线。

答不上第 3 条时按卡片路线走，需要了再升级。

---

## 阶段 1 · 想清楚要做什么

**接手**：用户一句模糊的想法。

**交出**：一段能贴在方案里的目标描述，含三项：

- 一句话目标（用户拿它做什么）
- 能力清单（要不要联网、要不要本地服务、要不要读写文件、要不要密钥）
- 路线判断（卡片路线 / 界面改造路线）和理由

**判据**：

- 目标能用一句日常话说完，不含「优化」「完善」这类空词。
- 能力清单每项都能回答「需要 / 不需要 / 还不确定」，不确定的标出来。
- 路线判断写了理由，且理由和「功能离开对话界面还能不能用」对得上。

**怎么做**：

按 `hana-app-creator` 的引导走。它会带你确认 App 的能力边界、需要的权限、
以及卡片还是对话式。它负责 SDK 层面的判断，这里只负责把结论记下来。

用户说不清能力边界时，先用最保守的一档写一版给他改，不要替他定死。

**停点**：目标描述必须给用户看一遍并得到确认，再进入阶段 2。

---

## 阶段 2 · 搭骨架

**接手**：阶段 1 确认过的目标与能力清单。

**交出**：一个能安装、能打开、界面上只有标题和一句占位文字的 App。

**判据**：

- 装进 Hana 后状态是「已加载」，不是报错。
- 卡片能打开，不白屏。
- 卡片上的 App 名称、图标、一句话说明都是这个 App 自己的，不是模板残留。
- 根级应用图标、A/B 页面图标、封面与输入栏图标各自有文件，没有落到回退图标。

**怎么做**：

用 `hana-app-creator` 生成 `manifestVersion 2` 的骨架，装到 Hana 的
`<HANA_HOME>/apps/<app-id>`。它会给到 manifest、入口和卡片的初始结构。

装完先只做一件事：打开卡片，看它是不是空的但正常。这一步不要写业务逻辑，
骨架有问题时业务代码越多越难查。

图标先按槽位检查，不要拿一个应用图标到处复用：

```bash
node toast/HANA/tools/check-app-icons.mjs --app <app-dir>
```

A 区页签和 B 区页面入口共用 `contributes.cards[].pageIcon`，解析根是 `ui/`；
根级 `icon`、`face.image` 和 `inputStatus.icon` 是另外的槽位。字段对照见
`toast/HANA/docs/ICON-SLOTS.md`。

App 的 id 就是它的身份，后面注入标记、状态文件、仓库名都从它派生。
定下来之后不要再改。

**停点**：把装好的空壳给用户看一眼，确认「能装上、能打开」再往下。

---

## 阶段 3 · 定设计契约

**接手**：能打开的空壳 App。

**交出**：承载形式与结构方案，含五项：

- 界面承载形式：E 区小面板、D 区单独页、弹出卡片或钉住卡片，以及选择理由
- 卡片分几个区块，每块放什么
- 配色与字号（直接沿用共用设计规范，除非有理由偏离）
- 窄画布怎么排（卡片会被拖到很窄）
- 空状态、加载中、出错三种状态各显示什么

**判据**：

- 承载形式有明确名字，并能对应到 A–E 区域、A1/B1 页面或卡片行为。
- 结构能画成一张线框图，用户看完能指出「这块不对」。
- 窄画布方案写了具体断点，不是「自适应」。
- 三种状态都有具体文案，不是「显示错误信息」。

**怎么做**：

界面要做视觉判断时走 `wf-design`。但 Hana 管理卡片已经有现成规范，
大多数情况直接照 `ui/DESIGN.md` 做，不需要重新探索风格：

- 先读 `toast/HANA/docs/LAYOUT-MODEL.md`。常驻小控制先试 E 区面板；主工作区用
  D 区单独页（B1 主页面视觉约等于 D+E）；临时任务或多实例对照再用浮窗卡片。
  钉住卡片仍在 D+E 无限画板中，不要假设只有一张。
- 结构：`card-head`（图标 + 标题 + 状态点 + 一句话摘要）+ `card-scroll`（若干 `block`）
- 颜色：全部走 `--vi-*` 变量，自动跟随 Hana 主题，不要写死色值
- 最外层不留圆角、边框、阴影，那是宿主卡片壳的活
- 固定 id：`#banner`、`#statusDot`、`#summary`、`#refreshBtn`，共用工具依赖它们

只在两种情况下偏离规范：App 有强品牌色，或者功能形态和「配置面板」差很远。
偏离要在方案里写清理由。

**停点**：结构方案给用户确认。这一版定的是骨架，后面改成本高。

---

## 阶段 4 · 写后端与卡片

**接手**：确认过的结构方案 + 空壳 App。

**交出**：功能完整、能真实使用的 App：

- 后端路由（读写配置、调外部服务、返回状态）
- 卡片界面（渲染数据、处理点击、显示结果）
- 密钥与配置的存取

**判据**：

- 每条后端路由都能单独调通，返回 `{ ok: true, ... }` 或 `{ ok: false, error }`。
- 卡片上每个按钮都点得动，点完有可见反馈。
- 密钥不出现在前端代码、日志、卡片界面上。
- 关掉重开 Hana，配置还在。

**怎么做**：

后端按 Hana App 的约定写路由。卡片前端用共用工具，不要自己再写一遍：

写功能前先在 [SDK 能力表](sdk-capability-table.md) 搜一次能力名或 API 名：
有公开入口就直接用；没有或不够用，就用补丁补足，不要因为表里没有就停住。

```js
import { createCardKit } from "./hana-card.js";
import { hana } from "./assets/sdk.js";

const kit = createCardKit({
  route: "/api/apps/<你的-app-id>/routes",
  hana,
  errorText: "无法连接到 <你的 App 名>",
});
```

它给到：`get/post/put/del` 调路由（自动把业务错误抛成 Error）、
`setBusy` 按钮忙碌态、`notify` 顶部提示、`setHint` 字段校验、`formatBytes` 等格式化。

三条容易返工的规则：

1. `hana.api.fetch(path)` 里的 path 是**相对 App 路由**的，写 `/state`，
   不要带 `/api/apps/...` 前缀。
2. 后端返回业务失败时用 `{ ok: false, error }`，不要用 HTTP 200 假装成功。
3. 卡片上任何异步按钮都要有忙碌态和失败提示，否则用户会连点。

密钥存在 App 自己的数据目录，不进前端、不进日志、不进仓库。

如果 App 要扫描大量外部文件或生成很多 HTML 预览：

- 把扫描和解析放进只读子进程，目录结果与解析结果在子进程内缓存；
- 一个模板只读一次，解析、健康检查和体积统计共用同一份内容；
- 列表重渲染按稳定 id 复用 DOM，已加载的 iframe 不要跟着重建；
- 同一预览的并发请求合并，详情预览按内容键去重；
- 缩略图预取范围按首屏调整，并给浏览器侧预览缓存设上限。

**停点**：功能能跑通后给用户试用一次，确认行为对再进入打包。

---

## 阶段 5 · 改宿主界面（仅界面改造路线）

**接手**：功能已跑通的 App。

**交出**：Hana 对话界面里出现的按钮或开关，点击后调到自己 App 的能力。

**判据**：

- 目标位置出现了自己的按钮，样式和 Hana 原生按钮一致。
- 点击有效，状态会变（比如播放中变成停止）。
- Hana 重启后按钮还在。
- Hana 升级到新版本后，重跑一次注入能恢复。

**怎么做**：

先看清当前界面长什么样，再决定挂在哪：

```bash
node toast/HANA/tools/probe-renderer.mjs
```

它会列出渲染器版本、哪个 HTML 是聊天页、以及可用的锚点
（顶栏动作岛、消息操作行、会话根、用户气泡、输入编辑器等）。

然后注入：

```bash
node toast/HANA/patch/inject-script.mjs \
  --app <HANA_HOME>/apps/<app-id> \
  --source patch/<你的脚本>.js \
  --script-name <app-id>-ui.js \
  --marker data-hana-<app-id>-ui \
  --version 1 \
  --state <HANA_HOME>/app-data/<app-id>/patch.json
```

硬规则，违反会白屏：

1. **只插入，不改写。** 不要修改 Hana 自己的 JS 和 HTML。
2. **按锚点找位置，不按文件名。** 不要匹配 `CardShell-XXXX.js` 这种带 hash 的名字。
3. **观察 DOM 的代码必须有幂等保护。** 写入前判断状态是否已经正确，直接返回；
   观察器回调合并到一帧；补丁自身出错只记日志。
4. **宿主重渲染会换节点。** 按 `data-message-id` 这类稳定标识记状态，不要按对象引用。

脚本写完后先自检：

```bash
node toast/HANA/tools/verify-inject.mjs --check <app-id>=data-hana-<app-id>-ui
```

如果增强的是卡片中心这类宿主列表：

- 总览页用当前网格映射分组；应用内页只保留已有分组和稳定成员 key，不要拿
  「只剩一个应用」的网格重算全部导航。
- 返回按钮、应用图标、标题和数量优先克隆原生页头节点，保留原生类名；不要手写近似样式。
- 同类卡片叠层用 `toast/HANA/ui/clean-stack.js`，整数像素位移，不旋转卡片。

**停点**：按钮在真实对话里点一次，用户确认「能看到、点了有反应」再往下。

---

## 阶段 6 · 打包并验证能装能用

**接手**：功能完整、用户试用过的 App。

**交出**：一个可安装的 zip，加一份验证记录（装在哪、什么版本、验证了哪几件事）。

**判据**：

- zip 里没有 `.git`、测试、文档、本机临时文件。
- 装进一个干净的 Hana 后能加载、能打开卡片、核心功能可用。
- 版本号和 `manifest.json` 一致。
- 记录里写了验证了哪几件事，不是只写「已验证」。

**怎么做**：

```bash
node toast/HANA/tools/pack-app.mjs --app <app-dir> --list --json
node toast/HANA/tools/pack-app.mjs --app <app-dir> --out <dist-dir>
```

`--list --json` 不写盘，先看会进 zip 的文件、数量和是否有 `.preview-audit`、
测试目录或旧发布产物。再用正式打包命令：它会排除运行期不需要的目录、
检查工作副本是否干净、拒绝覆盖已存在的同名包（避免线上资产被悄悄改掉）。

打包前同时核对：

- 先跑 `node toast/HANA/tools/check-app-icons.mjs --app <app-dir>`，确认
  `icon`、`pageIcon`、`face.image`、`inputStatus.icon` 与 `messageActions.icon`
  的声明文件都存在；
- `manifest.json`、`package.json`、页面资源版本号和 README 中的版本一致；
- 清单声明的 `pageIcon` 在 UI 根目录可解析，例如 `assets/foo.svg` 对应
  `ui/assets/foo.svg`；
- 首个公开版本是 `v0.0.1`，后续加功能升第二位、修问题升第三位。

带本地服务的 App 需要额外带依赖：

```bash
node toast/HANA/tools/pack-app.mjs --app <app-dir> --out <dist-dir> --keep-node-modules service
```

打包成功后**必须真装一次**。打包成功只说明压缩没报错，不说明能装能用。

**要上商店时，改用官方打包器。** 市场只认它生成的条目与哈希：

```bash
node <HANA_SERVER>/scripts/extension-pack.mjs \
  --kind app --dir <path-to-app> --publisher "<Publisher>" --out <dist-dir>
```

要点：

- 目录名必须等于 App id，否则打包器拒绝（可先复制到 `<tmp>/<app-id>/`）。
- **市场版本必须是三段式语义版本**。`0.0.1.5` 这类四段版本本机能装，
  但市场同步器会报 `entry version ... is not a semantic version`；上架前先改成
  `0.0.2` 这类三段版本并重新打包。
- 官方打包器递归收目录里的全部文件，不读 `.gitignore`。先复制运行所需的文件到
  干净目录，不要把 `.git`、`dist`、`test-output`、测试和旧发布包带进去。
- 产物是 `<kind>-<id>-<version>.zip` 和同名 `.entry.json`；登记的 `sha256`
  抄 entry 里的 `archive.sha256`，不要自己算。
- 打包前确认 App 目录里没有 `skills/`。有就先拆成独立技能包：Windows 下
  宿主监听该目录，会让 App 升级时报 `EPERM ... rename`。
- 官方打包器与 `pack-app.mjs` 的 zip 内容可能不同；上商店以官方产物为准，
  本地安装测试也用同一份。

替换注入脚本后，验收必须**完全退出 Hana 再重开**；只重开卡片中心不会加载新脚本。

装完再跑一次自检，确认补丁也在（界面改造路线才有这一步）：

```bash
node toast/HANA/tools/verify-inject.mjs --check <app-id>=data-hana-<app-id>-ui
```

**停点**：装好之后请用户实际点一遍核心功能，确认后再发版。

---

## 阶段 7 · 上传仓库并发版

**接手**：验证过能用的 zip。

**交出**：GitHub 仓库（仓库根目录就是 App 本体）+ 一个 Release，带 zip 和说明。

**判据**：

- 仓库里只有 App 本体，没有 `.git` 嵌套、临时脚本、凭据。
- Release 的 zip 和本地 `dist` 的 sha256 一致。
- 回读远端文件树，能看到全部源码文件。
- 仓库描述、topics、README 首图都有。

**怎么做**：

按 `wf-github-ops` 走。几条从踩坑里来的补充：

- 一个 App 一个仓库，不要把两个 App 放一起。
- 仓库根目录就是 App 本体，不要套一层 `work/apps/`。
- 测试、预览审计和开发辅助脚本放在仓库外或 `.gitignore` 中，不随 App 入库。
- 公开 README/hero 不写固定数量、具体用户内容或“内置内容”表述；内容来自本机时，
  用“本机读取、源文件只读、本地偏好”说明。
- 已存在的同名发布包不覆盖。要重发就升版本号。
- Release tag、附件名和清单版本一致；附件上传后重新下载并核对 SHA-256。
- 要上商店时，Release 必须同时包含 `.entry.json` 和对应 zip，且不是
  draft / prerelease；市场按 `approvals.json` 里的 tag 读取，不认 latest。
- 版本号从 `0.0.1` 起，之后按「加功能升第二位、修问题升第三位」。
- 用 REST 自动发 Release 时，如果 tag 已由 `git push` 推上去，
  `target_commitish` 要填完整 40 位 commit SHA；短 SHA 会返回 422。
- 上传前查一遍：本机绝对路径、账号、端口、token 都不能出现。

**停点**：推送前把要传的文件清单给用户看一眼。

---

## 阶段 8 · 上商店（可选）

**接手**：已发 Release 的仓库。

**交出**：商店条目，或一个待合并的上架 PR。

**判据**：

- 商店登记里的 `sha256` 和 Release 的 zip 一致。
- 版本号、名称、描述、图标和 App 本体一致。
- 上架后能在商店里搜到，装下来是自己那一版。

**怎么做**：

Hana 全球市场是审核制，投稿 = 向 `liliMozi/hana-marketplace` 提 PR，
不是上传到某个后台。完整字段见 `toast/HANA/docs/MARKET.md`，步骤：

1. 在 App 仓库的正式 Release 里放 `.entry.json` + 同名 zip（阶段 6 的官方产物）。
2. Fork `liliMozi/hana-marketplace`，但**每次都以市场最新 `main` 为基线**，
   不要复用旧 fork 的 `main`：

   ```bash
   git remote add upstream https://github.com/liliMozi/hana-marketplace.git
   git fetch upstream main
   git checkout -B enroll/<app-id>-<version> upstream/main
   ```

   然后在刚取到的最新文件末尾追加两条记录（同一个 PR 只改两个文件）：
   - `registry.json`：`{ kind, id, repository: "owner/repo", publisher }`
   - `approvals.json`：`{ kind, id, tag, sha256, readme }`
3. `tag` 指向那个 Release；`sha256` 抄 entry 的 `archive.sha256`；
   `readme` 是商店里展示的审核版介绍，纯 Markdown，不加载远程图片。
4. PR 正文写：基本信息、图标、界面截图或说明、自测报告（Hana 版本、系统、
   测试了哪几件事、未测试项）、每项权限的用途、外部服务。
5. 等 `validate-pr` 通过；不要手工改 `index.v2.json`，也不要改市场工作流。

几条经验：

- 一个 PR 只登记一个扩展。
- 本地先跑市场仓库的 `extension-market-sync.mjs --check`。要带只读
  `GITHUB_TOKEN`，否则容易被 GitHub API 限流成 403；输出 `index would change`
  且没有具体失败项才算通过。
- 卡片中心/应用栈类增强的种子必须跟宿主 id 一致；静止用整数像素位移保持锐利，
  只在 hover 时套原生旋转。现成实现见 `toast/HANA/lib/card-center-seed.mjs`。
- 市场条目每天都在追加，不要写死条目数、行号或 base SHA。PR 显示
  `mergeable_state: dirty` 时，重新 fetch 最新 `upstream/main`，在最新文件末尾
  重放两条记录，再 `--force-with-lease` 推同一个分支。
- 注意清空分支会让 GitHub 自动关闭 PR，必要时重开一个。
- 没有合并权限时，做完 PR 就停，把链接给用户。

**停点**：提交 PR 或登记后停下来，把链接给用户，等上游合并。

---

## 做完之后

做完 ≠ 收工。总结、更新、发版之后按顺序回沉，不要跳过：

### 1. 先收 App 自己的尾

- 本地 `dist` 只留当前版本，旧包移进归档；`dist-market` 不提交。
- 一次性调试脚本移出仓库，或加进 `.gitignore`。
- 更新 App 的 README：装什么、怎么配、有什么限制、怎么更新。

### 2. 盘点可回沉项

看这一轮的改动，按类找候选：

| 候选 | 典型信号 |
| --- | --- |
| 库 / 工具函数 | 两个 App 都在写同一段读写、重试、鉴权、解析 |
| UI 组件 | 同一套卡片外壳、列表、预览、叠层出现了第二份 |
| 脚本 | 反复手敲的打包、校验、清理、探测命令 |
| 文档 / 排查方法 | 同一个报错查了两次，或结论只留在会话里 |
| 流程判断 | 这次的顺序、停点、验收标准和以前不一样 |

### 3. 判断与泛化

满足任一条才进库：**跨 App 可能再用**、**同类问题第二次出现**、**能参数化后复用**。

进库前必须：

- 去掉 App 名、固定路径、端口、账号与用户数据；
- 把差异变成参数，写清使用边界与不适用场景；
- 不把“还没验证的猜想”写成规则。

不沉淀：一次性业务数据、具体用户内容、只对某个 App 成立的配置。

### 4. 落位到 `toast/HANA`

| 类型 | 位置 |
| --- | --- |
| 可复用逻辑 | `lib/`，配 `.test.mjs` |
| UI 组件与样式 | `ui/`，配测试或示例 |
| 命令与检查 | `tools/`，先跑 `--list --json` 或 dry-run |
| 经验与流程 | `docs/REUSABLE-PARTS.md`、`docs/DEV-NOTES.md` |
| 新的专用流程 | `docs/` 下新文档，并从工作流链接过去 |

### 5. 验证

```bash
cd toast/HANA
npm test
```

新增脚本/组件要补测试；只改文档也要确认命令、路径、版本号没写错。

### 6. 记账与版本

- `docs/REUSABLE-PARTS.md` 加一行：能力 / 位置 / 适合解决什么 / 使用边界。
- `docs/DEV-NOTES.md` 追加编号条目：现象、根因、修法、验证。
- 工具箱有实质变化就升 `package.json` 版本；只改错别字不升。

### 7. 反哺工作流

如果这次改变了「先做什么、怎么判断、哪里停」，同步改：

- `SKILL.md` 的阶段表与红线；
- `references/playbook.md` 的判据与停点；
- `references/habits.md` 的踩坑结论；
- `references/sdk-capability-table.md` 的能力与缺口。

只写进会话或 App README，不算反哺。

### 8. 提交并回读

```bash
git -C toast/HANA status --short
git -C <wf-hana-app> status --short
```

两个仓库分别提交、推送，再 `ls-remote` 回读确认远端就是本地 HEAD。

### 9. 没有可回沉项也要留痕

在 `docs/DEV-NOTES.md` 记一句“本轮无可回沉”，并说明检查过哪些类别；
不要因为没东西可写就跳过这一步。
