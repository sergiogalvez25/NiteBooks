"""Spot-the-differences generator.

Builds scene A from SVG objects (library assets) and scene B with exactly N
differences of the requested types: remove, colour, move, flip, resize.
Visibility thresholds (tested): objects ≥ MIN_SIZE units (scene is 1000 wide),
moves ≥ MIN_MOVE, resize factor ≥ 1.4 or ≤ 0.7, colour change ≥ 2 palette steps,
flips only for asymmetric drawings, no overlaps.
"""
from __future__ import annotations

import math
import random

from app.core.rng import make_rng
from app.generators.errors import GenerationError

W, H = 1000.0, 620.0
MIN_SIZE = 80.0
MIN_MOVE = 180.0
PAD = 14.0
TYPES = ("remove", "color", "move", "flip", "resize")


def _radius(o: dict) -> float:
    return o["size"] * 0.5


def _fits(o: dict, others: list[dict]) -> bool:
    r = _radius(o)
    if o["x"] - r < 8 or o["x"] + r > W - 8 or o["y"] - r < 8 or o["y"] + r > H - 8:
        return False
    for p in others:
        if p is None or p is o:
            continue
        if math.hypot(o["x"] - p["x"], o["y"] - p["y"]) < r + _radius(p) + PAD:
            return False
    return True


def place_objects(assets: list[dict], count: int, rng: random.Random) -> list[dict]:
    objs: list[dict] = []
    pool = assets[:]
    rng.shuffle(pool)
    tries = 0
    while len(objs) < count and tries < count * 600:
        tries += 1
        a = pool[len(objs) % len(pool)]
        size = rng.uniform(105, 165)
        o = {
            "asset": a["id"],
            "file": a.get("file", f"{a['id']}.svg"),
            "symmetric": bool(a.get("symmetric", False)),
            "x": rng.uniform(size / 2 + 8, W - size / 2 - 8),
            "y": rng.uniform(size / 2 + 8, H - size / 2 - 8),
            "size": size,
            "flip": False if a.get("symmetric") else rng.random() < 0.5,
            "color": rng.randrange(4),
        }
        if _fits(o, objs):
            objs.append(o)
    return objs


def _apply(kind: str, o: dict, scene_b: list, idx: int, rng: random.Random) -> dict | None:
    """Return the modified copy for scene B, or None if infeasible. ('remove' → {'removed': True})."""
    if kind == "remove":
        return {"removed": True}
    if kind == "color":
        options = [c for c in range(4) if abs(c - o["color"]) >= 2]
        if not options:
            return None
        return {**o, "color": rng.choice(options)}
    if kind == "flip":
        if o["symmetric"]:
            return None
        return {**o, "flip": not o["flip"]}
    others = [p for j, p in enumerate(scene_b) if j != idx]
    if kind == "move":
        for _ in range(400):
            n = {**o, "x": rng.uniform(o["size"] / 2 + 8, W - o["size"] / 2 - 8), "y": rng.uniform(o["size"] / 2 + 8, H - o["size"] / 2 - 8)}
            if math.hypot(n["x"] - o["x"], n["y"] - o["y"]) >= MIN_MOVE and _fits(n, others):
                return n
        return None
    if kind == "resize":
        for factor in rng.sample([1.5, 0.62, 1.42, 0.68], 4):
            n = {**o, "size": o["size"] * factor}
            if n["size"] >= MIN_SIZE and _fits(n, others):
                return n
        return None
    return None


def generate(params: dict, seed: int) -> dict:
    rng = make_rng(seed)
    n_diff = max(3, min(12, int(params.get("count", 7))))
    obj_count = max(n_diff + 3, min(22, int(params.get("objectCount", 14))))
    types = [t for t in params.get("types", TYPES) if t in TYPES] or list(TYPES)
    assets = [a for a in params.get("assets", []) if isinstance(a, dict) and a.get("id")]
    if len(assets) < 3:
        raise GenerationError("Hacen falta al menos 3 recursos SVG marcados para «diferencias».")

    for _attempt in range(30):
        a_scene = place_objects(assets, obj_count, rng)
        if len(a_scene) < n_diff + 3:
            continue
        b_scene: list = [dict(o) for o in a_scene]
        order = list(range(len(a_scene)))
        rng.shuffle(order)
        diffs = []
        type_cycle = types[:]
        rng.shuffle(type_cycle)
        t_i = 0
        for idx in order:
            if len(diffs) == n_diff:
                break
            o = a_scene[idx]
            for k in range(len(type_cycle)):
                kind = type_cycle[(t_i + k) % len(type_cycle)]
                res = _apply(kind, o, b_scene, idx, rng)
                if res is None:
                    continue
                b_scene[idx] = None if res.get("removed") else res
                ref = o if kind == "remove" else b_scene[idx]
                diffs.append({"type": kind, "index": idx, "cx": ref["x"], "cy": ref["y"], "r": _radius(ref) + 12,
                              "from": {"cx": o["x"], "cy": o["y"]} if kind == "move" else None})
                t_i += k + 1
                break
        if len(diffs) == n_diff:
            return {"w": W, "h": H, "a": a_scene, "b": b_scene, "differences": diffs, "count": n_diff}
    raise GenerationError("No se pudieron colocar las diferencias; reduce su número o el de objetos.")
