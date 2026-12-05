# 智能补丁：宿主输入框按钮

这份文档来自语音输入的两次返工：

1. 第一版只插了一个自己的话筒，没识别宿主原生话筒，界面上出现两个话筒；
2. 第二版用「启用原生话筒」和「按钮模式」两个开关控制同一件事，用户不知道开哪个，
   模式切换也没有真正传到补丁。

结论不是「再加一个开关」，而是把「按钮怎么挂、原生怎么藏、设置怎么同步、失效怎么发现」
收进一个可复用运行时。源码在 `patch/smart-patch.js`，注入器仍是 `patch/index.mjs`。

## 0. 先判断能力边界，再决定要不要补丁

补丁能改 DOM，不等于能改宿主的数据契约。先问一句：

> 这个入口/列表是宿主按白名单、模型归属或协议过滤出来的吗？

典型例子：自定义 App 的 TTS 模型可以出现在「语音合成」，但 Hana 1.6.20 的通话流式列表
只接受宿主内置适配器，`owner.kind === "app"` 会被直接过滤。此时再加选择器、伪造
`streaming` 或硬插按钮都没有用，正确做法是在 App 里说明边界。详见
[STREAMING-TTS.md](STREAMING-TTS.md)。

补丁只解决「DOM 上少一个按钮 / 多一个按钮 / 按钮位置不对」，不解决「宿主不给你这个能力」。

## 四层职责

| 层 | 文件 | 只做什么 |
| --- | --- | --- |
| 注入 | `patch/index.mjs` | 找聊天页、插一行 `<script>`、写后校验 |
| 运行时 | `patch/smart-patch.js` | 找输入框、挂按钮、角色标记、设置同步、诊断 |
| 业务 | App 自己的 patch 脚本 | 录音、转写、请求、按钮图标与状态 |
| 打包 | `patch/bundle-script.mjs` | 运行时 + 业务合成一个自包含脚本 |

不在运行时里做业务请求，也不在业务脚本里重新写一套「找输入框 / 藏原生按钮」。

## 六条设计规则

### 1. 一个可见性只能有一个真相

语音输入最早有：

- `enabled`：是否启用原生话筒；
- `buttonMode`：常驻话筒 + 发送 / 原生单按钮。

两个开关都能影响「显示哪个话筒」，组合起来就是四种状态，用户无法判断，代码也会互相覆盖。

现在只保留一个 `buttonMode`（本应用按钮 / Hana 原生按钮），后端不再保存 `enabled`。
旧存储里的 `enabled=false` 直接忽略，缺失值按启用处理。任何补丁都先问：

> 这个功能有几个独立开关会改变同一个可见结果？超过一个就合并。

### 2. 隐藏宿主按钮要按角色，不按「不是发送」

早期 CSS 写的是：

```css
html[data-mode="split"] [data-native-mic]:not([data-mode="send"]) {
  display: none;
}
```

这会把「停止录音」「停止生成」也一起藏掉。正确做法是先分类：

| 角色 | 判定 | 是否允许隐藏 |
| --- | --- | --- |
| `voice` | `data-mode="voice"`，或标签是语音输入/录音 | split 模式可隐藏 |
| `send` | `data-mode="send"`，或标签是发送 | 永不隐藏 |
| `stop` | `data-mode="stop/recording"`，或标签是停止/取消 | 永不隐藏 |
| `self` | 补丁自己的按钮 | 由自己的可见性控制 |

标签判断顺序也很重要：「停止录音」同时命中「停止」和「录音」，必须先判 `stop`。
如果宿主没换 `data-mode`、只把标签改成「发送」，`发送` 也要优先于 `data-mode="voice"`；
否则会把发送键当话筒藏掉。

### 3. 选择器自适应，但要有边界

运行时按以下顺序找：

1. `data-mode` 角色；
2. `aria-label / title / textContent` 文本；
3. 可配置的 `voiceSelectors`；
4. `[data-composer]` 或从输入框向上 8 层找带操作按钮的容器。

Hana 换 chunk 名、换 hash、换 React 组件都不会影响这套逻辑。若宿主大改输入框结构
（例如按钮不再用 `<button>`，或 composer 不在输入框祖先里），仍需更新选择器；
`status()` 会把「找不到 composer / 没有话筒按钮」报出来，而不是静默不工作。

宿主大改后，先在 Hana 开发者工具里跑这段，确认按钮的真实属性：

```js
const editor = [...document.querySelectorAll(
  "[contenteditable='true'], [role='textbox'], textarea",
)].find((el) => el.getBoundingClientRect().height > 0);
const composer = editor?.closest("[data-composer]") || editor?.parentElement?.parentElement;
console.table([...composer.querySelectorAll("button")].map((button) => ({
  text: (button.textContent || "").trim(),
  aria: button.getAttribute("aria-label"),
  mode: button.getAttribute("data-mode"),
  display: getComputedStyle(button).display,
})));
```

如果 `mode` 为空、`aria` 也认不出语音/发送/停止，就把实际标签补进
`voiceLabelRe / sendLabelRe / stopLabelRe`，不要继续靠猜 CSS。

### 4. 挂载必须幂等，重渲染必须能补

运行时用四道保护：

- 状态没变不重写 `innerHTML`；
- 原生标记已经是本 App 就不重复 `setAttribute`；
- MutationObserver 合并到一帧，一帧最多执行一次；
- `ensure()` 整体 try/catch，补丁出错不影响宿主。

React 重渲染把按钮冲掉后，下一次 MutationObserver 或 2 秒兜底会重新挂上。
如果挂不上，`status()` 报 `button-missing`。

`innerHTML` 只在按钮状态真正变化时重写。录音计时这类「同一个 state 里持续更新」的
文本不能交给 `ensure()` 重绘，否则 2 秒兜底会把 `0:03` 打回 `0:00`。业务脚本自己
更新计时节点，运行时只负责切换 `idle / starting / recording / transcribing`。

### 5. 设置要能被补丁实时读到

模式切换不能只改卡片里的单选按钮。补丁要：

- 从 App 路由读取设置；
- 合并并发请求，键没变就不重复应用；
- 在窗口聚焦、页面重新可见时立即刷新；
- 2 秒兜底轮询；
- 读取失败时保留上一次可用设置，并在 `status()` 报 `settings-error`。

这样用户点「应用设置」后最多 2 秒，按钮就按新模式切换，不需要重装补丁或重启。

### 6. 失效必须能看见

`status()` 返回：

```js
{
  composer: true,
  mounted: true,
  buttonVisible: true,
  nativeHidden: true,
  visibleVoiceButtons: 1,
  native: [
    { role: "voice", display: "none" },
    { role: "send", display: "inline-flex" }
  ],
  warnings: [],
  healthy: true
}
```

常见告警：

| 告警 | 含义 | 先查什么 |
| --- | --- | --- |
| `duplicate-voice` | 同时有两个话筒可见 | 原生按钮角色是否识别、CSS 隐藏是否生效 |
| `button-missing` | 设置要求显示，但按钮没挂上 | composer 是否找到、anchor 是否还在 |
| `no-voice-button` | 一个话筒都没有 | 原生按钮是否被误藏、设置是否处于 native |
| `settings-error` | 设置读取失败 | App 路由、鉴权、服务是否启动 |
| `settings-stale` | 超过 4 个轮询周期没成功读取 | 页面是否被冻结、请求是否一直超时 |

运行时在告警集合变化时打一条 `console.warn`，恢复后打一条 `console.info`，不刷屏。

### 7. 原生“流式 ASR”列表按 protocol 判定

Hana 的语音设置里，“流式语音识别”只显示 `streaming: true` 的模型；这个值由
`protocolId` 决定，不是由模型名或 provider JSON 里的自定义字段决定：

| protocolId | streaming | 用途 |
| --- | --- | --- |
| `openai-audio-transcriptions` | false | 整段音频上传 |
| `volcengine-bigasr-transcription` | false | 整段音频上传 |
| `openai-realtime-transcription` | true | WebSocket 实时 PCM |
| `volcengine-sauc-streaming` | true | WebSocket 实时 PCM |

如果本地服务实际能流式返回，却仍挂着批处理协议，模型只会出现在普通列表，
不会出现在流式列表。要让本地服务进入流式列表，应新增一个使用
`openai-realtime-transcription` 的模型，并实现
`/v1/realtime?intent=transcription`；保留原批处理模型给普通录音使用。

## 接入示例

```js
const patch = HanaSmartPatch.create({
  id: "my-app",
  settings: {
    initialValue: { mode: "split" },
    load: () => api("/settings"),
    normalize: (raw) => ({
      mode: raw?.buttonMode === "native" ? "native" : "split",
    }),
  },
  button: {
    initialState: "idle",
    labels: {
      idle: "语音输入",
      starting: "正在启动",
      recording: "停止录音",
      transcribing: "正在识别",
    },
    icons: {
      idle: ICON_MIC,
      recording: ICON_STOP,
    },
    disabled: (state) => state === "starting" || state === "transcribing",
    visible: (settings) => settings.mode !== "native",
    onClick: (button) => startRecording(button),
  },
  native: {
    hideWhen: (settings) => settings.mode === "split",
    voiceSelectors: ['button[data-mode="voice"]'],
  },
});

patch.start();
```

录音过程中只调 `patch.setState("recording")`；按钮的计时文字由业务脚本自己更新，
不要再重写整个 `innerHTML`。

## 与语音输入的对应

| 现在的位置 | 迁移后 |
| --- | --- |
| `normalizeInputSettings` / `applyInputSettings` | `settings.normalize` + `button.visible` + `native.hideWhen` |
| `findEditor` / `findComposer` / `findToolbar` | 运行时内部 |
| `syncNativeMicMarks` | 运行时 `markNativeButtons` |
| `ensureStyle` 的按钮与隐藏 CSS | 运行时默认样式 |
| `ensureButton` / `scheduleEnsure` | `patch.start()` + `patch.ensure()` |
| `setButton` | `patch.setState()` + 业务 `render` |
| 常驻 `enabled` 开关 | 删除，只留 `buttonMode` |

业务脚本保留：录音、WebSocket、豆包流式、写入输入框、快捷键、错误提示。

## 迁移清单

- [ ] 卡片只保留一个可见性设置，不再有第二个总开关。
- [ ] 业务脚本不再自己找 composer / 藏原生按钮。
- [ ] `settings.load` 返回完整设置对象，`normalize` 只做字段收敛。
- [ ] `button.visible` 和 `native.hideWhen` 是互斥的两面；误配同时隐藏时，运行时会让宿主按钮优先显示。
- [ ] 原生按钮角色包含 `send / stop`，且 `stop` 永远不会被 CSS 隐藏。
- [ ] 用 `bundle-script.mjs` 合成单文件，注入器仍只插一行。
- [ ] 注入版本用 `auto` 或内容哈希。
- [ ] 真机检查 `status().visibleVoiceButtons === 1`。
- [ ] 在两种模式间来回切换，确认卡片设置、按钮、发送键都正确。

## 验收

```bash
cd vendor/hana-toolkit
npm test
```

真机至少做一次：

1. 空输入：只有一个话筒；
2. 输入文字：右侧出现发送键，话筒仍在；
3. 切到原生：自己的话筒消失，只剩宿主按钮；
4. 切回本应用：恢复一个话筒；
5. 录音中：按钮变停止，原生停止键不被误藏；
6. 重启 Hana：注入还在，补丁重新挂上。

`status()` 的 `visibleVoiceButtons` 在两种模式下都应为 `1`，`warnings` 为空。
