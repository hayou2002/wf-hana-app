# hana-patch

Hana 扩展共用的「智能补丁」组件。只做一件事：把扩展自己的脚本挂到 Hana 渲染层，
**不改宿主任何打包代码**。

## 两层结构

| 层 | 文件 | 职责 |
| --- | --- | --- |
| 注入器 | `patch/index.mjs` | 找聊天页、插入/移除一行 `<script>`、写后校验 |
| 浏览器运行时 | `patch/smart-patch.js` | 找输入框、挂按钮、识别宿主按钮角色、同步设置、自诊断 |
| 单文件打包 | `patch/bundle-script.mjs` | 把运行时和 App 业务脚本合成一个自包含脚本 |
| 版本 | `patch/version.mjs` | 用脚本内容哈希生成 `?v=`，不再手改版本号 |

注入器仍然只插一行 `<script>`；运行时和业务脚本可以分层维护，部署前合成一个文件。

## 为什么不改写宿主 JS

旧做法是在 `CardShell-*.js` / `PlanModeButton-*.js` 里换变量名、插 React 节点。
Hana 每次升级都会重排 chunk、重命名压缩变量、改 DOM 结构，补丁随即变成悬空引用，
表现就是整页白屏。现在只往聊天页 `</body>` 前插一行 `<script>`，
界面改造由脚本自己在 DOM 上完成，宿主代码一行都不动。

## 不写死路径

补丁不假设渲染器目录名、入口文件名、Hana 安装位置：

- 渲染器目录：扫描 `<HANA_HOME>/artifacts/renderer/*`，按修改时间取最新；
- 聊天页：不认文件名，认页面里的**锚点**——有 `</body>`，且有
  `type="module"` 的 `./assets/<入口>-<hash>.js`；
- 入口前缀可配置，默认 `main`（主窗口）。`mobile` / `pad` 是移动端壳，没有消息操作行；
- `HANA_HOME` 支持 `--home`、`HANA_HOME` 环境变量、`~/.hanako` 依次回退。

## 用法

```bash
node patch/inject-script.mjs \
  --app <app-dir> \
  --source patch/reader-lite.js \
  --script-name voice-reader-icon.js \
  --marker data-hana-voice-reader-icon \
  --version auto \
  --state <state.json>
```

`--remove` 移除注入与脚本文件。结束时向 stdout 打印一行 `PATCH_RESULT {...}`。
`--version auto` 是默认值：脚本内容不变就不换 URL，内容一变自动换版本。

脚本入口的参数解析由 `args.mjs` 提供；App 自己的 `apply/status/restore` 子命令
可以直接复用它，不必再复制一份 `readArgs`。

## 浏览器运行时

`smart-patch.js` 解决「输入框旁边挂按钮」这一类补丁最容易反复踩的坑：

- 宿主按钮按角色分成 `voice / send / stop`，只有 `voice` 可能被隐藏；
- 正在录音或生成时归为 `stop`，绝不会把停止键藏掉；
- `data-mode` 变了但标签还没变时，`发送 / 停止` 文本优先，避免把发送键当话筒；
- React 重渲染后自动补挂，按钮不会因为节点被替换而消失；
- 同一 `data-state` 内不重写 `innerHTML`，录音计时由业务脚本自己更新；
- 设置从 App 路由读取，支持缓存、去重、聚焦/可见时立即刷新；
- `status()` 会报 `duplicate-voice`、`button-missing`、`settings-error`，
  双话筒或补丁失效不再静默。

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
  native: {
    hideWhen: (settings) => settings.mode === "split",
  },
});

patch.start();
patch.setState("recording");
console.log(patch.status());
```

完整设计说明与失败排查见 `docs/SMART-PATCH.md`；本地识别服务要进入 Hana 的
“流式语音识别”列表，见 `docs/STREAMING-ASR.md`。

## 合成单文件

`smart-patch.js` 是通用运行时，App 业务脚本只写自己的录音、请求和界面逻辑。
部署前合成一个文件，注入器仍然只认一个脚本名：

```bash
node patch/bundle-script.mjs \
  --runtime patch/smart-patch.js \
  --app <app>/patch/my-patch.js \
  --out <app>/installer/assets/my-patch.js
```

`--check` 只比较不写盘；输出与现有文件不一致时退出码 1，适合放进发布前检查。

## 幂等与安全

- 已注入：只把 `?v=` 推到新版本，避免浏览器继续用缓存里的旧脚本；
- 写前先算 diff，没有变化就不落盘；
- 写完立刻读回校验标记，校验失败直接报错退出，不留半套补丁；
- 移除时扫全部 HTML，避免旧版本注入在别的页面里留下残行。

## 作为库使用

```js
import { findChatRenderers, injectScriptTag, removeScriptTag } from "./index.mjs";

const renderers = findChatRenderers(hanaHome);
for (const renderer of renderers) {
  const next = injectScriptTag(html, { scriptName, marker, version });
}
```
