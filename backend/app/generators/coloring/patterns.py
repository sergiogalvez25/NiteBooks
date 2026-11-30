"""Geometric pattern generator: tessellations with zentangle-style fills inside a shape."""
from __future__ import annotations

import math
import random

from app.core.rng import make_rng

TILINGS = ("hexagon", "triangle", "square", "scales", "circles")
SHAPES = ("none", "circle", "heart", "star", "square")
W = 1000.0


def _f(v: float) -> str:
    return f"{v:.1f}".rstrip("0").rstrip(".")


def poly(points: list[tuple[float, float]]) -> str:
    return "M" + "L".join(f"{_f(x)} {_f(y)}" for x, y in points) + "Z"


def _scale(points, k):
    cx = sum(p[0] for p in points) / len(points)
    cy = sum(p[1] for p in points) / len(points)
    return [(cx + (x - cx) * k, cy + (y - cy) * k) for x, y in points], (cx, cy)


def _clip_line(points, p0, d):
    """Intersect the infinite line p0 + t·d with a convex polygon; returns a segment or None."""
    tmin, tmax = -1e9, 1e9
    n = len(points)
    for i in range(n):
        a, b = points[i], points[(i + 1) % n]
        ex, ey = b[0] - a[0], b[1] - a[1]
        nx, ny = ey, -ex  # outward or inward normal depending on winding
        cx = sum(p[0] for p in points) / n
        cy = sum(p[1] for p in points) / n
        if nx * (cx - a[0]) + ny * (cy - a[1]) < 0:
            nx, ny = -nx, -ny  # make it point inwards
        denom = nx * d[0] + ny * d[1]
        num = nx * (p0[0] - a[0]) + ny * (p0[1] - a[1])
        if abs(denom) < 1e-9:
            if num < 0:
                return None
            continue
        t = -num / denom
        if denom > 0:
            tmin = max(tmin, t)
        else:
            tmax = min(tmax, t)
    if tmin >= tmax:
        return None
    return (p0[0] + d[0] * tmin, p0[1] + d[1] * tmin), (p0[0] + d[0] * tmax, p0[1] + d[1] * tmax)


def zentangle(points, rng: random.Random, density: int) -> list[str]:
    """Decorate a convex tile."""
    out = [poly(points)]
    kind = rng.choice(["concentric", "stripes", "dots", "star", "none", "concentric", "stripes"][: 4 + min(3, density)])
    if kind == "concentric":
        for k in (0.66, 0.36)[: 1 + (density >= 3)]:
            inner, _ = _scale(points, k)
            out.append(poly(inner))
    elif kind == "stripes":
        _, (cx, cy) = _scale(points, 1)
        ang = rng.choice([0, math.pi / 4, math.pi / 2, -math.pi / 4])
        d = (math.cos(ang), math.sin(ang))
        nrm = (-d[1], d[0])
        size = max(math.hypot(x - cx, y - cy) for x, y in points)
        gap = max(6.0, size / (2.5 + density))
        k = -size
        while k <= size:
            seg = _clip_line(points, (cx + nrm[0] * k, cy + nrm[1] * k), d)
            if seg:
                (x0, y0), (x1, y1) = seg
                out.append(f"M{_f(x0)} {_f(y0)}L{_f(x1)} {_f(y1)}")
            k += gap
    elif kind == "dots":
        _, (cx, cy) = _scale(points, 1)
        size = min(math.hypot(x - cx, y - cy) for x, y in points)
        r = max(3.0, size * 0.22)
        out.append(f"M{_f(cx + r)} {_f(cy)}A{_f(r)} {_f(r)} 0 1 0 {_f(cx - r)} {_f(cy)}A{_f(r)} {_f(r)} 0 1 0 {_f(cx + r)} {_f(cy)}Z")
        if density >= 3:
            r2 = r * 1.8
            out.append(f"M{_f(cx + r2)} {_f(cy)}A{_f(r2)} {_f(r2)} 0 1 0 {_f(cx - r2)} {_f(cy)}A{_f(r2)} {_f(r2)} 0 1 0 {_f(cx + r2)} {_f(cy)}Z")
    elif kind == "star":
        _, (cx, cy) = _scale(points, 1)
        for x, y in points:
            out.append(f"M{_f(cx)} {_f(cy)}L{_f(x)} {_f(y)}")
    return out


def tiles(tiling: str, w: float, h: float, s: float) -> list[list[tuple[float, float]]]:
    out = []
    if tiling == "square":
        for y in range(int(h // s) + 2):
            for x in range(int(w // s) + 2):
                x0, y0 = x * s - s / 2, y * s - s / 2
                out.append([(x0, y0), (x0 + s, y0), (x0 + s, y0 + s), (x0, y0 + s)])
    elif tiling == "triangle":
        th = s * math.sqrt(3) / 2
        for row in range(int(h // th) + 2):
            for col in range(int(w // (s / 2)) + 3):
                x0 = col * s / 2 - s
                y0 = row * th - th / 2
                up = (col + row) % 2 == 0
                if up:
                    out.append([(x0, y0 + th), (x0 + s / 2, y0), (x0 + s, y0 + th)])
                else:
                    out.append([(x0, y0), (x0 + s, y0), (x0 + s / 2, y0 + th)])
    else:  # hexagon (also base for others)
        r = s / 2
        hw = math.sqrt(3) * r
        for row in range(int(h // (1.5 * r)) + 3):
            for col in range(int(w // hw) + 3):
                cx = col * hw + (hw / 2 if row % 2 else 0) - hw / 2
                cy = row * 1.5 * r - r
                out.append([(cx + r * math.cos(math.pi / 6 + k * math.pi / 3), cy + r * math.sin(math.pi / 6 + k * math.pi / 3)) for k in range(6)])
    return out


def shape_path(shape: str, w: float, h: float) -> str | None:
    cx, cy = w / 2, h / 2
    m = min(w, h) * 0.46
    if shape == "circle":
        return f"M{_f(cx + m)} {_f(cy)}A{_f(m)} {_f(m)} 0 1 0 {_f(cx - m)} {_f(cy)}A{_f(m)} {_f(m)} 0 1 0 {_f(cx + m)} {_f(cy)}Z"
    if shape == "square":
        return poly([(cx - m, cy - m), (cx + m, cy - m), (cx + m, cy + m), (cx - m, cy + m)])
    if shape == "star":
        pts = []
        for i in range(10):
            r = m if i % 2 == 0 else m * 0.45
            a = math.pi * i / 5 - math.pi / 2
            pts.append((cx + r * math.cos(a), cy + 0.08 * m + r * math.sin(a)))
        return poly(pts)
    if shape == "heart":
        s = m / 0.9
        return (
            f"M{_f(cx)} {_f(cy + 0.85 * s)}"
            f"C{_f(cx - 0.95 * s)} {_f(cy + 0.25 * s)} {_f(cx - 1.0 * s)} {_f(cy - 0.55 * s)} {_f(cx - 0.5 * s)} {_f(cy - 0.62 * s)}"
            f"C{_f(cx - 0.2 * s)} {_f(cy - 0.66 * s)} {_f(cx)} {_f(cy - 0.45 * s)} {_f(cx)} {_f(cy - 0.3 * s)}"
            f"C{_f(cx)} {_f(cy - 0.45 * s)} {_f(cx + 0.2 * s)} {_f(cy - 0.66 * s)} {_f(cx + 0.5 * s)} {_f(cy - 0.62 * s)}"
            f"C{_f(cx + 1.0 * s)} {_f(cy - 0.55 * s)} {_f(cx + 0.95 * s)} {_f(cy + 0.25 * s)} {_f(cx)} {_f(cy + 0.85 * s)}Z"
        )
    return None


def generate(params: dict, seed: int) -> dict:
    rng = make_rng(seed)
    tiling = params.get("tiling", "hexagon")
    if tiling not in TILINGS:
        tiling = "hexagon"
    shape = params.get("shape", "circle")
    if shape not in SHAPES:
        shape = "none"
    density = max(1, min(5, int(params.get("density", 3))))
    aspect = float(params.get("aspect", 0.77)) or 0.77
    w = W
    h = W / max(0.3, min(3.0, aspect))
    s = 230 - density * 32
    paths: list[str] = []
    if tiling == "scales":
        r = s / 2
        for row in range(int(h // (r * 0.55)) + 3):
            for col in range(int(w // s) + 3):
                cx = col * s + (r if row % 2 else 0) - r
                cy = row * r * 0.55
                paths.append(f"M{_f(cx - r)} {_f(cy)}A{_f(r)} {_f(r)} 0 0 0 {_f(cx + r)} {_f(cy)}")
                if density >= 3:
                    paths.append(f"M{_f(cx - r * 0.6)} {_f(cy)}A{_f(r * 0.6)} {_f(r * 0.6)} 0 0 0 {_f(cx + r * 0.6)} {_f(cy)}")
    elif tiling == "circles":
        r = s / 2
        for row in range(int(h // (r * 0.866)) + 3):
            for col in range(int(w // r) + 3):
                cx = col * r + (r / 2 if row % 2 else 0) - r
                cy = row * r * 0.866 - r
                paths.append(f"M{_f(cx + r)} {_f(cy)}A{_f(r)} {_f(r)} 0 1 0 {_f(cx - r)} {_f(cy)}A{_f(r)} {_f(r)} 0 1 0 {_f(cx + r)} {_f(cy)}Z")
    else:
        for t in tiles(tiling, w, h, s):
            paths.extend(zentangle(t, rng, density))
    clip = shape_path(shape, w, h)
    return {"source": "pattern", "viewBox": [0, 0, w, h], "paths": paths, "clip": clip, "outline": clip, "tiling": tiling, "shape": shape}
