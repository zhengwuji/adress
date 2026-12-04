# -*- coding: utf-8 -*-
"""
单向同步脚本：将根目录静态资产与按需分包数据同步到「Workers 和 Pages/」目录，
并校验 SHA-256 哈希确保零遗漏、零漂移。
用法：python tools/sync_pages.py
"""
import hashlib
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAGES = ROOT / "Workers 和 Pages"

SYNC_FILES = [
    "index.html",
    "README.md",
    "css/style.css",
    "js/app.js",
    "js/names.js",
    "js/cc_core.js",
    "js/id_core.js",
    "js/countries_data.js",
    "js/data/core_us.js",
]

SYNC_DIRS = [
    "js/data/cc",
]


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def copy_file(rel: str) -> tuple[str, bool]:
    src = ROOT / rel
    dst = PAGES / rel
    if not src.exists():
        raise FileNotFoundError(f"Missing source file: {src}")
    dst.parent.mkdir(parents=True, exist_ok=True)
    changed = (not dst.exists()) or (sha256(src) != sha256(dst))
    if changed:
        shutil.copy2(src, dst)
    assert sha256(src) == sha256(dst), f"Hash mismatch after copy: {rel}"
    return rel, changed


def main():
    copied = 0
    total = 0
    for rel in SYNC_FILES:
        _, ch = copy_file(rel)
        total += 1
        if ch:
            copied += 1

    for rel_dir in SYNC_DIRS:
        src_dir = ROOT / rel_dir
        if not src_dir.exists():
            raise FileNotFoundError(f"Missing directory: {src_dir}")
        for src in sorted(src_dir.glob("*")):
            if src.is_file():
                rel = src.relative_to(ROOT).as_posix()
                _, ch = copy_file(rel)
                total += 1
                if ch:
                    copied += 1

    print(f"Sync complete: {total} files verified ({copied} updated, {total - copied} unchanged).")


if __name__ == "__main__":
    main()
