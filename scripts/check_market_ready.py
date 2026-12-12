#!/usr/bin/env python3
"""市场投稿就绪检查（静态只读）。

检查 manifest、补丁/越界标记、常见危险模式、包体卫生、README 披露，
以及可选 dist 目录里的 entry/zip 一致性。

退出码：0 通过（可含警告）；1 有阻断项；2 跑不动。
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import subprocess
import sys
import zipfile
from dataclasses import dataclass
from pathlib import Path

SEMVER_RE = re.compile(r"^v?(\d+)\.(\d+)\.(\d+)(?:[-+][0-9A-Za-z.-]+)?$")
ID_RE = re.compile(r"^[a-z0-9][a-z0-9._-]{0,127}$")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
CODE_EXTS = {
    ".js", ".mjs", ".cjs", ".ts", ".tsx", ".jsx", ".html", ".htm",
    ".css", ".json", ".py", ".ps1", ".bat", ".cmd", ".sh", ".yml", ".yaml",
}
SKIP_DIRS = {
    ".git", ".idea", ".vscode", ".venv", "__pycache__", "node_modules",
    "dist", "release", "sdk", "test", "tests", "work", "outputs", "_temp",
}
SDK_FILES = {"sdk.js", "sdk.mjs", "sdk.cjs", "sdk.ts", "components.js", "components.css", "app-ui.js", "app-ui.css", "ui.js"}
PATCH_PATTERNS = [
    (re.compile(r"data-hana-"), "补丁注入标记"),
    (re.compile(r"inject-script"), "注入脚本"),
    (re.compile(r"smart-patch"), "宿主界面补丁"),
    (re.compile(r"probe-renderer"), "渲染器探测"),
    (re.compile(r"verify-inject"), "注入校验"),
    (re.compile(r"artifacts[\\/]renderer"), "宿主渲染层路径"),
    (re.compile(r"CardShell-|assets[\\/]main-"), "宿主渲染层资源名"),
    (re.compile(r"install-skill"), "静默安装技能"),
    (re.compile(r"vendor[\\/]hana-patch"), "宿主补丁目录"),
]
FORBIDDEN_PATTERNS = [
    (re.compile(r"server-info\.json"), "读取宿主 server-info.json"),
    (re.compile(r"NODE_OPTIONS"), "改写 NODE_OPTIONS"),
    (re.compile(r"--permission(?:\s|[\"']|$)"), "覆写 Node 权限参数"),
    (re.compile(r"--no-sandbox\b"), "关闭浏览器沙箱"),
    (re.compile(r"rejectUnauthorized\s*:\s*false"), "关闭 TLS 校验"),
    (re.compile(r"NODE_TLS_REJECT_UNAUTHORIZED"), "关闭 TLS 校验"),
    (re.compile(r"Access-Control-Allow-Origin\s*:\s*[\"']\*[\"']"), "CORS 通配"),
    (re.compile(r"shell\s*:\s*true"), "shell 拼接命令"),
    (re.compile(r"\beval\s*\("), "eval 执行动态代码"),
    (re.compile(r"\bnew\s+Function\b"), "new Function 执行动态代码"),
    (re.compile(r"node:vm|require\([\"']vm[\"']\)"), "node:vm 执行动态代码"),
]
SECRET_PATTERNS = [
    (re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----"), "私钥"),
    (re.compile(r"\b(?:ghp|github_pat)_[A-Za-z0-9_]{20,}"), "GitHub 令牌"),
    (re.compile(r"\bsk-[A-Za-z0-9]{20,}"), "API Key"),
    (re.compile(r"\bBearer\s+[A-Za-z0-9._-]{20,}"), "Bearer 令牌"),
]
STRICT_CODES = {"SKILLS_BUNDLED", "README_DISCLOSURE", "ALLOWED_HOST_WILDCARD"}


@dataclass
class Finding:
    level: str
    section: str
    code: str
    message: str
    path: str = ""
    line: int = 0

    def render(self) -> str:
        location = f" ({self.path}:{self.line})" if self.path and self.line else (f" ({self.path})" if self.path else "")
        return f"[{self.level}] {self.section} · {self.message}{location}"


class Checker:
    def __init__(
        self,
        app_dir: Path,
        dist_dir: Path | None = None,
        kind: str = "app",
        strict: bool = False,
        allow_skills: bool = False,
        allow_dir_mismatch: bool = False,
    ) -> None:
        self.app_dir = app_dir
        self.dist_dir = dist_dir
        self.kind = kind
        self.strict = strict
        self.allow_skills = allow_skills
        self.allow_dir_mismatch = allow_dir_mismatch
        self.findings: list[Finding] = []

    def add(self, level: str, section: str, code: str, message: str, path: Path | None = None, line: int = 0) -> None:
        if level == "WARN" and self.strict and code in STRICT_CODES:
            level = "FAIL"
        self.findings.append(
            Finding(level, section, code, message, str(path) if path else "", line)
        )

    def fail(self, *args, **kwargs) -> None:
        self.add("FAIL", *args, **kwargs)

    def warn(self, *args, **kwargs) -> None:
        self.add("WARN", *args, **kwargs)

    def info(self, *args, **kwargs) -> None:
        self.add("INFO", *args, **kwargs)

    def read_json(self, path: Path) -> dict:
        return json.loads(path.read_text(encoding="utf-8-sig"))

    def run(self) -> list[Finding]:
        self.check_manifest()
        self.check_code_patterns()
        self.check_hygiene()
        self.check_readme()
        self.check_release()
        return self.findings

    def check_manifest(self) -> None:
        path = self.app_dir / "manifest.json"
        if not path.is_file():
            self.fail("打包与登记", "MANIFEST_MISSING", "缺少 manifest.json", path)
            return
        try:
            manifest = self.read_json(path)
        except (OSError, ValueError) as exc:
            self.fail("打包与登记", "MANIFEST_JSON", f"manifest.json 读不了：{exc}", path)
            return
        if manifest.get("manifestVersion") != 2:
            self.fail("v2 边界", "MANIFEST_VERSION", "manifestVersion 必须恰好为 2", path)
        app_id = manifest.get("id")
        if not isinstance(app_id, str) or not ID_RE.match(app_id) or app_id.endswith((".", "-")) or ".." in app_id or "--" in app_id:
            self.fail("打包与登记", "APP_ID", "id 不符合安全字符规则", path)
        elif app_id != self.app_dir.name and not self.allow_dir_mismatch:
            self.fail(
                "打包与登记",
                "DIR_NAME_MISMATCH",
                f"目录名 {self.app_dir.name!r} 必须等于 App id {app_id!r}；官方打包器要求",
                path,
            )
        version = manifest.get("version")
        if not isinstance(version, str) or not SEMVER_RE.match(version):
            self.fail(
                "打包与登记",
                "VERSION_SEMVER",
                f"version {version!r} 不是三段式语义版本（如 0.0.2）",
                path,
            )
        icon = manifest.get("icon")
        if not isinstance(icon, str) or not icon:
            self.fail("打包与登记", "ICON_MISSING", "缺少 icon", path)
        else:
            icon_path = (self.app_dir / icon).resolve()
            if not icon_path.is_file():
                self.fail("打包与登记", "ICON_FILE", f"icon 文件不存在：{icon}", path)
            elif (self.app_dir / ".git").exists() and not self.git_tracked(icon):
                self.warn("打包与登记", "ICON_UNTRACKED", f"icon 未被 Git 跟踪：{icon}", path)
        capabilities = manifest.get("capabilities", [])
        if capabilities is not None and not (
            isinstance(capabilities, list) and all(isinstance(item, str) for item in capabilities)
        ):
            self.fail("权限与网络", "CAPABILITIES_TYPE", "capabilities 必须是字符串数组", path)
        if "permissions" in manifest:
            self.warn(
                "权限与网络",
                "PERMISSIONS_KEY",
                "v2 清单用 capabilities；permissions 只用于市场展示，不要混用",
                path,
            )
        self.check_network(manifest, path)
        self.check_contributes(manifest, path)

    def check_network(self, manifest: dict, path: Path) -> None:
        network = manifest.get("network")
        if network is None:
            return
        if not isinstance(network, dict):
            self.fail("权限与网络", "NETWORK_TYPE", "network 必须是对象", path)
            return
        hosts = network.get("allowedHosts", [])
        if hosts is not None and not (isinstance(hosts, list) and all(isinstance(item, str) for item in hosts)):
            self.fail("权限与网络", "ALLOWED_HOSTS_TYPE", "network.allowedHosts 必须是字符串数组", path)
            return
        for host in hosts or []:
            if host == "*" or host.startswith("*."):
                self.warn("权限与网络", "ALLOWED_HOST_WILDCARD", f"allowedHosts 用了宽泛通配：{host}", path)
            if host in {"0.0.0.0", "127.0.0.1", "localhost"}:
                self.warn("权限与网络", "ALLOWED_HOST_LOOPBACK", f"allowedHosts 不应列本机地址：{host}", path)
        network_entry = any(self.has_code(token) for token in ("sdk.network.fetch", "ctx.network"))
        if hosts and not network_entry:
            self.warn(
                "权限与网络",
                "UNUSED_NETWORK",
                "声明了 allowedHosts，但代码里没看到 sdk.network.fetch / ctx.network",
                path,
            )

    def check_contributes(self, manifest: dict, path: Path) -> None:
        contributes = manifest.get("contributes")
        if contributes is None:
            return
        if not isinstance(contributes, dict):
            self.fail("打包与登记", "CONTRIBUTES_TYPE", "contributes 必须是对象", path)
            return
        ui = contributes.get("ui")
        if isinstance(ui, dict):
            limits = {
                "messageActions": 2,
                "cardChrome": 4,
                "slots": 8,
                "slotContributions": 16,
                "contextMenus": 8,
                "companions": 2,
            }
            for key, limit in limits.items():
                value = ui.get(key)
                if isinstance(value, list) and len(value) > limit:
                    self.fail("打包与登记", f"UI_{key.upper()}", f"{key} 至多 {limit} 条", path)
        cards = contributes.get("cards")
        min_version = manifest.get("minAppVersion")
        if isinstance(cards, list):
            for card in cards:
                if not isinstance(card, dict):
                    continue
                face = card.get("face")
                if not isinstance(face, dict) or not isinstance(face.get("image"), str):
                    self.fail("打包与登记", "CARD_FACE", f"卡片 {card.get('id')!r} 缺少 face.image", path)
                else:
                    image = (self.app_dir / "ui" / face["image"]).resolve()
                    if not image.is_file():
                        self.fail("打包与登记", "CARD_FACE_FILE", f"卡片 {card.get('id')!r} 的 face.image 不存在：ui/{face['image']}", path)
                sources = [key for key in ("route", "embedUrl", "service") if card.get(key)]
                if len(sources) > 1:
                    self.fail("打包与登记", "CARD_SOURCE", f"卡片 {card.get('id')!r} 的 route/embedUrl/service 只能三选一", path)
                if card.get("pageIcon"):
                    self.require_min_version(min_version, "0.1020.0", "pageIcon", path)
                    page_icon = (self.app_dir / "ui" / str(card["pageIcon"])).resolve()
                    if not page_icon.is_file():
                        self.fail("打包与登记", "PAGE_ICON_FILE", f"pageIcon 不存在：ui/{card['pageIcon']}", path)
                if card.get("cardForm") in {"structural", "edge-to-edge"} or card.get("titleMode"):
                    self.require_min_version(min_version, "0.1017.0", "cardForm/titleMode", path)
                if card.get("service"):
                    self.require_min_version(min_version, "0.1023.0", "service", path)
        providers = contributes.get("providers")
        if isinstance(providers, list):
            for provider in providers:
                if not isinstance(provider, dict):
                    continue
                for key in ("id", "displayName", "authType", "capabilities"):
                    if not provider.get(key):
                        self.fail("打包与登记", "PROVIDER_FIELD", f"provider 缺少 {key}", path)
                icon = provider.get("icon")
                if icon:
                    if (
                        not isinstance(icon, str)
                        or icon.startswith(("/", "\\"))
                        or ".." in Path(icon).parts
                    ):
                        self.fail(
                            "打包与登记",
                            "PROVIDER_ICON_PATH",
                            "provider.icon 必须是 App ui/ 下的相对图片路径",
                            path,
                        )
                    else:
                        icon_path = (self.app_dir / "ui" / icon).resolve()
                        if not icon_path.is_file():
                            self.fail(
                                "打包与登记",
                                "PROVIDER_ICON_FILE",
                                f"provider.icon 文件不存在：ui/{icon}",
                                path,
                            )
        settings = contributes.get("settings")
        if isinstance(settings, dict) and not settings.get("schema") and not settings.get("ui"):
            self.warn("打包与登记", "SETTINGS_EMPTY", "settings 既没有 schema 也没有 ui", path)

    def require_min_version(self, current: str | None, minimum: str, feature: str, path: Path) -> None:
        if not current:
            self.fail("v2 边界", "MIN_VERSION_MISSING", f"使用 {feature} 时必须声明 minAppVersion >= {minimum}", path)
            return
        if not version_ge(current, minimum):
            self.fail("v2 边界", "MIN_VERSION_LOW", f"{feature} 需要 minAppVersion >= {minimum}，当前 {current}", path)

    def git_tracked(self, rel: str) -> bool:
        try:
            proc = subprocess.run(
                ["git", "-C", str(self.app_dir), "ls-files", "--error-unmatch", rel],
                capture_output=True,
                text=True,
                timeout=10,
            )
            return proc.returncode == 0
        except (OSError, subprocess.TimeoutExpired):
            return True

    def has_code(self, needle: str) -> bool:
        for path in self.iter_text_files():
            try:
                if needle in path.read_text(encoding="utf-8", errors="replace"):
                    return True
            except OSError:
                continue
        return False

    def iter_text_files(self):
        for path in self.app_dir.rglob("*"):
            if not path.is_file() or path.suffix.lower() not in CODE_EXTS | {".md", ".txt"}:
                continue
            if any(part in SKIP_DIRS for part in path.relative_to(self.app_dir).parts):
                continue
            yield path

    def check_code_patterns(self) -> None:
        for path in self.iter_text_files():
            if path.suffix.lower() not in CODE_EXTS:
                continue
            if path.name in SDK_FILES and ("sdk" in path.parts or "assets" in path.parts):
                continue
            try:
                lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
            except OSError:
                continue
            for line_no, line in enumerate(lines, 1):
                for pattern, label in PATCH_PATTERNS:
                    if pattern.search(line):
                        self.fail("v2 边界", "PATCH_MARKER", f"发现{label}；市场包不得包含补丁", path, line_no)
                for pattern, label in FORBIDDEN_PATTERNS:
                    if pattern.search(line):
                        self.fail("工程安全", "FORBIDDEN_PATTERN", f"发现{label}", path, line_no)
                for pattern, label in SECRET_PATTERNS:
                    if pattern.search(line):
                        self.warn("工程安全", "SECRET_PATTERN", f"疑似硬编码{label}；确认不是真实凭据", path, line_no)

    def check_hygiene(self) -> None:
        for name in (".git", "_dev"):
            if (self.app_dir / name).exists():
                self.warn(
                    "打包与登记",
                    "PACKAGE_HYGIENE",
                    f"源码目录含 {name}/；打包前复制运行文件到干净目录",
                    self.app_dir / name,
                )
        for name in ("__pycache__", "test", "tests", "dist", "release"):
            if (self.app_dir / name).exists():
                self.warn("打包与登记", "PACKAGE_HYGIENE", f"包内不建议包含 {name}/", self.app_dir / name)
        if (self.app_dir / "node_modules").exists():
            self.warn("打包与登记", "NODE_MODULES", "包含 node_modules；确认只保留运行时需要的 service 依赖")
        sdk_dir = self.app_dir / "sdk"
        if sdk_dir.is_dir() and not (sdk_dir / "app-contract").is_dir():
            self.warn(
                "打包与登记",
                "SDK_COPY",
                "包含 sdk/ 但不是脚手架自带的 app-contract；确认真实需要，冗余 SDK 拷贝应删除",
            )
        for path in self.app_dir.rglob("*"):
            try:
                relative_parts = path.relative_to(self.app_dir).parts
            except ValueError:
                relative_parts = ()
            if any(part in SKIP_DIRS for part in relative_parts):
                continue
            if path.is_symlink():
                try:
                    target = path.resolve()
                    target.relative_to(self.app_dir.resolve())
                except (OSError, ValueError):
                    self.fail("打包与登记", "SYMLINK_ESCAPE", "发现指向包外的符号链接", path)
            if path.is_file() and path.suffix == ".map":
                self.warn("打包与登记", "SOURCE_MAP", "包内包含 source map", path)
            if path.is_file() and path.name.endswith(".entry.json") and path.parent == self.app_dir:
                self.warn("打包与登记", "ENTRY_IN_APP", ".entry.json 不应放在 App 源码目录", path)
        skills = self.app_dir / "skills"
        if skills.is_dir():
            if self.allow_skills:
                self.info("打包与登记", "SKILLS_BUNDLED", "包含 skills/；已按 --allow-skills 放行", skills)
            else:
                self.warn(
                    "打包与登记",
                    "SKILLS_BUNDLED",
                    "包含 skills/；确认已做 Windows 覆盖更新测试，或加 --allow-skills",
                    skills,
                )

    def check_readme(self) -> None:
        candidates = sorted(self.app_dir.glob("README*.md"))
        if not candidates:
            self.warn("README 与许可", "README_MISSING", "缺少 README", self.app_dir)
            return
        text = "\n".join(path.read_text(encoding="utf-8", errors="replace") for path in candidates).lower()
        checks = {
            "权限说明": ("权限", "capability", "capabilities"),
            "外部服务": ("外部服务", "external", "network", "网络"),
            "许可": ("许可", "license", "licence"),
            "隐私": ("隐私", "privacy", "数据"),
        }
        missing = [label for label, words in checks.items() if not any(word.lower() in text for word in words)]
        if missing:
            self.warn("README 与许可", "README_DISCLOSURE", "README 缺少：" + "、".join(missing), candidates[0])

    def check_release(self) -> None:
        if not self.dist_dir:
            return
        manifest_path = self.app_dir / "manifest.json"
        if not manifest_path.is_file():
            return
        manifest = self.read_json(manifest_path)
        app_id = manifest.get("id")
        version = manifest.get("version")
        if not app_id or not version:
            return
        base = f"{self.kind}-{app_id}-{version}"
        zip_path = self.dist_dir / f"{base}.zip"
        entry_path = self.dist_dir / f"{base}.entry.json"
        if not zip_path.is_file():
            self.fail("打包与登记", "DIST_ZIP_MISSING", f"缺少 {zip_path.name}", zip_path)
        if not entry_path.is_file():
            self.fail("打包与登记", "DIST_ENTRY_MISSING", f"缺少 {entry_path.name}", entry_path)
        if not zip_path.is_file() or not entry_path.is_file():
            return
        try:
            entry = self.read_json(entry_path)
        except (OSError, ValueError) as exc:
            self.fail("打包与登记", "DIST_ENTRY_JSON", f"entry 读不了：{exc}", entry_path)
            return
        for key, expected in (("kind", self.kind), ("id", app_id), ("version", version)):
            if entry.get(key) != expected:
                self.fail("打包与登记", "DIST_ENTRY_MISMATCH", f"entry.{key}={entry.get(key)!r}，期望 {expected!r}", entry_path)
        digest = sha256_file(zip_path)
        size = zip_path.stat().st_size
        archive = entry.get("archive") or {}
        if archive.get("sha256") != digest:
            self.fail("打包与登记", "DIST_ENTRY_SHA", "entry.archive.sha256 与 zip 不一致", entry_path)
        if int(archive.get("size") or -1) != size:
            self.fail("打包与登记", "DIST_ENTRY_SIZE", "entry.archive.size 与 zip 不一致", entry_path)
        self.check_zip(zip_path)

    def check_zip(self, zip_path: Path) -> None:
        try:
            with zipfile.ZipFile(zip_path) as archive:
                for info in archive.infolist():
                    name = info.filename.replace("\\", "/")
                    parts = name.split("/")
                    if name.startswith("/") or ".." in parts or re.match(r"^[A-Za-z]:", name):
                        self.fail("打包与登记", "ZIP_PATH", f"zip 内含不安全路径：{name}", zip_path)
                    mode = (info.external_attr >> 16) & 0o170000
                    if mode == 0o120000:
                        self.fail("打包与登记", "ZIP_SYMLINK", f"zip 内含符号链接：{name}", zip_path)
                    if name.startswith(".git/") or "/.git/" in name:
                        self.fail("打包与登记", "ZIP_GIT", f"zip 内含 .git：{name}", zip_path)
                    if name.endswith(".map") or name.startswith("__pycache__/"):
                        self.warn("打包与登记", "ZIP_JUNK", f"zip 内含开发文件：{name}", zip_path)
        except (OSError, zipfile.BadZipFile) as exc:
            self.fail("打包与登记", "ZIP_BROKEN", f"zip 读不了：{exc}", zip_path)


def version_ge(current: str, minimum: str) -> bool:
    left = SEMVER_RE.match(str(current))
    right = SEMVER_RE.match(str(minimum))
    if not left or not right:
        return False
    return tuple(int(item) for item in left.groups()) >= tuple(int(item) for item in right.groups())


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def report(findings: list[Finding], as_json: bool, app_dir: Path) -> int:
    code = 1 if any(item.level == "FAIL" for item in findings) else 0
    conclusion = f"结论：{'未通过' if code else '通过'}（退出码 {code}）"
    if as_json:
        print(json.dumps([finding.__dict__ for finding in findings], ensure_ascii=False, indent=2))
        print(conclusion, file=sys.stderr)
    else:
        fails = [item for item in findings if item.level == "FAIL"]
        warns = [item for item in findings if item.level == "WARN"]
        infos = [item for item in findings if item.level == "INFO"]
        print("### 市场投稿自检结果")
        print(f"- 应用：{app_dir}")
        print(f"- 通过：{len(infos)} 条提示；阻断：{len(fails)}；警告：{len(warns)}")
        if fails:
            print("- 提交前需修复：")
            for item in fails:
                print(f"  - {item.render()}")
        if warns:
            print("- 需在 README / PR 写明或人工确认：")
            for item in warns:
                print(f"  - {item.render()}")
        if not fails and not warns:
            print("- 未发现阻断项或警告。")
        print(conclusion)
    return code


def main() -> int:
    parser = argparse.ArgumentParser(description="市场投稿就绪检查（静态只读）")
    parser.add_argument("--app", required=True, help="App 源码目录")
    parser.add_argument("--dist", help="包含 entry 与 zip 的发布目录")
    parser.add_argument("--kind", default="app", help="扩展类型，默认 app")
    parser.add_argument("--strict", action="store_true", help="把部分警告升级为阻断")
    parser.add_argument("--allow-skills", action="store_true", help="允许包内 skills/（仍需 Windows 更新测试）")
    parser.add_argument("--allow-dir-mismatch", action="store_true", help="允许目录名不等于 App id")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()
    app_dir = Path(args.app).expanduser().resolve()
    if not app_dir.is_dir():
        print(f"App 目录不存在：{app_dir}", file=sys.stderr)
        return 2
    dist_dir = Path(args.dist).expanduser().resolve() if args.dist else None
    if dist_dir and not dist_dir.is_dir():
        print(f"dist 目录不存在：{dist_dir}", file=sys.stderr)
        return 2
    checker = Checker(
        app_dir,
        dist_dir=dist_dir,
        kind=args.kind,
        strict=args.strict,
        allow_skills=args.allow_skills,
        allow_dir_mismatch=args.allow_dir_mismatch,
    )
    findings = checker.run()
    return report(findings, args.json, app_dir)


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:
        print(f"跑不动：{exc}", file=sys.stderr)
        raise SystemExit(2)
