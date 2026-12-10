"""Styled mandala engine (app/generators/coloring/mandalas)."""
import math
import re

import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.generators.coloring import mandala
from app.generators.coloring.mandalas import PIECES, generate, load_styles
from app.generators.coloring.mandalas.geometry import Ring, Shape
from app.generators.coloring.mandalas.raster import regions, render
from app.main import create_app

STYLES = load_styles()
IDS = [s["id"] for s in STYLES]
client = TestClient(create_app())
NUM = re.compile(r"-?\d+(?:\.\d+)?")


def test_catalogue_references_existing_pieces():
    assert len(STYLES) >= 8
    for st in STYLES:
        for key in ("id", "name", "description", "pieces", "centers", "axes"):
            assert key in st, (st["id"], key)
        for pid in list(st["pieces"]) + list(st["centers"]):
            assert pid in PIECES, (st["id"], pid)
        assert all(4 <= a <= 36 for a in st["axes"])
        assert any("edge" in PIECES[p].roles for p in st["pieces"]), st["id"]


@pytest.mark.parametrize("style", IDS)
@pytest.mark.parametrize("complexity", [1, 3, 5])
def test_every_style_and_complexity(style, complexity):
    out = generate({"style": style, "complexity": complexity}, 11)
    assert out["source"] == "mandala" and out["style"] == style
    assert out["viewBox"] == [0, 0, 1000, 1000]
    assert out["groups"] and out["pieces"]
    for g in out["groups"]:
        assert g["rot"] >= 1 and len(g["styles"]) == len(g["paths"])
        assert set(g["styles"]) <= {"s", "f"}
        for d in g["paths"]:
            assert re.fullmatch(r"[MLCZ0-9.\- ]+", d), d[:60]
            xs = [float(v) for v in NUM.findall(d)]
            assert min(xs) >= -1 and max(xs) <= 1001
    # rotation counts divide the symmetry (or are a whole multiple of it for centre rings)
    N = out["axes"]
    for g in out["groups"]:
        assert g["rot"] == 1 or N % g["rot"] == 0 or g["rot"] % N == 0


def test_deterministic_and_varied():
    a = generate({"style": "floral", "complexity": 3}, 5)
    assert a == generate({"style": "floral", "complexity": 3}, 5)
    designs = {tuple(generate({"style": "floral", "complexity": 3}, s)["pieces"]) for s in range(12)}
    assert len(designs) >= 10


def test_index_cycles_every_style():
    seen = [generate({"complexity": 2, "index": i}, i)["style"] for i in range(1, len(IDS) + 1)]
    assert sorted(seen) == sorted(IDS)


def test_usage_steers_away_from_used_pieces():
    base = [p for s in range(20) for p in generate({"style": "geometrico", "complexity": 3}, s)["pieces"]]
    top = max(set(base), key=base.count)
    usage = {f"mandala:{top}": 50}
    after = [p for s in range(20) for p in generate({"style": "geometrico", "complexity": 3, "usage": usage}, s)["pieces"]]
    assert after.count(top) < base.count(top)


def test_explicit_axes_and_layers():
    out = generate({"style": "sol", "axes": 16, "layers": 5, "complexity": 3}, 2)
    assert out["axes"] == 16 and out["layers"] == 5


def test_line_width_and_print_quality():
    # Easy mandalas have (almost) no regions too small to colour.
    for st in IDS:
        tiny = []
        for seed in range(4):
            img = render(generate({"style": st, "complexity": 1, "lineWidthPt": 1.6}, seed), 1000, line_pt=1.6)
            a = regions(img)
            tiny.append(((a >= 8) & (a < 60)).sum() / max(1, len(a)))
        assert np.mean(tiny) < 0.06, st


def test_warp_keeps_endpoints_on_the_ring():
    ring = Ring(200, 300, 12, 0.0)
    d = Shape().M(0, 0).C(0.3, 0.5, 0.7, 0.5, 1, 1).warp(ring)
    xs = [float(v) for v in NUM.findall(d)]
    x0, y0, x1, y1 = xs[0], xs[1], xs[-2], xs[-1]
    assert math.isclose(math.hypot(x0 - 500, y0 - 500), 200, abs_tol=0.2)
    assert math.isclose(math.hypot(x1 - 500, y1 - 500), 300, abs_tol=0.2)


def test_dispatch_keeps_the_classic_generator():
    classic = mandala.generate({"axes": 10, "layers": 5}, 3)
    assert classic["paths"] and "groups" not in classic
    assert mandala.generate({"style": "clasico", "axes": 10, "layers": 5}, 3) == classic
    styled = mandala.generate({"style": "variado", "index": 2}, 3)
    assert styled["groups"] and styled["style"] in IDS


def test_api_styled_mandala_with_style_defs():
    defs = [s for s in STYLES if s["id"] == "celta"]
    r = client.post("/generate/mandala", json={"params": {"mandala": {"style": "variado", "styleDefs": defs, "complexity": 2}, "lineWidthPt": 1.4}, "seed": 9})
    assert r.status_code == 200, r.text
    item = r.json()["items"][0]
    assert item["style"] == "celta" and item["groups"]
