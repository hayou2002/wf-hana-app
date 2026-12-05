# 阶段 5 · 改宿主界面（详细步骤）

**接手**：功能已跑通的 App。

**交出**：Hana 对话界面里出现的按钮或开关，点击后调到自己 App 的能力。

**判据**：位置和样式与宿主一致；点击有效且状态会变；重启后还在；
Hana 升级后重跑一次注入能恢复。

**停点**：在真实对话里点一次，用户确认「能看到、点了有反应」。

先看清当前界面长什么样，再决定挂在哪：

```bash
node <技能目录>/vendor/hana-toolkit/tools/probe-renderer.mjs
```

它会列出渲染器版本、哪个 HTML 是聊天页、以及可用的锚点
（顶栏动作岛、消息操作行、会话根、用户气泡、输入编辑器等）。

然后注入：

```bash
node <技能目录>/vendor/hana-toolkit/patch/inject-script.mjs \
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
node <技能目录>/vendor/hana-toolkit/tools/verify-inject.mjs --check <app-id>=data-hana-<app-id>-ui
```

如果增强的是卡片中心这类宿主列表：

- 总览页用当前网格映射分组；应用内页只保留已有分组和稳定成员 key，不要拿
  「只剩一个应用」的网格重算全部导航。
- 返回按钮、应用图标、标题和数量优先克隆原生页头节点，保留原生类名；不要手写近似样式。
- 同类卡片叠层用 `<技能目录>/vendor/hana-toolkit/ui/clean-stack.js`，整数像素位移，不旋转卡片。
