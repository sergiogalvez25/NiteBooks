"""Tile geometry for mandala rings.

Every ring motif is drawn once in *tile space*: ``u`` runs across one repetition
(0 → 1, left to right) and ``v`` runs from the inner edge of the ring (0) to its
outer edge (1). :class:`Ring` bends that rectangle into an annular sector, and the
renderer repeats the sector ``reps`` times around the centre.

Shapes are stored as cubic Béziers in tile space. Warping a cubic is done by
splitting it into short pieces and turning each one into a cubic Hermite curve
with the exact end points and tangents of the warped curve. The error stays far
below the line width. Output paths only use the absolute commands M, L, C and Z,
so they are easy to rasterize for quality checks.
"""
from __future__ import annotations

import math
from typing import Callable, Iterable

SIZE = 1000.0
C = SIZE / 2
K = 0.5522847498  # cubic approximation of a quarter circle

Pt = tuple[float, float]


def fmt(v: float) -> str:
    s = f"{v:.1f}"
    if s.endswith(".0"):
        s = s[:-2]
    return "0" if s == "-0" else s


class Ring:
    """Annular sector of one repetition: radii r0..r1, `reps` copies around the centre."""

    def __init__(self, r0: float, r1: float, reps: int, phase: float = 0.0):
        self.r0, self.r1, self.reps, self.phase = float(r0), float(r1), int(reps), float(phase)
        self.span = 2 * math.pi / self.reps
        self.h = self.r1 - self.r0

    def radius(self, v: float) -> float:
        return self.r0 + self.h * v

    def theta(self, u: float) -> float:
        return -math.pi / 2 + (u - 0.5 + self.phase) * self.span

    def aspect(self, v: float = 0.5) -> float:
        """Real width / height of one tile unit at height v (u-units are wider outwards)."""
        return max(self.radius(v), 1e-6) * self.span / self.h

    def xy(self, u: float, v: float) -> Pt:
        r, t = self.radius(v), self.theta(u)
        return C + r * math.cos(t), C + r * math.sin(t)

    def jac(self, u: float, v: float, du: float, dv: float) -> Pt:
        r, t = self.radius(v), self.theta(u)
        dr, dt = self.h * dv, self.span * du
        ct, st = math.cos(t), math.sin(t)
        return ct * dr - r * st * dt, st * dr + r * ct * dt


def _bez(p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: float) -> Pt:
    m = 1 - t
    a, b, c, d = m * m * m, 3 * m * m * t, 3 * m * t * t, t * t * t
    return a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]


def _dbez(p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: float) -> Pt:
    m = 1 - t
    a, b, c = 3 * m * m, 6 * m * t, 3 * t * t
    return (
        a * (p1[0] - p0[0]) + b * (p2[0] - p1[0]) + c * (p3[0] - p2[0]),
        a * (p1[1] - p0[1]) + b * (p2[1] - p1[1]) + c * (p3[1] - p2[1]),
    )


class Shape:
    """A path in tile space made of cubic segments (lines and quadratics are elevated)."""

    def __init__(self) -> None:
        self.subs: list[tuple[Pt, list[tuple[Pt, Pt, Pt]], bool]] = []
        self._cur: Pt | None = None

    # --- building -------------------------------------------------------------
    def M(self, u: float, v: float) -> "Shape":
        self.subs.append(((u, v), [], False))
        self._cur = (u, v)
        return self

    def L(self, u: float, v: float) -> "Shape":
        p0 = self._cur
        assert p0 is not None
        self.subs[-1][1].append(((p0[0] + (u - p0[0]) / 3, p0[1] + (v - p0[1]) / 3), (p0[0] + 2 * (u - p0[0]) / 3, p0[1] + 2 * (v - p0[1]) / 3), (u, v)))
        self._cur = (u, v)
        return self

    def C(self, u1: float, v1: float, u2: float, v2: float, u: float, v: float) -> "Shape":
        self.subs[-1][1].append(((u1, v1), (u2, v2), (u, v)))
        self._cur = (u, v)
        return self

    def Q(self, uc: float, vc: float, u: float, v: float) -> "Shape":
        p0 = self._cur
        assert p0 is not None
        return self.C(p0[0] + 2 / 3 * (uc - p0[0]), p0[1] + 2 / 3 * (vc - p0[1]), u + 2 / 3 * (uc - u), v + 2 / 3 * (vc - v), u, v)

    def Z(self) -> "Shape":
        start, segs, _ = self.subs[-1]
        if segs and (abs(segs[-1][2][0] - start[0]) > 1e-9 or abs(segs[-1][2][1] - start[1]) > 1e-9):
            self.L(*start)
        self.subs[-1] = (start, self.subs[-1][1], True)
        self._cur = start
        return self

    def extend(self, other: "Shape") -> "Shape":
        self.subs.extend(other.subs)
        self._cur = other._cur
        return self

    # --- transforms (affine in tile space) -------------------------------------
    def map(self, f: Callable[[float, float], Pt]) -> "Shape":
        s = Shape()
        for start, segs, closed in self.subs:
            s.subs.append((f(*start), [(f(*a), f(*b), f(*c)) for a, b, c in segs], closed))
        s._cur = f(*self._cur) if self._cur else None
        return s

    def mirror(self, axis: float = 0.5) -> "Shape":
        return self.map(lambda u, v: (2 * axis - u, v))

    def shift(self, du: float = 0.0, dv: float = 0.0) -> "Shape":
        return self.map(lambda u, v: (u + du, v + dv))

    def scale(self, k: float, cu: float, cv: float, kv: float | None = None) -> "Shape":
        kv = k if kv is None else kv
        return self.map(lambda u, v: (cu + (u - cu) * k, cv + (v - cv) * kv))

    def points(self) -> Iterable[Pt]:
        for start, segs, _ in self.subs:
            yield start
            for a, b, c in segs:
                yield a
                yield b
                yield c

    # --- output -----------------------------------------------------------------
    def warp(self, ring: Ring, max_angle: float = math.pi / 14) -> str:
        out: list[str] = []
        for start, segs, closed in self.subs:
            x, y = ring.xy(*start)
            out.append(f"M{fmt(x)} {fmt(y)}")
            for p1, p2, p3 in segs:
                p0 = start
                us = (p0[0], p1[0], p2[0], p3[0])
                vs = (p0[1], p1[1], p2[1], p3[1])
                if p0[0] == p1[0] == p2[0] == p3[0]:
                    # radial straight line: stays straight
                    x, y = ring.xy(*p3)
                    out.append(f"L{fmt(x)} {fmt(y)}")
                    start = p3
                    continue
                ang = (max(us) - min(us)) * ring.span
                rad = (max(vs) - min(vs)) * ring.h / max(ring.radius(min(max(min(vs), 0), 1)), 20.0)
                n = max(1, math.ceil(max(ang, rad * 0.5) / max_angle))
                for i in range(n):
                    t0, t1 = i / n, (i + 1) / n
                    a = _bez(p0, p1, p2, p3, t0)
                    b = _bez(p0, p1, p2, p3, t1)
                    da = _dbez(p0, p1, p2, p3, t0)
                    db = _dbez(p0, p1, p2, p3, t1)
                    xa, ya = ring.xy(*a)
                    xb, yb = ring.xy(*b)
                    ja = ring.jac(a[0], a[1], da[0], da[1])
                    jb = ring.jac(b[0], b[1], db[0], db[1])
                    k = (t1 - t0) / 3
                    out.append(
                        f"C{fmt(xa + ja[0] * k)} {fmt(ya + ja[1] * k)} {fmt(xb - jb[0] * k)} {fmt(yb - jb[1] * k)} {fmt(xb)} {fmt(yb)}"
                    )
                start = p3
            if closed:
                out.append("Z")
        return "".join(out)


# ------------------------------------------------------------------ primitives (tile space)
def ellipse(cu: float, cv: float, ru: float, rv: float) -> Shape:
    s = Shape().M(cu + ru, cv)
    s.C(cu + ru, cv + rv * K, cu + ru * K, cv + rv, cu, cv + rv)
    s.C(cu - ru * K, cv + rv, cu - ru, cv + rv * K, cu - ru, cv)
    s.C(cu - ru, cv - rv * K, cu - ru * K, cv - rv, cu, cv - rv)
    s.C(cu + ru * K, cv - rv, cu + ru, cv - rv * K, cu + ru, cv)
    return s.Z()


def circle(ring: Ring, cu: float, cv: float, rv: float) -> Shape:
    """Round circle of radius rv (in v units) centred at (cu, cv), compensating the tile aspect."""
    return ellipse(cu, cv, rv / ring.aspect(cv), rv)


def polygon(pts: list[Pt]) -> Shape:
    s = Shape().M(*pts[0])
    for p in pts[1:]:
        s.L(*p)
    return s.Z()


def polyline(pts: list[Pt]) -> Shape:
    s = Shape().M(*pts[0])
    for p in pts[1:]:
        s.L(*p)
    return s


def full_circle(r: float) -> str:
    """Whole circle of radius r around the centre (4 cubics)."""
    k = r * K
    return (
        f"M{fmt(C + r)} {fmt(C)}"
        f"C{fmt(C + r)} {fmt(C + k)} {fmt(C + k)} {fmt(C + r)} {fmt(C)} {fmt(C + r)}"
        f"C{fmt(C - k)} {fmt(C + r)} {fmt(C - r)} {fmt(C + k)} {fmt(C - r)} {fmt(C)}"
        f"C{fmt(C - r)} {fmt(C - k)} {fmt(C - k)} {fmt(C - r)} {fmt(C)} {fmt(C - r)}"
        f"C{fmt(C + k)} {fmt(C - r)} {fmt(C + r)} {fmt(C - k)} {fmt(C + r)} {fmt(C)}Z"
    )
