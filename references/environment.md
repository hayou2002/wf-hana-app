# wf-hana-app 环境清单

> 由 wf-maker 生成，请勿手改；要改就改 `sources.json` 后重跑 `wf.py env`。

更新时间：2026-12-12

## 开工前自检

第一次用，先跑一次全量探测；以后不用每次扫，真正用到时再按需补：

- 首次使用：`py -3 scripts/check_deps.py --bootstrap`；缺的会提醒，确认后安装（要直接自动装加 `--yes`）。
- 后续使用：不主动全量检查；某个步骤真正用到某依赖却发现没有时，跑 `py -3 scripts/check_deps.py --need 依赖名`。
- 只有 wf-maker 时，把上面的 `check_deps.py` 换成 `wf.py deps <工作流>`。
- 分享给其他人前跑一次 `deps --portable`，确保没有「来源缺失」。

## 技能依赖

| 技能 | 版本 | 关系 | 来源 | 安装方式 | 用途 |
| --- | --- | --- | --- | --- | --- |
| hana-app-creator | 1.6.66-beta | 内置 | 内置副本 | 随工作流内置（vendor/hana-app-creator） | 阶段 1/2：脚手架、SDK、官方参考与打包校验（随 HANA 1.6.66 更新） |
| hana-toolkit | 0.0.11 | 内置 | 内置副本 | 随工作流内置（vendor/hana-toolkit） | 阶段 4/5/6/9：卡片、补丁、打包、回沉与上游跟随 |
| market-self-check | — | 只写步骤 | https://github.com/liliMozi/hana-marketplace/blob/main/skills/market-self-check/SKILL.md | 在线读取；与官方冲突时以官方为准 | 阶段 6/8：投稿前市场自检 |
| openhanako-issue-rules | — | 只写步骤 | https://github.com/liliMozi/openhanako/blob/main/CONTRIBUTING.md | 在线读取；Feature 只写 Spec，不写实现 | 阶段 5b：能力缺口 issue 与升级路径 |
| wf-design | 0.1.3 | 引用 | GitHub hayou2002/wf-design | npx --yes skills add hayou2002/wf-design | 阶段 3：卡片界面需要视觉判断时走设计流程 |
| wf-github-ops | 0.0.3 | 引用 | GitHub hayou2002/wf-github-ops | npx --yes skills add hayou2002/wf-github-ops | 阶段 7：上传仓库并发版 |

## 系统依赖

| 依赖 | 版本 | 用途 | 来源 | 安装 / 检查 |
| --- | --- | --- | --- | --- |
| Hana 桌面版 | 1.6.66-beta | 安装、运行与验证扩展 App；当前适配 1.6.66-beta | ⚠ 未登记来源 | 安装：从官方渠道安装 Hana；检查：确认 <HANA_HOME>/artifacts/renderer 存在 |

## 自定义配置

第一次用到下面这些技能或工作流时,先问用户一次,再把结果记到对应位置;不改技能文件,不记密钥值。

- 暂无登记。需要用户本人配置时,用 `wf.py config <工作流> --needs "要定什么" --where "记在哪"`(工作流级)或 `wf.py link ... --config ...`(技能级)登记。

## 凭据与配置

本清单不记录任何密钥值。需要你自行准备的项目：

- 暂无登记；如果用到了需要密钥的步骤，用 `wf.py link <工作流> <技能> --credentials "需要什么、放在哪"` 补上。

## 内置副本

- `vendor/hana-app-creator`（入口 ENTRY.md）：排除 1 个凭据文件，改写 0 处本机绝对路径
- `vendor/hana-toolkit`（入口 README.md）：排除 0 个凭据文件，改写 1 处本机绝对路径

## 恢复步骤

1. 先跑自检：`py -3 scripts/check_deps.py`（若存在）或 `wf.py deps <工作流>`。
2. 缺的按上表安装；可自动补装的用 `wf.py deps <工作流> --fix`，逐项确认后执行。
3. 用 `wf.py check <工作流>` 核对每个技能的版本是否和登记时一致。
4. 按「自定义配置」逐项确认；待配置的先问用户，不要替用户选。
5. 凭据按「凭据与配置」一节自行准备，不要写进本目录。
