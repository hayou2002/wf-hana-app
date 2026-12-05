# HANA 应用工具箱

![HANA 应用工具箱：补丁、卡片样式、打包与自检](assets/readme/hero.svg)

给 Hana v2 扩展复用的组件、样式与经验。语音输入、语音朗读、配方工坊和卡片收纳都在使用，
后面新做的扩展直接从这里的组件起步，不用再从头摸索一遍。

做 Hana 扩展最容易踩的坑是「改宿主代码」：Hana 每次升级都重排 chunk、重命名压缩变量，
补丁立刻悬空，表现是整页白屏。这套工具箱的前提是**只往页面里插一行脚本**，
宿主文件一个字节都不动，界面改造由脚本在运行时完成。

## 里面有什么

| 组件 | 用途 |
| --- | --- |
| `patch/` | 智能补丁：按锚点找到聊天页，注入/移除扩展脚本，幂等且可校验 |
| `patch/smart-patch.js` | 浏览器运行时：输入框旁挂按钮、识别并隐藏原生话筒、模式同步、双话筒诊断 |
| `patch/bundle-script.mjs` | 把运行时和 App 业务脚本合成一个自包含脚本，仍只注入一行 |
| `patch/version.mjs` | 用脚本内容哈希生成 `?v=`，改脚本不用再手改版本号 |
| `patch/args.mjs` | 共用命令行参数解析：值参数、`--name=value`、声明式布尔开关 |
| `ui/hana-card.css` | 管理卡片共用样式：外壳、顶部、区块、开关、字段、按钮 |
| `ui/hana-card.js` | 管理卡片共用工具：路由请求、忙碌态、横幅提示、格式化、两次点击确认 |
| `ui/detail-layout/` | “详情与布局”设置组件备份：浮窗 / 右侧钉住、宽高、布局示意 |
| `ui/keyed-list.js` | 按 key 复用列表 DOM，保留 iframe 与节点状态 |
| `ui/preview-gallery.css` | 通用缩略预览画布：16:10 区域、等比缩放、居中与 fallback |
| `ui/clean-stack.*` | 干净叠卡：整数像素错位、悬停平移，避免旋转圆角卡片产生毛边 |
| `lib/card-center-seed.mjs` | 卡片中心原生种子与悬停公式：内置卡、插件卡、插件页/侧栏，静止锐利、悬停按原生散开 |
| `lib/json-worker-client.mjs` | 复用 JSON Lines 子进程，按 id 分发并发请求 |
| `lib/json-worker-host.mjs` | 子进程侧 JSON 行协议与错误响应 |
| `lib/merge-by-id.mjs` | 旧 state 按 id 合并列表，删除必须显式传 `removeId` |
| `lib/upstream-sync.mjs` | 跟随上游：版本检查、快照、标记段覆盖/追加与 diff |
| `lib/state-cache.mjs` | 卡片首屏文件态缓存，原子写入，坏文件返回 `null` |
| `tools/verify-inject.mjs` | 检查注入是否还在，Hana 升级后第一个跑它 |
| `tools/probe-renderer.mjs` | 探测渲染器版本、聊天页、卡片中心入口与可用锚点 |
| `tools/check-app-icons.mjs` | 检查应用图标、A/B 页面图标、封面与输入栏图标的文件是否存在 |
| `tools/pack-app.mjs` | 打安装包，排除审计/测试产物，可先 `--list --json` 预检，拒绝覆盖已发布包 |
| `docs/DEV-NOTES.md` | 开发经验：白屏根因、隔离、发布纪律、排查顺序 |
| `docs/SMART-PATCH.md` | 输入框按钮补丁的设计、角色判断、模式同步、诊断与迁移清单 |
| `docs/STREAMING-TTS.md` | 流式 TTS 边界：供应商支持流式 ≠ Hana 通话列表可用 |
| `docs/REUSABLE-PARTS.md` | 复用地图：库、组件、脚本、已验证经验与边界 |
| `docs/UPSTREAM-SYNC.md` | 移植外部项目后的内容自动更新、机制人工适配与 PTC/codemode 转换 |
| `docs/RUNTIME-NOTES.md` | 安装目录只读、状态缓存、服务发现与 `codemode` / `tool_call_mode` |
| `docs/UI-NOTES.md` | E 区窄面板、细滚动条、按钮顺序与破坏性操作 |
| `docs/LAYOUT-MODEL.md` | Hana 区域坐标、A1/B1、无限画板与三种推荐承载形式 |
| `docs/ICON-SLOTS.md` | 应用图标、A/B 页面图标、封面与输入栏图标各自的清单字段 |
| `docs/APP-UPDATE-SAFETY.md` | 目录锁、技能分发、子进程生命周期与覆盖更新检查 |
| `docs/MARKET.md` | 官方打包器、`.entry.json` 与市场登记 PR |
| `docs/HARVEST.md` | 每轮开发结束的回沉清单：盘点、泛化、落位、记账 |
| `ui/DESIGN.md` | 设计规范：色彩、排版、结构、窄画布、反面清单 |

## 快速上手

**写界面**：引入共用样式，按 `ui/DESIGN.md` 的结构搭 `card-head` + `block`。
颜色全部走 `--vi-*` 变量，自动跟随 Hana 主题。

```html
<link rel="stylesheet" href="./hana-card.css" />
<main class="card">
  <header class="card-head">…</header>
  <div class="card-scroll">
    <p id="banner" class="banner" role="status" hidden></p>
    <section class="block">…</section>
  </div>
</main>
```

**调接口**：

```js
import { createCardKit } from "./hana-card.js";
import { hana } from "./assets/sdk.js";

const kit = createCardKit({
  route: "/api/apps/my-app/routes",
  hana,
  errorText: "无法连接到我的服务",
});

const state = await kit.get("/state");
kit.setBusy(button, true, "保存中…");
kit.notify("已保存", "ok");
```

**打补丁**：

```bash
node patch/inject-script.mjs \
  --app ~/.hanako/apps/my-app \
  --source patch/my-ui.js \
  --script-name my-app-ui.js \
  --marker data-hana-my-app-ui \
  --version auto \
  --state ~/.hanako/app-data/my-app/patch.json
```

**往输入框旁边挂按钮**：

```js
const patch = HanaSmartPatch.create({
  id: "my-app",
  settings: {
    initialValue: { mode: "split" },
    load: () => api("/settings"),
    normalize: (raw) => ({ mode: raw?.buttonMode === "native" ? "native" : "split" }),
  },
  button: {
    labels: { idle: "语音输入", recording: "停止录音" },
    visible: (settings) => settings.mode !== "native",
    onClick: (button) => startRecording(button),
  },
  native: { hideWhen: (settings) => settings.mode === "split" },
});
patch.start();
```

运行时与业务脚本分开维护，部署前用 `patch/bundle-script.mjs` 合成一个文件；
完整说明见 [`docs/SMART-PATCH.md`](docs/SMART-PATCH.md)。

**装完之后自检**：

```bash
node tools/verify-inject.mjs --check my-app=data-hana-my-app-ui
```

**做叠卡**：

```js
import { bindCleanStack } from "./clean-stack.js";

const dispose = bindCleanStack(
  document.querySelector(".my-stack"),
  document.querySelectorAll(".my-stack-layer"),
  "my-card-group",
);
```

**发布前预检包内容**：

```bash
node tools/pack-app.mjs --app ~/.hanako/apps/my-app --list --json
```

**先选界面承载形式**：常驻小控制先做 E 区面板；主工作区做 D 区单独页；
临时任务或多实例对照再做浮窗卡片。区域与选型示例见
[`docs/LAYOUT-MODEL.md`](docs/LAYOUT-MODEL.md)。

**检查图标槽位**：A/B 页面入口不要改根级应用图标，先跑：

```bash
node tools/check-app-icons.mjs --app ~/.hanako/apps/my-app
```

## 设计原则

**只插入，不改写。** 宿主代码一行不动，补丁出错也只影响自己。

**按锚点定位，不认文件名。** 渲染器目录按修改时间取最新；聊天页认「有 `</body>`
且有 `assets/main-*.js` 模块入口」，Hana 换 hash、换 chunk 名都不受影响。

**多扩展彻底隔离。** 注入标记、脚本名、状态文件、端口各用各的，
同一台 Hana 装几个扩展也不会互相踩。

**按角色隐藏，不按位置。** 宿主按钮先分成 `voice / send / stop`，只隐藏 `voice`；
“停止录音”“停止生成”和发送键永远不能被当成话筒藏掉。

**一个可见性一个真相。** 同一件事只留一个设置项；两个开关控制同一个结果显示，
用户不知道开哪个，代码也会互相覆盖。

**发布不覆盖。** 已存在的同名包就是线上资产，重发请升版本号。

**公共门面只讲共性。** 读取用户本机内容时，不把某个人的数量、配方或素材写进 hero 和 README。

## 目录

```
.
├── assets/readme/hero.svg   仓库首页配图
├── lib/
│   ├── json-worker-client.mjs
│   └── json-worker-host.mjs
├── patch/
│   ├── index.mjs            核心：找渲染器、找聊天页、注入/移除
│   ├── inject-script.mjs    命令行入口
│   ├── args.mjs             共用命令行参数解析
│   └── test/                单元测试
├── ui/
│   ├── hana-card.css        共用样式原语
│   ├── hana-card.js         共用前端工具
│   ├── keyed-list.js        保留 DOM 的列表同步器
│   ├── preview-gallery.css  缩略预览画布
│   ├── clean-stack.js       干净叠卡位移与悬停
│   ├── clean-stack.css      叠卡布局原语
│   ├── hana-card.test.mjs   单元测试
│   └── DESIGN.md            设计规范
├── tools/
│   ├── verify-inject.mjs
│   ├── probe-renderer.mjs
│   ├── check-app-icons.mjs
│   └── pack-app.mjs
└── docs/
    ├── DEV-NOTES.md          开发经验
    ├── REUSABLE-PARTS.md     复用地图
    ├── LAYOUT-MODEL.md       界面区域与承载形式
    ├── ICON-SLOTS.md         图标字段与解析根
    ├── APP-UPDATE-SAFETY.md  App 更新安全
    ├── MARKET.md             市场上架流程
    └── HARVEST.md            开发后回沉清单
```

## 测试

```bash
node --test lib/*.test.mjs patch/test/*.test.mjs ui/*.test.mjs tools/*.test.mjs
```

## 许可

[MIT](LICENSE)
