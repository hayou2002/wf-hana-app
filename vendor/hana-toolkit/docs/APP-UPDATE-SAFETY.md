# App 更新安全：目录锁、技能分发与子进程

这份文档解决一类问题：本地能装、能跑，但发新版本时用户装不上。
在 Windows 上踩过一次，代价是「所有自带技能的 App 失去覆盖更新能力」。

## 1. 结论

- **App 包不带 `skills/`。** 需要技能就单独发技能包。
- **自建子进程要能自己退出。** `cwd` 不放在 App 目录，空闲退出，父进程退出时一起结束。
- **发布前检查 App 目录是否会被别的进程锁住。**

## 2. 为什么自带 `skills/` 会锁更新

v2 App 支持随包提供 `skills/<name>/SKILL.md`，宿主加载后会为该目录建立
文件监听（chokidar）。Windows 不允许重命名一个「子树里还有打开目录句柄」的目录。

更新流程是：

1. 停用 App；
2. 把 `apps/<id>` 重命名为 `apps/<id>.update-backup-<hash>`；
3. 解压新包到 `apps/<id>`。

第 2 步会因为 `<id>/skills` 上的监听句柄失败：

```text
EPERM: operation not permitted, rename
'...\.hanako\apps\<id>' -> '...\.hanako\apps\<id>.update-backup-xxxx'
```

实测：停用 App 不会关闭这个监听；把 `skills/` 从包里去掉后，同一个包立刻能装。

## 3. 正确的技能分发

- 技能单独一个仓库 / Release，产物为 `.skill`（zip 内含 `SKILL.md`）。
- 用户在 Hana 的技能安装入口导入；安装与启用是两件事。
- App 里可放一条首次使用提示，引导用户安装；**不要**尝试把技能写进
  `~/.hanako/skills`：App 沙箱只允许写 `app-data/<appId>`，而且绕过技能管理器
  会丢掉注册、版本与按 Agent 启用的记录。

## 4. 自建子进程的写法

读宿主目录、隔离重活时常见做法是起一个 JSON Lines 子进程。必须满足：

| 要求 | 做法 |
| --- | --- |
| 不锁 App 目录 | `spawn(..., { cwd: os.tmpdir() })`，不要继承 App 目录 |
| 不长期驻留 | 空闲 N 秒（例如 45s）结束子进程，下次请求再拉起 |
| 父进程退出时结束 | 子进程监听 `stdin` 的 `end` / `close` 后 `exit` |
| 不留孤儿 | 父进程注册 `exit` / `SIGTERM` / `SIGINT`，统一 `close()` |

可直接复用 `lib/json-worker-client.mjs` + `lib/json-worker-host.mjs`。

## 5. 发布前检查清单

1. App 目录没有 `skills/`。
2. 子进程 `cwd` 不在 App 目录，空闲退出已开启。
3. 打包器输出没有 `skills/`：`pack-app.mjs --list --json` 或官方 `extension-pack.mjs`。
4. 装一次、打开一次、再装一次新版本，确认覆盖更新成功。
5. 失败时保留现场：`.update-backup-*` 目录、安装任务错误、句柄列表。

## 6. 排查谁锁住了目录（Windows）

```powershell
handle64.exe -nobanner "C:\Users\<user>\.hanako\apps\<app-id>"
```

输出里若出现 `...\skills` 或 `...\lib\...`，就是对应进程持有句柄。
确认占用来自 App 自己后，退出 Hana 再更新；不要在生产机上随手关闭别人的句柄。

## 7. 恢复

- 更新失败通常不会破坏旧版本；`apps/<id>` 仍在，记录也未变。
- 安装任务失败后，界面里旧的 staged 确认会报
  “This installation attempt has already been decided…”，重新发起一次安装即可。
