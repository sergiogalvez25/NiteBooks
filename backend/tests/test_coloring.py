import base64
import re

import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.generators.coloring import import_cleanup as ic
from app.generators.coloring import christmas, mandala, patterns
from app.main import create_app

client = TestClient(create_app())


def save(img: np.ndarray, path) -> str:
    ok, buf = cv2.imencode(".png", img)
    assert ok
    buf.tofile(str(path))  # handles non-ASCII paths on Windows
    return str(path)


def noisy_scan(seed=0) -> np.ndarray:
    """Grey paper with a lighting gradient, black drawing lines and pepper specks."""
    rng = np.random.default_rng(seed)
    h, w = 600, 500
    grad = np.linspace(185, 245, w, dtype=np.float32)[None, :].repeat(h, 0)
    img = grad + rng.normal(0, 6, (h, w))
    img = np.clip(img, 0, 255).astype(np.uint8)
    cv2.rectangle(img, (60, 60), (440, 540), 20, 4)
    cv2.circle(img, (250, 300), 120, 25, 3)
    for _ in range(150):  # specks of 1-2 px
        y, x = rng.integers(0, h), rng.integers(0, w)
        cv2.circle(img, (int(x), int(y)), int(rng.integers(0, 2)), 30, -1)
    return img


def test_threshold_and_denoise_produce_clean_binary(tmp_path):
    img = noisy_scan()
    gray = ic.to_gray(img)
    ink = ic.cleanup(gray, ic.CleanupParams(denoise=40, closeGaps=0, minLineWidth=1))
    assert ink.dtype == bool
    # main lines kept
    assert ink[60, 200] or ink[61, 200] or ink[62, 200]
    assert ink[300, 130] or ink[300, 131] or ink[300, 129]
    # specks removed: no small connected components remain
    n, _, stats, _ = cv2.connectedComponentsWithStats(ink.astype(np.uint8), connectivity=8)
    assert all(stats[i, cv2.CC_STAT_AREA] >= 40 for i in range(1, n))
    # background is white (the gradient does not turn into ink)
    assert ink.mean() < 0.08


def test_close_gaps_makes_regions_colourable():
    img = np.full((300, 300), 255, np.uint8)
    cv2.circle(img, (150, 150), 100, 0, 3)
    img[145:156, 248:256] = 255  # a 10 px gap in the outline

    def leaks(ink):
        filled = (~ink).astype(np.uint8) * 255
        mask = np.zeros((302, 302), np.uint8)
        cv2.floodFill(filled, mask, (150, 150), 128)
        return filled[5, 5] == 128  # the fill escaped to the corner

    open_ink = ic.cleanup(img, ic.CleanupParams(closeGaps=0, denoise=0))
    closed_ink = ic.cleanup(img, ic.CleanupParams(closeGaps=7, denoise=0))
    assert leaks(open_ink)
    assert not leaks(closed_ink)


def test_min_line_width_thickens_lines():
    img = np.full((200, 200), 255, np.uint8)
    cv2.line(img, (20, 100), (180, 100), 0, 1)
    thin = ic.cleanup(img, ic.CleanupParams(minLineWidth=1, closeGaps=0, denoise=0))
    thick = ic.cleanup(img, ic.CleanupParams(minLineWidth=6, closeGaps=0, denoise=0))
    assert thin[:, 100].sum() <= 3
    assert thick[:, 100].sum() >= 5


def test_vectorize_and_process(tmp_path):
    path = save(noisy_scan(1), tmp_path / "dibujo ñandú á.png")
    quick = ic.process(path, {}, vectorize_out=True, full=False)
    assert "svg" not in quick and quick["preview"]
    assert quick["originalWidth"] == 500
    full = ic.process(path, {"closeGaps": 2}, vectorize_out=True, full=True)
    assert full["svg"].startswith("<svg") and full["curves"] >= 2
    d = re.search(r'd="([^"]+)"', full["svg"]).group(1)
    assert d.count("M") >= 2 and "Z" in d
    raster = ic.process(path, {}, vectorize_out=False, full=True)
    png = base64.b64decode(raster["png"])
    assert png[:4] == b"\x89PNG"


def test_transparent_png(tmp_path):
    rgba = np.zeros((100, 100, 4), np.uint8)
    cv2.circle(rgba, (50, 50), 30, (0, 0, 0, 255), 3)
    path = save(rgba, tmp_path / "alpha.png")
    out = ic.process(path, {"denoise": 0}, vectorize_out=False, full=False)
    assert 0 < out["inkRatio"] < 0.2


def test_bad_image(tmp_path):
    p = tmp_path / "x.png"
    p.write_bytes(b"nope")
    r = client.post("/coloring/cleanup", json={"path": str(p)})
    assert r.status_code == 422


@pytest.mark.parametrize("seed", range(1, 8))
def test_mandala_symmetry_and_bounds(seed):
    out = mandala.generate({"axes": 8 + seed, "layers": 5, "complexity": 1 + seed % 5}, seed)
    assert out["viewBox"] == [0, 0, 1000, 1000]
    assert out["radii"] == sorted(out["radii"])
    nums = [float(x) for d in out["paths"] for x in re.findall(r"-?\d+(?:\.\d+)?", d)]
    assert min(nums) >= -1 and max(nums) <= 1001
    assert len(out["paths"]) >= out["axes"] * out["layers"]


def test_mandala_deterministic():
    assert mandala.generate({}, 4) == mandala.generate({}, 4)
    assert mandala.generate({}, 4) != mandala.generate({}, 5)


@pytest.mark.parametrize("tiling", patterns.TILINGS)
@pytest.mark.parametrize("shape", patterns.SHAPES)
def test_patterns(tiling, shape):
    out = patterns.generate({"tiling": tiling, "shape": shape, "density": 3, "aspect": 0.75}, 3)
    assert out["paths"]
    assert (out["clip"] is None) == (shape == "none")
    w, h = out["viewBox"][2:]
    assert abs(w / h - 0.75) < 0.01


def test_api_generate_and_ai_status():
    r = client.post("/generate/mandala", json={"params": {"mandala": {"axes": 10}}, "seed": 3})
    assert r.status_code == 200 and r.json()["items"][0]["axes"] == 10
    r = client.post("/generate/pattern", json={"params": {"pattern": {"tiling": "square"}, "aspect": 0.8}, "seed": 3})
    assert r.status_code == 200 and r.json()["items"][0]["tiling"] == "square"
    assert client.get("/ai/status").json() == {"provider": "disabled", "enabled": False}


@pytest.mark.parametrize("motif", christmas.MOTIFS)
@pytest.mark.parametrize("complexity", [1, 3, 5])
def test_christmas_motifs(motif, complexity):
    r = christmas.generate({"motif": motif, "complexity": complexity, "aspect": 0.77}, 7)
    assert r["source"] == "christmas" and r["motif"] == motif
    assert len(r["paths"]) == len(r["styles"]) > 0
    assert set(r["styles"]) <= {"s", "f", "u"}
    w, h = r["viewBox"][2], r["viewBox"][3]
    nums = [float(x) for d in r["paths"] for x in re.findall(r"-?\d+(?:\.\d+)?", d)]
    assert min(nums) >= -10 and max(nums) <= max(w, h) + 10


def test_christmas_deterministic_and_varied():
    a = christmas.generate({"motif": "auto", "complexity": 3}, 5)
    assert a == christmas.generate({"motif": "auto", "complexity": 3}, 5)
    motifs = {christmas.generate({"motif": "auto"}, s)["motif"] for s in range(60)}
    assert len(motifs) >= 10
    simple = christmas.generate({"motif": "tree", "complexity": 1}, 3)
    rich = christmas.generate({"motif": "tree", "complexity": 5}, 3)
    assert len(rich["paths"]) > 3 * len(simple["paths"])
    assert christmas.generate({"motif": "star", "complexity": 4, "background": False}, 1)["paths"] != christmas.generate({"motif": "star", "complexity": 4}, 1)["paths"]


def test_api_christmas():
    r = client.post("/generate/christmas", json={"params": {"christmas": {"motif": "snowman", "complexity": 2}, "aspect": 0.8}, "seed": 3})
    assert r.status_code == 200
    item = r.json()["items"][0]
    assert item["source"] == "christmas" and item["motif"] == "snowman"
