# Hana App 图标槽位

一个 App 的不同位置使用不同图标，不要拿根级应用图标去改 A/B 页面入口。

| 位置 | 清单字段 | 解析根 | 典型文件 |
| --- | --- | --- | --- |
| 应用身份、安装与扩展中心 | `icon` | App 根目录 | `assets/icon.png` |
| A 区页签、B 区页面入口 | `contributes.cards[].pageIcon` | UI 根目录 | `ui/assets/nav-icon.svg` |
| 卡片封面 | `contributes.cards[].face.image` | UI 根目录 | `ui/assets/cover.png` |
| 输入栏状态按钮 | `contributes.ui.inputStatus[].icon` | UI 根目录 | `ui/assets/input-icon.svg` |
| 消息操作按钮 | `contributes.ui.messageActions[].icon` | UI 根目录 | `ui/assets/speaker.svg` |

## A/B 页面图标

A 区顶部页签和 B 区页面入口共用 `pageIcon`，没有第二个字段可以把它们拆成不同图标。

```json
{
  "icon": "assets/icon.png",
  "contributes": {
    "cards": [{
      "pageIcon": "assets/nav-icon.svg",
      "siteNavEntry": true
    }]
  }
}
```

`pageIcon` 写 `assets/nav-icon.svg` 时，文件实际放在 `ui/assets/nav-icon.svg`。
只改根级 `icon` 不会影响 A/B 页面入口。

## 发布前检查

```bash
node vendor/hana-toolkit/tools/check-app-icons.mjs --app <app-dir>
```

脚本会逐项检查字段声明的文件是否存在、是否是普通文件，并输出缺失的槽位。
`face.image`、`inputStatus.icon`、`messageActions.icon` 都按 UI 根目录解析。
