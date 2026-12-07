#!/usr/bin/env python3
"""setup_mail / fetch_review_mail 的最小单元测试（不联网）。"""

from __future__ import annotations

import email
import importlib.util
import json
import tempfile
import unittest
from pathlib import Path


def load(name: str, filename: str):
    path = Path(__file__).with_name(filename)
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    spec.loader.exec_module(module)
    return module


setup = load("wf_setup_mail", "setup_mail.py")
fetch = load("wf_fetch_review_mail", "fetch_review_mail.py")


class MailToolTests(unittest.TestCase):
    def test_mask_email(self) -> None:
        self.assertEqual(setup.mask_email("user@qq.com"), "us***@qq.com")
        self.assertEqual(fetch.mask_email("a@b.com"), "a***@b.com")

    def test_extract_from_wps_json(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "doc.json"
            content = "账号：user@qq.com\n授权码：abcdefghijklmnop\n"
            path.write_text(
                json.dumps({"content": content}, ensure_ascii=False),
                encoding="utf-8",
            )
            email_value, code = setup.extract_from_wps_json(path)
            self.assertEqual(email_value, "user@qq.com")
            self.assertEqual(code, "abcdefghijklmnop")

    def test_write_config(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "mail.local.json"
            setup.write_config(path, "user@qq.com", "code", to_emails=["alias@example.com"])
            data = json.loads(path.read_text(encoding="utf-8"))
            self.assertEqual(data["email"], "user@qq.com")
            self.assertEqual(data["to_emails"], ["alias@example.com"])
            self.assertEqual(data["auth_code"], "code")

    def test_message_text_plain_and_html(self) -> None:
        plain = email.message_from_string(
            "From: a@b.com\nSubject: hi\nContent-Type: text/plain; charset=utf-8\n\nhello"
        )
        self.assertEqual(fetch.message_text(plain), "hello")
        html = email.message_from_string(
            "From: a@b.com\nSubject: hi\nContent-Type: text/html; charset=utf-8\n\n"
            "<p>hello <b>world</b></p>"
        )
        self.assertIn("hello world", fetch.message_text(html))

    def test_matches(self) -> None:
        self.assertEqual(fetch.matches("Hana Marketplace", ["hana", "market"]), ["hana", "market"])
        self.assertEqual(fetch.matches("提现打款成功", ["审核"]), [])

    def test_save_results_redacts_email(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / "mail"
            cfg = {"email": "user@qq.com", "auth_code": "secret"}
            results = [
                {
                    "uid": "1",
                    "date": "2026-12-07",
                    "sender": "notifications@github.com",
                    "subject": "[liliMozi/hana-marketplace] review",
                    "matched": ["hana"],
                    "text": "please fix",
                    "snippet": "please fix",
                    "attachments": [],
                }
            ]
            index = fetch.save_results(results, out, cfg, ["hana"], ["提现"])
            self.assertEqual(index[0]["subject"], "[liliMozi/hana-marketplace] review")
            payload = (out / "index.json").read_text(encoding="utf-8")
            self.assertIn("us***@qq.com", payload)
            self.assertNotIn("secret", payload)


if __name__ == "__main__":
    program = unittest.main(exit=False)
    code = 0 if program.result.wasSuccessful() else 1
    print(f"结论：{'通过' if code == 0 else '未通过'}（退出码 {code}）")
    raise SystemExit(code)
