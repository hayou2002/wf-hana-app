# 审核反馈邮件：粘贴或本机只读拉取

默认方式仍然是：你把审核邮件正文贴进来，我按
[review-feedback.md](review-feedback.md) 拆解和修改。

如果本机配置了 QQ 邮箱 IMAP，也可以让工具只读拉取并筛选，省去手工复制。
邮件只是反馈入口；改完仍走正常 PR 流程。

## 对话式配置（推荐）

不需要自己运行脚本。直接在对话里告诉 Agent：

- 邮箱：`<你的邮箱>`
- 授权码：`<你的授权码>`

Agent 会写入本机 `~/.config/wf-hana-app/mail.json`，测试连接，然后只回报脱敏邮箱。
授权码会出现在对话记录里；配置完成后建议撤回或删除那条消息，不要贴进 Issue / PR / 日志。

## 安全边界

- 授权码只写本机 `~/.config/wf-hana-app/mail.json`，不在技能仓库里。
- 即使仓库是私有的，也不要把授权码写进 `SKILL.md`、脚本、README、提交历史或日志。
- `.gitignore` 只防 Git；手工打 zip 或复制整个技能目录前，确认配置目录不在包里。
  旧版 `mail.local.json` 如还存在，请删除或迁移到用户目录。
- 拉取默认只读：`readonly=True` + `BODY.PEEK[]`，不标记已读、不删除邮件。
- 输出写到项目 `work/mail/`；贴进 App 文档或 PR 前先脱敏。

## 手动配置（可选）

下面的命令是给 Agent 或高级用户备用的；普通用户只需要在对话里提供邮箱和授权码。

QQ 邮箱先开启 IMAP/SMTP，并生成授权码（不是 QQ 登录密码）。
WPS 知识库里的记录在「个人知识库 / 02 工作与技术 / 02 账号与工具」下，
标题形如 `QQ邮箱-SMTP-IMAP授权码_YYYYMMDD`。

从 WPS 知识库读取并写入本机配置，不把授权码打印到终端：

```bash
# 1. 把知识库文档导出为 JSON（kuid 换成实际文件 kuid）
kwiki-cli kwiki file-content --kuid "<file_kuid>" \
  --content-format markdown --format json > "$env:TEMP\wf-qq-mail.json"

# 2. 提取邮箱与授权码，写入 ~/.config/wf-hana-app/mail.json
py -3 scripts/setup_mail.py --from-wps-json "$env:TEMP\wf-qq-mail.json"

# 3. 删除临时文件
Remove-Item "$env:TEMP\wf-qq-mail.json"
```

也可以手动运行 `py -3 scripts/setup_mail.py --email <QQ邮箱>`，按提示输入授权码。
配置默认写到本机用户目录 `~/.config/wf-hana-app/mail.json`；换机器时重新配置，
不要复制别人或旧机器上的配置文件。

## 给其他人用

- 工具不附带任何人的邮箱或授权码。
- 其他人只需要在对话里提供自己的邮箱和授权码；Agent 代为写入本机配置并测试连接。
- 不需要自己开终端，也不需要知道配置文件路径。
- 默认筛选规则是通用的；需要时用 `--keyword`、`--sender`、`--to-email` 调整。
- 配置只落在他们自己的 `~/.config/wf-hana-app/mail.json`，不会进仓库。

## 测试连接

```bash
py -3 scripts/fetch_review_mail.py --test
```

只打印脱敏邮箱和收件箱邮件数，不读取正文。

## 拉取与筛选

```bash
# 最近 30 天，最多 20 封，默认关键词筛选
py -3 scripts/fetch_review_mail.py --since-days 30 --limit 20 --out work/mail

# 只看匹配主题，不写文件
py -3 scripts/fetch_review_mail.py --since-days 30 --dry-run

# 指定关键词
py -3 scripts/fetch_review_mail.py --keyword "审核" --keyword "Hana"
```

默认关键词：`hana`、`hana-marketplace`、`marketplace`、`liliMozi`、`PR #`、
`审核结果`、`审核通过`、`审核未通过`、`需要修改`、`上架`、`扩展`、`插件`、
`反馈`、`驳回`。默认排除：`提现`、`打款`、`confirmation code`、`验证码`、
`NewAPI Ops`、`unsubscribe`、`newsletter`。

默认只看 GitHub 通知发件人（`notifications@github.com` / `noreply@github.com` /
`ming-hanaagent`）且主题含 `[liliMozi/hana-marketplace]` 的邮件。截图里的
`ming-hanaagent[bot] <notifications@github.com>` 就是这一类。

如果审核邮件抄送的是另一个邮箱，配置时把它加进去：

```bash
py -3 scripts/setup_mail.py --email "<QQ邮箱>" \
  --to-email "<审核邮件抄送的邮箱>"
```

然后用 `--to-me` 只保留收件/抄送里含这些地址的邮件。

输出：

- `work/mail/<时间>/index.json`：脱敏邮箱、主题、发件人、匹配词、文件路径；
- `work/mail/<时间>/NN-主题.md`：邮件正文，供后续拆解；
- 附件只列名称；需要时再单独保存，默认不下载。

`--json` 只输出索引，不含正文，适合先给用户看列表。

## 失败时

- `没有邮箱配置`：跑 `setup_mail.py`，或回到“用户粘贴邮件”。
- 登录失败：确认 QQ 邮箱已开启 IMAP/SMTP、用的是授权码而不是登录密码；
  授权码作废后重新生成并重跑 `setup_mail.py`。
- 收件箱为空或匹配不到：加大 `--since-days`，用 `--no-filter` 先看最近邮件，
  再缩小关键词。
- 不要把授权码贴进对话、Issue、PR 或日志；怀疑泄露就到 QQ 邮箱作废重发。
