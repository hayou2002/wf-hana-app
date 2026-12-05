# 开发之后：回沉清单

每一轮 Hana App 开发结束（交付、总结、更新、发版）都走一遍。
目标：把这次多花的时间，变成下一次少花的时间。

## 1. 盘点

看本轮改动，找这五类候选：

| 类型 | 典型信号 |
| --- | --- |
| 库 / 工具函数 | 两个 App 都在写同一段读写、重试、鉴权、解析 |
| UI 组件 | 同一套卡片外壳、列表、预览、叠层出现第二份 |
| 脚本 | 反复手敲的打包、校验、清理、探测命令 |
| 文档 / 排查方法 | 同一个报错查了两次，结论只留在会话里 |
| 流程判断 | 顺序、停点、验收标准和以前不一样 |

## 2. 判定

满足任一条才进库：

- 跨 App 可能再用；
- 同类问题第二次出现；
- 能参数化后复用。

不沉淀：

- 一次性业务数据、具体用户内容；
- 只对某个 App 成立的配置；
- 还没验证的猜想。

## 3. 泛化

进库前逐项检查：

- [ ] 没有 App 名、固定盘符、本机路径、端口；
- [ ] 没有账号、token、`server-info.json` 内容；
- [ ] 差异变成参数（目录、超时、选择器、命名空间）；
- [ ] 写了适用场景与不适用场景；
- [ ] 依赖只保留必要项，不偷偷要求某个 App 的运行时。

## 4. 落位

| 内容 | 位置 |
| --- | --- |
| 可复用逻辑 | `lib/`，配 `.test.mjs` |
| UI 组件 / 样式 | `ui/`，配测试或示例 |
| 命令与检查 | `tools/`，支持 `--list --json` 或 dry-run |
| 经验、边界、踩坑 | `docs/REUSABLE-PARTS.md`、`docs/DEV-NOTES.md` |
| 新流程 | `docs/` 下新文档，并从工作流链接过去 |

## 5. 测试

```bash
cd vendor/hana-toolkit
npm test
```

- 脚本/组件必须补测试；测试要能在干净临时目录跑。
- 只改文档也要核对命令、路径、版本号。
- 涉及 Windows 行为（目录锁、句柄、长路径）时，测试或文档写清平台前提。

## 6. 记账

`docs/REUSABLE-PARTS.md` 追加一行：

```md
| <能力> | `<位置>` | <适合解决什么> | <使用边界> |
```

`docs/DEV-NOTES.md` 追加编号条目：

```md
## N. <一句话结论>

现象 / 根因 / 修法 / 验证方式。
```

工具箱有实质变化就升 `package.json` 版本；只改错别字不升。

## 7. 反哺工作流

若本轮改变了「先做什么、怎么判断、哪里停」，同步改 `wf-hana-app`：

- `SKILL.md`：阶段表、红线；
- `references/playbook.md`：接手、交出、判据、停点；
- `references/habits.md`：踩坑结论；
- `references/sdk-capability-table.md`：能力与缺口。

只写进会话或 App README，不算反哺。

## 8. 提交与回读

```bash
git -C <wf-hana-app> status --short
git -C <wf-hana-app> status --short
git -C <wf-hana-app> push origin main
git -C <wf-hana-app> push origin main
```

推送后 `ls-remote --heads origin` 回读，确认远端 HEAD 就是本地提交。

## 9. 空回沉

没有可回沉项时，在 `docs/DEV-NOTES.md` 写：

```text
本轮无可回沉：已检查库、组件、脚本、文档、流程五类。
```

不要跳过这一步，否则下次无法区分「没东西」和「忘了做」。
