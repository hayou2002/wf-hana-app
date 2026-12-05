# wf-hana-app 环境清单

> 由 wf-maker 生成，请勿手改；要改就改 `sources.json` 后重跑 `wf.py env`。

更新时间：2026-12-06

## 技能依赖

| 技能 | 版本 | 关系 | 来源 | 安装方式 |
| --- | --- | --- | --- | --- |
| hana-app-creator | — | 内置 | 本机目录 | 随本机技能目录同步（无上游仓库） |
| hana-toolkit | — | 内置 | 本机目录 | 随本机技能目录同步（无上游仓库） |
| wf-design | 0.0.1 | 引用 | GitHub hayou2002/wf-design | npx skills add hayou2002/wf-design |
| wf-github-ops | 0.0.2 | 引用 | GitHub hayou2002/wf-github-ops | npx skills add hayou2002/wf-github-ops |

## 系统依赖

| 依赖 | 用途 | 安装 / 检查 |
| --- | --- | --- |
| Node.js | 跑补丁注入、打包、自检与单元测试 | 安装：winget install --id OpenJS.NodeJS.LTS -e；检查：node --version |
| Hana 桌面版 | 安装、运行与验证扩展 App | 安装：从官方渠道安装 Hana；检查：确认 <HANA_HOME>/artifacts/renderer 存在 |

## 自定义配置

第一次用到下面这些技能或工作流时,先问用户一次,再把结果记到对应位置;不改技能文件,不记密钥值。

- 暂无登记。需要用户本人配置时,用 `wf.py config <工作流> --needs "要定什么" --where "记在哪"`(工作流级)或 `wf.py link ... --config ...`(技能级)登记。

## 凭据与配置

本清单不记录任何密钥值。需要你自行准备的项目：

- 暂无登记；如果用到了需要密钥的步骤，用 `wf.py link <工作流> <技能> --credentials "需要什么、放在哪"` 补上。

## 内置副本

- `vendor/hana-app-creator`（入口 ENTRY.md）：排除 0 个凭据文件，改写 0 处本机绝对路径
- `vendor/hana-toolkit`（入口 README.md）：排除 0 个凭据文件，改写 1 处本机绝对路径

## 恢复步骤

1. 按上表逐项安装或确认技能已就位。
2. 用 `wf.py check <工作流>` 核对每个技能的版本是否和登记时一致。
3. 按「自定义配置」逐项确认；待配置的先问用户，不要替用户选。
4. 凭据按「凭据与配置」一节自行准备，不要写进本目录。
