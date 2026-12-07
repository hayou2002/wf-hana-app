# 习惯与红线：发布

从 [habits.md](habits.md) 拆出的发布规则。

**已存在的同名包不覆盖。**
它就是线上 Release 和商店审批引用的资产，覆盖会让 `sha256` 对不上。
要重发就升版本号。
违反的后果：商店里的哈希和实际包不一致，用户装不上，或者装了旧版本。

**市场资产用官方打包器，命名不能改。**
商店包必须由宿主的 `scripts/extension-pack.mjs` 生成，Release 同时上传
`<kind>-<id>-<version>.entry.json` 与同名 zip；文件名、大小、sha256
都要来自 entry，不要手工改。
官方打包器会递归收目录里的全部文件，不读 `.gitignore`；先把运行内容复制到
干净目录，再打包 `.git`、`dist`、测试目录和旧包都不该进去。
违反的后果：市场校验直接失败，或者审核通过后发现登记的不是同一个包。

**投稿前先跑市场自检。**
`py -3 scripts/check_market_ready.py --app <app-dir> --dist <dist-dir>` 有 FAIL 不打包；
再按 [market-self-check.md](market-self-check.md) 过六节。自检通过不等于审核通过。
违反的后果：把已知的补丁、危险模式或哈希问题带进 PR，来回返工。

**同一开放 PR 直接更新，不重复开。**
原 PR 还没合并时，在同一分支更新 `tag`、`sha256`、`readme`；已合并或维护者要求时再开新 PR。
违反的后果：同一 App 出现两个登记 PR，审核和维护者都不知该看哪个。

**审核邮件是反馈入口，不替代 PR。**
用户把审核邮件贴进来后，逐条拆解、改 App、重跑自检、发新 Release；邮件回复之外，
仍要在原 PR 更新版本、哈希和说明。见 [review-feedback.md](review-feedback.md)。
违反的后果：邮件里说改好了，PR 里仍指向旧包，审核无法继续。

**技能随包用包根 `skills/`，不静默写全局。**
App 需要自带技能时，放包根 `skills/`，`manifest.json` 不新增字段；删掉启动时复制到
`<HANA_HOME>/skills/` 的逻辑。Windows 先做覆盖更新测试，见 [skills-packaging.md](skills-packaging.md)。
违反的后果：市场审核判越界，或 Windows 升级锁目录。

**关注官方能力更新。**
`contributes.providers[].icon`、`capabilities.media.speechRecognition` 等能力官方在持续补；
Hana 升级后先读新 `APPS.md`，能切正式写法就删绕路。
违反的后果：抱着旧补丁不放，官方入口上线后仍在维护私有分支。

**上架分支每次从市场最新 `main` 重放。**
不要拿旧 fork 的 `main` 当基线，也不要写死条目数、行号或 base SHA。市场条目每天
都在追加，正确做法是 `git fetch upstream main`，在新文件末尾重放自己的两条记录。
违反的后果：PR 变成 `mergeable_state: dirty`，修旧冲突比重新重放更容易出错。

**一个 App 一个仓库。**
不要把两个 App 放同一个仓库，也不要套一层 `work/apps/`。
违反的后果：Release 混在一起，商店登记分不清，改一个影响另一个。

**上传前必须脱敏。** 本机绝对路径、账号、端口、token、`server-info.json`
都不能进仓库。凭据只写「放在哪」，不写值。

**版本号从 `0.0.1` 起。** 之后加功能升第二位，修问题升第三位。

**内部版本每级 1–99，满 100 进位。**
`0.0.99` → `0.1.0`，`0.99.0` → `1.0.0`；平时仍用第三位递增。
市场版本继续使用三段式语义版本，不写四段。

**市场版本必须是三段式语义版本。**
`0.0.1.5` 这类四段版本本机能装，但市场同步器会拒绝；上架前统一改成
`0.0.2` 这类版本，重新打包、发 Release、登记。
违反的后果：本地一切正常，PR 校验报 `entry version ... is not a semantic version`。

**首个公开版本必须是 `0.0.1`，且五处一致。**
`manifest.json`、`package.json`、页面资源版本号、Release tag、zip 文件名要使用同一个版本。
违反的后果：Hana 显示一个版本，Release 和商店登记又是另一个版本，排障时会先怀疑装错包。

**发布包先看清单。** 打包前先跑 `pack-app.mjs --list --json`，确认没有
`.preview-audit`、测试目录、旧 dist/release、README 配图或本机临时文件。
违反的后果：配方工坊第一次打包把预览审计带进 zip，包体从正常的 1.7 MB 涨到 275 MB。

**发布包从 Git HEAD 的干净副本打。** `manifest.json` 引用的 `icon`、`pageIcon`、
`face.image` 必须已经跟踪；本地未跟踪文件不会进 Release，也会让干净副本打包失败。
违反的后果：本地能打开，正式包却缺图标或直接被官方打包器拒绝。

**Release 附件上传后要回读。** 重新下载 zip 并核对 SHA-256，确认远端资产与本地相同。
违反的后果：上传超时或缓存返回旧文件时，页面显示成功，用户下载到的却是坏包。

**公开门面只讲共性。** README 和 hero 不写固定数量、具体用户配方或个人素材。
内容来自用户本机时，明确写“本机读取、源文件只读、本地偏好”。
违反的后果：用户会误以为 App 内置这些配方，换一台机器后内容与宣传不一致。
`0.0.4` 的 hero 曾写「已选 3 项」「3 CARDS · 1 LABEL」和具体卡片名，重绘成无计数、无卡名的
「散落 → 收纳」示意图后才合规；数量说给截图，hero 只讲机制。
hero 交付前按 `wf-github-ops` 的 C6 收口：外层背景给 `rx`、装饰包进同一 `clipPath`、
四角 alpha 为 0，并跑它目录下的 `scripts/check_hero_svg.py`；直角图在仓库首页像贴了张纸。

**A/B 区图标用 `pageIcon`，不是应用 `icon`。** 清单写
`contributes.cards[].pageIcon = "assets/foo.svg"` 时，文件要在
`ui/assets/foo.svg`，且必须是普通文件。A 区页签和 B 区页面入口共用它；
根级 `icon` 只负责应用身份，`face.image` 负责封面。
发布前跑 `tools/check-app-icons.mjs --app <app-dir>`，不要靠打开界面碰运气。
违反的后果：改了应用图标，A/B 页面仍显示旧图或退回默认图。
