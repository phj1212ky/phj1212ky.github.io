#!/usr/bin/env python3
"""모아툴 사이트 주소·AdSense 설정을 한 번에 반영하는 스크립트.

사용 예:
    # 1) 도메인만 연결
    python3 scripts/configure.py --site-url https://moatool.kr

    # 2) 도메인 + AdSense 게시자 ID + 광고 단위 ID + 문의 이메일
    python3 scripts/configure.py --site-url https://moatool.kr \\
        --adsense ca-pub-1234567890123456 \\
        --slots top=1111111111,bottom=2222222222,mid=3333333333 \\
        --contact-email hello@moatool.kr

하는 일:
  - 모든 HTML·sitemap.xml·robots.txt의 사이트 주소(기본값 https://moatool.example 또는 이전에 설정한 주소)를 새 주소로 교체
  - assets/js/site-config.js 의 siteUrl / adsenseClient / adsenseSlots / adsEnabled 갱신
  - --adsense 를 주면 ads.txt 생성 (google.com, pub-..., DIRECT, f08c47fec0942fa0)
  - --contact-email 을 주면 HTML의 contact@moatool.example 교체

다시 실행해도 안전합니다(이전 주소를 읽어 새 주소로 치환).
"""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_SITE_URL = "https://moatool.example"
DEFAULT_EMAIL = "contact@moatool.example"

SKIP_DIRS = {"tests", "scripts", ".git", "node_modules"}


def read_text(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def write_text(path: Path, text: str) -> None:
    path.write_text(text, encoding="utf-8", newline="\n")


def normalize_url(url: str) -> str:
    url = url.strip()
    if not re.match(r"^https?://", url):
        raise SystemExit("--site-url 은 http:// 또는 https:// 로 시작해야 합니다.")
    return url.rstrip("/")


def normalize_adsense(value: str) -> str:
    value = value.strip()
    if value.startswith("ca-pub-"):
        return value
    if value.startswith("pub-"):
        return "ca-pub-" + value[4:]
    if re.fullmatch(r"\d{10,20}", value):
        return "ca-pub-" + value
    raise SystemExit("--adsense 형식이 올바르지 않습니다. 예: ca-pub-1234567890123456")


def iter_site_files() -> list[Path]:
    files: list[Path] = []
    for path in ROOT.rglob("*"):
        if not path.is_file():
            continue
        rel = path.relative_to(ROOT)
        if any(part in SKIP_DIRS for part in rel.parts):
            continue
        if path.suffix.lower() in {".html", ".xml", ".txt", ".js"}:
            files.append(path)
    return sorted(files)


def current_site_url(config_text: str) -> str:
    m = re.search(r'siteUrl\s*:\s*"([^"]+)"', config_text)
    return m.group(1).rstrip("/") if m else DEFAULT_SITE_URL


def main() -> None:
    parser = argparse.ArgumentParser(description="모아툴 사이트 주소·AdSense 설정 반영")
    parser.add_argument("--site-url", required=True, help="공개 사이트 주소 (예: https://moatool.kr)")
    parser.add_argument("--adsense", help="AdSense 게시자 ID (예: ca-pub-1234567890123456)")
    parser.add_argument("--slots", help="광고 단위 ID (예: top=1111111111,mid=2222222222,bottom=3333333333)")
    parser.add_argument("--contact-email", help="개인정보처리방침·소개·이용약관의 문의 이메일")
    parser.add_argument("--dry-run", action="store_true", help="파일을 쓰지 않고 바뀔 내용만 집계")
    args = parser.parse_args()

    site_url = normalize_url(args.site_url)
    config_path = ROOT / "assets" / "js" / "site-config.js"
    config_text = read_text(config_path)
    old_url = current_site_url(config_text)
    old_urls = {DEFAULT_SITE_URL, old_url}

    slots: dict[str, str] = {}
    if args.slots:
        for pair in args.slots.split(","):
            if "=" not in pair:
                raise SystemExit("--slots 형식: top=1111111111,mid=2222222222,bottom=3333333333")
            key, val = pair.split("=", 1)
            key = key.strip()
            val = val.strip()
            if key not in {"top", "mid", "bottom"}:
                raise SystemExit("슬롯 키는 top, mid, bottom 중 하나여야 합니다.")
            if not val.isdigit():
                raise SystemExit("광고 단위 ID는 숫자여야 합니다.")
            slots[key] = val

    adsense = normalize_adsense(args.adsense) if args.adsense else None
    contact_email = args.contact_email.strip() if args.contact_email else None

    changed_files = 0
    total_replacements = 0

    for path in iter_site_files():
        if path == config_path:
            continue
        text = read_text(path)
        new_text = text
        for old in old_urls:
            if old and old != site_url:
                new_text = new_text.replace(old, site_url)
        if contact_email and DEFAULT_EMAIL in new_text:
            new_text = new_text.replace(DEFAULT_EMAIL, contact_email)
        if new_text != text:
            changed_files += 1
            total_replacements += sum(1 for _ in re.finditer(re.escape(site_url), new_text)) if path.suffix in {".html", ".xml"} else 1
            if not args.dry_run:
                write_text(path, new_text)

    # site-config.js 갱신
    new_config = config_text
    new_config = re.sub(r'siteUrl:\s*"[^"]*"', f'siteUrl: "{site_url}"', new_config)
    if adsense:
        new_config = re.sub(r'adsenseClient:\s*"[^"]*"', f'adsenseClient: "{adsense}"', new_config)
        new_config = re.sub(r'adsEnabled:\s*(true|false)', 'adsEnabled: true', new_config)
    for key in ("top", "mid", "bottom"):
        if key in slots:
            new_config = re.sub(rf'{key}:\s*"[^"]*"', f'{key}: "{slots[key]}"', new_config)
    if new_config != config_text:
        changed_files += 1
        if not args.dry_run:
            write_text(config_path, new_config)

    # ads.txt
    ads_txt_written = False
    if adsense:
        pub = adsense.replace("ca-", "")
        ads_txt = (
            "# Google AdSense ads.txt\n"
            f"google.com, {pub}, DIRECT, f08c47fec0942fa0\n"
        )
        ads_txt_path = ROOT / "ads.txt"
        if not ads_txt_path.exists() or read_text(ads_txt_path) != ads_txt:
            if not args.dry_run:
                write_text(ads_txt_path, ads_txt)
            ads_txt_written = True
            changed_files += 1

    print(f"site_url      : {old_url} -> {site_url}")
    print(f"adsense       : {adsense or '(변경 없음)'}")
    print(f"slots         : {slots or '(변경 없음)'}")
    print(f"contact_email : {contact_email or '(변경 없음)'}")
    print(f"ads.txt       : {'생성/갱신' if ads_txt_written else '(변경 없음)'}")
    print(f"changed files : {changed_files}{' (dry-run)' if args.dry_run else ''}")

    if site_url == DEFAULT_SITE_URL and not args.dry_run:
        print("주의: 사이트 주소가 아직 예시 주소(https://moatool.example)입니다.")


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        sys.exit(130)
