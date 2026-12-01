import re
from pathlib import Path

from app.core import kdp_specs as k

TS = (Path(__file__).resolve().parents[2] / "app" / "src" / "lib" / "kdpSpecs.ts").read_text(encoding="utf-8")


def test_gutter_table_matches_frontend():
    rows = re.findall(r"minPages: (\d+), maxPages: (\d+), inches: ([\d.]+)", TS)
    assert [(int(a), int(b), float(c)) for a, b, c in rows] == k.GUTTER_TABLE


def test_scalars_match_frontend():
    assert f"bleedIn: {k.BLEED_IN}" in TS
    assert f"outsideMinNoBleedIn: {k.OUTSIDE_MIN_NO_BLEED_IN}" in TS
    assert f"outsideMinBleedIn: {k.OUTSIDE_MIN_BLEED_IN}" in TS
    for paper, v in k.PAPER_THICKNESS_IN.items():
        assert f"{paper}: {v}" in TS
    assert f"coverBleedIn: {k.COVER_BLEED_IN}" in TS
    assert f"coverSafeIn: {k.COVER_SAFE_IN}" in TS
    assert f"spineTextMinPages: {k.SPINE_TEXT_MIN_PAGES}" in TS
    assert f"spineMarginIn: {k.SPINE_MARGIN_IN}" in TS
    assert f"barcodeWIn: {k.BARCODE_W_IN}" in TS
    assert f"barcodeHIn: {k.BARCODE_H_IN}" in TS
    assert f"barcodeMarginIn: {k.BARCODE_MARGIN_IN}" in TS


def test_gutter():
    assert k.gutter_min_in(24) == 0.375
    assert k.gutter_min_in(151) == 0.5
    assert k.gutter_min_in(828) == 0.875
