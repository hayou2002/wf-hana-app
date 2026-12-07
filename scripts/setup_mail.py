#!/usr/bin/env python3
"""写入本机邮箱配置；不在终端打印授权码。

默认写入 ~/.config/wf-hana-app/mail.json；不在技能仓库里。
也可以从 `kwiki-cli file-content` 的 JSON 输出里直接提取邮箱和授权码。
"""

from __future__ import annotations

import argparse
import getpass
import json
import os
import re
import sys
from pathlib import Path

DEFAULT_CONFIG = Path.home() / ".config" / "wf-hana-app" / "mail.json"
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
AUTH_RE = re.compile(r"授权码\s*[：:]\s*([A-Za-z0-9]{8,})")


def mask_email(value: str) -> str:
    match = EMAIL_RE.search(value or "")
    if not match:
        return value or ""
    local, domain = match.group(0).split("@", 1)
    return f"{local[:2]}***@{domain}"


def read_json_text(path: Path) -> str:
    raw = path.read_bytes()
    for encoding in ("utf-8-sig", "utf-16", "gb18030"):
        try:
            return raw.decode(encoding)
        except UnicodeDecodeError:
            continue
    raise SystemExit(f"读不懂 {path} 的编码；请另存为 UTF-8 或 UTF-16。")


def extract_from_wps_json(path: Path) -> tuple[str, str]:
    data = json.loads(read_json_text(path))
    content = data.get("content") or (data.get("data") or {}).get("content") or ""
    email = EMAIL_RE.search(content)
    auth = AUTH_RE.search(content)
    if not email or not auth:
        raise SystemExit("没有从 WPS JSON 里找到邮箱或授权码。")
    return email.group(0), auth.group(1)


def write_config(
    path: Path,
    email: str,
    auth_code: str,
    imap_host: str = "imap.qq.com",
    imap_port: int = 993,
    to_emails: list[str] | None = None,
) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "email": email.strip(),
        "auth_code": auth_code.strip(),
        "imap_host": imap_host,
        "imap_port": int(imap_port),
        "mailbox": "INBOX",
        "to_emails": [item.strip() for item in (to_emails or [email]) if item.strip()],
    }
    path.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    try:
        os.chmod(path, 0o600)
    except OSError:
        pass


def main() -> int:
    parser = argparse.ArgumentParser(description="写入 QQ 邮箱 IMAP 配置")
    parser.add_argument("--email", help="完整 QQ 邮箱地址")
    parser.add_argument("--auth-code", help="不推荐：会进入命令历史；优先交互输入")
    parser.add_argument("--from-stdin", action="store_true", help="从标准输入读授权码")
    parser.add_argument(
        "--from-wps-json",
        metavar="PATH",
        help="从 kwiki-cli file-content 的 JSON 输出里提取邮箱与授权码",
    )
    parser.add_argument("--config", default=str(DEFAULT_CONFIG))
    parser.add_argument("--imap-host", default="imap.qq.com")
    parser.add_argument("--imap-port", type=int, default=993)
    parser.add_argument(
        "--to-email",
        action="append",
        help="收件/抄送里可能出现的邮箱别名，可重复；默认使用 --email",
    )
    args = parser.parse_args()

    email = args.email
    auth_code = args.auth_code
    if args.from_wps_json:
        email, auth_code = extract_from_wps_json(Path(args.from_wps_json))
    if args.from_stdin and not auth_code:
        auth_code = sys.stdin.read().strip()
    if not email:
        raise SystemExit("缺少 --email 或 --from-wps-json。")
    if not auth_code:
        auth_code = getpass.getpass("QQ 邮箱授权码（输入不回显）：").strip()
    if not auth_code:
        raise SystemExit("授权码为空。")

    path = Path(args.config).expanduser()
    write_config(path, email, auth_code, args.imap_host, args.imap_port, args.to_email)
    print(f"已写入 {path}（{mask_email(email)}）；该文件已加入 .gitignore，不要提交。")
    return 0


if __name__ == "__main__":
    try:
        code = main()
    except SystemExit as exc:
        code = int(exc.code or 0)
        print(f"结论：{'成功' if code == 0 else '失败'}（退出码 {code}）", file=sys.stderr)
        raise
    print(f"结论：{'成功' if code == 0 else '失败'}（退出码 {code}）")
    raise SystemExit(code)
