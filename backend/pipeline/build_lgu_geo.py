"""Build LGU map positions and province shapes for the 3D map.

Source: faeldon/philippines-json-maps, pinned commit (MIT; boundaries NAMRIA / PSA / UN OCHA,
PSGC 2023-Q4), the same repository and commit as the bundled 17-region map.

Outputs (data/processed/, git-ignored, reproducible):
  sef_geo_lgus.json       one point per FY2023 SEF LGU (lgu_id -> lon/lat, PSGC, match method)
  sef_geo_provinces.json  simplified province / NCR-district polygons
  plus a match report inside sef_geo_lgus.json.

Join: province (PSGC adm2) by normalised name, then the city / municipality by normalised
name inside that province. Highly urbanised cities that PSGC lists outside their province are
matched by unique name inside the region. A gate decides the map level: if fewer than
98% of LGUs are placed, the frontend falls back to province columns.

Run:  python -m backend.pipeline.build_lgu_geo
"""

from __future__ import annotations

import difflib
import hashlib
import json
import re
import sys
import unicodedata
import urllib.request
from pathlib import Path
from typing import Any

from backend.config import get_settings

REPO = "faeldon/philippines-json-maps"
COMMIT = "209763ab80e8a3def8446fad878a726749128942"
BASE = f"https://raw.githubusercontent.com/{REPO}/{COMMIT}/2023/geojson"
REGION_PSGC = [
    100000000, 200000000, 300000000, 400000000, 500000000, 600000000, 700000000, 800000000,
    900000000, 1000000000, 1100000000, 1200000000, 1300000000, 1400000000, 1600000000,
    1700000000, 1900000000,
]
MATCH_GATE_PCT = 98.0

# SEF province spelling -> PSGC province name (normalised forms)
PROVINCE_ALIASES = {
    "mt province": "mountain province",
    "cotabato": "cotabato",
    "north cotabato": "cotabato",
    "samar": "samar",
    "western samar": "samar",
    "davao de oro": "davao de oro",
    "compostela valley": "davao de oro",
    "metro manila": "ncr",
    "maguindanao": "maguindanao",
}


def _norm(text: str) -> str:
    t = unicodedata.normalize("NFKD", str(text)).encode("ascii", "ignore").decode().lower()
    t = re.sub(r"\(.*?\)", " ", t)
    t = t.replace("sto.", "santo").replace("sta.", "santa").replace("gen.", "general")
    t = re.sub(r"\bcity of\b", " ", t)
    t = re.sub(r"\bcity\b", " ", t)
    t = re.sub(r"\bmunicipality of\b", " ", t)
    t = re.sub(r"[^a-z0-9]+", " ", t)
    return re.sub(r"\s+", " ", t).strip()


def _norm_province(text: str) -> str:
    t = _norm(text)
    t = re.sub(r"\b(not a province|first|second|third|fourth|district)\b", " ", t)
    t = re.sub(r"\s+", " ", t).strip()
    if t.startswith("ncr"):
        return "ncr"
    return PROVINCE_ALIASES.get(t, t)


def _fetch(url: str, cache: Path) -> tuple[dict[str, Any], str]:
    cache.parent.mkdir(parents=True, exist_ok=True)
    if not cache.exists():
        with urllib.request.urlopen(url, timeout=60) as resp:  # noqa: S310 - pinned public URL
            cache.write_bytes(resp.read())
    raw = cache.read_bytes()
    return json.loads(raw), hashlib.sha256(raw).hexdigest().upper()


def _rings(geom: dict[str, Any]) -> list[list[list[float]]]:
    if geom["type"] == "Polygon":
        return [geom["coordinates"][0]]
    if geom["type"] == "MultiPolygon":
        return [poly[0] for poly in geom["coordinates"]]
    return []


def _ring_area_centroid(ring: list[list[float]]) -> tuple[float, float, float]:
    a = cx = cy = 0.0
    for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1]):
        cross = x1 * y2 - x2 * y1
        a += cross
        cx += (x1 + x2) * cross
        cy += (y1 + y2) * cross
    if abs(a) < 1e-12:
        xs = [p[0] for p in ring]
        ys = [p[1] for p in ring]
        return 0.0, sum(xs) / len(xs), sum(ys) / len(ys)
    return abs(a) / 2, cx / (3 * a), cy / (3 * a)


def _centroid(geom: dict[str, Any]) -> tuple[float, float]:
    """Centroid of the largest polygon part (keeps the point on the main island)."""
    best = max((_ring_area_centroid(r) for r in _rings(geom)), key=lambda t: t[0])
    return round(best[1], 5), round(best[2], 5)


def _round_geom(geom: dict[str, Any], nd: int = 3) -> dict[str, Any]:
    def rr(c: Any) -> Any:
        if isinstance(c[0], (int, float)):
            return [round(c[0], nd), round(c[1], nd)]
        return [rr(x) for x in c]

    return {"type": geom["type"], "coordinates": rr(geom["coordinates"])}


def build(processed_dir: Path, cache_dir: Path) -> dict[str, Any]:
    records = json.loads((processed_dir / "sef_lgu_profiles.json").read_text(encoding="utf-8"))["records"]
    hashes: dict[str, str] = {}

    provinces: list[dict[str, Any]] = []
    for psgc in REGION_PSGC:
        name = f"provdists-region-{psgc}.0.001.json"
        data, h = _fetch(f"{BASE}/regions/lowres/{name}", cache_dir / name)
        hashes[name] = h
        for f in data["features"]:
            provinces.append(f)

    munis: list[dict[str, Any]] = []
    for prov in provinces:
        code = prov["properties"]["adm2_psgc"]
        name = f"municities-provdist-{code}.0.001.json"
        try:
            data, h = _fetch(f"{BASE}/provdists/lowres/{name}", cache_dir / name)
        except Exception:  # some districts have no municipality file
            continue
        hashes[name] = h
        for f in data["features"]:
            f["properties"]["_prov_name"] = prov["properties"]["adm2_en"]
            munis.append(f)

    # Indexes
    prov_by_norm: dict[str, list[dict[str, Any]]] = {}
    for p in provinces:
        prov_by_norm.setdefault(_norm_province(p["properties"]["adm2_en"]), []).append(p)
    muni_by_prov: dict[tuple[str, str], list[dict[str, Any]]] = {}
    muni_by_region: dict[tuple[int, str], list[dict[str, Any]]] = {}
    for m in munis:
        pk = _norm_province(m["properties"]["_prov_name"])
        nk = _norm(m["properties"]["adm3_en"])
        muni_by_prov.setdefault((pk, nk), []).append(m)
        muni_by_region.setdefault((m["properties"]["adm1_psgc"], nk), []).append(m)

    region_psgc_by_name: dict[str, int] = {}
    for m in munis:
        region_psgc_by_name.setdefault(_norm_province(m["properties"]["_prov_name"]), m["properties"]["adm1_psgc"])

    points: list[dict[str, Any]] = []
    misses: list[dict[str, str]] = []
    methods: dict[str, int] = {}

    def place(rec: dict[str, Any], feat: dict[str, Any], method: str, psgc: int) -> None:
        lon, lat = _centroid(feat["geometry"])
        prov_psgc = feat["properties"].get("adm2_psgc") or psgc
        points.append({"lgu_id": rec["lgu_id"], "lon": lon, "lat": lat, "psgc": psgc, "province_psgc": prov_psgc, "method": method})
        methods[method] = methods.get(method, 0) + 1

    for rec in records:
        pk = _norm_province(rec["province"])
        nk = _norm(rec["lgu_name"])
        if rec["lgu_type"] == "Province":
            cands = prov_by_norm.get(pk, [])
            if len(cands) > 1:  # e.g. Isabela province vs City of Isabela (Not a Province)
                cands = [c for c in cands if "not a province" not in c["properties"]["adm2_en"].lower()] or cands
            if len(cands) == 1:
                place(rec, cands[0], "province", cands[0]["properties"]["adm2_psgc"])
                continue
        else:
            cands = muni_by_prov.get((pk, nk), [])
            if len(cands) > 1:
                level = "City" if rec["lgu_type"] == "City" else "Mun"
                cands = [c for c in cands if c["properties"].get("geo_level") == level] or cands
            if len(cands) == 1:
                place(rec, cands[0], "province+name", cands[0]["properties"]["adm3_psgc"])
                continue
            region_code = region_psgc_by_name.get(pk)
            if region_code is not None:
                rc = muni_by_region.get((region_code, nk), [])
                if len(rc) == 1:
                    place(rec, rc[0], "region+name", rc[0]["properties"]["adm3_psgc"])
                    continue
            # Spelling variants inside the same province (e.g. Ozamis/Ozamiz, Pililia/Pililla)
            prov_names = [k[1] for k in muni_by_prov if k[0] == pk]
            close = difflib.get_close_matches(nk, prov_names, n=2, cutoff=0.8)
            if len(close) >= 1 and (len(close) == 1 or difflib.SequenceMatcher(None, nk, close[0]).ratio() > difflib.SequenceMatcher(None, nk, close[1]).ratio()):
                fc = muni_by_prov[(pk, close[0])]
                if len(fc) == 1:
                    place(rec, fc[0], "province+fuzzy-name", fc[0]["properties"]["adm3_psgc"])
                    continue
            # NCR and other "district" layouts: unique national name
            nat = [m for m in munis if _norm(m["properties"]["adm3_en"]) == nk]
            if len(nat) == 1:
                place(rec, nat[0], "national-unique-name", nat[0]["properties"]["adm3_psgc"])
                continue
        misses.append({"lgu_id": rec["lgu_id"], "lgu_type": rec["lgu_type"], "province": rec["province"]})

    matched_pct = round(100 * len(points) / len(records), 2)
    prov_features = [
        {
            "type": "Feature",
            "properties": {
                "psgc": p["properties"]["adm2_psgc"],
                "name": p["properties"]["adm2_en"],
                "region_psgc": p["properties"]["adm1_psgc"],
            },
            "geometry": _round_geom(p["geometry"]),
        }
        for p in provinces
    ]
    source = {
        "repository": REPO,
        "commit": COMMIT,
        "license": "MIT (repository); boundaries NAMRIA / PSA / UN OCHA, PSGC 2023-Q4",
        "files_sha256": hashes,
    }
    lgus_out = {
        "source": source,
        "match_report": {
            "lgus": len(records),
            "placed": len(points),
            "placed_pct": matched_pct,
            "gate_pct": MATCH_GATE_PCT,
            "level": "lgu" if matched_pct >= MATCH_GATE_PCT else "province",
            "methods": methods,
            "unplaced": misses,
        },
        "points": points,
    }
    (processed_dir / "sef_geo_lgus.json").write_text(json.dumps(lgus_out, separators=(",", ":")), encoding="utf-8")
    (processed_dir / "sef_geo_provinces.json").write_text(
        json.dumps({"type": "FeatureCollection", "source": source, "features": prov_features}, separators=(",", ":")),
        encoding="utf-8",
    )
    return lgus_out["match_report"]


def main() -> int:
    settings = get_settings()
    processed = settings.processed_dir
    cache = processed.parent / "cache" / "geo"
    report = build(processed, cache)
    print(json.dumps({k: v for k, v in report.items() if k != "unplaced"}, indent=2))
    print(f"unplaced: {len(report['unplaced'])}")
    for m in report["unplaced"][:40]:
        print("  ", m)
    return 0


if __name__ == "__main__":
    sys.exit(main())
