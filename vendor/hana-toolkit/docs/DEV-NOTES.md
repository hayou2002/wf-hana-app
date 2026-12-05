# Hana 扩展开发经验

来自语音输入、语音朗读两个扩展的实战教训，按踩坑频率排序。

## 索引

这篇按时序记录原始踩坑；按领域整理的入口在：

- 上游跟随 → `docs/UPSTREAM-SYNC.md`
- 运行与数据 → `docs/RUNTIME-NOTES.md`
- 界面与交互 → `docs/UI-NOTES.md`
- 补丁与宿主 → `docs/SMART-PATCH.md`、`docs/STREAMING-ASR.md`、`docs/STREAMING-TTS.md`
- 打包与发布 → `docs/APP-UPDATE-SAFETY.md`、`docs/MARKET.md`

## 1. 补丁只插入，不改宿主代码

**错误做法**：在 `CardShell-*.js`、`PlanModeButton-*.js` 里改变量名、插 React 节点。

**后果**：Hana 每次升级都重排 chunk、重命名压缩变量、改 DOM 结构，补丁立刻变成
悬空引用，表现是整页白屏。

**正确做法**：只往聊天页 `</body>` 前插一行 `<script>`，界面改造由脚本在运行时
操作 DOM。宿主文件一个字节都不动，升级后最多重新注入一次。

用 `patch/index.mjs` 的 `injectScriptTag()`，它保证：

- 已注入时只推 `?v=` 版本号，不重复插
- 写前算 diff，没变化不落盘
- 写完读回校验，失败就报错退出，不留半套
- 移除时扫全部 HTML，清理旧版本残留

## 2. 不写死路径

Hana 的安装位置、渲染器目录名、入口文件名在不同机器和不同版本上都不同。

按锚点判断，而不是按名字：

- 渲染器目录：扫描 `<HANA_HOME>/artifacts/renderer/*`，按 mtime 取最新
- 聊天页：有 `</body>`，且有 `type="module"` 的 `./assets/main-*.js`
- `HANA_HOME`：`--home` → 环境变量 → `~/.hanako` 依次回退

不要匹配 `CardShell-XXXX.js` 这种带 hash 的文件名。

## 3. MutationObserver 必须有幂等保护

最容易造成白屏的写法：观察 DOM → 改 DOM → 再次触发观察 → 无限循环。

三件套缺一不可：

```js
// 1. 写入前判断当前状态，已经对就直接返回
if (button.dataset.state === next) return;

// 2. 观察器回调合并到一帧，一帧最多执行一次
let scheduled = false;
observer = new MutationObserver(() => {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => { scheduled = false; sync(); });
});

// 3. 补丁自身出错不能影响宿主
try { sync(); } catch (error) { console.error("[patch]", error); }
```

还有一条：**播放计时只改 `textContent`，不要重写 `innerHTML`**。

## 4. 宿主重渲染会换节点

React 重渲染后旧节点被替换，按对象引用记状态会失效（按钮「变不回小喇叭」）。

改用 `data-message-id` 这类稳定标识记状态，每次渲染后重新对节点应用状态。

## 5. 两个扩展必须彻底隔离

同一台 Hana 上装多个扩展时，任何共享项都会互相踩：

| 项 | 必须唯一 |
|---|---|
| 注入标记 | `data-hana-<app>-<功能>` |
| 注入脚本名 | `<app>-<功能>.js` |
| 状态文件 | `<app>-patch.json` |
| 本地端口 | 各用各的，不共用 |
| 注入版本号 | 各自递增，互不影响 |

## 6. App 路由调用

- 卡片里用 `hana.api.fetch(path)` 时，`path` 是**相对 App 路由**的，例如 `/state`；
  不要带 `/api/apps/<id>/routes` 前缀。
- 普通浏览器预览时才拼完整路径，`hana-card.js` 已经处理了这个分支。
- 返回体统一 `{ ok: true, ... }`；业务失败用 `{ ok: false, error }`，
  前端 `api()` 会把它抛成 Error，调用方只 catch 一次。

## 7. 安装与自愈

- App 安装后只有自己的目录，仓库外的组件不会被复制过去。
  共用代码要在打包前同步进 App（`sync-hana-patch.mjs`）。
- 安装包里的 `node_modules` 默认不打包；只有本地服务确实需要的依赖
  （语音输入的 `ws`、`opusscript`）才按目录白名单带进去，否则离线装完起不来。
- App 启动时做一次 `patch-if-stale` 自检：标记在、脚本在就跳过，否则重新注入。
  用户手动「停止服务」要写标记文件，重启时不要强行拉起。

## 8. 发布纪律

- 已存在的同名发布包不覆盖。它就是线上 Release 和商店审批引用的资产，
  覆盖会让 `sha256` 对不上。要重发就升版本号。
- 打包前确认仓库工作副本干净，否则包和仓库对不上。
- 安装包不带 `.git`、`.gitignore`、README 配图、测试和文档。
- 凭据不进库，`server-info.json` 这类文件永远在 `.gitignore` 里。

## 9. 排查顺序

用户说「按钮不见了 / 点不了 / 没声音」时，按这个顺序查，不要瞎改代码：

1. `node tools/probe-renderer.mjs` — Hana 是不是升级了？锚点还在不在？
2. `node tools/verify-inject.mjs --check <app>=<marker>` — 注入还在不在？脚本文件在不在？
3. 看 App 是否 `loaded`，本地服务端口是否在监听。
4. 再查业务逻辑（密钥、模型、网络）。

前两步能覆盖大部分「升级后失效」的问题。

## 10. 平台差异

- 主逻辑都是 Node + 网页，跨平台问题主要出在「拉起本地服务」这一步。
- Windows 用 `Start-Process -WindowStyle Hidden`；macOS / Linux 需要各自的
  守护方式，没验证过的平台不要写成「支持」。
- 路径拼接一律用 `path.join`，不要手写分隔符。
- 文件名可能含中文，zip 写入时用 UTF-8 标志位（`0x0800`）。

## 11. 只读目录用子进程，不重复扫描

App 不能直接读宿主目录时，交给只读子进程。配方工坊最初每条缩略图都重新扫描整个
配方库，24 条预览的扫描开销约 10 秒；把目录结果留在子进程内缓存后，后续 24 次
读取约 50 毫秒。

通用协议在 `lib/json-worker-client.mjs` 和 `lib/json-worker-host.mjs`：

- 每行一个 JSON，客户端按 id 分发；
- 同一子进程复用到关闭；
- 请求超时只拒绝当前 Promise，不阻塞其他请求；
- `readRoots` 会转成 Node 权限模型的 `--allow-fs-read`。

目录扫描、模板解析这类同步工作适合放进子进程。不要把 UI、路由注册或宿主调用放进去。

## 12. 预览列表按 key 复用

每次收藏、整理或改分类都重建整页卡片，会让所有 iframe 重新加载。改用稳定 id 复用
DOM 后，只更新文字、徽标和顺序。复用函数在 `ui/keyed-list.js`，视觉顺序用 CSS
`order` 表达，不移动节点。

配套注意：

- 同一预览的并发请求合并成一个 Promise；
- 详情预览按内容键去重，名称变化但模板未变时不要重载；
- 缩略图缓存设上限，配方工坊在浏览器侧限制为 48 条；
- 预取范围从 800px 收到 320px，减少首屏外的无谓 iframe。

## 13. 打包先看清单，再看体积

配方工坊第一次打包把 `.preview-audit` 带进 zip，体积到 275 MB；排除后只有 1.7 MB。
发布前先跑：

```bash
node tools/pack-app.mjs --app <app-dir> --list --json
```

默认排除已加入 `.preview-audit`、`test`、`tests`、`coverage`、`dist`、`release`
和 `assets/readme`。`scripts/` 仍可能包含运行期脚本，所以不按目录名一刀切。

App 仓库本身也不要放测试和审计脚本。开发脚本留在工作区，仓库只保留运行内容和门面资料。

## 14. 一个可见性只能有一个真相

**现象**：卡片上同时有「启用原生话筒」和「按钮模式」，用户不知道开哪个；切换模式也不生效。

**根因**：两个开关都能改变「显示哪个话筒」，后端还保存了旧的 `enabled=false`。补丁只读其中一个，
另一个继续影响原生按钮，组合状态互相打架。

**修法**：只保留 `buttonMode`（本应用 / Hana 原生）。后端 `normalizeSettings` 不再返回 `enabled`；
旧存储里的 `enabled=false` 直接忽略，缺失值按启用处理。卡片在原生模式下隐藏「边说边写 / 插入位置 /
识别语言」，因为这些设置只影响本应用按钮。

**验证**：`/settings` 返回体不再含 `enabled`；两种模式来回切换，卡片和按钮同步变化。

## 15. 隐藏宿主按钮要按角色，不能按「不是发送」

**现象**：隐藏原生话筒后，生成中的「停止」或录音中的「停止录音」也一起消失。

**根因**：CSS 用 `:not([data-mode="send"])` 一刀切，`data-mode="recording"` 和 `stop` 都被当成话筒。

**修法**：运行时把宿主按钮分成 `voice / send / stop / self / other`。只有 `voice` 角色允许在 split
模式下隐藏；`recording` 归为 `stop`；标签「停止录音」先判 `stop`，再判 `voice`。宿主没换
`data-mode`、只把标签改成「发送」时，`发送` 优先于 `data-mode="voice"`。

**验证**：`data-mode="recording"` 的按钮在 split 模式下仍可见；`data-mode="voice"` + `aria-label="发送"`
分类为 `send`。

## 16. 补丁要自报状态，不能静默失效

**现象**：界面上出现两个话筒，但控制台没有任何错误；用户只能截图反馈。

**根因**：补丁只负责插按钮，没有检查「现在有几个话筒可见」「原生按钮有没有被标记」。

**修法**：`smart-patch.status()` 返回 `visibleVoiceButtons`、原生按钮角色和显示状态、`warnings`。
`duplicate-voice` 表示双话筒；`button-missing` 表示按钮被 React 冲掉且没补上；`settings-error`
表示设置读取失败；`settings-stale` 表示超过 4 个轮询周期没成功读取。告警集合变化时打一条
`console.warn`，恢复后打一条 `console.info`。

**验证**：故意关掉原生隐藏，`status()` 报 `duplicate-voice`；删掉按钮后 `status()` 报
`button-missing`；设置接口抛错时报 `settings-error`，但按钮仍可用。

## 17. 注入版本用内容哈希，不靠手改

**现象**：改了注入脚本，浏览器还在用旧文件；查半天才发现 `VERSION` 忘了 +1。

**根因**：`?v=` 是人工维护的，复制脚本、改注释、换文件都可能忘记同步。

**修法**：`patch/version.mjs` 用 SHA-256 前 12 位做默认版本；`inject-script.mjs` 默认
`--version auto`。内容不变就不换 URL，内容一变自动换版本。需要固定版本时仍可显式传 `--version 9`。

**验证**：同内容两次注入版本相同；改一个字符后版本变化；显式版本保持原样。

## 18. 模式切换必须让补丁实时读到

**现象**：卡片上切到「原生单按钮」，输入框旁边还是自己的话筒，或者两个都在。

**根因**：卡片只保存了设置，补丁从未读取；或者只在启动时读一次，之后不再刷新。

**修法**：补丁从 App 路由读设置，做并发去重和键缓存；窗口聚焦、页面重新可见时立即刷新，
2 秒兜底轮询。设置没变就不重复应用，变了就更新 `html[data-hana-smart-*-button-visible]` 和
`html[data-hana-smart-*-native-hidden]`，再由 CSS 切换。

**验证**：点「应用设置」后最多 2 秒按钮切换；切到原生再切回，`visibleVoiceButtons` 始终为 1。

## 14. 公开版本与门面

- 首个公开版本从 `0.0.1` 开始；清单、包清单、页面资源版本号、Release tag 和 zip 文件名统一。
- Release 附件上传后重新下载并核对 SHA-256。
- 公共 README/hero 不写固定配方数量、具体用户配方或“内置配方包”。内容来自用户本机库时，
  用“本机读取、源文件只读、本地偏好”表达。
- `pageIcon` 按 UI 根目录解析。清单写 `assets/recipe-studio.svg` 时，文件应放在
  `ui/assets/recipe-studio.svg`，否则加载器会退回未声明状态。

## 15. 图标不是一个字段

A 区页签和 B 区页面入口使用的是卡片清单里的 `pageIcon`，不是根级 `icon`。

| 图标位置 | 清单字段 | 文件落点 | 说明 |
| --- | --- | --- | --- |
| 应用图标 | `icon` | App 根目录的 `assets/` | 安装、扩展中心和应用身份 |
| A/B 页面图标 | `contributes.cards[].pageIcon` | `ui/assets/` | 顶部页签和左侧页面入口共用同一个图标 |
| 卡片封面 | `contributes.cards[].face.image` | `ui/assets/` | 卡片中心与封面预览 |
| 输入栏按钮 | `contributes.ui.inputStatus[].icon` | `ui/assets/` | 输入框旁的状态按钮 |

表情包 App 的 `pageIcon` 指向 `assets/nav-icon.svg`，实际文件在
`ui/assets/nav-icon.svg`；根级 `icon` 仍是独立的 `assets/icon.png`。
改 A/B 图标只动 `pageIcon` 和它对应的 `ui/assets` 文件，不要改根级应用图标。
发布前跑 `node tools/check-app-icons.mjs --app <app-dir>`，逐项确认声明文件存在。

## 16. 宿主列表增强要区分总览页和应用内页

卡片中心这类页面会在同一个网格里切换总览、应用内页和回收站。不要拿当前网格
重新计算全量导航分组：

- 总览页：用当前的卡片/应用栈映射分组。
- 应用内页：当前网格只包含这一个应用，不能代表左栏全部应用。保留已有的分组映射，
  只清理不属于本页的选中态。
- 宿主重绘左栏时，自定义属性可能丢失；重新应用前先读
  `data-*-original-label` 和稳定成员 key，避免把 `voice-input` 这类应用原名露出来。
- 分组视图的返回按钮和页头要从原生节点克隆。原生类名、图标、数量结构一起复用，
  不要手写近似按钮。

## 17. 叠卡不要旋转高圆角卡片

带 `border-radius` 和 `corner-shape:squircle` 的卡片，在旋转后会出现次像素锯齿：
1x 看起来还行，1.25x / 2x 的白边会毛躁。用整数像素 `translate` 做层错位，
顶层保持居中，底层偏移；悬停只平移展开。现成实现见
`ui/clean-stack.js` + `ui/clean-stack.css`。

## 18. 注入脚本替换后要完全重启 Hana

注入脚本是在 Hana 渲染层启动时加载的。只重开卡片中心或刷新某个内页不会重新执行
`index.html` 里的新 `<script>`；用户会继续看到旧内存中的界面。发布和自测都按
「完全退出 Hana → 重新打开」验收。管理卡文案必须写明这一点。

## 19. 发布用工具打包，不手写临时压缩

这次卡片收纳一开始用临时脚本拼 zip，虽然产物可用，但绕过了 `pack-app.mjs`
的排除清单和干净工作副本检查。下次先跑：

```bash
node tools/pack-app.mjs --app <app-dir> --list --json
```

确认没有测试、README 配图、旧 dist、临时脚本后，再正式打包和发 Release。

## 20. 自带 skills/ 会让 Windows 用户永远更新不了

配方工坊 0.0.1 把 `skills/anything-to-recipe/SKILL.md` 放进了 App 包。Hana 加载后
会为 `apps/<id>/skills` 建立 chokidar 监听；Windows 下这个目录句柄会让
`rename(apps/<id>, apps/<id>.update-backup-xxx)` 直接报
`EPERM: operation not permitted`。停用 App 不会释放句柄，`setEnabled(false)`
之后依然能查到监听。

实测修复方式：

- 从包里去掉 `skills/`，同一版本、同一个 zip，立即安装成功；
- 技能改发独立 `.skill` 包，App 里只做首次使用提示；
- 不要试图在 App 启动时把技能写进 `~/.hanako/skills`：沙箱只允许写
  `app-data/<id>`，而且绕过技能管理器会丢失注册与按 Agent 启用。

详见 `docs/APP-UPDATE-SAFETY.md`。给上游的最小修复是：App 更新重命名前，
先注销该 App 的技能外部路径并关闭 watcher，装完再挂回来。

## 21. 市场上架用官方打包器，不是本地 zip

市场登记只认宿主 `scripts/extension-pack.mjs` 产出的
`<kind>-<id>-<version>.zip` 与 `.entry.json`；`approvals.json` 里的 `sha256`
必须抄 entry 的 `archive.sha256`。本次用 `pack-app.mjs` 打的包名
（`recipe-studio-0.0.2.zip`）不符合市场命名，只能在本地安装用。

投稿是向 `liliMozi/hana-marketplace` 提 PR，同时改 `registry.json` 与
`approvals.json`；分支落后会冲突，rebase 后重放两条记录。注意清空分支会让
GitHub 自动关闭 PR，需要重开。完整步骤见 `docs/MARKET.md`。

## 22. 卡片中心种子要跟宿主 id 一致

卡片收纳第一版按 `entityId` 算堆叠种子，结果卡片组 hover 的方向和 Hana 内置
应用栈对不上。宿主原生 `pj` 用的是卡片 `id`：

- 内置卡：`definitionId` 去掉 `builtin:`；
- 插件卡：`plugin:<pluginId>:card:<cardId>`；
- 插件页/侧栏：`plugin:<pluginId>:<surface>`，surface 是 `page` / `widget`。

最容易错的是插件页：卡面 DOM 的 `data-card-center-surface` 对侧栏也写 `card`，
必须读 `data-card-center-plugin-surface`。现成实现见
`lib/card-center-seed.mjs`。

另外，静止状态不要沿用原生旋转。原生栈静止也有小角度，旋转会让 1.25x / 2x
DPR 下的卡面和圆角边缘发虚；保留整数像素位移，hover 时再套原生旋转公式，
既保持方向一致，也保持静止锐利。

## 23. 市场上架的三段版本与干净打包目录

市场同步器要求三段式语义版本。卡片收纳已经把 `manifest.json`、`package.json`、
页面版本号、tag 和附件名统一成 `0.0.1.5`，本地安装正常，但市场校验直接报
`entry version "0.0.1.5" is not a semantic version`。上架版本改成 `0.0.2`
后重新打包才通过。

宿主 `extension-pack.mjs` 会递归收目录里的全部文件，不读 `.gitignore`。如果直接
指向工作仓库，`.git`、`dist`、`test-output` 都会进包。正确做法是先复制运行内容
（manifest、入口、ui、assets、patch、vendor、sdk 等）到 `<tmp>/<app-id>/`，
再用官方打包器。

两个自动化细节：

- 本地跑 `extension-market-sync.mjs --check` 要带只读 `GITHUB_TOKEN`，否则容易被
  GitHub API 限流成 403；check 输出 `index would change` 且无失败项才算通过。
- 用 REST 创建 Release 时，若 tag 已由 `git push` 推上去，`target_commitish`
  必须用完整 40 位 commit SHA；短 SHA 会返回 422。

投稿分支不要以旧 fork 的 `main` 为基线。市场条目每天都在追加，这次准备期间
`registry.json` 就从 108 条涨到 143 条，旧分支上的 PR 直接变成
`mergeable_state: dirty`。正确做法是每次都 `git fetch upstream main`，在最新
`registry.json` / `approvals.json` 末尾重放自己的两条记录，再推同一个分支。

## 24. 同状态重绘会打回录音计时

语音输入录音时按钮显示 `0:00`，原因是 smart-patch 每次 `ensure()` 都重写
`innerHTML`。`recording` 状态没变，但计时文字每秒都在变，2 秒兜底刷新会把
`0:03` 重置成模板里的 `0:00`。

修复原则：运行时只在 `data-state` 真正变化时重写按钮内容；同一个状态内的
动态文本由业务脚本自己更新。真机用 CDP 直接读按钮：录音 3.5 秒后
`state=recording`、文本应包含 `0:03`。

## 25. 流式模型列表不认模型名，只认 protocolId

豆包 provider 里模型名写着“免费流式”，但 `protocolId` 是
`volcengine-bigasr-transcription`，Hana 计算出的 `streaming` 是 `false`，
所以不会出现在“流式语音识别”下拉框。

验证方法：调用
`GET /api/speech-recognition/providers`，看目标模型的 `streaming` 字段。
本机实测：

- `volcengine-bigasr-transcription` → false
- `openai-audio-transcriptions` → false
- `openai-realtime-transcription` → true
- `volcengine-sauc-streaming` → true

正确拆法是保留批处理模型，再新增一个 `openai-realtime-transcription` 模型；
本地服务实现 `/v1/realtime?intent=transcription`，把 24kHz PCM 重采样到
16kHz 后转给豆包 `/stream`。流式下拉框出现不代表链路通，必须再用真实
WebSocket 探针检查 `session.updated → completed`。

## 26. 卡片沙箱不弹原生 confirm / prompt

语音朗读的「删除方案」第一版调用 `window.confirm`，在 Hana 卡片里点击没有任何反应：
沙箱拦截了原生对话框，函数直接返回假值。`window.prompt` 同理，「另存为」也会失效。

修法：破坏性操作改成两次点击确认——第一次把按钮改成「确认删除」并加 `is-armed`，
8 秒内再点才执行；切换选中项或超时自动复位。重复使用的实现是
`ui/hana-card.js` 的 `createArmedAction`。需要输入名字时用卡片内的输入行，不用 `prompt`。

## 27. 旧卡片 state 会冲掉新保存的列表

卡片是长期打开的，内存里的 `state.config` 可能比磁盘旧。普通保存如果直接提交整张
自定义方案表，旧 state 会把刚保存的条目冲掉；用户看到的就是「方案自己没了」。

修法：服务端按 id 合并，删除必须显式带 `removePresetId`；内置预设的本机调整同样按 id
合并，「复原」带 `resetPresetId`。通用实现见 `lib/merge-by-id.mjs`。

## 28. 流式 TTS 和流式 ASR 不是同一个门槛

供应商支持 SSE / PCM16，只说明模型能流式返回；能不能进 Hana 的通话列表由宿主模型归属
决定。Hana 1.6.20 对 `owner.kind === "app"` 的模型直接返回空流式适配器，所以自定义
TTS 只出现在「语音合成」，不会出现在通话列表。MiMo `mimo-v2.5-tts` 实测支持
`stream: true`、24kHz PCM16、首包约 0.65 秒，但仍不能用于通话。

不要为此写补丁或伪造 `streaming`；在卡片里写清边界。详见 `docs/STREAMING-TTS.md`。

## 29. 移植外部项目要把「跟随上游」一起交付

移植一个外部项目时，只抄当天的人格和规则，第二次上游更新就会退回手工。
正确做法是同时交付四件事：首次适配基线、检查更新路由、自动覆盖 + 重放、
升级 SOP。内容层自动，机制层只标人工，App 代码改动单独发版。

三层边界和验收清单见 `docs/UPSTREAM-SYNC.md`，通用逻辑在
`lib/upstream-sync.mjs`。不要把「检查更新」做成只读展示：按钮必须有请求、
有忙碌态、有结果。

## 30. App 安装目录不要写运行数据

开发时直接改 `~/.hanako/apps/<id>` 看起来很方便，但打包安装后这个目录属于
App 本体，升级会整体覆盖；Windows 下还可能有目录锁。上游同步生成的新底板、
缓存、备份都应写到 `<app-data>`。

加载顺序做「安装目录基线 + 数据目录覆盖层」：覆盖层存在就优先，删除覆盖层
就退回安装包里的中文基线。这样既能回退，也不会让用户数据绑死在某个安装版本。

## 31. GitHub 匿名接口会限流，检查更新要有退路

Release API 和 commit API 都可能返回 403。只写 API 一条路时，用户点检查更新
会直接失败。退路是：Release 页 `releases/latest` 的 302 `Location`，以及
`commits/main.atom` 里的 `Commit/<sha>`。

实现见 `lib/upstream-sync.mjs` 的 `checkGithubUpstream()`。请求要带
`User-Agent`，超时要能中断，不要把 token 写进前端。

## 32. 行尾不同会让上游永远「有更新」

上游文件是 `LF`，Windows 检出或编辑器保存成 `CRLF` 后，直接哈希会得到不同结果，
面板每次都报变更。哈希与行级 diff 前先统一 `CRLF` / `CR` 为 `LF`，并去掉行尾
空格；这样同一版本重复检查才能稳定得到 `changedRules=0`。

## 33. 标记段重放要「先删旧、再写新」

自动更新角色提示词时，正确顺序是：定位并删除旧的 `begin/end` 段，保留标记外
原文，再追加新段。反过来先追加再删旧，容易留下两段，角色越用越长。

写入方式必须记在标记里（`mode=overlay|replace`）。只按「有没有原文」推断，
下一次重放可能把用户明确选择的覆盖模式改回追加。旧标记没有 `mode` 时推断一次，
并把结果写回新标记。通用实现见 `lib/upstream-sync.mjs`。

## 34. 卡片滚动条要短、无感、自动隐藏

常驻细滚动条会一直占着右侧一条灰线。做法是固定 4px，静止时 thumb 透明，
滚动时给根节点加 `.is-scrolling`，停止滚动约 700ms 后移除。样式与脚本分别是
`ui/quiet-scrollbar.css` 和 `ui/quiet-scrollbar.js`。

滚动事件不冒泡，监听时要 `capture: true`；否则容器内滚动不会触发根节点的类名切换。

## 35. 本机 Hana 服务发现要按顺序试，不要把 EPERM 当「没启动」

App 需要调本机 REST 时，先读宿主注入的 launch 配置，再依次试环境变量、
App 数据目录上两级、`~/.hanako`。读取 `server-info.json` 报
`ERR_ACCESS_DENIED` / `EPERM` 时，说明进程权限或沙箱拒绝，不等于 Hana 没启动；
提示用户重启 Hana 或重装 App，比只报「找不到文件」可执行。

不要把 `server-info.json` 的端口和 token 打进日志、错误消息或卡片界面。

## 36. 持久化分组不要按「当前 DOM」裁剪成员

卡片中心是逐张挂载的。如果在每次渲染后都用「当前网格里的卡片」作为有效集合去裁剪
分组成员，重绘中途就会被判为失效；成员删到不足两个时整组消失，紧接着的保存又把这份
残缺状态写回 localStorage 和 `groups.json`，一次刷新就永久损坏。

四条约束：

- 裁剪要等渲染稳定：同一 owner 连续两次达到历史最大卡片数，且距首次观察超过数秒；
  卡片数低于历史峰值时一律不裁剪（可能只是没加载完）。
- 首次拉取不要把本地缓存整表推给服务端：按 id 合并，同 id 取 `updatedAt` 较新的一份，
  只有本地确实更新时才回推。
- 写入带 `baseVersion`：服务端版本不一致返回 `409` 并回传当前快照，前端合并后重试。
- 写前备份 `<file>.bak`，并拒绝用空列表覆盖非空数据（显式 `allowEmpty` 才允许清空）。

`lib/merge-by-id.mjs` 解决的是「旧 state 整表覆盖」；这里再叠加时间戳取舍与渲染门。
参考实现：`hana-card-groups` 0.0.4 的 `lib/groups-store.mjs`。
