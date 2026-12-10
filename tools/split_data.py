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


def clean_countries_data(data: dict) -> dict:
    """清洗 GeoNames 导出的截断写字楼名、机构名、多余空格与未闭合括号，保证 36 国数据整洁真实。"""
    jp_preferred_hot = [
        ("Shibuya", "40"), ("Shinjuku", "40"), ("Ginza", "40"), ("Marunochi", "40"),
        ("Akasaka", "40"), ("Umeda", "32"), ("Nakanoshima", "32"), ("Sakae", "01"),
        ("Tenjin", "07"), ("Shinyokohama", "19"), ("Hongo", "40"), ("Kyobashi", "40"),
        ("Tsukiji", "40"), ("Toyosu", "40"), ("Kaigan", "40"), ("Odori", "12"),
    ]
    removed = 0
    normalized = 0
    for cc, payload in data.items():
        regions = payload.get("regions", {})
        valid_pairs = set()
        for rk, rv in regions.items():
            cities = rv.get("cities", [])
            cleaned_cities = []
            for c in cities:
                raw_n = c.get("n", "")
                n = re.sub(r"\s{2,}", " ", raw_n).strip()
                # 清理未闭合括号截断尾巴
                if n.count("(") > n.count(")"):
                    n = re.sub(r"\([^)]*$", "", n).strip()
                if n != raw_n:
                    c = dict(c, n=n)
                    normalized += 1
                drop = False
                # 清理德国就业局机构前缀，还原真实城市名
                if cc == "DE" and n.startswith("Agentur für Arbeit"):
                    stripped = re.sub(r"^Agentur für Arbeit\s*", "", n).strip()
                    if stripped:
                        n = stripped
                        c = dict(c, n=n)
                        normalized += 1
                    else:
                        drop = True
                # 过滤明显非真实城市/住宅区的脏条目（但保证每个省/州至少保留 1 条）
                if cc == "JP" and (len(n) >= 24 or "." in n):
                    drop = True
                elif cc == "AR" and "ESTAFETA" in n.upper():
                    drop = True
                if drop:
                    removed += 1
                else:
                    cleaned_cities.append(c)
            if not cleaned_cities and cities:
                # 兜底：绝不清空任何行政区
                fallback = dict(cities[0])
                fn = re.sub(r"\s{2,}", " ", fallback.get("n", "")).strip()
                if cc == "DE" and fn.startswith("Agentur für Arbeit"):
                    fn = rv.get("n", "Berlin")
                fallback["n"] = fn
                cleaned_cities = [fallback]
            rv["cities"] = cleaned_cities
            for c in cleaned_cities:
                valid_pairs.add((c["n"], rk))

        # 清理热门城市列表：剔除被删脏地名，JP 优先精选高频真实商圈/地名
        if cc == "JP":
            new_hot = [{"n": n, "r": r} for n, r in jp_preferred_hot if (n, r) in valid_pairs]
            if new_hot:
                payload["hot"] = new_hot
        elif isinstance(payload.get("hot"), list):
            new_hot = []
            for h in payload["hot"]:
                hn = re.sub(r"\s{2,}", " ", h.get("n", "")).strip()
                hr = h.get("r", "")
                if (hn, hr) in valid_pairs:
                    new_hot.append({"n": hn, "r": hr})
            payload["hot"] = new_hot
    return {"removed": removed, "normalized": normalized}


def main():
    text = SRC.read_text(encoding="utf-8")
    build_time, data = parse_countries_data(text)
    clean_stats = clean_countries_data(data)

    # 写回清洗后的全量包 js/countries_data.js（保持 file:// 离线回退与分包一致）
    if clean_stats["removed"] or clean_stats["normalized"]:
        full_js = (
            f'window.ADDR_DATA_BUILD_TIME = {json.dumps(build_time)};\n'
            f'window.ADDR_COUNTRIES = {json.dumps(data, ensure_ascii=False, separators=(",", ":"))};\n'
        )
        SRC.write_text(full_js, encoding="utf-8")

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
    print(f"Split complete: {len(data)} countries (build={build_time}, cleaned={clean_stats['removed']} removed, {clean_stats['normalized']} normalized)")
    print(f"  Full bundle:  js/countries_data.js -> {orig_kb:.1f} KB")
    print(f"  Fast core:    js/data/core_us.js   -> {core_kb:.1f} KB (-{(1 - core_kb / orig_kb) * 100:.1f}%)")
    print(f"  Per-country:  js/data/cc/*.json    -> {len(data)} files")


if __name__ == "__main__":
    main()
