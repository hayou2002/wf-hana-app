# 阶段 6 · 打包并验证能装能用（详细步骤）

**接手**：功能完整、用户试用过的 App。

**交出**：一个可安装的 zip，加一份验证记录（装在哪、什么版本、验证了哪几件事）。

**判据**：zip 干净；装进 Hana 能加载、能打开卡片；运行页确认加载的是新版本；
版本号和 `manifest.json` 一致；记录写了具体验证项，不是只写「已验证」。

**停点**：请用户实际点一遍核心功能，确认后再发版。

打包前先跑市场预检；有 FAIL 不打包：

```bash
py -3 <技能目录>/scripts/check_market_ready.py --app <app-dir>
```

要投稿时再按 [市场自检](../market-self-check.md) 过六节。预检只做静态检查，
不执行 App 代码，也不代替维护者审核。

当前 Hana 1.6.66 的官方校验与打包入口（与 HANA 同版本，优先用这一套）：

```bash
node <技能目录>/vendor/hana-app-creator/scripts/check_env.mjs --capability scaffold --capability tools
node <技能目录>/vendor/hana-app-creator/scripts/validate_app.mjs --dir <app-dir> --json
node <技能目录>/vendor/hana-app-creator/scripts/validate_app.mjs --dir <app-dir> --smoke --json
node <技能目录>/vendor/hana-app-creator/scripts/pack_app.mjs --dir <app-dir> --publisher "<Publisher>" --out <dist-dir>
```

在非 HANA 托管终端里跑官方工具时，先设置 `HANA_APP_TOOLS_ROOT` 指向当前 Server 目录
（例如 `<HANA_HOME>\artifacts\server\<版本>`）；HANA 自己管理的终端已带此变量，不用手动设。

静态校验通过不等于启动通过；`--smoke` 会真正启动 AppHost，UI App 还会走真实资源路由。
没有测试到的能力要在交付记录里写明，不能拿静态通过冒充全量验收。
卡片交互、真实会话、文档预览和 HostSurface 工作区再按官方
`vendor/hana-app-creator/references/builder.md` 在 Hana Builder 里过一遍；`--smoke` 不等于完整交互验收。

本地快速包仍可用工具箱的命令；要上市场时以官方 `pack_app.mjs` 生成的 zip 与
`.entry.json` 为准。

```bash
node <技能目录>/vendor/hana-toolkit/tools/pack-app.mjs --app <app-dir> --list --json
node <技能目录>/vendor/hana-toolkit/tools/pack-app.mjs --app <app-dir> --out <dist-dir>
```

`--list --json` 不写盘，先看会进 zip 的文件、数量和是否有 `.preview-audit`、
测试目录或旧发布产物。再用正式打包命令：它会排除运行期不需要的目录、
检查工作副本是否干净、拒绝覆盖已存在的同名包（避免线上资产被悄悄改掉）。

打包前同时核对：

- 先跑 `node <技能目录>/vendor/hana-toolkit/tools/check-app-icons.mjs --app <app-dir>`，确认
  `icon`、`pageIcon`、`face.image`、`inputStatus.icon` 与 `messageActions.icon`
  的声明文件都存在，并且已经被 Git 跟踪；
- `manifest.json`、`package.json`、页面资源版本号和 README 中的版本一致；
- 清单声明的 `pageIcon` 在 UI 根目录可解析，例如 `assets/foo.svg` 对应
  `ui/assets/foo.svg`；
- 发布包从 `git archive HEAD` 或干净 worktree 打；不要依赖本地未跟踪文件，
  它们不会进 Release，也会让干净副本打包失败；
- 首个公开版本是 `v0.0.1`，后续加功能升第二位、修问题升第三位。

带本地服务的 App 需要额外带依赖：

```bash
node <技能目录>/vendor/hana-toolkit/tools/pack-app.mjs --app <app-dir> --out <dist-dir> --keep-node-modules service
```

打包成功后**必须真装一次**。打包成功只说明压缩没报错，不说明能装能用。

**要上商店时，改用官方打包器。** 市场只认它生成的条目与哈希：

```bash
node <HANA_SERVER>/scripts/extension-pack.mjs \
  --kind app --dir <path-to-app> --publisher "<Publisher>" --out <dist-dir>
```

要点：

- 目录名必须等于 App id，否则打包器拒绝（可先复制到 `<tmp>/<app-id>/`）。
- **市场版本必须是三段式语义版本**。`0.0.1.5` 这类四段版本本机能装，
  但市场同步器会报 `entry version ... is not a semantic version`；上架前先改成
  `0.0.2` 这类三段版本并重新打包。
- 官方打包器递归收目录里的全部文件，不读 `.gitignore`。先复制运行所需的文件到
  干净目录，不要把 `.git`、`dist`、`test-output`、测试和旧发布包带进去。
- 产物是 `<kind>-<id>-<version>.zip` 和同名 `.entry.json`；登记的 `sha256`
  抄 entry 里的 `archive.sha256`，不要自己算。
- 自己打本地安装包时，zip 条目分隔符必须是 `/`，不要用 Windows 的 `\`；
  发 Release 同时带 zip 与 `.entry.json`，entry 里的 `sha256`、`size` 要按最终 zip 重算。
- 打包前确认 App 目录里没有 `skills/`。有就先拆成独立技能包：Windows 下
  宿主监听该目录，会让 App 升级时报 `EPERM ... rename`。
- 如果确实要随包 `skills/`，先按 [技能打包](../skills-packaging.md) 做 Windows
  覆盖更新测试；测试通过后跑预检加 `--allow-skills`，测试不过就拆成独立技能包。
- 官方打包器与 `pack-app.mjs` 的 zip 内容可能不同；上商店以官方产物为准，
  本地安装测试也用同一份。

替换 App 资源或注入脚本后，验收必须**完全退出 Hana 再重开**；只重开卡片中心、
普通刷新页面都可能继续用旧缓存。先看服务端资源或运行页版本，再让用户确认。

市场轨道装完再跑一次市场预检和自检：

```bash
py -3 <技能目录>/scripts/check_market_ready.py --app <app-dir> --dist <dist-dir>
```

补丁试验轨道才检查注入；补丁包不得投市场：

```bash
node <技能目录>/vendor/hana-toolkit/tools/verify-inject.mjs --check <app-id>=data-hana-<app-id>-ui
```
