# Hana 扩展复用地图

这份表来自语音输入、语音朗读、配方工坊、卡片收纳的实现和发布过程。只记录已经反复用到、或者明确能跨 App 复用的部分。

## 索引

- [按领域看经验](#按领域看经验)
- [库](#库)
- [组件](#组件)
- [脚本](#脚本)
- [已证实的实现经验](#已证实的实现经验)

## 按领域看经验

| 领域 | 文档 | 收什么 |
| --- | --- | --- |
| 上游跟随 | `docs/UPSTREAM-SYNC.md` | 版本检测、快照、标记段覆盖、机制人工适配 |
| 运行与数据 | `docs/RUNTIME-NOTES.md` | 安装目录只读、状态缓存、服务发现与回退 |
| 界面与交互 | `docs/UI-NOTES.md` | 入口与 E 区搭配、窄面板、细滚动条、按钮顺序、破坏性操作 |
| 补丁与宿主 | `docs/SMART-PATCH.md`、`docs/STREAMING-*.md` | 输入框按钮、流式 ASR / TTS 边界 |
| 程序化工具调用 | `docs/RUNTIME-NOTES.md`、`docs/UPSTREAM-SYNC.md` | `codemode` 能力、超时与工具模式、PTC 类项目适配 |
| 打包与发布 | `docs/APP-UPDATE-SAFETY.md`、`docs/MARKET.md` | 更新锁、官方打包与市场上架 |
| 回沉方法 | `docs/HARVEST.md` | 每轮结束怎么盘点、泛化、落位 |

## 库

| 能力 | 位置 | 适合解决什么 | 使用边界 |
| --- | --- | --- | --- |
| JSON Lines 子进程客户端 | `lib/json-worker-client.mjs` | App 不能直接读宿主目录时，把文件扫描和解析放进只读子进程；按 id 分发并发请求，空闲自动退出 | 子进程脚本自己负责业务；`cwd` 默认临时目录，不要继承 App 目录 |
| JSON Lines 子进程宿主 | `lib/json-worker-host.mjs` | 在子进程里注册 `handle({ action, payload })`，自动处理 JSON 行、错误和响应 id；`stdin` 关闭即退出 | 长任务要自己控制取消；不要在这里写宿主 UI |
| 按 id 合并列表 | `lib/merge-by-id.mjs` | 长期打开的卡片保存旧 state 时，按 id 合并而不是整表覆盖；删除必须显式传 `removeId` | 只处理带稳定 `id` 的对象数组；顺序沿用当前列表，新条目追加在后 |
| 跟随上游项目 | `lib/upstream-sync.mjs` | 检查 GitHub tag / commit（限流时退回 Release 页与 atom）、抓取快照、按标记段覆盖或追加、行尾归一化哈希与文本 diff | 只处理文本内容；机制变化要调用方自己判定为人工适配，不自动改宿主配置 |
| 文件态状态缓存 | `lib/state-cache.mjs` | 卡片首屏先读上次结果，签名或 TTL 变化后再重读；原子写入，坏文件返回 `null` | 只负责读、写、新鲜度判断；缓存键与业务签名由调用方提供 |
| 卡片中心种子与原生悬停 | `lib/card-center-seed.mjs` | 按宿主真实卡片 id 计算应用栈种子；静止保持锐利，悬停复刻原生 `pj` 位移与旋转 | 只处理卡片中心列表增强；不负责卡片内容与点击行为 |
| Hana 卡片前端工具 | `ui/hana-card.js` | App 路由请求、忙碌态、横幅、格式化、事件守卫、两次点击确认 | 不处理业务模型与具体方案 |
| 智能补丁 | `patch/index.mjs` | 往 Hana 聊天页插入/移除脚本，按锚点定位并自检 | 只插入，不改宿主文件 |
| 智能补丁运行时 | `patch/smart-patch.js` | 输入框旁按钮挂载、原生按钮角色识别、模式切换、`status()` 自诊断 | 只处理 composer/action button；录音、转写、请求留给 App |
| 注入版本 | `patch/version.mjs` | 用脚本内容哈希生成 `?v=`，内容变了才换缓存 | 只生成版本字符串，不负责写文件 |
| 补丁命令行参数 | `patch/args.mjs` | `--name value`、`--name=value`、声明式布尔开关 | 只做解析，不处理业务默认值 |

## 组件

| 能力 | 位置 | 适合解决什么 | 使用边界 |
| --- | --- | --- | --- |
| 管理卡片样式 | `ui/hana-card.css` | 卡片外壳、顶部、区块、字段、按钮、状态点 | 业务列表和专用面板写自己的 CSS |
| 详情与布局设置 | `ui/detail-layout/` | 浮窗/右侧钉住、宽高调整、布局示意备份 | 只处理详情展示方式，不包含业务详情表单 |
| Keyed DOM 复用 | `ui/keyed-list.js` | 画廊或列表重渲染时保留现有节点与 iframe，只增删变化项 | 用稳定 id 做 key；顺序通过 CSS `order` 表达 |
| 缩略预览画布 | `ui/preview-gallery.css` | 16:10 预览区、等比缩放、固定桌面宽度、上下居中、fallback | 页面宽度和缩放值由调用方计算 |
| 干净叠卡 | `ui/clean-stack.js` + `ui/clean-stack.css` | 同类卡片/缩略图叠层，整数像素错位、悬停平移展开 | 不负责卡片内容；标题与数量由调用方渲染 |
| 细滚动条 | `ui/quiet-scrollbar.js` + `ui/quiet-scrollbar.css` | 4px 滚动条，静止透明，滚动时出现，停止后自动隐藏 | 需要把 `.is-scrolling` 放在 `html` 或实际滚动容器上；颜色依赖 `--vi-text` |
| 界面区域与承载选择 | `docs/LAYOUT-MODEL.md` | 用 A–E、A1/B1 统一讨论页面栏、会话区、右面板和无限画板 | 是沟通坐标，不要求逐像素对应 |
| 图标字段对照 | `docs/ICON-SLOTS.md` | 区分应用图标、A/B 页面图标、封面与输入栏图标 | A/B 共用 `pageIcon`，不能各设一张 |
| App 更新安全 | `docs/APP-UPDATE-SAFETY.md` | 自带 `skills/` 锁目录、子进程生命周期、覆盖更新检查清单 | 不是打包器；它解释为什么要这样打包 |
| 市场上架 | `docs/MARKET.md` | 官方 `extension-pack.mjs`、`.entry.json`、registry/approvals PR | 登记制，不接收源码上传 |
| 输入框按钮补丁设计 | `docs/SMART-PATCH.md` | 角色分类、模式同步、自诊断、迁移与真机验收 | 只覆盖 composer/action button，不替代 App 业务设计 |
| 流式 TTS 边界 | `docs/STREAMING-TTS.md` | 区分「供应商支持流式」与「Hana 通话列表可用」；App 模型不会进通话流式列表 | 不是协议桥；只说明宿主过滤与产品表述边界 |
| 开发后回沉 | `docs/HARVEST.md` | 每轮开发结束把经验、脚本、组件收回工具箱的检查清单 | 只收跨 App 可复用项，一次性业务留在 App |
| 跟随上游项目 | `docs/UPSTREAM-SYNC.md` | 移植外部项目后内置版本检测与升级：内容自动、机制人工、代码手动，含验收清单 | 不是包管理器；不替代上游正式依赖与 API 版本协商 |
| 运行与数据经验 | `docs/RUNTIME-NOTES.md` | 安装目录只读、数据目录覆盖层、状态缓存、服务发现与回退 | 只写跨 App 结论；具体业务留在各自 App |
| 界面与交互经验 | `docs/UI-NOTES.md` | 入口与 E 区搭配、窄面板、细滚动条、按钮顺序、忙碌态与两次点击确认 | 只记宿主约束；视觉方向仍走 `wf-design` |

## 脚本

| 能力 | 位置 | 适合解决什么 | 使用边界 |
| --- | --- | --- | --- |
| App 打包 | `tools/pack-app.mjs` | 长路径、大量小文件、中文文件名、拒绝覆盖发布包 | 只能打包干净工作副本 |
| 打包预检 | `tools/pack-app.mjs --list --json` | 发布前检查会进 zip 的文件，不写盘 | 输出的是纳入清单，不是安全扫描 |
| 渲染器探测 | `tools/probe-renderer.mjs` | Hana 升级后找聊天页、卡片中心页和锚点 | 不替代业务排查 |
| 补丁自检 | `tools/verify-inject.mjs` | 检查注入脚本和标记是否还在 | 只覆盖补丁，不覆盖 App 路由 |
| 图标槽位检查 | `tools/check-app-icons.mjs` | 检查各槽位声明文件是否存在、是否是普通图片 | 只查声明和文件，不判断视觉质量 |
| 补丁单文件打包 | `patch/bundle-script.mjs` | 把运行时和 App 业务脚本合成一个自包含脚本，仍只注入一行 | 只拼接源码；不替 App 做压缩或转译 |
| 流式 ASR 协议桥 | `docs/STREAMING-ASR.md` | 把本地整段识别服务接成 Hana 可识别的 OpenAI Realtime WebSocket，进入原生流式模型列表 | 协议桥只做音频与事件转换；识别仍由 App 自己的服务负责 |

## 已证实的实现经验

### 入口与界面

- 默认入口是卡片中心的卡片，详细操作走 E 区 `functionPanel`；不要再在 `contributes.settings` 做同功能设置页，两个入口会让用户分不清该点哪个。
- 先判断交互类型再选承载：有配置用卡片 + E 区；纯自动不加入口；只读用卡片本身；必须嵌进聊天才走界面改造。
- 用户说「卡片作为入口就够了」时，直接删 `contributes.settings`，不留兼容入口；改完回读 `/api/apps/cards` 和设置贡献，确认卡片带 `functionPanel`、设置贡献为空。
- E 区按 `400×760` 单列设计，窄面板与滚动条细节见 `UI-NOTES.md`。

### 读取与缓存

- 配方工坊最初为每条缩略图重新扫描整个库，24 次扫描约 10 秒；子进程缓存后，后续 24 次目录读取约 50 毫秒。
- 模板扫描原本会为了解析、健康检查和体积统计重复读同一个文件；改成一次读取并复用解析对象。
- 启动时不要先等完整扫描再注册路由。让首次状态请求和预热扫描共享同一个 Promise，页面能更早开始工作。
- 卡片首屏慢不一定是接口慢。把上次状态写进 App 数据目录，用角色签名、底板签名和版本号做键，命中时先回缓存，再后台刷新；`force=1` 负责绕过。
- 上游 diff 前先统一行尾。`CRLF` 与行尾空格会让同一个版本每次都报「有更新」，把真实变更淹没。

### 预览与列表

- 卡片画廊按稳定 id 复用 DOM。收藏、整理、分类修改后，已加载的 iframe 不必重新加载。
- 同一预览的并发请求要合并；详情预览按内容键去重，重复操作不要重放 iframe。
- 缩略图预取范围不要过大。配方工坊从 800px 收到 320px 后，首屏外 iframe 明显减少。
- 缩略图缓存需要上限。配方工坊在浏览器侧限制为 48 条，超出后淘汰最旧项。

### 宿主 DOM 增强

- 往卡片中心这类宿主列表加分组时，应用内页不等于总览页。不要在只拿到当前应用网格时重算全部导航；用稳定的成员 key 和原标签保留已有分组，回到总览后再精确映射。
- 需要复用原生页头时，克隆宿主当前的返回按钮、图标、标题和数量节点及其类名，不要手写一套近似样式。保留 `[数据锚点]` 只用于识别，不把宿主事件监听一起复制过来。
- 原生导航重渲染会丢自定义属性。把分组标签、成员行和原标签分开记，`live group ids` 决定保留还是还原，避免子页面把 `voice-input` 这类应用原名漏出来。

### 程序化工具调用

- Hana 的 `codemode` 是 DSH `run_code` 的同类能力：QuickJS 脚本通过
  `tools.<name>` 调会话工具，支持 `searchTools()`、`Promise.allSettled`、
  `store()` / `load()` 和 `// @options`。
- 它没有 Node、fs、网络和定时器；默认 60 秒、最长 120 秒，交互式工具不要放进脚本。
- `tool_call_mode` 是 Agent 配置，不是提示词：PTC 类底板要写 `full`，
  并在创建、套用、重放三条链路都检查。
- 派生底板同步先更新基础底板，再重算派生 `baseKey`；否则覆盖层会被判过期。
- 单个 `codemode` 脚本控制在 120 秒内；长任务拆成多个脚本，每个脚本先落盘中间结果，
  下一次从结果继续。不要把长循环和用户等待塞进同一个脚本。
- 上游专属内省（如 `cordis` / `dsh-doc`）清洗后，最好补一段“宿主等价段”：
  先查 Hana 公开 SDK、扩展/应用清单和工具目录，不猜 API。等价段在加载时追加，
  不写进上游基线或 `baseKey`，这样改等价段不会让已有覆盖层失效。
- 面板状态要区分「只有安装包基线」和「已同步上游」：前者显示“本地基线 · 待同步上游”，
  后者才显示“已对齐”。网络失败时用 `upstream-base.json` 离线重建覆盖层。

### 宿主输入框按钮补丁

- 输入框旁边补按钮时，最容易出的不是「挂不上」，而是「挂上了两个」：自己的按钮和宿主原生话筒同时可见。必须先识别宿主按钮，再按模式隐藏，不能只插不管。
- 隐藏原生按钮要按角色判断：`voice / send / stop`。早期用「不是发送就隐藏」的写法，会把「停止录音」「停止生成」一起藏掉；`data-mode="recording"` 必须归为 `stop`，不是 `voice`。
- 标签判定顺序要防版本漂移：「停止录音」先判 `stop` 再判 `voice`；宿主没换 `data-mode`、只把标签改成「发送」时，`发送` 要优先于 `data-mode="voice"`，否则发送键会被当话筒藏掉。
- 一个可见性只能有一个真相。语音输入同时有 `enabled` 和 `buttonMode` 两个开关时，用户不知道开哪个，后端也会保留互相冲突的旧值；现在只留 `buttonMode`，旧 `enabled=false` 直接忽略。
- 模式切换必须能被补丁实时读到：App 路由提供设置，补丁做请求去重、键缓存、窗口聚焦/页面可见时刷新和 2 秒兜底。只改卡片上的单选按钮、不通知补丁，就是「设置了但没生效」。
- 补丁要自报状态。`status()` 的 `visibleVoiceButtons` 在 split/native 两种模式下都应为 1；`duplicate-voice`、`button-missing`、`settings-error`、`settings-stale` 能让双话筒和失效在控制台直接暴露，不用等用户截图。
- 注入脚本版本用内容哈希，不再手写 `VERSION = "9"`。改了脚本忘记 +1 时，浏览器会继续吃旧缓存，表现就是「补丁没生效」。
- 通用运行时和 App 业务脚本分层维护，部署前用 `patch/bundle-script.mjs` 合成一个文件。注入器仍然只插一行 `<script>`，不引入多脚本时序问题。
- 同一状态内会变化的按钮内容（录音计时、实时字数）不要由 `ensure()` 重绘；只在 `data-state` 变化时重写 `innerHTML`，否则定时兜底会把计时打回模板值。
- Hana 的“流式语音识别”列表按 `protocolId` 算 `streaming`，不认模型名。`openai-audio-transcriptions` 和 `volcengine-bigasr-transcription` 都是批处理；要进流式列表，新增 `openai-realtime-transcription` 模型并实现对应 WebSocket。
- 真机验收至少查五件事：空输入一个话筒、输入文字出现发送、切原生只剩宿主按钮、切回恢复一个话筒、录音中停止键不被误藏。

### 叠卡与边缘

- 带圆角、阴影的卡片叠层不要用旋转制造随机感。旋转后 `corner-shape:squircle` 的像素边缘在 1.25x / 2x DPR 会毛躁。
- 用整数像素 `translate` 表达层级，顶层保持居中，底层偏移 3–10px；悬停只改平移。需要随机种子时用稳定 key 的 FNV 哈希。
- 发布前在 `1.25x` 和 `2x` 设备像素比各截一次边缘图，光看成品的缩略图会漏掉锯齿。
- 要复刻 Hana 原生应用栈时，静止状态仍用 `rotate:0` + 整数 `translate`；只在 hover 时套原生 `pj` 的旋转与位移。这样既保留原生散开的方向，又不会让静止卡面发虚。

### 卡片中心种子

- 原生应用栈的种子是卡片的 `id`，不是 DOM 上的 `entityId`，也不是完整的 `definitionId`。
- 内置卡：`definitionId` 去掉 `builtin:` 前缀，例如 `builtin:parallel-chat` → `parallel-chat`。
- 插件卡：`plugin:<pluginId>:card:<cardId>`。
- 插件页面/侧栏：`plugin:<pluginId>:<surface>`，`surface` 是 `page` 或 `widget`。必须读
  `data-card-center-plugin-surface`；`data-card-center-surface` 会把侧栏写成 `card`，
  用它算出的种子和原生对不上。
- 同一组卡片按网格顺序取前 3 张；种子只决定位移和旋转，不决定层级。层级始终是
  第一张最高。

### 注入版本生效

- 注入脚本是在 Hana 渲染层启动时加载的。替换脚本后，用户必须完全退出并重开 Hana；只重开卡片中心或刷新某个内页，运行中的旧脚本仍会继续存在。
- 管理卡里要把这条写成明确步骤，不能用“刷新或重开卡片中心即可”这种会误导的文案。

### 打包与发布

- 配方工坊第一次打包时把 `.preview-audit` 带进 zip，体积到 275 MB；排除后只有 1.7 MB。发布前必须看 `--list --json`。
- 先跑 `tools/pack-app.mjs --list --json`，不要为了省一步临时手写 `Compress-Archive`；清单会把测试、README 配图、旧发布包和临时文件提前暴露出来。
- App 目录含 `skills/` 时，`pack-app.mjs` 会告警：Windows 下宿主监听该目录，升级时目录改名报 `EPERM`；技能拆成独立包，详见 `docs/APP-UPDATE-SAFETY.md`。
- 上市场不要用 `pack-app.mjs` 的 zip：用宿主 `scripts/extension-pack.mjs` 生成 `.entry.json` 与同名 zip，登记 `sha256` 抄 entry。
- 市场是 `liliMozi/hana-marketplace` 的 `registry.json` + `approvals.json` 审核 PR；不是上传后台，也不要改 `index.v2.json`。
- App 仓库只保留运行内容和门面资料。测试、审计脚本放到工作区，并在 `.gitignore` 中排除；不要靠打包器事后补救。
- 首个公开版本从 `0.0.1` 开始。`manifest.json`、`package.json`、页面资源版本号、Release tag 和安装包文件名要统一。
- 市场只接受三段式语义版本。`0.0.1.5` 这类四段版本本机能装，但市场同步器会拒绝；上架前先改成 `0.0.2` 这类版本并重新打包。
- Release 附件上传后要重新下载并校验 SHA-256；`push` 或上传成功都不等于远端资产正确。
- 公开 README/hero 不要使用固定配方数量、具体用户配方或“内置配方包”表述。内容来自用户本机库时，用“本机读取、源文件只读、本地偏好”表达。
- `pageIcon` 要放在 UI 根目录可解析的位置。配方工坊清单写 `assets/recipe-studio.svg` 时，文件应在 `ui/assets/recipe-studio.svg`。

### 预览健康

- 预览状态统一为 `pass / fixed / suspect / fail`：有硬错误才 fail；完成运行时修复才 fixed；需要人工判断的图片背景、渐变背景归 suspect。
- 静态检查看模板、状态和素材；真实渲染检查空白、对比度、溢出、裁切和字号，两者不要混成一个结论。
- 对比度只有在能安全拉到阈值时才自动改色；图片、渐变、彩色文字只记录为未判定证据。

### 持久化分组与重绘

- 宿主重绘时卡片逐张挂载，渲染中途的「当前 DOM」不能当作成员有效集合；按它裁剪会把没上屏的卡删掉，成员不足两个时整组消失。
- 裁剪前加渲染稳定门：同一 owner 连续两次达到历史最大卡片数且已过数秒才允许裁剪；卡片数低于历史峰值一律不裁。
- 首次拉取按 id 合并而不是整表覆盖；同 id 取 `updatedAt` 较新的一份，只有本地确实更新时才回推。
- 写入带 `baseVersion`，冲突返回 `409` 并回传当前快照；写前备份 `.bak`，拒绝用空列表覆盖非空数据。
- 参考实现：`hana-card-groups` 0.0.4 的 `lib/groups-store.mjs`，回归用例 `test/scatter_regression.py` 用 Playwright 复现「清空后逐张重挂」。

### 子进程生命周期

- 只读子进程不要继承 App 的 `cwd`。Windows 下只要进程的当前目录在 App 目录里，目录就无法被重命名，更新直接失败。
- 空闲要退出：`json-worker-client` 默认 45 秒无请求就结束子进程，下次请求自动拉起；不要靠「反正只起一次」常驻。
- 父进程退出要带走子进程：客户端在 `exit` / `SIGTERM` / `SIGINT` 统一 `close()`，宿主在 `stdin` 的 `end` / `close` 时退出。杀父进程不会自动杀子进程。
- 排查锁：`handle64.exe -nobanner <app-dir>` 能看到哪个进程持有 `skills/` 或 `lib/` 句柄。
