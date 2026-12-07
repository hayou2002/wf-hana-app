#!/usr/bin/env python3
"""只读拉取并筛选审核反馈邮件。

凭据从 ~/.config/wf-hana-app/mail.json / 环境变量读取；
不写入仓库，不在输出里打印授权码。默认只读，不标记已读、不删除邮件。
"""

from __future__ import annotations

import argparse
import email
import imaplib
import json
import os
import re
import ssl
import sys
from datetime import datetime, timedelta
from email.header import decode_header, make_header
from email.utils import parsedate_to_datetime
from html.parser import HTMLParser
from pathlib import Path

USER_CONFIG = Path.home() / ".config" / "wf-hana-app" / "mail.json"
DEFAULT_KEYWORDS = [
    "hana",
    "hana-marketplace",
    "marketplace",
    "liliMozi",
    "PR #",
    "审核结果",
    "审核通过",
    "审核未通过",
    "需要修改",
    "上架",
    "扩展",
    "插件",
    "反馈",
    "驳回",
]
DEFAULT_EXCLUDES = [
    "提现",
    "打款",
    "confirmation code",
    "验证码",
    "NewAPI Ops",
    "unsubscribe",
    "newsletter",
]
DEFAULT_SENDERS = [
    "notifications@github.com",
    "noreply@github.com",
    "ming-hanaagent",
]
DEFAULT_SUBJECT_CONTAINS = "[liliMozi/hana-marketplace]"
SAFE_ATTACHMENTS = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".pdf", ".txt", ".md", ".html"}
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")


class TextExtractor(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.parts: list[str] = []

    def handle_data(self, data: str) -> None:
        self.parts.append(data)

    def text(self) -> str:
        return " ".join(" ".join(self.parts).split())


def mask_email(value: str) -> str:
    match = EMAIL_RE.search(value or "")
    if not match:
        return value or ""
    local, domain = match.group(0).split("@", 1)
    return f"{local[:2]}***@{domain}"


def load_config(path: Path | None = None) -> dict:
    candidates = []
    if path:
        candidates.append(path)
    else:
        candidates.append(USER_CONFIG)
    for candidate in candidates:
        if candidate.is_file():
            data = json.loads(candidate.read_text(encoding="utf-8-sig"))
            if data.get("email") and data.get("auth_code"):
                data.setdefault("imap_host", "imap.qq.com")
                data.setdefault("imap_port", 993)
                data.setdefault("mailbox", "INBOX")
                data.setdefault("to_emails", [data["email"]])
                return data
    email = os.environ.get("QQ_EMAIL", "").strip()
    auth_code = os.environ.get("QQ_AUTH_CODE", "").strip()
    if email and auth_code:
        return {
            "email": email,
            "auth_code": auth_code,
            "imap_host": os.environ.get("QQ_IMAP_HOST", "imap.qq.com"),
            "imap_port": int(os.environ.get("QQ_IMAP_PORT", "993")),
            "mailbox": os.environ.get("QQ_IMAP_MAILBOX", "INBOX"),
            "to_emails": [email],
        }
    raise SystemExit(
        "没有邮箱配置。先运行 `py -3 scripts/setup_mail.py --email <QQ邮箱>`，"
        "或直接把你收到的审核邮件贴进来。"
    )


def decode_header_value(value: str | None) -> str:
    if not value:
        return ""
    try:
        return str(make_header(decode_header(value)))
    except (LookupError, UnicodeDecodeError):
        return str(value)


def html_to_text(html: str) -> str:
    parser = TextExtractor()
    parser.feed(html)
    return parser.text()


def part_text(part: email.message.Message) -> str:
    payload = part.get_payload(decode=True) or b""
    charset = part.get_content_charset() or "utf-8"
    try:
        return payload.decode(charset, errors="replace")
    except LookupError:
        return payload.decode("utf-8", errors="replace")


def message_text(msg: email.message.Message) -> str:
    plain: list[str] = []
    html: list[str] = []
    for part in msg.walk():
        if part.is_multipart():
            continue
        disposition = str(part.get("Content-Disposition") or "").lower()
        if "attachment" in disposition:
            continue
        ctype = part.get_content_type()
        if ctype == "text/plain":
            plain.append(part_text(part))
        elif ctype == "text/html":
            html.append(part_text(part))
    text = "\n".join(plain).strip()
    if not text and html:
        text = html_to_text("\n".join(html))
    return text.strip()


def attachments(msg: email.message.Message) -> list[dict]:
    result = []
    for part in msg.walk():
        name = part.get_filename()
        if not name:
            continue
        result.append(
            {
                "name": decode_header_value(name),
                "content_type": part.get_content_type(),
            }
        )
    return result


def matches(text: str, keywords: list[str]) -> list[str]:
    low = text.lower()
    return [keyword for keyword in keywords if keyword.lower() in low]


def connect(cfg: dict):
    context = ssl.create_default_context()
    client = imaplib.IMAP4_SSL(
        cfg["imap_host"],
        int(cfg.get("imap_port", 993)),
        ssl_context=context,
        timeout=30,
    )
    client.login(cfg["email"], cfg["auth_code"])
    return client


def test_login(cfg: dict) -> None:
    client = connect(cfg)
    try:
        status, data = client.select(cfg.get("mailbox", "INBOX"), readonly=True)
        if status != "OK":
            raise SystemExit("登录成功，但打不开收件箱。")
        count = data[0].decode("ascii", errors="replace") if data and data[0] else "?"
        print(f"邮箱可用：{mask_email(cfg['email'])}；收件箱邮件数：{count}")
    finally:
        try:
            client.logout()
        except Exception:
            pass


def fetch_messages(
    cfg: dict,
    since_days: int,
    limit: int,
    keywords: list[str],
    excludes: list[str],
    senders: list[str],
    subject_contains: str,
    to_me: bool,
) -> list[dict]:
    client = connect(cfg)
    results: list[dict] = []
    try:
        status, _ = client.select(cfg.get("mailbox", "INBOX"), readonly=True)
        if status != "OK":
            raise SystemExit("打不开收件箱。")
        since = (datetime.now() - timedelta(days=since_days)).strftime("%d-%b-%Y")
        status, data = client.search(None, f'(SINCE "{since}")')
        if status != "OK":
            raise SystemExit("邮件搜索失败。")
        ids = data[0].split() if data and data[0] else []
        for num in reversed(ids):
            if len(results) >= limit:
                break
            status, parts = client.fetch(num, "(BODY.PEEK[])")
            if status != "OK":
                continue
            raw = b""
            for item in parts or []:
                if isinstance(item, tuple) and len(item) >= 2 and isinstance(item[1], (bytes, bytearray)):
                    raw = bytes(item[1])
                    break
                if isinstance(item, (bytes, bytearray)):
                    raw = bytes(item)
            if not raw:
                continue
            msg = email.message_from_bytes(raw)
            subject = decode_header_value(msg.get("Subject"))
            sender = decode_header_value(msg.get("From"))
            to = decode_header_value(msg.get("To"))
            cc = decode_header_value(msg.get("Cc"))
            if subject_contains and subject_contains.lower() not in subject.lower():
                continue
            if senders and not matches(" ".join([sender, to, cc]), senders):
                continue
            recipients = " ".join([to, cc]).lower()
            wanted = [item.lower() for item in (cfg.get("to_emails") or [cfg["email"]])]
            if to_me and not any(item in recipients for item in wanted):
                continue
            text = message_text(msg)
            haystack = " ".join([subject, sender, to, cc, text])
            if excludes and matches(haystack, excludes):
                continue
            matched = matches(haystack, keywords) if keywords else []
            if keywords and not matched:
                continue
            date = msg.get("Date", "")
            try:
                date = parsedate_to_datetime(date).isoformat(timespec="seconds")
            except (TypeError, ValueError):
                pass
            results.append(
                {
                    "uid": num.decode("ascii", errors="replace") if isinstance(num, bytes) else str(num),
                    "date": date,
                    "sender": sender,
                    "to": to,
                    "cc": cc,
                    "subject": subject,
                    "matched": matched,
                    "text": text,
                    "snippet": " ".join(text.split())[:300],
                    "attachments": attachments(msg),
                }
            )
    finally:
        try:
            client.logout()
        except Exception:
            pass
    return results


def safe_name(name: str, fallback: str) -> str:
    base = Path(name).name
    stem = re.sub(r"[^A-Za-z0-9._-]+", "-", base).strip("-") or fallback
    return stem[:120]


def save_results(
    results: list[dict],
    out_dir: Path,
    cfg: dict,
    keywords: list[str],
    excludes: list[str],
) -> list[dict]:
    out_dir.mkdir(parents=True, exist_ok=True)
    index = []
    for position, item in enumerate(results, 1):
        slug = safe_name(item["subject"], f"mail-{position}")
        path = out_dir / f"{position:02d}-{slug}.md"
        body = (
            f"# {item['subject']}\n\n"
            f"- 日期：{item['date']}\n"
            f"- 发件人：{item['sender']}\n"
            f"- 匹配：{', '.join(item['matched']) or '无'}\n"
            f"- 附件：{', '.join(a['name'] for a in item['attachments']) or '无'}\n\n"
            f"---\n\n{item['text']}\n"
        )
        path.write_text(body, encoding="utf-8")
        index.append(
            {
                "uid": item["uid"],
                "date": item["date"],
                "sender": item["sender"],
                "subject": item["subject"],
                "matched": item["matched"],
                "snippet": item["snippet"],
                "attachments": item["attachments"],
                "file": str(path),
            }
        )
    payload = {
        "email": mask_email(cfg["email"]),
        "fetched_at": datetime.now().isoformat(timespec="seconds"),
        "keywords": keywords,
        "excludes": excludes,
        "messages": index,
    }
    (out_dir / "index.json").write_text(
        json.dumps(payload, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return index


def main() -> int:
    parser = argparse.ArgumentParser(description="只读拉取并筛选审核反馈邮件")
    parser.add_argument("--config", help="配置文件路径；默认用户配置")
    parser.add_argument("--test", action="store_true", help="只测试登录与收件箱")
    parser.add_argument("--dry-run", action="store_true", help="只列出匹配邮件，不写文件")
    parser.add_argument("--since-days", type=int, default=30)
    parser.add_argument("--limit", type=int, default=20)
    parser.add_argument("--mailbox", help="默认使用配置里的 INBOX")
    parser.add_argument("--keyword", action="append", help="筛选关键词，可重复")
    parser.add_argument("--exclude", action="append", help="排除关键词，可重复")
    parser.add_argument("--sender", action="append", help="发件人关键词，可重复")
    parser.add_argument("--subject-contains", help="主题必须包含的字符串")
    parser.add_argument("--to-me", action="store_true", help="收件人或抄送必须包含配置邮箱")
    parser.add_argument("--no-filter", action="store_true", help="不按关键词筛选")
    parser.add_argument("--no-exclude", action="store_true", help="不按排除词过滤")
    parser.add_argument("--no-sender-filter", action="store_true", help="不按发件人过滤")
    parser.add_argument("--out", help="输出目录；默认 work/mail/<时间>")
    parser.add_argument("--json", action="store_true", help="输出索引 JSON；不含正文")
    args = parser.parse_args()

    cfg = load_config(Path(args.config) if args.config else None)
    if args.mailbox:
        cfg["mailbox"] = args.mailbox
    if args.test:
        test_login(cfg)
        return 0

    keywords = [] if args.no_filter else (args.keyword or DEFAULT_KEYWORDS)
    excludes = [] if args.no_exclude else (args.exclude or DEFAULT_EXCLUDES)
    senders = [] if args.no_sender_filter else (args.sender or DEFAULT_SENDERS)
    subject_contains = args.subject_contains if args.subject_contains is not None else DEFAULT_SUBJECT_CONTAINS
    results = fetch_messages(
        cfg,
        args.since_days,
        args.limit,
        keywords,
        excludes,
        senders,
        subject_contains,
        args.to_me,
    )
    if args.dry_run:
        for item in results:
            print(
                f"{item['date']} | {item['sender']} | {item['subject']} | "
                f"{', '.join(item['matched']) or '无'}"
            )
        print(f"共 {len(results)} 封；未写文件。")
        return 0

    out_dir = Path(args.out) if args.out else Path("work") / "mail" / datetime.now().strftime("%Y%m%d-%H%M%S")
    index = save_results(results, out_dir, cfg, keywords, excludes)
    if args.json:
        print(json.dumps(index, ensure_ascii=False, indent=2))
    else:
        print(f"已保存 {len(index)} 封到 {out_dir}")
        for item in index:
            print(f"- {item['date']} | {item['subject']} | {item['file']}")
    return 0


if __name__ == "__main__":
    code = 0
    try:
        code = main()
    except imaplib.IMAP4.error as exc:
        print(f"邮箱登录或读取失败：{exc}", file=sys.stderr)
        code = 1
    except SystemExit as exc:
        code = int(exc.code or 0)
        print(f"结论：{'成功' if code == 0 else '失败'}（退出码 {code}）", file=sys.stderr)
        raise
    print(f"结论：{'成功' if code == 0 else '失败'}（退出码 {code}）")
    raise SystemExit(code)
