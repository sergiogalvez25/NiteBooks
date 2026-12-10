"""Mandala composer: style → ring layout → pieces → render groups.

The output keeps the old ``paths`` field empty and adds ``groups``: each group is a
list of paths (with a style string, see pieces.py) that the renderer repeats
``rot`` times around the centre. Groups are drawn in order, outermost ring first,
so filled shapes of inner rings can overlap the rings outside them.
"""
from __future__ import annotations

import json
import math
import random
from pathlib import Path

from app.core.rng import make_rng

from .geometry import SIZE, Ring, full_circle
from .pieces import PIECES, Tile

R_OUT = SIZE * 0.47
STYLES_FILE = Path(__file__).resolve().parents[5] / "resources" / "mandalas" / "estilos.json"
_styles_cache: list[dict] | None = None


def load_styles() -> list[dict]:
    global _styles_cache
    if _styles_cache is None:
        _styles_cache = json.loads(STYLES_FILE.read_text(encoding="utf-8"))["styles"] if STYLES_FILE.exists() else []
    return _styles_cache


def _pick(rng: random.Random, weights: dict[str, float]) -> str:
    items = [(k, float(w)) for k, w in sorted(weights.items()) if float(w) > 0]
    total = sum(w for _, w in items)
    x = rng.random() * total
    for k, w in items:
        x -= w
        if x <= 0:
            return k
    return items[-1][0]


def _detail_cap(size: float) -> int:
    for lim, d in ((34, 0), (50, 1), (68, 2), (92, 3)):
        if size < lim:
            return d
    return 4


def resolve_style(params: dict, styles: list[dict], rng: random.Random) -> dict:
    by_id = {s["id"]: s for s in styles}
    sid = params.get("style")
    if sid in by_id:
        return by_id[sid]
    usage = params.get("usage") or {}
    idx = params.get("index")
    ids = sorted(by_id)
    if isinstance(idx, int) and idx > 0:
        # consecutive pages walk through every style before repeating one
        order = ids[:]
        random.Random(1729).shuffle(order)
        return by_id[order[(idx - 1) % len(order)]]
    return by_id[_pick(rng, {i: 1 / (1 + float(usage.get(f"mandala-style:{i}", 0))) ** 2 for i in ids})]


def _choose_piece(rng, st: dict, role: str, h: float, used: set[str], usage: dict, need_edge: bool = False) -> str:
    def cands(pool: dict[str, float]) -> dict[str, float]:
        out = {}
        for pid, w in pool.items():
            p = PIECES.get(pid)
            if not p or role not in p.roles or p.min_h > h or (need_edge and "edge" not in p.roles):
                continue
            k = float(w) / (1 + float(usage.get(f"mandala:{pid}", 0))) ** 1.2
            if pid in used:
                k *= 0.06
            out[pid] = k
        return out

    c = cands(st.get("pieces", {}))
    if not c:  # the style has nothing for this slot: any piece of the library
        c = cands({pid: 1 for pid in PIECES})
    if not c:
        c = {"beads" if role == "band" else "petal_round": 1}
    return _pick(rng, c)


def _reps(N: int, rm: float, h: float, pref: float, w_min: float = 14.0) -> int:
    options = {N * k for k in range(1, 9)}
    if N % 2 == 0 and N >= 8:
        options.add(N // 2)
    best = None
    for n in sorted(options):
        w = 2 * math.pi * rm / n
        if w < w_min and n != min(options):
            continue
        score = abs(math.log((w / h) / pref))
        if best is None or score < best[0]:
            best = (score, n)
    return best[1] if best else N


def _tile_groups(piece_id: str, ring: Ring, rng: random.Random, detail: int) -> list[dict]:
    t = Tile(ring, rng, detail)
    PIECES[piece_id].fn(t)
    groups = []
    if t.back:
        back = Ring(ring.r0, ring.r1, ring.reps, ring.phase + 0.5)
        groups.append({"paths": [s.warp(back) for s, _ in t.back], "styles": "".join(st for _, st in t.back), "rot": ring.reps})
    if t.front:
        groups.append({"paths": [s.warp(ring) for s, _ in t.front], "styles": "".join(st for _, st in t.front), "rot": ring.reps})
    return groups


def _circles(*radii: float) -> dict:
    return {"paths": [full_circle(r) for r in radii], "styles": "s" * len(radii), "rot": 1}


def generate(params: dict, seed: int) -> dict:
    rng = make_rng(seed)
    styles = params.get("styleDefs") or load_styles()
    st = resolve_style(params, styles, rng)
    usage = params.get("usage") or {}
    c = max(1, min(5, int(params.get("complexity", 3))))
    lw = float(params.get("lineWidthPt") or 1.2)
    axes = int(params.get("axes") or 0)
    N = axes if 4 <= axes <= 36 else rng.choice(st.get("axes") or [8, 12])
    edge = _pick(rng, st.get("edge") or {"circle": 1})
    gap = 5 + lw * 2.2

    lo, hi = st.get("center") or [0.1, 0.16]
    rc = R_OUT * rng.uniform(lo, hi) * (1.12 - 0.04 * c)
    layers = int(params.get("layers") or 0)
    n = layers if 2 <= layers <= 10 else rng.randint(*{1: (3, 4), 2: (4, 5), 3: (5, 6), 4: (6, 7), 5: (7, 9)}[c])
    min_band = 16 + (5 - c) * 3 + lw * 3
    min_feat = 34 + (5 - c) * 7 + lw * 4
    w_min = 18 + (5 - c) * 7 + lw * 3  # narrowest tile: wider when the mandala is easier

    while True:
        roles = ["feature"]
        for _ in range(1, n):
            roles.append("feature" if roles[-1] == "band" or rng.random() > st.get("bandRatio", 0.45) else "band")
        seps = [_pick(rng, st.get("separators") or {"single": 1}) for _ in range(n)]  # seps[i]: inner edge of ring i
        weights = [rng.uniform(1.5, 2.3) if r == "feature" else rng.uniform(0.5, 0.8) for r in roles]
        avail = R_OUT - rc - gap * sum(1 for s in seps if s == "double")
        heights = [avail * w / sum(weights) for w in weights]
        ok = all(h >= (min_feat if r == "feature" else min_band) for h, r in zip(heights, roles))
        if ok or n <= 2:
            break
        n -= 1

    groups: list[dict] = []
    if edge == "circle":
        groups.append(_circles(R_OUT))
    used: set[str] = set()
    pieces: list[str] = []
    radii = [R_OUT]
    r_top = R_OUT
    for i, (role, h) in enumerate(zip(roles, heights)):
        r1, r0 = r_top, r_top - h
        outer = i == 0
        pid = _choose_piece(rng, st, role, h, used, usage, need_edge=outer and edge == "open")
        used.add(pid)
        pieces.append(pid)
        p = PIECES[pid]
        rm = (r0 + r1) / 2
        reps = _reps(N, rm, h, p.asp * (1.08 - 0.04 * c), w_min)
        size = min(h, 2 * math.pi * rm / reps)
        detail = max(0, min(c - 1 + rng.choice([-1, 0, 0, 1]) - (1 if lw >= 2.0 else 0), _detail_cap(size)))
        top = r1
        if p.spill and not outer and rng.random() < st.get("spill", 0.3):
            top = r1 + h * rng.uniform(0.15, 0.32)
        ring = Ring(r0, top, reps, rng.choice([0.0, 0.5]))
        groups.extend(_tile_groups(pid, ring, rng, detail))
        # separator on the inner edge of this ring (drawn after it, before the next ring)
        sep = seps[i]
        if sep == "double":
            groups.append(_circles(r0, r0 - gap))
            r_top = r0 - gap
        elif sep == "single":
            groups.append(_circles(r0))
            r_top = r0
        else:
            r_top = r0
        radii.append(r0)

    # Centre
    cid = _pick(rng, {k: v for k, v in (st.get("centers") or {"petal_round": 1}).items() if k in PIECES} or {"petal_round": 1})
    rc = r_top
    r0c = 0.0 if cid == "interlaced_circles" else rc * rng.uniform(0.24, 0.34)
    rmc = (r0c + rc) / 2
    if cid == "interlaced_circles":
        reps_c = next((k for k in (6, 8, 5, 4) if N % k == 0), N)
    else:
        reps_c = N if 2 * math.pi * rmc / N >= w_min * 0.7 or N % 2 else N // 2
    size_c = min(rc - r0c, 2 * math.pi * rmc / reps_c)
    groups.extend(_tile_groups(cid, Ring(r0c, rc, reps_c, 0.0), rng, max(0, min(c - 1, _detail_cap(size_c)))))
    if r0c > 0:
        inner = [r0c] + ([r0c * 0.45] if r0c * 0.45 >= 8 and c >= 2 else [])
        groups.append({"paths": [full_circle(r) for r in inner], "styles": "f" * len(inner), "rot": 1})
    pieces.append(cid)

    return {
        "source": "mandala",
        "viewBox": [0, 0, SIZE, SIZE],
        "paths": [],
        "groups": groups,
        "style": st["id"],
        "pieces": pieces,
        "axes": N,
        "layers": len(roles),
        "radii": radii,
    }
