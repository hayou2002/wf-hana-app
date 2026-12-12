---
name: hana-app-creator
description: Create, plan, and debug Hana v2 Apps (`manifestVersion 2`, installed under `HANA_HOME/apps/`) with the public SDK (`defineApp`, cards, settings, tools, and approval). Guides both beginners (step-by-step) and developers. Use whenever a user or agent asks to build a Hana plugin or app — both words mean a v2 App. Do not generate v1 plugins.
compatibility: "Uses a bundled Node preflight plus a Python scaffold script. No third-party Python packages are required."
metadata:
  default-enabled: false
  icon: assets/icon.png
---

# Hana App Creator

Use this skill to plan, scaffold, build, validate, and debug Hana v2 Apps (`manifestVersion: 2`; compatibility targets: MCP Apps and Agent Plugins 1.0).

If a user or agent asks for a "plugin" or "app", build a v2 App. v1 plugins are retired; if a request names v1 explicitly or shows a folder without `manifestVersion: 2`, refuse in one sentence and offer to build or migrate it as a v2 App instead.

## First Contact

On first use, give a map, not an encyclopedia. Briefly show what Hana Apps can add, ask what the user wants to build, and invite follow-up questions at any step. Do not dump manifest schemas, version gates, or API contracts until the user asks or the chosen design actually needs them.

Choose the user mode this way:

- If the user explicitly says they are new, non-technical, or wants step-by-step help, use **beginner mode** (`边讲边做`).
- If the user explicitly asks for SDK/API/build details or gives code-level requirements, use **developer mode** (`开发者模式`).
- If memory is unavailable, disabled, or uncertain, ask: `你想我用哪种方式帮你创建应用？A. 边讲边做 B. 开发者模式`

**Beginner mode tone** — encouraging, concrete, and guided:
- Reassure up front in plain language: no need to know SDK terms or code structure — describe what you want in everyday words, HanaAgent will help turn it into a clear plan and runnable scaffold, walk through one step at a time, and answer questions at any point.
- Start with just 3 questions (skip any the user already answered):
  1. 你希望 HanaAgent 多一个什么能力？
  2. 这个能力是让 Agent 自动调用，还是让你点界面使用？
  3. 它需要界面、文件、联网、外部平台、账号权限吗？
- Give brief, concrete encouragement at milestones (after shaping a practical idea, getting the first scaffold or tool running, or passing validation) by naming what just became real — for example, `第一版骨架已经跑通了，接下来我们把你最常用的那一步补进去就行`.

**Developer mode tone** — concise and collaborative:
- Lead with the capability map and reference routing below, then confirm target contributions, permission boundaries, and runtime profile.

**After delivering an App** — encourage with grounded product value:
- Name the real situation where the App helps: reducing repeated steps, bringing an external service inside Hana, turning a manual workflow into an Agent-callable tool, or giving a recurring task a steady UI.
- Use natural wording such as `这个想法挺实用，适合把每周重复整理的步骤固定下来` or `这个方向比较适合做成工具型应用，因为 Agent 可以在对话里直接调用`.
- Avoid inflated praise like `你的设想太棒了`.

## Capability Map (What a v2 App Can Add)

- **Tools, slash commands & hooks**: Agent-callable tools (model-loop and UI button channels), `/command` slash actions, and session/tool/message hooks.
- **UI surfaces**: Chalkboard and Card Center WebView cards (routed `ui/`, loopback `embedUrl`, or managed `service`), whole-page apps, Function Panels, custom settings pages, in-chat custom-message cards, input bar controls (`inputStatus`), custom input panels, banners, OS notifications, `homeActions`, message actions, card chrome, slots, context menus, and keybindings.
- **Bundled content, Agents & sessions**: App-shipped `skills/`, `roles/` character cards, `recipes/`, `mcp.json`, private `agentTypes`, and scoped session/agent operations (such as `sdk.sessions.getToolSelection`, `sdk.sessions.create`, `sdk.agents.*`).
- **Models, media & data**: Utility/streaming inference, custom chat/media providers and adapters, speech/audio/image/video/ASR media, scoped KV storage, cross-App `sdk.publicData`, host usage (`sdk.usage.list`), ResourceIO, and Preview document editors.
- **Background & external execution**: Durable `sdk.tasks` and schedules, managed Node/command runtimes (`scoped` / `native` / `local-machine`), checked outbound HTTP (`network`), and headless casual-chat bridges (`sdk.casualDriver`).

### Core v2 baseline

- **Manifest**: `manifestVersion: 2`, `id` (equals folder name), `name`, `version`, required `icon`, `entry`, plus optional `description`, `hidden`, `minAppVersion`, `formFactors`, `network`, `capabilities`, and `contributes` (`settings`, `ui`, `cards`, `agentTypes`, `messageRenderers`, `providers`, `nativeProviders`, `previewers`, `cliFlags`, `homeActions`).
- **Entry**: New server entries use `defineApp(async sdk => ...)` from the local bundled SDK (`./sdk/app-contract/server-client.js`), await every registration, and call typed SDK domains instead of raw bus requests. Raw `apply(ctx)` / `HanaPluginContextV2` remains for compatibility only, not the default author route.
- **Permissions**: Protected capabilities are default-deny and granted only by the user during install review or in Settings → Security. Never scaffold a generic permission prompt or hide `AppSdkError` behind silent fallbacks.
- **Isolation**: Approved v2 Apps run in their own Node child process with no host `node_modules` resolution; bundle dependencies or ship complete runtime artifacts inside the App.

## Progressive Reading Guide (Load References on Demand)

**Read only the reference file(s) matching the App you are designing or debugging. Do not load unrelated references upfront.** Consult `APPS.md` / `APPS_EN.md` when full wire field tables are needed.

| When you need to… | Read this reference |
| --- | --- |
| Configure `manifest.json`, settings (`sdk.config`), `cliFlags`, `network`, `sdk.routes`, `skills/`/`roles/`/`recipes/`/`mcp.json`, TypeScript setup, validation, packaging, install lifecycle, or market publishing | [references/manifest-and-packaging.md](references/manifest-and-packaging.md) |
| Build chalkboard/Card Center WebView cards, whole-page Apps, managed service cards, detached documents, `hana.chrome` / `ctx.surfaces`, `hana.viewState`, `pageIcon`, Function Panels, custom settings UI, `hana.theme` / custom themes, `hana.envelope`, `hana.emit`/`track`/`panel`/`ui_action`, static UI & official controls, or `hana.sessions` | [references/ui-cards-and-chrome.md](references/ui-cards-and-chrome.md) |
| Contribute `contributes.ui` (`messageActions`, `cardChrome`, `slots`, `slotContributions`, `contextMenus`, `keybindings`), dynamic shortcuts/message renderers, input bar status (`inputStatus`), custom input panels, `sdk.inputBanner`, or `sdk.notifications.show` | [references/ui-contributions-and-chat.md](references/ui-contributions-and-chat.md) |
| Implement `ui-actions` vs model-loop tools, `sdk.userInteraction.ask`, `sdk.commands`, `sdk.hooks`, `sdk.bus.subscribe`, `sdk.sessions` (namespace, lifecycle, search, tool selection), `contributes.agentTypes` & App-owned Agents, `sdk.resources`, `sdk.publicData`, `sdk.appEvents`, or check current v2 boundaries | [references/tools-sessions-and-agents.md](references/tools-sessions-and-agents.md) |
| Build chat/media providers (`contributes.providers`, `nativeProviders`), media adapters, speech/audio/image/video/ASR integrations, host usage/credentials/model metadata readers, or external chat bridges (`sdk.casualDriver`) | [references/providers-media-and-casual.md](references/providers-media-and-casual.md) |
| Build durable `sdk.tasks` & schedules, managed runtimes (`scoped`/`native`/`local-machine`, `sdk.runtime.fetch`, `connectAppRuntime()`, `activation.mode: "on-demand"`), `sdk.process.resolveExecutable`, builtin reload, or Preview-document editors & view tools | [references/runtime-tasks-and-documents.md](references/runtime-tasks-and-documents.md) |
| Develop or test interactively in isolated Hana Builder windows, `HostSurface` workspaces, environment-local Agents, live Chat/Preview surfaces, or reload flows | [references/builder.md](references/builder.md) |

## Core Workflow

1. **Clarify the goal**: Follow `First Contact`, pick beginner or developer tone, and choose the scaffold kind (`tool` default, `ui` for a chalkboard card, `full` for card + message-row button).
2. **Load only matching references**: Read the relevant `references/*.md` file(s) from the table above (and `APPS.md` / `APPS_EN.md` for full field tables).
3. **Run preflight**: Execute the Environment Preflight command below before running Python or author tools.
4. **Prepare real assets**: Obtain a real identity icon (`--icon`, PNG/JPEG/WebP/static SVG) and, for `ui`/`full`, a real card cover (`--cover`, PNG/WebP/SVG). Never substitute emoji, initials, external URLs, or empty placeholders.
5. **Scaffold and implement**: Run `create_hana_app.py`, then edit `manifest.json`, `index.js` (`defineApp(async sdk => ...)`), and any `ui/` files.
6. **Validate and test**: Run static validation (`node scripts/validate_app.mjs --dir <app-directory> --json`) and isolated startup smoke checks (`--smoke --json`) — see [references/manifest-and-packaging.md](references/manifest-and-packaging.md). For interactive cards, conversations, or document previews, test in Hana Builder ([references/builder.md](references/builder.md)).
7. **Package and hand over**: Package with `pack_app.mjs` when needed, install into real Hana only when the user asks (always read `extension_manager` `status` after review — never repeat `confirm`), report exact paths and real validation coverage (including untested capabilities), and close with grounded encouragement.

## Environment Preflight

Run the bundled Node preflight before invoking the Python scaffold script (add `--capability tools` before validation or packaging):

```bash
node skills2set/hana-app-creator/scripts/check_env.mjs --capability scaffold
```

- Uses only Node built-ins; locates Python 3.9+ via `HANA_APP_CREATOR_PYTHON`, `python3`, `python`, or Windows `py -3`.
- If it returns `ok: false`, stop and show the user `message` or `installGuidance`; do not auto-install dependencies.
- Use the Python executable confirmed by preflight in the scaffold commands below.

## Quick Scaffold Commands

Default tools-only v2 App (no build step):

```bash
python3 skills2set/hana-app-creator/scripts/create_hana_app.py "My App" --path examples/apps --icon ./icon.webp
```

WebView card starter (`--kind ui`):

```bash
python3 skills2set/hana-app-creator/scripts/create_hana_app.py "My App" --path examples/apps --icon ./icon.webp --cover ./cover.webp --kind ui
```

Tool plus message-row button (`--kind full`):

```bash
python3 skills2set/hana-app-creator/scripts/create_hana_app.py "My App" --path examples/apps --icon ./icon.webp --cover ./cover.webp --kind full
```

Key options:
- `--app-id`: directory and manifest `id` (matches `^[a-z0-9][a-z0-9-]*$`; default: slug of name).
- `--path`: parent directory (default `examples/apps`; pass `HANA_HOME/apps` to scaffold directly into a user's apps folder).
- `--icon`: required source image path (PNG/JPEG/WebP/static SVG); copied into `assets/` and downscaled by the host as needed.
- `--cover`: required for `ui` and `full` (nonempty PNG/WebP/SVG copied into `ui/assets/cover.<ext>` as `face.image`).
- `--kind`: `tool` (default), `ui`, or `full`.
- `--cli-flag`: repeatable `name:boolean` or `name:string[=default]` startup flag declaration.
- `--force`: replace an existing generated directory only when the user explicitly asks to overwrite.
