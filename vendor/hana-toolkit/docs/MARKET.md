# Hana 全球市场投稿

市场是审核制：作者发 Release，然后向 `liliMozi/hana-marketplace` 提 PR 登记。
市场仓库不接收源码或安装包上传，只记录「哪个仓库、哪个 tag、哪个 sha256」。

> 投稿前先跑 [market-self-check.md](../../../references/market-self-check.md) 和
> `py -3 scripts/check_market_ready.py --app <app-dir> --dist <dist-dir>`。
> `liliMozi/openhanako` 不接受 PR；能力缺口 issue 只写 Spec，不写实现、代码或补丁。
> 同一 App 的开放 PR 未合并时，在原分支更新 tag/sha256/readme，不重复开 PR。

## 1. 用官方打包器

```bash
node <HANA_SERVER>/scripts/extension-pack.mjs \
  --kind app --dir <path-to-app> --publisher "<Publisher>" --out <dist-dir>
```

- `<HANA_SERVER>` 是本机 Hana 的 server 产物目录，里面自带 `scripts/extension-pack.mjs`。
  常见位置是 `<HANA_HOME>/artifacts/server/<版本>/`。
- Hana 源码目录如果提供 `npm run pack:extension -- ...`，用同一个官方打包器即可；
  本机已安装 Hana 则直接跑 server 产物里的 `extension-pack.mjs`，不依赖源码仓库。
- 目录名必须等于 App id；不等就先复制到 `<tmp>/<app-id>/`。
- **版本必须是三段式语义版本** `MAJOR.MINOR.PATCH`。`0.0.1.5` 这类四段版本
  Hana 本机能装，但市场同步器会报 `entry version "0.0.1.5" is not a semantic version`。
- 官方打包器会递归收目录里的全部文件，不读 `.gitignore`。先复制运行所需的文件到
  干净目录，不要把 `.git`、`dist`、`test-output`、测试和旧发布包带进去。
- 产物：`<kind>-<id>-<version>.zip` + 同名 `.entry.json`。
- 不要用 `Compress-Archive` 或 GitHub 自动生成的源码包代替。

## 2. 发正式 Release

- 同一个 Release 上传 `.entry.json` 和对应 zip。
- 不能是 draft 或 prerelease；tag 只含字母、数字、`.` `_` `+` `-`。
- 市场按 `approvals.json` 里登记的 tag 读取，不会自动选 latest。
- 同版本不要覆盖资产：改了包就升版本。
- 用 REST 自动创建 Release 时，如果 tag 已经由 `git push` 推上去，
  `target_commitish` 要填完整 40 位 commit SHA；短 SHA 会返回 422。

## 3. 提登记 PR

Fork `liliMozi/hana-marketplace`，同一个 PR 改两个文件，追加、不覆盖：

**每次从市场最新的 `upstream/main` 重放，不要拿旧 fork 的 `main` 当基线。**
市场条目每天都在追加，固定行号、固定条目数或旧 SHA 都会很快过期。

```bash
git remote add upstream https://github.com/liliMozi/hana-marketplace.git
git fetch upstream main
git checkout -B enroll/<app-id>-<version> upstream/main
# 在刚取到的最新 registry.json / approvals.json 末尾追加自己的两条记录
git push --force-with-lease -u origin enroll/<app-id>-<version>
```

`origin` 是自己的 fork，只当推送目标；基线始终用 `upstream/main`。

`registry.json`

```json
{ "kind": "app", "id": "example-app", "repository": "owner/example-app", "publisher": "Example Author" }
```

`approvals.json`

```json
{
  "kind": "app",
  "id": "example-app",
  "tag": "v1.0.0",
  "sha256": "<entry.archive.sha256>",
  "readme": "# 商店介绍\n\n审核后展示的 Markdown，不加载远程图片。"
}
```

- `sha256` 抄 entry 的 `archive.sha256`，不要手算。
- `readme` 是审核版介绍；发布后不再从作者 URL 活取，改介绍也要走 PR。
- 一个 PR 只登记一个扩展。
- 不要改 `index.v2.json`，也不要改市场工作流。
- 原 PR 还没合并时，后续版本直接在同一分支更新 `tag`、`sha256`、`readme`；
  已合并或维护者要求时再开新 PR。

## 4. PR 正文

按市场模板写清：

- 名称、类型 / id、发布者、用途、仓库、Release 链接；
- 图标；有界面就给截图或界面示意，并注明是否实机；
- 自测报告：Hana 版本、系统、测试了哪几件事、未测试项；
- 每项权限的用途；外部服务（没有就写无）。

## 5. 校验与合并

- 市场 CI 会跑 `validate-pr`：下载 Release、核对身份、大小与 SHA-256。
- 投稿前按市场仓库的 `skills/market-self-check/SKILL.md` 自检；本工作流用
  `scripts/check_market_ready.py` 做静态预检。
- 只读本地检查可跑市场仓库的 `scripts/extension-market-sync.mjs --check`。
- 本地检查要带 `GITHUB_TOKEN`（只读即可）；不带时常被 GitHub API 限流成 403，
  看起来像包有问题。输出 `index would change` 且没有具体失败项才算通过。
- 分支落后会冲突：rebase 到最新 main 后重放两条记录。
- PR 显示 `mergeable_state: dirty` 时，不要基于旧分支手修冲突：重新 fetch
  `upstream/main`，在最新文件末尾重放两条记录，再 `--force-with-lease` 推同一个分支。
- 清空分支会让 GitHub 自动关闭 PR；必要时重开。
- 没有合并权限就停在 PR，把链接交给作者/用户。

## 6. 常见失败

| 现象 | 原因 |
| --- | --- |
| `validate-pr` 失败在 hash | 登记的是旧包；重新打包后没更新 `sha256` |
| `entry version ... is not a semantic version` | 用了四段版本；改成 `0.0.2` 这类三段版本重发 |
| 下载 404 | Release 是 draft / prerelease，或附件名不是 `<kind>-<id>-<version>.zip` |
| 条目找不到 | `id` 与 entry、zip、registry 有一处不一致 |
| 同版本装不上 | 同版本资产被替换；升版本重发 |
| 包体异常大 | 官方打包器把 `.git`、`dist`、测试目录一起收进去了；先复制干净目录再打包 |
| 审核要求删静默 skills 写入 | 改用包根 `skills/`，删启动时复制到 `<HANA_HOME>/skills/` 的逻辑 |
