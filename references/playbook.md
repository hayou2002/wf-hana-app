# Hana 扩展应用开发 · 阶段索引

这里只做索引：每阶段一句话判据、去哪看细节、在哪里停。
跨 App 的经验放 `vendor/hana-toolkit/docs/`，阶段命令放 `references/stages/`，不在这里复述。

## 索引

- [开工前先确认五件事](#开工前先确认五件事)
- [轨道表](#轨道表)
- [阶段表](#阶段表)
- [审核反馈](#审核反馈)
- [做完之后](#做完之后)

## 开工前先确认五件事

1. **功能是什么**：用户用它做什么，一句话能说完。
2. **要不要界面**：纯后台自动跑，还是用户要打开卡片配置。
3. **要不要碰 Hana 界面**：功能离开对话界面还能不能用。能用就是卡片路线。
4. **上不上市场**：默认市场轨道；只自己用或必须先做补丁验证，才走补丁试验轨道。
5. **官方能力够不够**：每个功能先映射「官方入口 → capability 词 → 缺口」；
   不够就按 [能力缺口流程](capability-gaps.md) 记录，不要默认补丁。

答不上第 3 条时按卡片路线走，需要了再升级。第 4 条默认市场轨道，特殊情况由用户明确说明。

## 轨道表

| 轨道 | 一句话判据 | 规则 | 细节 |
| --- | --- | --- | --- |
| 市场轨道（默认） | 要上架、分享、发 Release | 只用官方入口；市场包禁止补丁 | [市场自检](market-self-check.md) |
| 补丁试验轨道（例外） | 官方没有入口，但必须先做出来验证 | 补丁只做最小验证；记录缺口、提 issue、写迁移条件 | [能力缺口](capability-gaps.md) |

## 阶段表

| 阶段 | 一句话判据 | 细节 | 停点 |
| --- | --- | --- | --- |
| 1 想清楚 | 目标、能力清单、轨道与入口推荐都能用日常话说清 | `hana-app-creator` | 目标给用户确认 |
| 2 搭骨架 | 装进 Hana 能加载，卡片能打开，图标槽位齐全 | `hana-app-creator` + `ICON-SLOTS.md` | 空壳给用户看一眼 |
| 3 定设计 | 承载形式、区块、窄画布和三种状态都有具体方案 | `wf-design` + `ui/DESIGN.md` + `LAYOUT-MODEL.md` | 结构给用户确认 |
| 4 写后端与卡片 | 路由可单独调通，按钮都有反馈，配置能持久化 | [stages/4-backend-card.md](stages/4-backend-card.md) | 用户试用一次 |
| 4a 移植项目 | 先映射宿主等价能力；同版本重复检查幂等，内容覆盖、机制人工、可回退；本地基线/已同步可区分，离线可重建覆盖层 | `vendor/hana-toolkit/docs/UPSTREAM-SYNC.md` | 用户点一次检查并更新 |
| 5 接入宿主界面 | 市场轨道只用官方入口；补丁试验才允许注入，且必须标记 | [stages/5-host-ui.md](stages/5-host-ui.md) | 官方入口真实点一次；补丁原型单独确认 |
| 5b 能力缺口 | 补丁碰到的宿主行为已映射成能力词/入口，issue 正文只写 Spec | [capability-gaps.md](capability-gaps.md) | 用户确认后提交 issue |
| 6 打包验证 | 干净 zip 装进 Hana 能加载，核心功能可用，市场自检无 FAIL | [stages/6-package.md](stages/6-package.md) | 用户实际点一遍 |
| 7 上传发版 | 仓库只有 App 本体，Release 附件哈希一致 | `wf-github-ops` | 推送前看文件清单 |
| 8 上商店 | 登记哈希与 Release 一致，能搜到并装对版本；开放 PR 直接更新，不重复开 | [market-self-check.md](market-self-check.md) + `vendor/hana-toolkit/docs/MARKET.md` | 提交 PR 后把链接给用户 |
| 8b 审核反馈 | 用户粘贴审核邮件，逐条拆成阻断/建议/询问，改完给证据 | [review-feedback.md](review-feedback.md) | 回复前给用户看 |
| 9 回沉 | 可复用项进库，流程变化反哺本工作流 | [aftercare.md](aftercare.md) + `HARVEST.md` | 无回沉也要留痕 |

## 审核反馈

审核方通常把审核意见通过邮件发给你。用户贴邮件后：

1. 先脱敏，存进 App 的 `docs/REVIEW-FEEDBACK.md`。
2. 按 [review-feedback.md](review-feedback.md) 拆成阻断/建议/询问，映射到市场自检章节。
3. 改 App、重跑自检、真装、升版本、发正式 Release；邮件只是反馈入口，仍走 PR。
4. 原 PR 未合并就在原分支更新 tag/sha/readme；已合并再开新 PR。
5. 逐条回复，附新 Release、哈希、验证结果；不附凭据。

## 做完之后

回沉、验证、记账与提交清单见 [aftercare.md](aftercare.md)。
