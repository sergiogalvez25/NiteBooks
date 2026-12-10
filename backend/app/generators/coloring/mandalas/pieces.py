"""Library of mandala pieces (ring motifs), drawn once per tile in tile space.

Tile space: ``u`` 0→1 across one repetition, ``v`` 0→1 from the inner to the outer
edge of the ring. Each piece is a function ``fn(t: Tile)`` that adds shapes to the
tile. Shapes added with style ``"f"`` are painted white before stroking, so they
cover what was drawn before them (layered petals, petals over the outer ring).

Rules every piece follows so the rotated copies stay symmetric and colourable:
- filled shapes ("f") stay inside 0 ≤ u ≤ 1, so neighbour copies never overlap;
- shapes that cross the tile edges (chains, interlaced arcs) are stroke-only ("s");
- inner details depend on ``t.d`` (0–4), which the composer caps by the real size
  of the tile, so small tiles stay simple.

Roles: ``feature`` (wide ring), ``band`` (thin ring), ``edge`` (can be the open
outer silhouette: closed shapes) and ``center``.
"""
from __future__ import annotations

import math
import random
from dataclasses import dataclass, field
from typing import Callable

from .geometry import Pt, Ring, Shape, circle, ellipse, polygon, polyline

TAU = 2 * math.pi


class Tile:
    def __init__(self, ring: Ring, rng: random.Random, detail: int):
        self.ring, self.rng, self.d = ring, rng, detail
        # real size (viewBox units) of the smaller side of the tile
        self.size = min(ring.h, max(ring.radius(0.5), 1.0) * ring.span)
        self.front: list[tuple[Shape, str]] = []
        self.back: list[tuple[Shape, str]] = []  # drawn first, shifted half a tile

    def add(self, shape: Shape, style: str = "s") -> None:
        self.front.append((shape, style))

    def add_back(self, shape: Shape, style: str = "f") -> None:
        self.back.append((shape, style))

    def asp(self, v: float = 0.5) -> float:
        return self.ring.aspect(v)

    def circle(self, cu: float, cv: float, rv: float) -> Shape:
        return circle(self.ring, cu, cv, rv)

    def local(self, cu: float, cv: float) -> "Local":
        return Local(self.ring, cu, cv)

    def chance(self, p: float) -> bool:
        return self.rng.random() < p


class Local:
    """Undistorted coordinates around (cu, cv): x, y in v-units (ring height), y outward."""

    def __init__(self, ring: Ring, cu: float, cv: float):
        self.cu, self.cv, self.a = cu, cv, ring.aspect(cv)

    def p(self, x: float, y: float) -> Pt:
        return self.cu + x / self.a, self.cv + y

    def polar(self, r: float, ang: float) -> Pt:
        return self.p(r * math.cos(ang), r * math.sin(ang))

    def arc(self, s: Shape, r: float, a0: float, a1: float, cx: float = 0.0, cy: float = 0.0, move: bool = False) -> Shape:
        n = max(1, math.ceil(abs(a1 - a0) / (math.pi / 2)))
        da = (a1 - a0) / n
        k = 4 / 3 * math.tan(da / 4)
        if move:
            s.M(*self.p(cx + r * math.cos(a0), cy + r * math.sin(a0)))
        for i in range(n):
            b0, b1 = a0 + i * da, a0 + (i + 1) * da
            x0, y0 = cx + r * math.cos(b0), cy + r * math.sin(b0)
            x1, y1 = cx + r * math.cos(b1), cy + r * math.sin(b1)
            s.C(*self.p(x0 - k * r * math.sin(b0), y0 + k * r * math.cos(b0)), *self.p(x1 + k * r * math.sin(b1), y1 - k * r * math.cos(b1)), *self.p(x1, y1))
        return s


def lens(t: Tile, p0: Pt, p1: Pt, wk: float, bias: float = 0.5) -> Shape:
    """Leaf/lens shape between two tile points; wk = half width relative to its length."""
    a = t.asp((p0[1] + p1[1]) / 2)
    dx, dy = (p1[0] - p0[0]) * a, p1[1] - p0[1]
    nx, ny = -dy * wk, dx * wk

    def P(f: float, side: float) -> Pt:
        return p0[0] + (dx * f + nx * side) / a, p0[1] + dy * f + ny * side

    b0, b1 = bias * 0.5, 0.5 + bias * 0.5
    s = Shape().M(*p0)
    s.C(*P(b0, 1.3), *P(b1, 1.3), *p1)
    s.C(*P(b1, -1.3), *P(b0, -1.3), *p0)
    return s.Z()


def smooth(points: list[Pt], closed: bool = False) -> Shape:
    """Catmull-Rom spline through the points."""
    pts = points + points[:3] if closed else [points[0]] + points + [points[-1]]
    s = Shape().M(*pts[1])
    last = len(pts) - 2 if not closed else len(points) + 1
    for i in range(1, last):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[i + 1], pts[i + 2]
        s.C(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, *p2)
    return s.Z() if closed else s


# ------------------------------------------------------------------ petal family
BULGE = {"round": 1.2, "pointed": 1.05, "lotus": 1.35, "notched": 1.15, "spike": 1.0, "ogee": 1.25}


def petal_shape(kind: str, uc: float, w: float, v0: float, v1: float) -> Shape:
    h = v1 - v0
    s = Shape().M(uc - w, v0)
    if kind == "round":
        s.C(uc - w * 1.2, v0 + h * 0.55, uc - w * 0.8, v1, uc, v1)
        s.C(uc + w * 0.8, v1, uc + w * 1.2, v0 + h * 0.55, uc + w, v0)
    elif kind == "pointed":
        s.C(uc - w * 1.05, v0 + h * 0.45, uc - w * 0.35, v1 - h * 0.18, uc, v1)
        s.C(uc + w * 0.35, v1 - h * 0.18, uc + w * 1.05, v0 + h * 0.45, uc + w, v0)
    elif kind == "lotus":
        s.C(uc - w * 1.35, v0 + h * 0.3, uc - w * 0.95, v0 + h * 0.78, uc, v1)
        s.C(uc + w * 0.95, v0 + h * 0.78, uc + w * 1.35, v0 + h * 0.3, uc + w, v0)
    elif kind == "notched":
        s.C(uc - w * 1.15, v0 + h * 0.55, uc - w * 0.85, v1, uc - w * 0.45, v1)
        s.C(uc - w * 0.15, v1, uc - w * 0.05, v1 - h * 0.06, uc, v1 - h * 0.16)
        s.C(uc + w * 0.05, v1 - h * 0.06, uc + w * 0.15, v1, uc + w * 0.45, v1)
        s.C(uc + w * 0.85, v1, uc + w * 1.15, v0 + h * 0.55, uc + w, v0)
    elif kind == "ogee":
        s.C(uc - w * 1.25, v0 + h * 0.35, uc - w * 1.0, v0 + h * 0.62, uc - w * 0.35, v0 + h * 0.8)
        s.C(uc - w * 0.12, v0 + h * 0.88, uc, v1 - h * 0.05, uc, v1)
        s.C(uc, v1 - h * 0.05, uc + w * 0.12, v0 + h * 0.88, uc + w * 0.35, v0 + h * 0.8)
        s.C(uc + w * 1.0, v0 + h * 0.62, uc + w * 1.25, v0 + h * 0.35, uc + w, v0)
    else:  # spike
        s.L(uc, v1).L(uc + w, v0)
    return s.Z()


def _petal_details(t: Tile, kind: str, uc: float, w: float, v0: float, v1: float, base: int = 1) -> None:
    h = v1 - v0
    d = t.d
    if d >= base:
        k = 0.62 if d < 3 else 0.68
        t.add(petal_shape(kind, uc, w, v0, v1).scale(k, uc, v0), "s")
        if d >= base + 2:
            t.add(petal_shape(kind, uc, w, v0, v1).scale(0.34, uc, v0), "s")
    if d >= base + 1 and h * t.ring.h > 60:
        choice = t.rng.random()
        if choice < 0.4:
            t.add(polyline([(uc, v0 + h * 0.7), (uc, v0 + h * 0.86)]))
        elif choice < 0.75:
            t.add(t.circle(uc, v0 + h * 0.8, min(0.05, w * t.asp(v0 + h * 0.8) * 0.3)))
    if d >= base + 3 and h * t.ring.h > 80:
        for f in (-0.55, 0.55):
            t.add(polyline([(uc + w * f * 0.35, v0 + h * 0.08), (uc + w * f, v0 + h * 0.45)]))


def make_petal(kind: str, layered: float = 0.5) -> Callable[[Tile], None]:
    def fn(t: Tile) -> None:
        w = 0.5 / BULGE[kind] * 0.98
        top = 1.0
        if t.d >= 2 and t.chance(layered):
            bk = t.rng.choice(["pointed", "round", "spike", kind])
            t.add_back(petal_shape(bk, 0.5, 0.5 / BULGE[bk] * 0.95, 0.0, 1.0), "f")
            if t.d >= 4:
                t.add_back(petal_shape(bk, 0.5, 0.5 / BULGE[bk] * 0.95, 0.0, 1.0).scale(0.55, 0.5, 0.0), "s")
            top = t.rng.uniform(0.72, 0.84)
        t.add(petal_shape(kind, 0.5, w, 0.0, top), "f")
        _petal_details(t, kind, 0.5, w, 0.0, top)

    return fn


def petal_layered(t: Tile) -> None:
    kind = t.rng.choice(["round", "pointed", "lotus"])
    w = 0.5 / BULGE[kind] * 0.98
    t.add(petal_shape(kind, 0.5, w, 0.0, 1.0), "f")
    n = 2 + t.d // 2
    for i in range(1, n):
        t.add(petal_shape(kind, 0.5, w, 0.0, 1.0).scale(1 - i / (n + 0.3), 0.5, 0.0), "s")


def lotus_double(t: Tile) -> None:
    """Wide lotus petals with a second row behind them."""
    t.add_back(petal_shape("pointed", 0.5, 0.47, 0.0, 1.0), "f")
    if t.d >= 2:
        t.add_back(petal_shape("pointed", 0.5, 0.47, 0.0, 1.0).scale(0.6, 0.5, 0.0), "s")
    w = 0.5 / BULGE["lotus"] * 0.98
    t.add(petal_shape("lotus", 0.5, w, 0.0, 0.78), "f")
    _petal_details(t, "lotus", 0.5, w, 0.0, 0.78)


# ------------------------------------------------------------------ nature
def leaf(t: Tile) -> None:
    w = 0.5 / 1.3 * 0.96
    s = Shape().M(0.5, 0.0)
    s.C(0.5 - w * 1.3, 0.3, 0.5 - w * 0.9, 0.85, 0.5, 1.0)
    s.C(0.5 + w * 0.9, 0.85, 0.5 + w * 1.3, 0.3, 0.5, 0.0)
    t.add(s.Z(), "f")
    t.add(polyline([(0.5, 0.0), (0.5, 0.9)]))
    width = t.ring.radius(0.5) * t.ring.span * w * 2
    n = min(t.d, int(t.size / 24), int(width / 14))
    for i in range(n):
        v = 0.3 + 0.5 * i / max(1, n)
        dv = 0.12 + 0.02 * (n - i)
        ww = w * (0.85 - 0.5 * (v - 0.18))
        t.add(polyline([(0.5 - ww * 0.75, v + dv), (0.5, v), (0.5 + ww * 0.75, v + dv)]))


def feather(t: Tile) -> None:
    s = Shape().M(0.5, 0.0)
    s.C(0.15, 0.2, 0.12, 0.7, 0.5, 1.0)
    s.C(0.88, 0.7, 0.85, 0.2, 0.5, 0.0)
    t.add(s.Z(), "f")
    width = t.ring.radius(0.5) * t.ring.span * 0.7
    if width >= 30:
        t.add(polyline([(0.5, 0.0), (0.5, 1.0)]))
    n = 0 if width < 30 else min(1 + t.d, int(t.ring.h * 0.6 / 26))
    for i in range(n):
        v = 0.12 + 0.6 * (i + 0.5) / n
        half = 0.3 * math.sin(math.pi * min(1.0, v * 1.05)) + 0.04
        t.add(Shape().M(0.5, v - 0.06).Q(0.5 - half * 0.6, v, 0.5 - half, v + 0.06))
        t.add(Shape().M(0.5, v - 0.06).Q(0.5 + half * 0.6, v, 0.5 + half, v + 0.06))


def fern(t: Tile) -> None:
    t.add(Shape().M(0.5, 0.0).C(0.5, 0.35, 0.52, 0.7, 0.5, 1.0))
    n = max(1, min(2 + t.d // 2, int(t.ring.h / 36)))
    for i in range(n):
        v = 0.12 + 0.72 * i / n
        size = 0.32 * (1 - 0.55 * i / n)
        for side in (-1, 1):
            tip = (0.5 + side * size * 1.2, v + size * 0.9)
            t.add(lens(t, (0.5, v), tip, 0.28), "f")
    t.add(lens(t, (0.5, 0.82), (0.5, 1.0), 0.3), "f")


def drop(t: Tile) -> None:
    def dr(k: float) -> Shape:
        w = 0.46 * k
        top = 1.0 * k
        s = Shape().M(0.5, top)
        s.C(0.5 + w * 0.25, top - 0.3 * k, 0.5 + w, 0.45 * k, 0.5 + w, 0.28 * k)
        s.C(0.5 + w, 0.05 * k, 0.5 + w * 0.55, 0.0, 0.5, 0.0)
        s.C(0.5 - w * 0.55, 0.0, 0.5 - w, 0.05 * k, 0.5 - w, 0.28 * k)
        s.C(0.5 - w, 0.45 * k, 0.5 - w * 0.25, top - 0.3 * k, 0.5, top)
        return s.Z()

    body = dr(1.0).scale(0.88, 0.5, 1.0)  # base at v≈0.12, tip on the outer edge
    t.add(body, "f")
    n = min(1 + t.d // 2, int(t.size / 40))
    for i in range(1, n + 1):
        t.add(body.scale(1 - i * 0.55 / n, 0.5, 0.24), "s")


def tulip(t: Tile) -> None:
    cup = Shape().M(0.26, 0.5)
    cup.C(0.2, 0.75, 0.26, 0.98, 0.34, 0.98).L(0.5, 0.8).L(0.66, 0.98)
    cup.C(0.74, 0.98, 0.8, 0.75, 0.74, 0.5).C(0.62, 0.4, 0.38, 0.4, 0.26, 0.5)
    t.add(Shape().M(0.5, 0.0).L(0.5, 0.44))
    t.add(lens(t, (0.5, 0.12), (0.2, 0.36), 0.3), "f")
    t.add(lens(t, (0.5, 0.12), (0.8, 0.36), 0.3), "f")
    t.add(cup.Z(), "f")
    if t.d >= 2:
        t.add(Shape().M(0.5, 0.5).L(0.5, 0.8))
    if t.d >= 3:
        t.add(Shape().M(0.34, 0.58).Q(0.36, 0.8, 0.42, 0.87))
        t.add(Shape().M(0.66, 0.58).Q(0.64, 0.8, 0.58, 0.87))


def lotus_flower(t: Tile) -> None:
    t.add(lens(t, (0.5, 0.12), (0.12, 0.72), 0.26), "f")
    t.add(lens(t, (0.5, 0.12), (0.88, 0.72), 0.26), "f")
    t.add(lens(t, (0.5, 0.1), (0.5, 0.97), 0.28), "f")
    t.add(Shape().M(0.3, 0.1).Q(0.5, -0.02, 0.7, 0.1))
    if t.d >= 2 and t.size >= 70:
        t.add(lens(t, (0.5, 0.2), (0.5, 0.78), 0.2))
    if t.d >= 3 and t.size >= 90:
        t.add(lens(t, (0.5, 0.18), (0.22, 0.62), 0.16))
        t.add(lens(t, (0.5, 0.18), (0.78, 0.62), 0.16))


def rosette(t: Tile) -> None:
    L = t.local(0.5, 0.5)
    n = t.rng.choice([5, 6, 8] if t.size >= 60 else [5, 6])
    R = min(0.46, 0.46 * t.asp(0.5))
    for i in range(n):
        a = math.pi / 2 + i * TAU / n
        t.add(lens(t, L.p(0, 0), L.polar(R, a), 0.34), "f")
    t.add(t.circle(0.5, 0.5, R * 0.26), "f")
    if t.d >= 3:
        for i in range(n):
            a = math.pi / 2 + i * TAU / n
            t.add(polyline([L.polar(R * 0.34, a), L.polar(R * 0.72, a)]))


def bubbles(t: Tile) -> None:
    a = t.asp(0.5)
    big = min(0.3, 0.3 * a)
    t.add(t.circle(0.5, 0.42, big), "f")
    sm = big * 0.42
    if t.size >= 45:
        t.add(t.circle(0.5 - min(0.33, 0.33 * a) / a, 0.84, sm), "f")
        t.add(t.circle(0.5 + min(0.33, 0.33 * a) / a, 0.84, sm), "f")
    if t.d >= 2:
        t.add(t.circle(0.5, 0.42, big * 0.55))
    if t.d >= 4:
        t.add(t.circle(0.5, 0.42, big * 0.2))


# ------------------------------------------------------------------ sun & stars
def spikes(t: Tile) -> None:
    if t.d >= 1:
        t.add_back(petal_shape("spike", 0.5, 0.5, 0.0, t.rng.uniform(0.62, 0.78)), "f")
    t.add(petal_shape("spike", 0.5, 0.5, 0.0, 1.0), "f")
    if t.d >= 2:
        t.add(petal_shape("spike", 0.5, 0.5, 0.0, 1.0).scale(0.55, 0.5, 0.0), "s")
    if t.d >= 4:
        t.add(polyline([(0.5, 0.6), (0.5, 0.85)]))


def flame(t: Tile) -> None:
    s = Shape().M(0.08, 0.0)
    s.C(0.05, 0.35, 0.4, 0.4, 0.3, 0.68).C(0.26, 0.8, 0.42, 0.88, 0.5, 1.0)
    s.C(0.58, 0.88, 0.74, 0.8, 0.7, 0.68).C(0.6, 0.4, 0.95, 0.35, 0.92, 0.0)
    t.add(s.Z(), "f")
    if t.d >= 1 and t.size >= 40:
        t.add(s.scale(0.55, 0.5, 0.0), "s")
    if t.d >= 3 and t.size >= 70:
        t.add(t.circle(0.5, 0.18, 0.06))


def star(t: Tile) -> None:
    L = t.local(0.5, 0.5)
    n = t.rng.choice([5, 6, 8])
    R = min(0.44, 0.44 * t.asp(0.5))
    inner = R * (0.5 if n > 5 else 0.42)
    pts = [L.polar(R if i % 2 == 0 else inner, math.pi / 2 + i * math.pi / n) for i in range(2 * n)]
    t.add(polygon(pts), "f")
    if t.d >= 1 and t.size >= 70:
        t.add(t.circle(0.5, 0.5, inner * 0.6))
    if t.d >= 3 and t.size >= 80:
        for i in range(n):
            t.add(polyline([L.polar(inner * 0.6, math.pi / 2 + i * TAU / n), L.polar(R * 0.92, math.pi / 2 + i * TAU / n)]))


def quatrefoil(t: Tile) -> None:
    L = t.local(0.5, 0.5)
    R = min(0.46, 0.46 * t.asp(0.5))
    r = R * 0.45
    dd = R - r
    s_ = (math.sqrt(2) * dd + math.sqrt(max(0.0, 2 * dd * dd - 4 * (dd * dd - r * r)))) / 2
    phi = math.atan2(s_ / math.sqrt(2), s_ / math.sqrt(2) - dd)
    s = Shape()
    for i in range(4):
        base = i * math.pi / 2
        cx, cy = dd * math.cos(base), dd * math.sin(base)
        L.arc(s, r, base - phi, base + phi, cx, cy, move=(i == 0))
    t.add(s.Z(), "f")
    if t.d >= 2:
        t.add(t.circle(0.5, 0.5, r * 0.55))
    if t.d >= 3:
        inner = Shape()
        for i in range(4):
            base = i * math.pi / 2
            L.arc(inner, r * 0.55, base - phi, base + phi, dd * 0.55 * math.cos(base), dd * 0.55 * math.sin(base), move=(i == 0))
        t.add(inner.Z())


def crescent(t: Tile) -> None:
    """Moon opening outwards, with a small star in its hollow."""
    L = t.local(0.5, 0.5)
    R = min(0.4, 0.4 * t.asp(0.5))
    off, r2 = R * 0.45, R * 0.85
    yi = (R * R - r2 * r2 + off * off) / (2 * off)
    xi = math.sqrt(max(0.0, R * R - yi * yi))
    a0 = math.atan2(yi, xi)
    s = Shape()
    L.arc(s, R, a0, -math.pi - a0, move=True)
    L.arc(s, r2, math.atan2(yi - off, -xi), math.atan2(yi - off, xi), 0.0, off)
    t.add(s.Z(), "f")
    if t.d >= 2:
        k = R * 0.24
        t.add(polygon([L.polar(k if i % 2 == 0 else k * 0.45, math.pi / 2 + i * math.pi / 5) for i in range(10)]) .shift(0, off * 0.9), "f")


def eye(t: Tile) -> None:
    s = Shape().M(0.06, 0.5).C(0.3, 0.9, 0.7, 0.9, 0.94, 0.5).C(0.7, 0.1, 0.3, 0.1, 0.06, 0.5)
    t.add(s.Z(), "f")
    t.add(t.circle(0.5, 0.5, 0.2))
    if t.d >= 2 and t.size >= 55:
        t.add(t.circle(0.5, 0.5, 0.08), "f")
    if t.d >= 3 and t.size >= 70:
        t.add(t.circle(0.5, 0.5, 0.32))


def heart(t: Tile) -> None:
    def hs() -> Shape:
        s = Shape().M(0.5, 0.06)
        s.C(0.22, 0.3, 0.06, 0.55, 0.16, 0.8).C(0.26, 0.98, 0.46, 0.96, 0.5, 0.76)
        s.C(0.54, 0.96, 0.74, 0.98, 0.84, 0.8).C(0.94, 0.55, 0.78, 0.3, 0.5, 0.06)
        return s.Z()

    t.add(hs(), "f")
    if t.d >= 1:
        t.add(hs().scale(0.6, 0.5, 0.25), "s")
    if t.d >= 3:
        t.add(hs().scale(0.28, 0.5, 0.2), "s")


def paisley(t: Tile) -> None:
    def half() -> Shape:
        s = Shape().M(0.44, 0.95)
        s.C(0.3, 0.86, 0.06, 0.66, 0.07, 0.38)
        s.C(0.08, 0.12, 0.4, 0.04, 0.45, 0.3)
        s.C(0.48, 0.47, 0.38, 0.6, 0.44, 0.95)
        return s.Z()

    a = half()
    t.add(a, "f")
    t.add(a.mirror(), "f")
    if t.d >= 1:
        for sh in (a, a.mirror()):
            t.add(sh.scale(0.55, 0.26 if sh is a else 0.74, 0.32))
    if t.d >= 3:
        t.add(t.circle(0.26, 0.3, 0.05), "f")
        t.add(t.circle(0.74, 0.3, 0.05), "f")


def spiral_scroll(t: Tile) -> None:
    def volute(cu: float, cv: float, sign: float) -> Shape:
        L = t.local(cu, cv)
        R = min(0.36, 0.36 * t.asp(cv))
        pts = []
        turns = 1.6 + 0.2 * min(t.d, 3)
        n = 22
        for i in range(n + 1):
            f = i / n
            ang = -math.pi / 2 + sign * f * turns * TAU
            pts.append(L.polar(R * (1 - 0.82 * f), ang))
        return smooth(pts)

    left = volute(0.27, 0.55, 1)
    t.add(left)
    t.add(left.mirror())
    t.add(Shape().M(0.27, 0.55 - min(0.36, 0.36 * t.asp(0.55))).Q(0.5, 0.05, 0.73, 0.55 - min(0.36, 0.36 * t.asp(0.55))))


# ------------------------------------------------------------------ architecture
def arch_gothic(t: Tile) -> None:
    def arch(k: float) -> Shape:
        a, b = 0.5 - 0.4 * k, 0.5 + 0.4 * k
        spring = 0.5 * k
        s = Shape().M(a, 0.0).L(a, spring)
        s.C(a, spring + 0.25 * k, 0.5 - 0.12 * k, 0.88 * k, 0.5, 1.0 * k)
        s.C(0.5 + 0.12 * k, 0.88 * k, b, spring + 0.25 * k, b, spring).L(b, 0.0)
        return s.Z()

    t.add(arch(1.0), "f")
    if t.d >= 1:
        t.add(arch(0.68), "s")
    if t.d >= 3:
        t.add(t.circle(0.5, 0.82, 0.06))
    if t.d >= 4:
        t.add(polyline([(0.5, 0.0), (0.5, 0.42)]))


def onion_dome(t: Tile) -> None:
    def dome(k: float) -> Shape:
        s = Shape().M(0.5 - 0.3 * k, 0.0).L(0.5 - 0.3 * k, 0.25 * k)
        s.C(0.5 - 0.3 * k, 0.4 * k, 0.5 - 0.44 * k, 0.5 * k, 0.5 - 0.3 * k, 0.68 * k)
        s.C(0.5 - 0.2 * k, 0.8 * k, 0.5 - 0.04 * k, 0.86 * k, 0.5, 1.0 * k)
        s.C(0.5 + 0.04 * k, 0.86 * k, 0.5 + 0.2 * k, 0.8 * k, 0.5 + 0.3 * k, 0.68 * k)
        s.C(0.5 + 0.44 * k, 0.5 * k, 0.5 + 0.3 * k, 0.4 * k, 0.5 + 0.3 * k, 0.25 * k).L(0.5 + 0.3 * k, 0.0)
        return s.Z()

    t.add(dome(1.0), "f")
    if t.d >= 1:
        t.add(dome(0.62), "s")
    if t.d >= 3 and t.size >= 50:
        t.add(t.circle(0.5, 0.8, 0.05), "f")


def keyhole(t: Tile) -> None:
    L = t.local(0.5, 0.62)
    r = min(0.22, 0.22 * t.asp(0.62))
    frame = Shape().M(0.12, 0.0).L(0.12, 0.62)
    frame.C(0.12, 0.92, 0.88, 0.92, 0.88, 0.62).L(0.88, 0.0)
    t.add(frame.Z(), "f")
    ang = math.asin(min(0.95, (0.1 * L.a) / r))
    s = Shape().M(0.42, 0.1).L(*L.polar(r, -math.pi / 2 - ang))
    L.arc(s, r, -math.pi / 2 - ang, -math.pi / 2 + ang - TAU)
    s.L(0.58, 0.1)
    t.add(s.Z(), "f" if t.d < 2 else "s")


# ------------------------------------------------------------------ geometric
def diamonds(t: Tile) -> None:
    t.add(polygon([(0.5, 0.0), (1.0, 0.5), (0.5, 1.0), (0.0, 0.5)]), "f")
    if t.d >= 1:
        t.add(polygon([(0.5, 0.2), (0.8, 0.5), (0.5, 0.8), (0.2, 0.5)]))
    if t.d >= 3:
        t.add(t.circle(0.5, 0.5, 0.08), "f")


def lattice(t: Tile) -> None:
    rows = 2 if t.ring.h > 60 and t.d >= 2 else 1
    for r in range(rows):
        v0, v1 = r / rows, (r + 1) / rows
        t.add(polyline([(0.0, v0), (1.0, v1)]))
        t.add(polyline([(0.0, v1), (1.0, v0)]))
    if t.d >= 3:
        t.add(t.circle(0.5, 0.5 / rows, 0.06), "f")


def hexagons(t: Tile) -> None:
    L = t.local(0.5, 0.5)
    R = min(0.48, 0.48 * t.asp(0.5) / 0.866)
    pts = [L.polar(R, math.pi / 2 + i * TAU / 6) for i in range(6)]
    t.add(polygon(pts), "f")
    if t.d >= 2:
        t.add(polygon([L.polar(R * 0.55, math.pi / 2 + i * TAU / 6) for i in range(6)]))
    if t.d >= 4:
        for i in range(0, 6, 2):
            t.add(polyline([L.polar(R * 0.55, math.pi / 2 + i * TAU / 6), L.polar(R, math.pi / 2 + i * TAU / 6)]))


def triangles(t: Tile) -> None:
    t.add(polyline([(0.0, 0.0), (0.5, 1.0), (1.0, 0.0)]))
    if t.d >= 1:
        t.add(polygon([(0.5, 0.0), (0.75, 0.5), (0.25, 0.5)]), "f")
    if t.d >= 3:
        t.add(t.circle(0.5, 0.72, 0.07))


def zigzag(t: Tile) -> None:
    t.add(polyline([(0.0, 0.08), (0.5, 0.92), (1.0, 0.08)]))
    if t.d >= 2:
        t.add(polyline([(0.0, 0.5), (0.5, 0.08), (1.0, 0.5)]))
    if t.d >= 3:
        t.add(t.circle(0.5, 0.3, 0.07), "f")


def battlements(t: Tile) -> None:
    t.add(polyline([(0.0, 0.22), (0.25, 0.22), (0.25, 0.78), (0.75, 0.78), (0.75, 0.22), (1.0, 0.22)]))
    if t.d >= 2:
        t.add(t.circle(0.5, 0.5, 0.12))
    if t.d >= 3:
        t.add(t.circle(0.0, 0.62, 0.08))


def meander(t: Tile) -> None:
    t.add(polyline([(0.0, 0.1), (1.0, 0.1)]))
    t.add(polyline([(0.82, 0.1), (0.82, 0.9), (0.18, 0.9), (0.18, 0.36), (0.6, 0.36), (0.6, 0.66), (0.4, 0.66)]))


def comb(t: Tile) -> None:
    t.add(polyline([(0.5, 0.0), (0.5, 1.0)]))
    if t.d >= 2 and t.size >= 35:
        t.add(t.circle(0.0, 0.5, 0.16), "f")
    if t.d >= 3 and t.ring.radius(0.5) * t.ring.span >= 48:
        t.add(polyline([(0.5, 0.0), (0.5, 1.0)]).shift(0.12))
        t.add(polyline([(0.5, 0.0), (0.5, 1.0)]).shift(-0.12))


# ------------------------------------------------------------------ bands
def beads(t: Tile) -> None:
    r = min(0.36, 0.36 * t.asp(0.5))
    t.add(t.circle(0.5, 0.5, r), "f")
    if t.d >= 2:
        t.add(t.circle(0.0, 0.5, r * 0.35), "f")
    if t.d >= 4:
        t.add(t.circle(0.5, 0.5, r * 0.45))


def beads_alt(t: Tile) -> None:
    r = min(0.36, 0.36 * t.asp(0.5) / 0.6)
    t.add(t.circle(0.3, 0.5, r), "f")
    t.add(t.circle(0.78, 0.5, r * 0.45), "f")
    if t.d >= 3:
        t.add(t.circle(0.3, 0.5, r * 0.45))


def dots(t: Tile) -> None:
    t.add(t.circle(0.5, 0.5, min(0.3, 0.3 * t.asp(0.5))), "f")


def waves(t: Tile) -> None:
    def wave(phase: float, amp: float) -> Shape:
        c = 0.5
        s = Shape().M(0.0, c)
        s.C(0.18, c + amp * phase, 0.32, c + amp * phase, 0.5, c)
        s.C(0.68, c - amp * phase, 0.82, c - amp * phase, 1.0, c)
        return s

    t.add(wave(1, 0.55))
    if t.d >= 1:
        t.add(wave(-1, 0.55))
    if t.d >= 3:
        t.add(t.circle(0.25, 0.5, 0.06), "f")
        t.add(t.circle(0.75, 0.5, 0.06), "f")


def rope(t: Tile) -> None:
    t.add(Shape().M(0.0, 0.0).C(0.45, 0.0, 0.55, 1.0, 1.0, 1.0))
    if t.d >= 2:
        t.add(Shape().M(0.5, 0.0).C(0.7, 0.0, 0.8, 0.5, 1.0, 0.5))
        t.add(Shape().M(0.0, 0.5).C(0.2, 0.5, 0.3, 1.0, 0.5, 1.0))


def chain(t: Tile) -> None:
    t.add(ellipse(0.5, 0.5, 0.64, 0.34))
    if t.d >= 2 and t.size >= 50:
        t.add(ellipse(0.5, 0.5, 0.3, 0.14))


def interlaced_arches(t: Tile) -> None:
    def arch(v0: float, top: float) -> Shape:
        return Shape().M(0.0, v0).C(0.0, v0 + (top - v0) * 1.33, 2.0, v0 + (top - v0) * 1.33, 2.0, v0)

    t.add(arch(0.0, 0.95))
    if t.d >= 2 and t.size >= 60:
        t.add(arch(0.0, 0.6))
    if t.d >= 3:
        t.add(t.circle(1.0, 0.25, 0.08))


def interlaced_circles(t: Tile) -> None:
    # not tangent to the ring edges: tangency leaves slivers nobody can colour
    t.add(ellipse(0.5, 0.5, 0.45 / t.asp(0.5), 0.45))
    if t.d >= 3 and t.size >= 60:
        t.add(t.circle(0.5, 0.5, 0.16))


def scallops(t: Tile) -> None:
    def arc(v0: float, top: float) -> Shape:
        return Shape().M(0.0, v0).C(0.0, v0 + (top - v0) * 1.33, 1.0, v0 + (top - v0) * 1.33, 1.0, v0)

    t.add(arc(0.0, 1.0))
    n = max(1, min(1 + t.d // 2, int(t.size / 24)))
    for i in range(1, n):
        t.add(arc(0.0, 1.0 - i * 0.7 / n))
    if t.d >= 2 and t.size >= 50:
        t.add(t.circle(0.0, 0.66, 0.1), "f")


def scales(t: Tile) -> None:
    def arc(u0: float, v0: float, top: float) -> Shape:
        return Shape().M(u0, v0).C(u0, v0 + (top - v0) * 1.33, u0 + 1.0, v0 + (top - v0) * 1.33, u0 + 1.0, v0)

    # the upper row stops short of the outer circle: tangency leaves slivers
    t.add(arc(0.0, 0.0, 0.45))
    t.add(arc(-0.5, 0.45, 0.9))
    if t.d >= 3 and t.size >= 50:
        t.add(arc(0.0, 0.0, 0.28))
        t.add(arc(-0.5, 0.45, 0.72))


# ------------------------------------------------------------------ registry
@dataclass
class Piece:
    id: str
    name: str
    fn: Callable[[Tile], None]
    roles: set[str]
    asp: float  # preferred tile width / height
    spill: bool = False  # closed filled shapes that may overlap the outer ring
    min_h: float = 0.0  # minimum ring height (viewBox units)
    tags: set[str] = field(default_factory=set)


def _p(id: str, name: str, fn, roles: str, asp: float, spill: bool = False, min_h: float = 0.0) -> Piece:
    return Piece(id, name, fn, set(roles.split()), asp, spill, min_h)


PIECES: dict[str, Piece] = {
    p.id: p
    for p in [
        _p("petal_round", "Pétalos redondos", make_petal("round"), "feature edge center band", 0.8, True),
        _p("petal_pointed", "Pétalos de punta", make_petal("pointed"), "feature edge center band", 0.62, True),
        _p("petal_lotus", "Pétalos de loto", make_petal("lotus", 0.7), "feature edge center", 0.85, True),
        _p("petal_notched", "Pétalos de corazón", make_petal("notched"), "feature edge center", 0.8, True),
        _p("petal_ogee", "Pétalos ojivales", make_petal("ogee"), "feature edge center", 0.7, True),
        _p("petal_layered", "Pétalos anidados", petal_layered, "feature edge center", 0.75, True, 45),
        _p("lotus_double", "Loto doble", lotus_double, "feature edge", 0.95, True, 50),
        _p("leaf", "Hojas", leaf, "feature edge center", 0.55, True, 40),
        _p("feather", "Plumas", feather, "feature edge", 0.45, True, 55),
        _p("fern", "Helechos", fern, "feature", 0.6, False, 75),
        _p("drop", "Gotas", drop, "feature edge center band", 0.62, True),
        _p("tulip", "Tulipanes", tulip, "feature", 0.75, False, 55),
        _p("lotus_flower", "Flor de loto", lotus_flower, "feature", 1.1, False, 55),
        _p("rosette", "Rosetas", rosette, "feature band", 1.0, False, 38),
        _p("bubbles", "Burbujas", bubbles, "feature band", 0.9, False, 35),
        _p("spikes", "Rayos", spikes, "feature edge center band", 0.5, True),
        _p("flame", "Llamas", flame, "feature edge", 0.55, True, 40),
        _p("star", "Estrellas", star, "feature band", 1.0, False, 30),
        _p("quatrefoil", "Cuadrifolios", quatrefoil, "feature band", 1.0, False, 30),
        _p("crescent", "Lunas", crescent, "feature", 1.0, False, 40),
        _p("eye", "Almendras", eye, "feature band", 1.6, False, 28),
        _p("heart", "Corazones", heart, "feature edge center", 0.9, True, 35),
        _p("paisley", "Cachemir", paisley, "feature", 1.5, False, 50),
        _p("spiral_scroll", "Volutas", spiral_scroll, "feature band", 1.6, False, 35),
        _p("arch_gothic", "Arcos ojivales", arch_gothic, "feature edge", 0.8, True, 40),
        _p("onion_dome", "Cúpulas", onion_dome, "feature edge", 0.8, True, 45),
        _p("keyhole", "Ventanas", keyhole, "feature", 0.75, False, 50),
        _p("diamonds", "Rombos", diamonds, "feature band", 0.9),
        _p("lattice", "Celosía", lattice, "feature band", 1.0),
        _p("hexagons", "Hexágonos", hexagons, "feature band", 1.0, False, 28),
        _p("triangles", "Triángulos", triangles, "band feature", 0.9),
        _p("zigzag", "Zigzag", zigzag, "band", 0.75),
        _p("battlements", "Almenas", battlements, "band", 1.0),
        _p("meander", "Greca", meander, "band", 1.5, False, 22),
        _p("comb", "Peine", comb, "band", 0.55),
        _p("beads", "Cuentas", beads, "band", 1.0),
        _p("beads_alt", "Cuentas alternas", beads_alt, "band", 1.6),
        _p("dots", "Puntos", dots, "band", 1.1),
        _p("waves", "Ondas", waves, "band", 2.2),
        _p("rope", "Cordón", rope, "band", 0.9),
        _p("chain", "Cadena", chain, "band", 1.6, False, 30),
        _p("interlaced_arches", "Arcos entrelazados", interlaced_arches, "band feature", 1.0),
        _p("interlaced_circles", "Círculos entrelazados", interlaced_circles, "feature center band", 0.55),
        _p("scallops", "Festones", scallops, "band feature edge", 1.25),
        _p("scales", "Escamas", scales, "band feature", 0.85),
    ]
}
