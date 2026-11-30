import json
import math
from pathlib import Path

import pytest

from app.generators.errors import GenerationError
from app.generators.puzzles.differences import MIN_MOVE, MIN_SIZE, W, H, generate

ASSETS = json.loads((Path(__file__).resolve().parents[2] / "resources" / "svg-assets" / "assets.json").read_text(encoding="utf-8"))


def overlaps(objs):
    objs = [o for o in objs if o]
    for i, a in enumerate(objs):
        for b in objs[i + 1 :]:
            if math.hypot(a["x"] - b["x"], a["y"] - b["y"]) < a["size"] / 2 + b["size"] / 2:
                return True
    return False


def inside(o):
    r = o["size"] / 2
    return r <= o["x"] <= W - r and r <= o["y"] <= H - r


@pytest.mark.parametrize("n", [5, 7, 10])
@pytest.mark.parametrize("seed", range(1, 11))
def test_exactly_n_visible_differences(n, seed):
    out = generate({"count": n, "objectCount": 14 if n < 10 else 16, "assets": ASSETS}, seed)
    a, b = out["a"], out["b"]
    assert len(a) == len(b)
    changed = [i for i in range(len(a)) if b[i] != a[i]]
    assert len(changed) == n, "exactamente N diferencias"
    assert sorted(d["index"] for d in out["differences"]) == sorted(changed)
    assert not overlaps(a) and not overlaps(b)
    assert all(inside(o) for o in a) and all(inside(o) for o in b if o)
    assert all(o["size"] >= MIN_SIZE for o in a + b if o)
    for d in out["differences"]:
        o, p = a[d["index"]], b[d["index"]]
        if d["type"] == "remove":
            assert p is None
            continue
        changed_keys = {k for k in o if o[k] != p[k]}
        if d["type"] == "color":
            assert changed_keys == {"color"} and abs(o["color"] - p["color"]) >= 2
        elif d["type"] == "flip":
            assert changed_keys == {"flip"} and not o["symmetric"]
        elif d["type"] == "move":
            assert changed_keys <= {"x", "y"}
            assert math.hypot(o["x"] - p["x"], o["y"] - p["y"]) >= MIN_MOVE
        elif d["type"] == "resize":
            assert changed_keys == {"size"}
            f = p["size"] / o["size"]
            assert f >= 1.4 or f <= 0.7


def test_types_filter():
    out = generate({"count": 6, "types": ["remove", "color"], "assets": ASSETS}, 4)
    assert {d["type"] for d in out["differences"]} <= {"remove", "color"}


def test_needs_assets():
    with pytest.raises(GenerationError):
        generate({"count": 5, "assets": []}, 1)
