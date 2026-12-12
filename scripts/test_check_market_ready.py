#!/usr/bin/env python3
"""check_market_ready.py 的最小单元测试。"""

from __future__ import annotations

import hashlib
import importlib.util
import json
import tempfile
import unittest
import zipfile
from pathlib import Path

MODULE_PATH = Path(__file__).with_name("check_market_ready.py")
SPEC = importlib.util.spec_from_file_location("check_market_ready", MODULE_PATH)
MODULE = importlib.util.module_from_spec(SPEC)
assert SPEC.loader is not None
SPEC.loader.exec_module(MODULE)


def make_app(root: Path, **overrides) -> Path:
    app = root / "demo-app"
    (app / "assets").mkdir(parents=True)
    (app / "ui").mkdir()
    (app / "ui" / "assets").mkdir()
    (app / "assets" / "icon.png").write_bytes(b"png")
    (app / "ui" / "assets" / "face.png").write_bytes(b"png")
    (app / "ui" / "index.html").write_text("<html></html>", encoding="utf-8")
    (app / "README.md").write_text("权限 外部服务 许可 隐私", encoding="utf-8")
    manifest = {
        "manifestVersion": 2,
        "id": "demo-app",
        "version": "0.0.1",
        "icon": "assets/icon.png",
        "capabilities": [],
        "contributes": {
            "cards": [
                {
                    "id": "main",
                    "face": {"image": "assets/face.png"},
                    "route": "/index.html",
                }
            ]
        },
    }
    manifest.update(overrides)
    (app / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False), encoding="utf-8"
    )
    return app


def codes(findings) -> set[str]:
    return {item.code for item in findings}


def levels(findings, level: str) -> list:
    return [item for item in findings if item.level == level]


class CheckerTests(unittest.TestCase):
    def test_valid_app_passes(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            app = make_app(Path(tmp))
            findings = MODULE.Checker(app).run()
            self.assertEqual(levels(findings, "FAIL"), [])

    def test_four_part_version_fails(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            app = make_app(Path(tmp), version="0.0.1.5")
            findings = MODULE.Checker(app).run()
            self.assertIn("VERSION_SEMVER", codes(findings))

    def test_patch_marker_fails(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            app = make_app(Path(tmp))
            (app / "index.js").write_text("const x = 'data-hana-demo'", encoding="utf-8")
            findings = MODULE.Checker(app).run()
            self.assertIn("PATCH_MARKER", codes(findings))

    def test_server_info_fails(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            app = make_app(Path(tmp))
            (app / "index.js").write_text("read('server-info.json')", encoding="utf-8")
            findings = MODULE.Checker(app).run()
            self.assertIn("FORBIDDEN_PATTERN", codes(findings))

    def test_skills_warn_and_strict_fails(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            app = make_app(Path(tmp))
            skill = app / "skills" / "demo"
            skill.mkdir(parents=True)
            (skill / "SKILL.md").write_text("---\nname: demo\n---\n", encoding="utf-8")
            normal = MODULE.Checker(app).run()
            self.assertIn("SKILLS_BUNDLED", codes(normal))
            strict = MODULE.Checker(app, strict=True).run()
            self.assertIn("SKILLS_BUNDLED", {item.code for item in levels(strict, "FAIL")})

    def test_wildcard_allowed_hosts_warns(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            app = make_app(
                Path(tmp),
                network={"allowedHosts": ["*.example.com"]},
            )
            findings = MODULE.Checker(app).run()
            self.assertIn("ALLOWED_HOST_WILDCARD", codes(findings))

    def test_dir_mismatch_can_be_allowed(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            app = make_app(Path(tmp), id="other-app")
            findings = MODULE.Checker(app).run()
            self.assertIn("DIR_NAME_MISMATCH", codes(findings))
            allowed = MODULE.Checker(app, allow_dir_mismatch=True).run()
            self.assertNotIn("DIR_NAME_MISMATCH", codes(allowed))

    def test_entry_hash_and_size(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            app = make_app(root)
            dist = root / "dist"
            dist.mkdir()
            zip_path = dist / "app-demo-app-0.0.1.zip"
            with zipfile.ZipFile(zip_path, "w") as archive:
                archive.writestr("index.js", "console.log('ok')")
            digest = hashlib.sha256(zip_path.read_bytes()).hexdigest()
            entry = {
                "kind": "app",
                "id": "demo-app",
                "version": "0.0.1",
                "archive": {"sha256": digest, "size": zip_path.stat().st_size},
            }
            entry_path = dist / "app-demo-app-0.0.1.entry.json"
            entry_path.write_text(json.dumps(entry), encoding="utf-8")
            findings = MODULE.Checker(app, dist_dir=dist).run()
            self.assertNotIn("DIST_ENTRY_SHA", codes(findings))
            entry["archive"]["sha256"] = "0" * 64
            entry_path.write_text(json.dumps(entry), encoding="utf-8")
            findings = MODULE.Checker(app, dist_dir=dist).run()
            self.assertIn("DIST_ENTRY_SHA", codes(findings))

    def test_zip_path_traversal(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            app = make_app(root)
            dist = root / "dist"
            dist.mkdir()
            zip_path = dist / "app-demo-app-0.0.1.zip"
            with zipfile.ZipFile(zip_path, "w") as archive:
                archive.writestr("../evil.txt", "bad")
            entry = {
                "kind": "app",
                "id": "demo-app",
                "version": "0.0.1",
                "archive": {
                    "sha256": hashlib.sha256(zip_path.read_bytes()).hexdigest(),
                    "size": zip_path.stat().st_size,
                },
            }
            (dist / "app-demo-app-0.0.1.entry.json").write_text(
                json.dumps(entry), encoding="utf-8"
            )
            findings = MODULE.Checker(app, dist_dir=dist).run()
            self.assertIn("ZIP_PATH", codes(findings))


    def test_sdk_network_fetch_counts_as_network(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            app = make_app(Path(tmp), network={"allowedHosts": ["api.example.com"]})
            (app / "index.js").write_text(
                "await sdk.network.fetch('https://api.example.com');\n",
                encoding="utf-8",
            )
            findings = MODULE.Checker(app).run()
            self.assertNotIn("UNUSED_NETWORK", codes(findings))

    def test_provider_icon_is_supported(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            app = make_app(Path(tmp))
            (app / "ui" / "providers").mkdir(parents=True)
            (app / "ui" / "providers" / "icon.png").write_bytes(b"png")
            manifest = json.loads((app / "manifest.json").read_text(encoding="utf-8"))
            manifest["contributes"]["providers"] = [
                {
                    "id": "demo",
                    "displayName": "Demo",
                    "authType": "none",
                    "capabilities": {"chat": {}},
                    "icon": "providers/icon.png",
                }
            ]
            (app / "manifest.json").write_text(json.dumps(manifest), encoding="utf-8")
            findings = MODULE.Checker(app).run()
            self.assertNotIn("PROVIDER_ICON_PENDING", codes(findings))
            self.assertNotIn("PROVIDER_ICON_FILE", codes(findings))

    def test_provider_icon_missing_fails(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            app = make_app(Path(tmp))
            manifest = json.loads((app / "manifest.json").read_text(encoding="utf-8"))
            manifest["contributes"]["providers"] = [
                {
                    "id": "demo",
                    "displayName": "Demo",
                    "authType": "none",
                    "capabilities": {"chat": {}},
                    "icon": "providers/missing.png",
                }
            ]
            (app / "manifest.json").write_text(json.dumps(manifest), encoding="utf-8")
            findings = MODULE.Checker(app).run()
            self.assertIn("PROVIDER_ICON_FILE", {item.code for item in levels(findings, "FAIL")})

    def test_scaffold_sdk_copy_is_not_warned(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            app = make_app(Path(tmp))
            sdk = app / "sdk" / "app-contract"
            sdk.mkdir(parents=True)
            (sdk / "server-client.js").write_text("export const x = 1;\n", encoding="utf-8")
            findings = MODULE.Checker(app).run()
            self.assertNotIn("SDK_COPY", codes(findings))

if __name__ == "__main__":
    program = unittest.main(exit=False)
    code = 0 if program.result.wasSuccessful() else 1
    print(f"结论：{'通过' if code == 0 else '未通过'}（退出码 {code}）")
    raise SystemExit(code)
