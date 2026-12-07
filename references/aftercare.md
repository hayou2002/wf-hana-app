# 做完之后：回沉清单

做完 ≠ 收工。总结、更新、发版之后按顺序回沉，不要跳过。

## 1. 先收 App 自己的尾

- 本地 `dist` 只留当前版本，旧包移进归档；`dist-market` 不提交。
- 一次性调试脚本移出仓库，或加进 `.gitignore`。
- 更新 App 的 README：装什么、怎么配、有什么限制、怎么更新。
- 补丁试验轨道：更新 `docs/CAPABILITY-GAPS.md`，写清 issue、迁移条件和是否已迁回官方入口。
- 审核反馈：更新 `docs/REVIEW-FEEDBACK.md`，逐条状态和对应 Release。
- 市场投稿：保存 `check_market_ready.py` 与六节自检结果；自检通过也要注明“不等于审核通过”。

## 2. 盘点可回沉项

看这一轮的改动，按类找候选：

| 候选 | 典型信号 |
| --- | --- |
| 库 / 工具函数 | 两个 App 都在写同一段读写、重试、鉴权、解析 |
| UI 组件 | 同一套卡片外壳、列表、预览、叠层出现了第二份 |
| 脚本 | 反复手敲的打包、校验、清理、探测命令 |
| 文档 / 排查方法 | 同一个报错查了两次，或结论只留在会话里 |
| 流程判断 | 这次的顺序、停点、验收标准和以前不一样 |

## 3. 判断与泛化

满足任一条才进库：**跨 App 可能再用**、**同类问题第二次出现**、**能参数化后复用**。

进库前必须：

- 去掉 App 名、固定路径、端口、账号与用户数据；
- 把差异变成参数，写清使用边界与不适用场景；
- 不把“还没验证的猜想”写成规则。

不沉淀：一次性业务数据、具体用户内容、只对某个 App 成立的配置。

## 4. 落位到内置 `vendor/hana-toolkit`

| 类型 | 位置 |
| --- | --- |
| 可复用逻辑 | `vendor/hana-toolkit/lib/`，配 `.test.mjs` |
| UI 组件与样式 | `vendor/hana-toolkit/ui/`，配测试或示例 |
| 命令与检查 | `vendor/hana-toolkit/tools/`，先跑 `--list --json` 或 dry-run |
| 经验与流程 | `vendor/hana-toolkit/docs/REUSABLE-PARTS.md`、`docs/DEV-NOTES.md` |
| 新的专用流程 | `vendor/hana-toolkit/docs/` 下新文档，并从工作流链接过去 |

移植或复刻外部项目的，额外查四项：

- [ ] 首次适配基线已落盘，不是每次拿「当前上游」当基线；
- [ ] 检查更新与自动重放能在同一版本上幂等；
- [ ] 安装目录只读，生成内容写 App 数据目录覆盖层；
- [ ] 机制变化只标人工，并有一页升级 SOP 说明谁在什么时候改 App。

## 5. 验证

```bash
cd vendor/hana-toolkit
npm test
```

新增脚本/组件要补测试；只改文档也要确认命令、路径、版本号没写错。

## 6. 记账与版本

- `docs/REUSABLE-PARTS.md` 加一行：能力 / 位置 / 适合解决什么 / 使用边界。
- `docs/DEV-NOTES.md` 追加编号条目：现象、根因、修法、验证。
- 同一类审核反馈第二次出现，写进 `habits.md` 或 `market-self-check.md`，不要只留在邮件里。
- 工具箱有实质变化就升 `package.json` 版本；只改错别字不升。

## 7. 反哺工作流

如果这次改变了「先做什么、怎么判断、哪里停」，同步改：

- `SKILL.md` 的阶段表与红线；
- `references/playbook.md` 的阶段索引与停点；
- `references/habits.md` 的踩坑结论；
- `references/sdk-capability-table.md` 的能力与缺口。

只写进会话或 App README，不算反哺。

## 8. 提交并回读

```bash
git -C <wf-hana-app> status --short
```

内置工具箱随 `wf-hana-app` 一起提交、推送，再 `ls-remote` 回读确认远端就是本地 HEAD；
不再单独提交上游工具箱仓库。

## 9. 没有可回沉项也要留痕

在 `docs/DEV-NOTES.md` 记一句“本轮无可回沉”，并说明检查过哪些类别；
不要因为没东西可写就跳过这一步。
