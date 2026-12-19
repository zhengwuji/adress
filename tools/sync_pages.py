# -*- coding: utf-8 -*-
"""
单向同步脚本：
  1. 打包 Chrome/Edge MV3 扩展包 extension/adress-autofill-mv3.zip
  2. 基于文件内容 8 位 SHA-256 短哈希自动更新 index.html 静态资源 ?v=<hash> 及 sw.js CACHE_VER（自动破 Cloudflare 缓存）
  3. 将根目录静态资产、PWA 资源、图标、扩展包与按需分包数据同步到「Workers 和 Pages/」目录并校验 SHA-256。
用法：python tools/sync_pages.py
"""
import hashlib
import re
import shutil
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAGES = ROOT / "Workers 和 Pages"

VERSIONED_ASSETS = [
    "css/style.css",
    "js/data/core_us.js",
    "js/names.js",
    "js/cc_core.js",
    "js/id_core.js",
    "js/gen_core.js",
    "js/qr_core.js",
    "js/app.js",
]

EXT_FILES = [
    "extension/manifest.json",
    "extension/shared.js",
    "extension/background.js",
    "extension/popup.html",
    "extension/popup.js",
    "extension/README.md",
    "extension/icons/icon-16.png",
    "extension/icons/icon-48.png",
    "extension/icons/icon-128.png",
]

SYNC_FILES = [
    "index.html",
    "README.md",
    "manifest.webmanifest",
    "sw.js",
    "css/style.css",
    "js/app.js",
    "js/names.js",
    "js/cc_core.js",
    "js/id_core.js",
    "js/gen_core.js",
    "js/qr_core.js",
    "js/countries_data.js",
    "js/data/core_us.js",
    "extension/adress-autofill-mv3.zip",
]

SYNC_DIRS = [
    "js/data/cc",
    "icons",
]


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def build_extension_zip():
    zip_path = ROOT / "extension" / "adress-autofill-mv3.zip"
    zip_path.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for rel in EXT_FILES:
            p = ROOT / rel
            if not p.exists():
                raise FileNotFoundError(f"Missing extension file: {p}")
            arcname = Path(rel).relative_to("extension").as_posix()
            # 固定 zip 时间戳以保持内容确定性
            info = zipfile.ZipInfo(arcname, date_time=(2026, 12, 11, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            zf.writestr(info, p.read_bytes())


def stamp_cache_versions():
    """按实际文件内容 8 位短哈希自动更新 index.html 的 ?v=<hash> 和 sw.js 的 CACHE_VER。"""
    hashes = {rel: sha256(ROOT / rel)[:8] for rel in VERSIONED_ASSETS}
    combined = hashlib.sha256("|".join(f"{k}:{v}" for k, v in sorted(hashes.items())).encode()).hexdigest()[:10]

    idx_path = ROOT / "index.html"
    idx_txt = idx_path.read_text(encoding="utf-8")
    new_idx = idx_txt
    for rel, h8 in hashes.items():
        pattern = re.compile(re.escape(rel) + r'(?:\?v=[a-zA-Z0-9_-]+)?')
        new_idx = pattern.sub(f"{rel}?v={h8}", new_idx)
    if new_idx != idx_txt:
        idx_path.write_text(new_idx, encoding="utf-8")

    sw_path = ROOT / "sw.js"
    if sw_path.exists():
        sw_txt = sw_path.read_text(encoding="utf-8")
        new_sw = re.sub(r'const CACHE_VER = "[^"]+";', f'const CACHE_VER = "addr-{combined}";', sw_txt)
        if new_sw != sw_txt:
            sw_path.write_text(new_sw, encoding="utf-8")
    return combined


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
    build_extension_zip()
    ver = stamp_cache_versions()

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

    print(f"Sync complete: {total} files verified ({copied} updated, {total - copied} unchanged, cache={ver}).")


if __name__ == "__main__":
    main()
