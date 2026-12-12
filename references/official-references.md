# 官方 Creator 参考路由（Hana 1.6.66-beta）

这些文件随 `vendor/hana-app-creator/references/` 分发。只读当前任务需要的那一份，不要整本加载；字段细节仍以本机 `APPS.md` 为准。

| 要做 | 先读 |
| --- | --- |
| manifest / 网络 / 路由 / 打包 / 上架 | `manifest-and-packaging.md` |
| 卡片 / 整页 / Function Panel / Chrome / 主题 | `ui-cards-and-chrome.md` |
| 输入栏 / 输入面板 / 通知 / 消息动作 | `ui-contributions-and-chat.md` |
| 工具 / 命令 / Hooks / 会话 / 公共数据 | `tools-sessions-and-agents.md` |
| Provider / 媒体 / ASR / 闲聊桥 | `providers-media-and-casual.md` |
| 后台任务 / 托管运行时 / 文档预览 | `runtime-tasks-and-documents.md` |
| 原生窗口 / 隔离环境 / HostSurface / Builder | `builder.md` |

窗口、实例、环境与宿主工作区属于原生窗口/隔离实例路线：先读 `builder.md`，再看能力表对应行；不要用私有桥、猜 token 或重建宿主节点。
