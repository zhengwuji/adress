# -*- coding: utf-8 -*-
"""
将 js/countries_data.js（~1MB）按需拆分为：
  1. js/data/core_us.js       仅包含 US 完整数据 + 全部 36 国的 stats 索引（用于极速首屏加载）
  2. js/data/cc/{CC}.json     36 国各自独立的 JSON 文件（切换国家时毫秒级按需 fetch 并缓存）

同时完整保留 js/countries_data.js 作为 file:// 离线打开时的自动回退源。
用法：python tools/split_data.py
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "js" / "countries_data.js"
OUT_DIR = ROOT / "js" / "data"
CC_DIR = OUT_DIR / "cc"


def parse_countries_data(js_text: str):
    ver_m = re.search(r'window\.ADDR_DATA_BUILD_TIME\s*=\s*"([^"]+)"', js_text)
    build_time = ver_m.group(1) if ver_m else "-"
    # 找到 window.ADDR_COUNTRIES = { ... };
    m = re.search(r'window\.ADDR_COUNTRIES\s*=\s*(\{.*\})\s*;?\s*$', js_text, re.S)
    if not m:
        raise RuntimeError("Could not locate window.ADDR_COUNTRIES JSON payload")
    data = json.loads(m.group(1))
    return build_time, data


def main():
    text = SRC.read_text(encoding="utf-8")
    build_time, data = parse_countries_data(text)

    CC_DIR.mkdir(parents=True, exist_ok=True)

    stats = {}
    for cc, payload in data.items():
        regions = payload.get("regions", {})
        stats[cc] = {
            "regions": len(regions),
            "cities": sum(len(r.get("cities", [])) for r in regions.values())
        }
        cc_file = CC_DIR / f"{cc}.json"
        cc_file.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    # 生成极速首屏包：仅内置 US 完整数据 + 36 国列表与统计（用于下拉框/国家卡片统计）
    core_countries = {"US": data["US"]} if "US" in data else {}
    core_js = (
        f'window.ADDR_DATA_BUILD_TIME = {json.dumps(build_time)};\n'
        f'window.ADDR_COUNTRY_STATS = {json.dumps(stats, ensure_ascii=False, separators=(",", ":"))};\n'
        f'window.ADDR_COUNTRIES = Object.assign(window.ADDR_COUNTRIES || {{}}, '
        f'{json.dumps(core_countries, ensure_ascii=False, separators=(",", ":"))});\n'
    )
    (OUT_DIR / "core_us.js").write_text(core_js, encoding="utf-8")

    orig_kb = SRC.stat().st_size / 1024
    core_kb = (OUT_DIR / "core_us.js").stat().st_size / 1024
    print(f"Split complete: {len(data)} countries (build={build_time})")
    print(f"  Full bundle:  js/countries_data.js -> {orig_kb:.1f} KB")
    print(f"  Fast core:    js/data/core_us.js   -> {core_kb:.1f} KB (-{(1 - core_kb / orig_kb) * 100:.1f}%)")
    print(f"  Per-country:  js/data/cc/*.json    -> {len(data)} files")


if __name__ == "__main__":
    main()
