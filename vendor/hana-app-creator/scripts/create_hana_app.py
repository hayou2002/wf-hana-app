#!/usr/bin/env python3
"""Scaffold a Hana v2 app (manifestVersion 2) under apps/."""

from __future__ import annotations

import argparse
import html
import subprocess
import tarfile
import json
import re
import shutil
import sys
from pathlib import Path

KIND_CHOICES = ("tool", "ui", "full")
APP_ID_RE = re.compile(r"^[a-z0-9][a-z0-9-]*$")
CLI_FLAG_RE = re.compile(r"^(?P<name>[a-z0-9][a-z0-9-]*):(?P<type>boolean|string)(?:=(?P<default>.*))?$")
UNSAFE_CLI_FLAG_NAMES = {"__proto__", "prototype", "constructor"}
DEFAULT_PARENT = "examples/apps"


def slugify(name: str) -> str:
    slug = name.strip().lower()
    slug = re.sub(r"[\s_]+", "-", slug)
    slug = re.sub(r"[^a-z0-9-]", "", slug)
    slug = re.sub(r"-{2,}", "-", slug).strip("-")
    return slug


def require_app_id(value: str) -> str:
    if not APP_ID_RE.fullmatch(value):
        raise SystemExit(
            f"invalid --app-id {value!r}: must match {APP_ID_RE.pattern} "
            "(lowercase letters, digits, hyphens; cannot start with a hyphen)"
        )
    return value


def tool_name_for(app_id: str) -> str:
    return f"{app_id.replace('-', '_')}_hello"


def write_text(path: Path, content: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="\n") as handle:
        handle.write(content)


def parse_cli_flag(value: str) -> dict:
    match = CLI_FLAG_RE.fullmatch(value)
    if not match or match.group("name") in UNSAFE_CLI_FLAG_NAMES:
        raise SystemExit("invalid --cli-flag: use name:boolean, name:string, or name:type=default; names are lowercase letters, digits, and hyphens")
    name = match.group("name")
    flag_type = match.group("type")
    default = match.group("default")
    flag: dict = {"name": name, "type": flag_type}
    if default is not None:
        if flag_type == "boolean":
            if default not in ("true", "false"):
                raise SystemExit(f"invalid --cli-flag default for {name}: boolean defaults must be true or false")
            flag["default"] = default == "true"
        else:
            flag["default"] = default
    return flag


def build_manifest(app_id: str, display_name: str, kind: str, tool_name: str, cli_flags: list[dict]) -> dict:
    manifest: dict = {
        "manifestVersion": 2,
        "id": app_id,
        "name": display_name,
        "version": "0.1.0",
        "entry": "index.js",
        "capabilities": ["app/tools.expose-to-model"],
    }
    if kind == "tool":
        if cli_flags:
            manifest["contributes"] = {"cliFlags": cli_flags}
        return manifest
    contributes: dict = {
        "cards": [
            {"id": "panel", "title": display_name, "route": "/panel.html"},
        ],
    }
    if kind == "full":
        contributes["ui"] = {
            "messageActions": [
                {
                    "id": "hello",
                    "title": display_name,
                    "messages": "assistant",
                    "toolName": tool_name,
                }
            ]
        }
    if cli_flags:
        contributes["cliFlags"] = cli_flags
    manifest["contributes"] = contributes
    return manifest


def build_index_js(app_id: str, display_name: str, tool_name: str) -> str:
    return (
        'import { defineApp } from "./sdk/app-contract/server-client.js";\n'
        "\n"
        f'export const name = "{app_id}";\n'
        "\n"
        "export default defineApp(async (sdk) => {\n"
        f'  await sdk.logger.info("{app_id} loaded");\n'
        "\n"
        "  await sdk.tools.register({\n"
        f'    name: "{tool_name}",\n'
        f'    description: "Replace me: a starter tool registered by {display_name}.",\n'
        "    parameters: { type: \"object\", properties: {} },\n"
        "    execute: async (args) => ({\n"
        "      content: [{ type: \"text\", text: `Hello from "
        f"{display_name}."
        "${args?.context?.messageText ? ` You clicked on: ${args.context.messageText}` : \"\"}` }],\n"
        "    }),\n"
        "  });\n"
        "});\n"
    )


def build_panel_html(app_id: str, display_name: str) -> str:
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{html.escape(display_name)}</title>
  <link rel="stylesheet" href="./assets/panel.css">
  <link rel="stylesheet" href="./assets/app-ui.css">
</head>
<body>
  <main data-hana-app-ui>
    <h1>{html.escape(display_name)}</h1>
    <p id="startup-status" role="status">Loading App...</p>
    <div id="form"></div>
    <p id="greeting" role="status"></p>
  </main>
  <script>
    window.addEventListener('error', () => {{
      document.getElementById('startup-status').textContent = 'App failed to start. Check its resources and run the App validator.';
    }}, true);
  </script>
  <script type="module" src="./assets/panel.js"></script>
</body>
</html>
"""


def build_panel_js() -> str:
    # Uses the prebuilt official App UI module copied next to this file; no npm
    # build and no bundler in the authored page. Composes real official controls
    # (row + inline input + icon button + tooltip + dropdown menu). Replace it.
    return (
        "import { hana } from './sdk.js';\n"
        "import { appUi, appUiIcon, mountAppUi } from './app-ui.js';\n"
        "\n"
        "let name = '';\n"
        "const greeting = document.getElementById('greeting');\n"
        "\n"
        "const onNameChange = (event) => { name = event.target.value; renderForm(); };\n"
        "const onGreet = () => { greeting.textContent = 'Hello, ' + (name || 'world') + '!'; };\n"
        "const onReset = () => { name = ''; renderForm(); };\n"
        "\n"
        "function renderForm() {\n"
        "  form.update({\n"
        "    label: 'Name',\n"
        "    hint: 'Rendered with the official App UI controls.',\n"
        "    control: appUi('Inline', {\n"
        "      gap: 'sm',\n"
        "      children: [\n"
        "        appUi('TextInput', { 'aria-label': 'Name', placeholder: 'Your name', value: name, onChange: onNameChange }),\n"
        "        appUi('Tooltip', { content: 'Greet the user', children: appUi('IconButton', { label: 'Greet', children: appUiIcon('chevron'), onClick: onGreet }) }),\n"
        "        appUi('DropdownMenu', { items: [{ id: 'reset', label: 'Reset', action: onReset }], children: appUi('Button', { size: 'sm', children: 'More' }) }),\n"
        "      ],\n"
        "    }),\n"
        "  });\n"
        "}\n"
        "\n"
        "const form = mountAppUi(document.getElementById('form'), 'SettingsRow', { label: 'Name', control: null });\n"
        "renderForm();\n"
        "\n"
        "hana.ready();\n"
        "document.getElementById('startup-status').textContent = 'App ready. Replace this panel with your interface.';\n"
    )


def copy_app_ui_assets(destination: Path) -> list[str]:
    """Copy the prebuilt official App UI module, stylesheet, any bundled assets
    and the bundle's legal/notice files into the App's ui/assets/ tree so a plain
    HTML page can import them without npm. A bundle that ships no assets is fine
    — nothing extra is written."""
    archive = app_sdk_archive()
    modules = {
        "package/dist/app-ui.js": destination / "app-ui.js",
        "package/dist/app-ui.css": destination / "app-ui.css",
        "package/dist/app-ui.js.LEGAL.txt": destination / "app-ui.js.LEGAL.txt",
        "package/dist/THIRD_PARTY_NOTICES.txt": destination / "THIRD_PARTY_NOTICES.txt",
    }
    asset_prefix = "package/dist/assets/"
    written: list[str] = []
    try:
        with tarfile.open(archive, "r:gz") as package:
            names = {member.name for member in package.getmembers() if member.isfile()}
            for member_name, target in modules.items():
                if member_name not in names:
                    # The legal/notice files ship with the bundle; a missing one means
                    # the SDK assets are stale and must be repacked, not silently skipped.
                    raise ValueError(f"App SDK is missing {member_name}")
                stream = package.extractfile(member_name)
                if stream is None:
                    raise ValueError("App SDK asset is unreadable")
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(stream.read())
                written.append(target.name)
            # Bundled raster/font assets are optional: the App UI module may ship
            # with none, in which case no assets/ tree is written.
            asset_names = sorted(name for name in names if name.startswith(asset_prefix))
            for name in asset_names:
                relative = Path(name[len(asset_prefix):])
                if not relative.parts or relative.is_absolute() or ".." in relative.parts:
                    raise ValueError("App SDK contains an unsafe asset path")
                stream = package.extractfile(name)
                if stream is None:
                    raise ValueError("App SDK asset is unreadable")
                target = destination / "assets" / relative
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(stream.read())
                written.append(f"assets/{relative.as_posix()}")
    except (OSError, KeyError, tarfile.TarError, ValueError) as error:
        raise SystemExit(
            f"App UI assets unavailable: {error}. Update the Hana App Creator SDK assets before generating an App."
        ) from error
    return written


def app_sdk_archive() -> Path:
    return Path(__file__).resolve().parents[1] / "assets" / "sdk" / "hana-app-sdk.tgz"


def app_sdk_member_bytes(member_name: str) -> bytes:
    archive = app_sdk_archive()
    try:
        with tarfile.open(archive, "r:gz") as package:
            member = package.getmember(member_name)
            if not member.isfile() or member.size > 4 * 1024 * 1024:
                raise ValueError("invalid App SDK asset")
            stream = package.extractfile(member)
            if stream is None:
                raise ValueError("App SDK asset is unreadable")
            return stream.read()
    except (OSError, KeyError, tarfile.TarError, ValueError) as error:
        raise SystemExit(f"App SDK unavailable: {error}. Update the Hana App Creator SDK assets before generating an App.") from error


def copy_app_sdk(destination: Path) -> None:
    archive = app_sdk_archive()
    prefix = "package/dist/"
    total = 0
    try:
        with tarfile.open(archive, "r:gz") as package:
            members = [member for member in package.getmembers() if member.isfile() and member.name.startswith(prefix)]
            if not members:
                raise ValueError("App SDK has no distributable files")
            for member in members:
                relative = Path(member.name[len(prefix):])
                if not relative.parts or relative.is_absolute() or ".." in relative.parts:
                    raise ValueError("App SDK contains an unsafe file path")
                total += member.size
                if total > 16 * 1024 * 1024:
                    raise ValueError("App SDK exceeds the scaffold size limit")
                stream = package.extractfile(member)
                if stream is None:
                    raise ValueError("App SDK asset is unreadable")
                target = destination / relative
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(stream.read())
    except (OSError, tarfile.TarError, ValueError) as error:
        raise SystemExit(f"App SDK unavailable: {error}. Update the Hana App Creator SDK assets before generating an App.") from error


def app_ui_sdk_bytes() -> bytes:
    return app_sdk_member_bytes("package/dist/ui.js")


def app_sdk_version() -> str:
    try:
        metadata = json.loads(app_sdk_member_bytes("package/package.json"))
        if not isinstance(metadata, dict):
            raise ValueError("the bundled App SDK metadata must be an object")
        version = metadata.get("version")
        if not isinstance(version, str) or not re.fullmatch(r"\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?", version):
            raise ValueError("the bundled App SDK has no valid version")
        return version
    except (ValueError, TypeError) as error:
        raise SystemExit(f"App SDK unavailable: {error}. Update the Hana App Creator SDK assets.") from error


def validate_generated_app(directory: Path) -> None:
    node = shutil.which("node")
    if not node:
        raise SystemExit("App validation has not run: Node.js is required.")
    validator = Path(__file__).with_name("validate_app.mjs")
    result = subprocess.run([node, str(validator), "--dir", str(directory)], check=False)
    if result.returncode:
        raise SystemExit("Generated App failed validation. Fix the reported issues and run the validator again before delivery.")


def build_readme(app_id: str, display_name: str, kind: str, cli_flags: list[dict]) -> str:
    return f"""# {display_name}

A Hana v2 app (`manifestVersion: 2`). Kind: `{kind}`.

The identity icon is declared by `icon` in the manifest and shipped in `assets/`. Keep the source image; Hana creates a display copy during installation. Large images are resized automatically, and small images only receive a clarity recommendation.

## SDK and validate

`index.js` imports the bundled local App SDK and uses `defineApp(async sdk => ...)`. Registration calls wait for the host acknowledgement; retain the returned receipt when later code must dispose a registration explicitly. The scaffold does not install packages or resolve imports from Hana's own `node_modules`.

Every declared card must have `face.image` pointing to a bundled, nonempty PNG/WebP/SVG under `ui/`. For `ui` and `full`, the scaffold copies the explicit `--cover` source into `ui/assets/`. Keep the declaration and file together when editing or packaging; a missing or invalid cover rejects the App. Tool-only Apps do not need a card cover.

## Validate

The scaffold has run static package validation. After editing, build if required, then run these commands from a Hana checkout:

```sh
node scripts/validate-app.mjs --dir /path/to/{app_id} --json
node scripts/validate-app.mjs --dir /path/to/{app_id} --smoke --json
```

Use `--archive /path/to/install.zip --json` to validate the final installation archive. Add `--smoke` when startup execution is part of the task: it starts a backend process and, for declared UI pages, an Electron runner. Static validation alone does not prove runtime behavior. UI packages use path-scoped relative assets and the App UI SDK.

## Startup arguments

{("This App declares startup arguments. Start Hana with `hana serve -- --app." + app_id + ".<flag>=<value>`. Only this App can read its declared flags through `sdk.launchArgs`; undeclared, duplicate, and malformed values are rejected before any App starts.") if cli_flags else "This App declares no startup arguments. Add static `contributes.cliFlags` entries only when startup-time configuration is necessary; then start Hana with `hana serve -- --app.<id>.<flag>=<value>`."}

## Install

1. Use Hana Builder to import this local directory into an isolated development project.
2. Complete App Manager's review and read the actual installation result.
3. For production installation, give the validated package or local directory to App Manager. The manifest id is `{app_id}`.

## After you edit

Build changed sources, then explicitly reload through Builder or App Manager. Local-directory installs retain their source for reload. New permission requests require review; read the resulting state before continuing. Keep the source project separate from the disposable development environment.

## How the starter tool runs

The starter tool uses the declared name, without an automatic host prefix. The manifest requests `app/tools.expose-to-model`; after approval, enable the App for the intended Agent. Discover the current tool schema before calling it. The Agent's tool discovery mode determines whether the tool is listed directly or found through deferred discovery.

The full contract is in `APPS.md` / `APPS_EN.md`.
"""


def parse_args(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Scaffold a Hana v2 app (manifestVersion 2) under apps/.",
    )
    parser.add_argument("name", help="Display name for the app")
    parser.add_argument("--icon", required=True, help="Path to the App's PNG, JPEG, WebP or static SVG icon; Hana resizes it during installation")
    parser.add_argument("--cover", help="Required for ui/full: path to the card cover PNG, WebP or SVG, bundled under ui/assets/")
    parser.add_argument("--app-id", dest="app_id", help="Directory and manifest id (default: slug of name)")
    parser.add_argument(
        "--path",
        default=DEFAULT_PARENT,
        help=f"Parent directory (default: {DEFAULT_PARENT})",
    )
    parser.add_argument(
        "--cli-flag",
        action="append",
        default=[],
        metavar="name:type[=default]",
        help="Declare a repeatable App startup flag, for example verbose:boolean or endpoint:string=https://example.test",
    )
    parser.add_argument(
        "--kind",
        choices=KIND_CHOICES,
        default="tool",
        help="Scaffold kind: tool (default), ui, or full",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Replace an existing generated directory",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(sys.argv[1:] if argv is None else argv)
    display_name = args.name.strip()
    if not display_name:
        raise SystemExit("name must not be empty")

    app_id = require_app_id(args.app_id.strip() if args.app_id else slugify(display_name))
    if not args.app_id and not app_id:
        raise SystemExit("could not derive a legal --app-id from the display name; pass --app-id explicitly")

    icon_source = Path(args.icon).expanduser()
    if not icon_source.is_file():
        raise SystemExit("--icon must point to an existing image file")
    icon_suffix = icon_source.suffix.lower()
    if icon_suffix not in (".png", ".jpg", ".jpeg", ".webp", ".svg"):
        raise SystemExit("--icon must be PNG, JPEG, WebP or static SVG")
    icon_bytes = icon_source.read_bytes()
    if not icon_bytes:
        raise SystemExit("--icon must not be empty")

    cover_bytes = None
    cover_suffix = None
    if args.kind in ("ui", "full"):
        if not args.cover:
            raise SystemExit("--cover is required for --kind ui or full; provide a PNG, WebP or SVG card cover")
        cover_source = Path(args.cover).expanduser()
        if not cover_source.is_file():
            raise SystemExit("--cover must point to an existing image file")
        cover_suffix = cover_source.suffix.lower()
        if cover_suffix not in (".png", ".webp", ".svg"):
            raise SystemExit("--cover must be PNG, WebP or SVG")
        cover_bytes = cover_source.read_bytes()
        if not cover_bytes:
            raise SystemExit("--cover must not be empty")
    elif args.cover:
        raise SystemExit("--cover requires --kind ui or full; tool Apps do not declare a card")

    cli_flags = [parse_cli_flag(value) for value in args.cli_flag]
    names = [flag["name"] for flag in cli_flags]
    if len(names) != len(set(names)):
        raise SystemExit("duplicate --cli-flag name")

    ui_sdk = app_ui_sdk_bytes() if args.kind in ("ui", "full") else None
    sdk_version = app_sdk_version()

    parent = Path(args.path).expanduser()
    if not parent.is_absolute():
        parent = Path.cwd() / parent
    dest = parent / app_id
    if dest.exists():
        if not args.force:
            raise SystemExit(f"refusing to overwrite existing directory {dest} (pass --force)")
        shutil.rmtree(dest)
    dest.mkdir(parents=True)

    tool_name = tool_name_for(app_id)
    manifest = build_manifest(app_id, display_name, args.kind, tool_name, cli_flags)
    cover_relative = "ui/assets/cover" + cover_suffix if cover_bytes is not None else None
    if cover_bytes is not None:
        manifest["contributes"]["cards"][0]["face"] = {"image": Path(cover_relative).relative_to("ui").as_posix()}
    icon_relative = "assets/icon" + icon_suffix
    manifest["icon"] = icon_relative
    manifest["minAppVersion"] = sdk_version
    (dest / "assets").mkdir()
    (dest / icon_relative).write_bytes(icon_bytes)
    write_text(dest / "manifest.json", json.dumps(manifest, indent=2) + "\n")
    write_text(dest / "index.js", build_index_js(app_id, display_name, tool_name))
    write_text(dest / "README.md", build_readme(app_id, display_name, args.kind, cli_flags))
    copy_app_sdk(dest / "sdk")
    written = ["manifest.json", "index.js", "README.md", icon_relative, "sdk/"]
    if args.kind in ("ui", "full"):
        write_text(dest / "ui" / "panel.html", build_panel_html(app_id, display_name))
        write_text(dest / "ui" / "assets" / "panel.js", build_panel_js())
        write_text(dest / "ui" / "assets" / "panel.css", "html, body { margin: 0; min-height: 100%; background: var(--bg, #f7f3eb); color: var(--text, #3b342b); font-family: system-ui, sans-serif; }\nmain { box-sizing: border-box; min-height: 100vh; padding: 24px; }\nh1 { margin: 0 0 12px; font-size: 20px; font-weight: 500; }\np { margin: 0; line-height: 1.6; }\n")
        (dest / "ui" / "assets" / "sdk.js").write_bytes(ui_sdk)
        ui_assets = copy_app_ui_assets(dest / "ui" / "assets")
        (dest / cover_relative).write_bytes(cover_bytes)
        written.append(cover_relative)
        written.extend([
            "ui/panel.html", "ui/assets/panel.js", "ui/assets/panel.css", "ui/assets/sdk.js",
            *(f"ui/assets/{name}" for name in ui_assets),
        ])

    validate_generated_app(dest)

    print(f"Created v2 app at {dest}")
    print("Files:")
    for rel in written:
        print(f"  {rel}")
    print("Install:")
    print(f"  1. Copy the directory to <HANA_HOME>/apps/{app_id}/")
    print("  2. Restart Hana")
    print("  3. Approve the install prompt")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
