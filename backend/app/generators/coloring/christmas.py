"""Christmas line-art generator: original drawings built from simple shapes, without AI.

Every drawing is a main motif (tree, snowman, gifts, bells…) with a seed-driven variation and,
depending on the complexity (1–5), a background (falling snow, ground, frame) and decorations inside
the shapes (stripes, dots, zigzags) for adults.

Output (like the mandala and pattern generators) plus `styles`, one letter per path:
  s = stroke only, f = white fill + stroke (hides what is behind), u = part of a union (a run of
  consecutive `u` paths is drawn as one silhouette: the outer outline only).
"""
from __future__ import annotations

import math
import random

from app.core.rng import make_rng

MOTIFS = (
    "tree", "snowman", "gifts", "ornaments", "candycane", "bells", "snowflake",
    "stocking", "star", "house", "wreath", "candles", "gingerbread", "mug",
)
MOTIF_LABELS = {
    "tree": "Árbol de Navidad", "snowman": "Muñeco de nieve", "gifts": "Regalos", "ornaments": "Bolas de Navidad",
    "candycane": "Bastones de caramelo", "bells": "Campanas", "snowflake": "Copo de nieve", "stocking": "Calcetín navideño",
    "star": "Estrella", "house": "Casita de jengibre", "wreath": "Corona navideña", "candles": "Velas",
    "gingerbread": "Galleta de jengibre", "mug": "Taza de chocolate",
}
W = 1000.0
K = 0.5522847498


def _f(v: float) -> str:
    return f"{v:.1f}".rstrip("0").rstrip(".") if abs(v) >= 0.05 else "0"


# ------------------------------------------------------------------ path builder
class P:
    """Absolute path made of M/L/C/Q/Z, so it can be rotated or moved point by point."""

    def __init__(self) -> None:
        self.ops: list[tuple[str, list[tuple[float, float]]]] = []

    def M(self, x, y):
        self.ops.append(("M", [(x, y)]))
        return self

    def L(self, x, y):
        self.ops.append(("L", [(x, y)]))
        return self

    def C(self, x1, y1, x2, y2, x, y):
        self.ops.append(("C", [(x1, y1), (x2, y2), (x, y)]))
        return self

    def Q(self, x1, y1, x, y):
        self.ops.append(("Q", [(x1, y1), (x, y)]))
        return self

    def Z(self):
        self.ops.append(("Z", []))
        return self

    def map(self, fn) -> "P":
        out = P()
        out.ops = [(c, [fn(p) for p in pts]) for c, pts in self.ops]
        return out

    def rot(self, cx: float, cy: float, ang: float) -> "P":
        ca, sa = math.cos(ang), math.sin(ang)
        return self.map(lambda p: (cx + (p[0] - cx) * ca - (p[1] - cy) * sa, cy + (p[0] - cx) * sa + (p[1] - cy) * ca))

    def d(self) -> str:
        return "".join(c + " ".join(f"{_f(x)} {_f(y)}" for x, y in pts) for c, pts in self.ops)


def ellipse(cx, cy, rx, ry) -> P:
    return (P().M(cx + rx, cy)
            .C(cx + rx, cy + K * ry, cx + K * rx, cy + ry, cx, cy + ry)
            .C(cx - K * rx, cy + ry, cx - rx, cy + K * ry, cx - rx, cy)
            .C(cx - rx, cy - K * ry, cx - K * rx, cy - ry, cx, cy - ry)
            .C(cx + K * rx, cy - ry, cx + rx, cy - K * ry, cx + rx, cy).Z())


def circle(cx, cy, r) -> P:
    return ellipse(cx, cy, r, r)


def rrect(x, y, w, h, r) -> P:
    r = max(0.0, min(r, w / 2, h / 2))
    k = r * (1 - K)
    return (P().M(x + r, y).L(x + w - r, y).C(x + w - k, y, x + w, y + k, x + w, y + r)
            .L(x + w, y + h - r).C(x + w, y + h - k, x + w - k, y + h, x + w - r, y + h)
            .L(x + r, y + h).C(x + k, y + h, x, y + h - k, x, y + h - r)
            .L(x, y + r).C(x, y + k, x + k, y, x + r, y).Z())


def polyp(pts) -> P:
    p = P().M(*pts[0])
    for q in pts[1:]:
        p.L(*q)
    return p.Z()


def line(a, b) -> P:
    return P().M(*a).L(*b)


def star_pts(cx, cy, R, r, n=5, rot=-math.pi / 2):
    return [(cx + (R if i % 2 == 0 else r) * math.cos(rot + math.pi * i / n), cy + (R if i % 2 == 0 else r) * math.sin(rot + math.pi * i / n)) for i in range(2 * n)]


def leaf(bx, by, L, Wd, ang) -> P:
    """Pointed leaf from (bx, by), length L, width Wd, pointing at angle ang."""
    return P().M(bx, by).Q(bx + L / 2, by - Wd, bx + L, by).Q(bx + L / 2, by + Wd, bx, by).Z().rot(bx, by, ang)


def holly_leaf(bx, by, L, Wd, ang) -> P:
    tips_u = (0.2, 0.45, 0.7)
    top = [(u * L, -Wd / 2 * math.sin(math.pi * min(0.9, u + 0.1))) for u in tips_u]
    p = P().M(bx, by)
    prev = (0.0, 0.0)
    for t in top + [(L, 0.0)]:
        mx, my = (prev[0] + t[0]) / 2, (prev[1] + t[1]) / 2
        p.Q(bx + mx, by + my * 0.45, bx + t[0], by + t[1])
        prev = t
    bot = [(x, -y) for x, y in reversed(top)] + [(0.0, 0.0)]
    for t in bot:
        mx, my = (prev[0] + t[0]) / 2, (prev[1] + t[1]) / 2
        p.Q(bx + mx, by + my * 0.45, bx + t[0], by + t[1])
        prev = t
    return p.Z().rot(bx, by, ang)


# ------------------------------------------------------------------ fills (decorations)
def clip_line_convex(pts, p0, d):
    tmin, tmax = -1e9, 1e9
    n = len(pts)
    cx = sum(p[0] for p in pts) / n
    cy = sum(p[1] for p in pts) / n
    for i in range(n):
        a, b = pts[i], pts[(i + 1) % n]
        nx, ny = b[1] - a[1], -(b[0] - a[0])
        if nx * (cx - a[0]) + ny * (cy - a[1]) < 0:
            nx, ny = -nx, -ny
        den = nx * d[0] + ny * d[1]
        num = nx * (p0[0] - a[0]) + ny * (p0[1] - a[1])
        if abs(den) < 1e-9:
            if num < 0:
                return None
            continue
        t = -num / den
        if den > 0:
            tmin = max(tmin, t)
        else:
            tmax = min(tmax, t)
    if tmin >= tmax:
        return None
    return (p0[0] + d[0] * tmin, p0[1] + d[1] * tmin), (p0[0] + d[0] * tmax, p0[1] + d[1] * tmax)


def stripes_poly(pts, ang, gap) -> list[P]:
    d = (math.cos(ang), math.sin(ang))
    nrm = (-d[1], d[0])
    cx = sum(p[0] for p in pts) / len(pts)
    cy = sum(p[1] for p in pts) / len(pts)
    ext = max(math.hypot(p[0] - cx, p[1] - cy) for p in pts)
    out = []
    k = -int(ext / gap)
    while k * gap <= ext:
        if k:
            seg = clip_line_convex(pts, (cx + nrm[0] * k * gap, cy + nrm[1] * k * gap), d)
            if seg and math.dist(*seg) > gap * 0.4:
                out.append(line(*seg))
        k += 1
    return out


def inside_convex(pts, x, y, pad=0.0) -> bool:
    n = len(pts)
    cx = sum(p[0] for p in pts) / n
    cy = sum(p[1] for p in pts) / n
    for i in range(n):
        a, b = pts[i], pts[(i + 1) % n]
        nx, ny = b[1] - a[1], -(b[0] - a[0])
        ln = math.hypot(nx, ny) or 1
        nx, ny = nx / ln, ny / ln
        if nx * (cx - a[0]) + ny * (cy - a[1]) < 0:
            nx, ny = -nx, -ny
        if nx * (x - a[0]) + ny * (y - a[1]) < pad:
            return False
    return True


def dots_poly(pts, gap, r) -> list[P]:
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    out = []
    row = 0
    y = min(ys) + gap / 2
    while y < max(ys):
        x = min(xs) + gap / 2 + (gap / 2 if row % 2 else 0)
        while x < max(xs):
            if inside_convex(pts, x, y, r * 1.6):
                out.append(circle(x, y, r))
            x += gap
        y += gap * 0.87
        row += 1
    return out


def rect_pts(x, y, w, h):
    return [(x, y), (x + w, y), (x + w, y + h), (x, y + h)]


def zigzag(x0, x1, ya, yb, n) -> P:
    p = P().M(x0, ya)
    for i in range(1, n + 1):
        p.L(x0 + (x1 - x0) * i / n, yb if i % 2 else ya)
    return p


def wavy(x0, x1, y, amp, n) -> P:
    p = P().M(x0, y)
    step = (x1 - x0) / n
    for i in range(n):
        p.Q(x0 + step * (i + 0.5), y + (amp if i % 2 == 0 else -amp), x0 + step * (i + 1), y)
    return p


def deco_rect(cv, rng, x, y, w, h, level):
    """Decorates a rectangle (gift, stocking leg, mug…)."""
    pts = rect_pts(x, y, w, h)
    kind = rng.choice(["stripes", "dots", "diag", "zigzag", "stars"])
    s = min(w, h)
    if kind == "stripes":
        for q in stripes_poly(pts, 0, max(30, s / (3 + level))):
            cv.s(q)
    elif kind == "diag":
        for q in stripes_poly(pts, rng.choice([math.pi / 4, -math.pi / 4]), max(32, s / (2.5 + level))):
            cv.s(q)
    elif kind == "dots":
        for q in dots_poly(pts, max(40, s / (2 + level)), max(8, s / (14 + 2 * level))):
            cv.f(q)
    elif kind == "zigzag":
        n = max(1, min(2 + level // 2, int(h / 60)))
        bh = h / (n * 2 + 1)
        for i in range(n):
            yy = y + bh * (1 + 2 * i)
            cv.s(line((x, yy), (x + w, yy)))
            cv.s(line((x, yy + bh), (x + w, yy + bh)))
            cv.s(zigzag(x, x + w, yy, yy + bh, max(4, int(w / bh))))
    else:
        r = max(14, s / (5 + level))
        placed = []
        for _ in range(3 + level * 2):
            for _t in range(40):
                if w <= 2.6 * r or h <= 2.6 * r:
                    break
                px, py = rng.uniform(x + r * 1.3, x + w - r * 1.3), rng.uniform(y + r * 1.3, y + h - r * 1.3)
                if all(math.dist((px, py), q) > r * 2.4 for q in placed):
                    placed.append((px, py))
                    cv.f(polyp(star_pts(px, py, r, r * 0.45, rot=rng.uniform(0, 1))))
                    break


def deco_circle(cv, rng, cx, cy, R, level):
    """Bands with zigzags, dots and waves inside a ball."""
    n = 1 + min(3, level)
    edges = [cy - R + 2 * R * (i + 1) / (2 * n + 2) for i in range(2 * n + 1)]
    for i in range(0, len(edges) - 1, 2):
        ya, yb = edges[i], edges[i + 1]
        hw = min(math.sqrt(max(0, R * R - (ya - cy) ** 2)), math.sqrt(max(0, R * R - (yb - cy) ** 2)))
        for yy in (ya, yb):
            w2 = math.sqrt(max(0, R * R - (yy - cy) ** 2))
            cv.s(line((cx - w2, yy), (cx + w2, yy)))
        kind = rng.choice(["zigzag", "dots", "wave", "plain"] if level >= 4 else ["zigzag", "plain"])
        if kind == "zigzag" and hw > 20:
            cv.s(zigzag(cx - hw, cx + hw, ya, yb, max(4, int(2 * hw / (yb - ya)))))
        elif kind == "dots" and hw > 20:
            r = (yb - ya) * 0.22
            k = max(2, int(2 * hw / ((yb - ya) * 0.9)))
            for j in range(k):
                cv.f(circle(cx - hw + (2 * hw) * (j + 0.5) / k, (ya + yb) / 2, r))
        elif kind == "wave" and hw > 20:
            cv.s(wavy(cx - hw, cx + hw, (ya + yb) / 2, (yb - ya) * 0.3, max(4, int(2 * hw / (yb - ya)))))


# ------------------------------------------------------------------ canvas
class Canvas:
    def __init__(self) -> None:
        self.items: list[tuple[str, str]] = []

    def add(self, p: P, style: str) -> None:
        self.items.append((p.d(), style))

    def s(self, p: P) -> None:
        self.add(p, "s")

    def f(self, p: P) -> None:
        self.add(p, "f")

    def u(self, p: P) -> None:
        self.add(p, "u")

    def sep(self) -> None:
        """Ends a union run (an empty stroke path)."""
        self.add(P().M(0, 0), "s")


# ------------------------------------------------------------------ motifs
# Each motif draws inside a square box of side S centred at (cx, cy); its base rests on cy + S/2.

def m_tree(cv, rng, cx, cy, S, c):
    top, bot = cy - S / 2, cy + S / 2
    trunk_w, trunk_h = S * 0.12, S * 0.1
    cv.f(rrect(cx - trunk_w / 2, bot - trunk_h - S * 0.02, trunk_w, trunk_h, 6))
    if c >= 3:  # pot
        cv.f(polyp([(cx - S * 0.12, bot - S * 0.08), (cx + S * 0.12, bot - S * 0.08), (cx + S * 0.09, bot), (cx - S * 0.09, bot)]))
        cv.f(rrect(cx - S * 0.135, bot - S * 0.1, S * 0.27, S * 0.04, 5))
    tiers = 3 if c < 4 else 4
    base_y = bot - trunk_h - S * 0.01
    span = base_y - (top + S * 0.12)
    tier_list = []
    for i in range(tiers):  # bottom tier first
        b = base_y - i * span * 0.27
        a = b - span * (0.42 if i < tiers - 1 else 0.38)
        hw = S * (0.42 - i * (0.3 / tiers))
        tier_list.append((a, b, hw))
    for i, (a, b, hw) in enumerate(tier_list):
        p = P().M(cx, a).L(cx + hw, b)
        n = 4 + (tiers - i)
        step = 2 * hw / n
        for j in range(n):
            x0 = cx + hw - j * step
            p.Q(x0 - step / 2, b + S * 0.035, x0 - step, b)
        p.L(cx, a).Z()
        cv.f(p)
        tri = [(cx, a + 8), (cx + hw - 6, b - 4), (cx - hw + 6, b - 4)]
        if c >= 2:  # garland band
            y1, y2 = a + (b - a) * 0.55, a + (b - a) * 0.85
            w1 = hw * (y1 - a) / (b - a)
            w2 = hw * (y2 - a) / (b - a)
            sgn = rng.choice([-1, 1])
            ya, yb = (y1, y2) if sgn > 0 else (y2, y1)
            wa, wb = (w1, w2) if sgn > 0 else (w2, w1)
            for off in (0, S * 0.022):
                cv.s(P().M(cx - wa + 3, ya + off).Q(cx, (ya + yb) / 2 + (b - a) * 0.18 + off, cx + wb - 3, yb + off))
        n_orn = (2 if c == 1 else 3 + c // 2) - (1 if i == tiers - 1 else 0)
        placed = []
        r = S * (0.045 if c <= 2 else 0.034)
        for _ in range(n_orn):
            for _t in range(40):
                x = rng.uniform(cx - hw, cx + hw)
                y = rng.uniform(a + (b - a) * 0.35, b - r)
                if inside_convex(tri, x, y, r * 0.6) and all(math.dist((x, y), q) > r * 2.6 for q in placed):
                    placed.append((x, y))
                    cv.f(circle(x, y, r))
                    if c >= 4:
                        cv.s(line((x - r, y), (x + r, y)))
                    break
    sr = S * 0.08
    sy = tier_list[-1][0] - sr * 0.55
    cv.f(polyp(star_pts(cx, sy, sr, sr * 0.45)))
    if c >= 3:
        cv.s(polyp(star_pts(cx, sy + sr * 0.05, sr * 0.5, sr * 0.22)))
    if c >= 3:  # gifts under the tree
        for side in (-1, 1):
            gw = S * rng.uniform(0.14, 0.18)
            gh = S * rng.uniform(0.1, 0.14)
            gx = cx + side * S * 0.3 - gw / 2
            gift(cv, rng, gx, bot - gh, gw, gh, c - 2)


def gift(cv, rng, x, y, w, h, c):
    lid_h = h * 0.2
    cv.f(rrect(x, y + lid_h * 0.6, w, h - lid_h * 0.6, 4))
    if c >= 2:
        deco_rect(cv, rng, x, y + lid_h * 0.6, w, h - lid_h * 0.6, c)
    rw = w * 0.16
    cv.f(polyp(rect_pts(cx := x + w / 2 - rw / 2, y + lid_h, rw, h - lid_h)))
    cv.f(rrect(x - w * 0.05, y, w * 1.1, lid_h, 4))
    cv.f(polyp(rect_pts(cx, y, rw, lid_h)))
    # bow
    bx, by = x + w / 2, y
    bw = w * 0.28
    for side in (-1, 1):
        cv.f(P().M(bx, by).C(bx + side * bw * 0.2, by - bw * 1.0, bx + side * bw * 1.3, by - bw * 0.9, bx + side * bw * 0.9, by - bw * 0.1).Q(bx + side * bw * 0.5, by + bw * 0.05, bx, by).Z())
    cv.f(ellipse(bx, by - bw * 0.08, bw * 0.18, bw * 0.15))


def m_gifts(cv, rng, cx, cy, S, c):
    bot = cy + S / 2
    if c <= 1:
        gift(cv, rng, cx - S * 0.32, bot - S * 0.6, S * 0.64, S * 0.6, 1)
        return
    # back gifts, then the big one in front
    gift(cv, rng, cx - S * 0.46, bot - S * 0.62, S * 0.34, S * 0.36, c)
    gift(cv, rng, cx + S * 0.1, bot - S * 0.72, S * 0.36, S * 0.46, c)
    gift(cv, rng, cx - S * 0.26, bot - S * 0.44, S * 0.46, S * 0.44, c)
    if c >= 3:
        gift(cv, rng, cx + S * 0.2, bot - S * 0.22, S * 0.26, S * 0.22, c)


def ornament(cv, rng, cx, cy, R, c, hang_top=None):
    if hang_top is not None:
        cv.s(line((cx, hang_top), (cx, cy - R - R * 0.25)))
    cv.f(circle(cx, cy - R - R * 0.3, R * 0.1))
    cv.f(rrect(cx - R * 0.22, cy - R - R * 0.22, R * 0.44, R * 0.26, 3))
    cv.f(circle(cx, cy, R))
    if c >= 2:
        deco_circle(cv, rng, cx, cy, R, c)
    else:
        cv.s(P().M(cx - R * 0.55, cy - R * 0.45).Q(cx - R * 0.75, cy - R * 0.05, cx - R * 0.6, cy + R * 0.3))


def m_ornaments(cv, rng, cx, cy, S, c):
    top = cy - S / 2
    if c <= 1:
        ornament(cv, rng, cx, cy + S * 0.08, S * 0.34, c, top + S * 0.02)
        return
    # a ribbon across the top with three hanging balls
    cv.f(P().M(cx - S * 0.5, top + S * 0.02).Q(cx, top + S * 0.16, cx + S * 0.5, top + S * 0.02)
         .L(cx + S * 0.5, top + S * 0.07).Q(cx, top + S * 0.21, cx - S * 0.5, top + S * 0.07).Z())
    ornament(cv, rng, cx - S * 0.3, cy + S * 0.02, S * 0.17, c, top + S * 0.1)
    ornament(cv, rng, cx + S * 0.3, cy + S * 0.1, S * 0.17, c, top + S * 0.1)
    ornament(cv, rng, cx, cy + S * 0.2, S * 0.25, c, top + S * 0.14)
    for side in (-1, 1):
        cv.f(holly_leaf(cx, top + S * 0.12, S * 0.14, S * 0.07, math.pi / 2 + side * 1.1 + math.pi))
    for dx in (-1, 1, 0):
        cv.f(circle(cx + dx * S * 0.02, top + S * 0.1 + (S * 0.025 if dx == 0 else 0), S * 0.018))


def cane(cv, rng, hx, hy, rr, t, length, c, flip=1):
    """Candy cane: hook centred at (hx, hy) with radius rr, thickness t; shaft goes down `length`."""
    x_sh = hx + flip * rr
    cv.u(rrect(x_sh - t / 2, hy, t, length, t / 2))
    arc = P()
    a_end = math.pi + 0.35
    n = 18
    for i in range(n + 1):
        a = a_end * i / n
        x, y = hx + flip * (rr + t / 2) * math.cos(a), hy - (rr + t / 2) * math.sin(a)
        arc.M(x, y) if i == 0 else arc.L(x, y)
    ex, ey = hx + flip * rr * math.cos(a_end), hy - rr * math.sin(a_end)
    for i in range(n + 1):
        a = a_end * (n - i) / n
        arc.L(hx + flip * (rr - t / 2) * math.cos(a), hy - (rr - t / 2) * math.sin(a))
    arc.Z()
    cv.u(arc)
    cv.u(circle(ex, ey, t / 2))
    cv.u(circle(x_sh, hy, t / 2))
    cv.sep()
    gap = t * (1.1 if c <= 2 else 0.8)
    for q in stripes_poly(rect_pts(x_sh - t / 2, hy + t * 0.3, t, length - t * 0.8), -flip * 0.6, gap):
        cv.s(q)
    steps = int(a_end * rr / gap)
    for i in range(1, steps):
        a = a_end * i / steps
        cv.s(line((hx + flip * (rr - t / 2) * math.cos(a), hy - (rr - t / 2) * math.sin(a)), (hx + flip * (rr + t / 2) * math.cos(a + 0.15), hy - (rr + t / 2) * math.sin(a + 0.15))))


def m_candycane(cv, rng, cx, cy, S, c):
    top = cy - S / 2
    t = S * 0.09
    if c <= 1:
        cane(cv, rng, cx - S * 0.06, top + S * 0.25, S * 0.15, t * 1.3, S * 0.68, c)
        return
    cane(cv, rng, cx - S * 0.12, top + S * 0.22, S * 0.13, t, S * 0.7, c, flip=1)
    cane(cv, rng, cx + S * 0.12, top + S * 0.22, S * 0.13, t, S * 0.7, c, flip=-1)
    by = cy + S * 0.1
    bw = S * 0.13
    for side in (-1, 1):
        cv.f(P().M(cx, by).L(cx + side * bw * 0.4, by + bw * 1.6).L(cx + side * bw * 0.8, by + bw * 1.4).Z())
    for side in (-1, 1):
        cv.f(P().M(cx, by).C(cx + side * bw * 0.4, by - bw * 0.9, cx + side * bw * 1.6, by - bw * 0.6, cx + side * bw * 1.1, by + bw * 0.2).Q(cx + side * bw * 0.5, by + bw * 0.3, cx, by).Z())
    cv.f(ellipse(cx, by, bw * 0.24, bw * 0.2))
    if c >= 3:
        for side in (-1, 1):
            cv.f(holly_leaf(cx + side * S * 0.08, by + bw * 0.2, S * 0.17, S * 0.08, math.pi / 2 - side * 0.9))


def bell(cv, rng, cx, top, H, Wd, ang, c):
    hw = Wd / 2
    clap = circle(cx, top + H * 1.02, H * 0.09).rot(cx, top, ang)
    cv.f(clap)
    p = (P().M(cx - hw * 0.45, top + H * 0.3).C(cx - hw * 0.45, top - H * 0.02, cx + hw * 0.45, top - H * 0.02, cx + hw * 0.45, top + H * 0.3)
         .C(cx + hw * 0.5, top + H * 0.65, cx + hw * 0.7, top + H * 0.8, cx + hw * 1.05, top + H * 0.92)
         .Q(cx, top + H * 1.08, cx - hw * 1.05, top + H * 0.92)
         .C(cx - hw * 0.7, top + H * 0.8, cx - hw * 0.5, top + H * 0.65, cx - hw * 0.45, top + H * 0.3).Z())
    cv.f(p.rot(cx, top, ang))
    cv.s(P().M(cx - hw * 0.92, top + H * 0.82).Q(cx, top + H * 0.96, cx + hw * 0.92, top + H * 0.82).rot(cx, top, ang))
    if c >= 3:
        cv.s(P().M(cx - hw * 0.55, top + H * 0.52).Q(cx, top + H * 0.6, cx + hw * 0.55, top + H * 0.52).rot(cx, top, ang))
    if c >= 4:
        for i in range(5):
            x = cx - hw * 0.5 + hw * 0.25 * i
            cv.f(circle(x, top + H * 0.68 + (abs(i - 2) * -H * 0.015), H * 0.03).rot(cx, top, ang))


def m_bells(cv, rng, cx, cy, S, c):
    top = cy - S / 2
    H, Wd = S * 0.52, S * 0.36
    bell(cv, rng, cx - S * 0.15, top + S * 0.3, H, Wd, 0.25, c)
    bell(cv, rng, cx + S * 0.15, top + S * 0.3, H, Wd, -0.25, c)
    # bow and holly on top
    by = top + S * 0.25
    bw = S * 0.14
    for side in (-1, 1):
        cv.f(P().M(cx, by).L(cx + side * bw * 0.5, by + bw * 1.3).L(cx + side * bw * 0.9, by + bw * 1.15).Z())
    if c >= 2:
        for k, a in enumerate((-2.4, -0.7, -1.55)):
            cv.f(holly_leaf(cx, by, S * 0.19, S * 0.09, a))
    for side in (-1, 1):
        cv.f(P().M(cx, by).C(cx + side * bw * 0.4, by - bw * 0.9, cx + side * bw * 1.6, by - bw * 0.6, cx + side * bw * 1.1, by + bw * 0.2).Q(cx + side * bw * 0.5, by + bw * 0.3, cx, by).Z())
    cv.f(ellipse(cx, by, bw * 0.24, bw * 0.2))
    if c >= 2:
        for dx, dy in ((-0.03, -0.1), (0.03, -0.1), (0, -0.13)):
            cv.f(circle(cx + dx * S, by + dy * S, S * 0.018))


def m_snowflake(cv, rng, cx, cy, S, c):
    R = S * 0.46
    a = S * (0.05 if c <= 2 else 0.035)
    branches = 1 if c <= 1 else 2 if c <= 3 else 3
    rot0 = -math.pi / 2
    for k in range(6):
        ang = rot0 + k * math.pi / 3
        cv.u(rrect(cx - a / 2, cy - R, a, R, a / 2).rot(cx, cy, ang + math.pi / 2))
        cv.u(polyp([(cx + R * 0.95, cy), (cx + R * 0.83, cy - a * 1.3), (cx + R * 0.71, cy), (cx + R * 0.83, cy + a * 1.3)]).rot(cx, cy, ang))
        for b in range(branches):
            pos = R * (0.38 + b * 0.18)
            ln = R * (0.3 - b * 0.06)
            for side in (-1, 1):
                cv.u(rrect(cx + pos, cy - a * 0.4, ln, a * 0.8, a * 0.4).rot(cx + pos, cy, side * math.pi / 3.2).rot(cx, cy, ang))
    cv.u(polyp([(cx + R * 0.24 * math.cos(math.pi / 3 * i), cy + R * 0.24 * math.sin(math.pi / 3 * i)) for i in range(6)]))
    cv.sep()
    cv.s(polyp([(cx + R * 0.15 * math.cos(math.pi / 3 * i + math.pi / 6), cy + R * 0.15 * math.sin(math.pi / 3 * i + math.pi / 6)) for i in range(6)]))
    if c >= 3:
        cv.f(circle(cx, cy, R * 0.06))
        for k in range(6):
            ang = rot0 + k * math.pi / 3
            cv.f(circle(cx + R * 0.83 * math.cos(ang), cy + R * 0.83 * math.sin(ang), a * 0.35))


def m_stocking(cv, rng, cx, cy, S, c):
    k = 0.9
    x0, y0 = cx - S * 0.55 * k, cy - S / 2 + S * 0.1 * (1 - k) * 5

    def u(px, py):
        return (x0 + px * S * k, y0 + py * S * k)

    leg_l, leg_r = 0.22, 0.6
    cv.f(circle(*u(0.27, 0.03), S * 0.035 * k))
    body = (P().M(*u(leg_l, 0.12)).L(*u(leg_r, 0.12)).L(*u(leg_r, 0.6)).L(*u(0.82, 0.7))
            .C(*u(1.0, 0.77), *u(0.97, 1.0), *u(0.76, 0.99)).L(*u(0.4, 0.97))
            .C(*u(0.14, 0.95), *u(0.13, 0.72), *u(leg_l, 0.62)).Z())
    cv.f(body)
    if c >= 2:
        deco_rect(cv, rng, *u(leg_l, 0.22), (leg_r - leg_l) * S * k, 0.34 * S * k, c)
    cv.s(P().M(*u(0.79, 0.69)).C(*u(0.68, 0.76), *u(0.66, 0.93), *u(0.74, 0.99)))
    cv.s(P().M(*u(0.17, 0.72)).C(*u(0.3, 0.74), *u(0.36, 0.86), *u(0.32, 0.965)))
    cv.f(rrect(*u(leg_l - 0.05, 0.04), (leg_r - leg_l + 0.1) * S * k, 0.16 * S * k, S * 0.04))
    if c >= 3:
        for q in dots_poly(rect_pts(*u(leg_l - 0.04, 0.05), (leg_r - leg_l + 0.08) * S * k, 0.14 * S * k), S * 0.06, S * 0.012):
            cv.f(q)


def m_star(cv, rng, cx, cy, S, c):
    R = S * 0.46
    pts = star_pts(cx, cy + S * 0.03, R, R * 0.45)
    if c >= 3:
        for i in range(5):
            a = -math.pi / 2 + math.pi * (2 * i + 1) / 5
            cv.s(line((cx + R * 0.55 * math.cos(a), cy + S * 0.03 + R * 0.55 * math.sin(a)), (cx + R * 0.85 * math.cos(a), cy + S * 0.03 + R * 0.85 * math.sin(a))))
    cv.f(polyp(pts))
    if c >= 2:
        for i, q in enumerate(pts):
            cv.s(line((cx, cy + S * 0.03), q))
    if c >= 4:
        cv.f(polyp(star_pts(cx, cy + S * 0.03, R * 0.32, R * 0.15)))
        cv.f(circle(cx, cy + S * 0.03, R * 0.06))
    if c >= 3:
        for _ in range(4 + c):
            for _t in range(30):
                x, y = rng.uniform(cx - S / 2, cx + S / 2), rng.uniform(cy - S / 2, cy + S * 0.35)
                if not inside_convex([(cx - R * 0.8, cy - R), (cx + R * 0.8, cy - R), (cx + R, cy + R * 0.9), (cx - R, cy + R * 0.9)], x, y, -S * 0.04):
                    r = S * rng.uniform(0.025, 0.04)
                    cv.f(polyp(star_pts(x, y, r, r * 0.35, n=4, rot=0)))
                    break


def m_house(cv, rng, cx, cy, S, c):
    bot = cy + S / 2
    bw, bh = S * 0.62, S * 0.42
    bx, by = cx - bw / 2, bot - bh
    ay = by - S * 0.36
    ex = bw / 2 + S * 0.08
    cv.f(polyp(rect_pts(cx + S * 0.12, ay + S * 0.06, S * 0.1, S * 0.22)))
    cv.f(rrect(cx + S * 0.105, ay + S * 0.04, S * 0.13, S * 0.04, 4))
    cv.f(polyp(rect_pts(bx, by, bw, bh)))
    if c >= 4:
        for q in stripes_poly(rect_pts(bx, by, bw, bh), 0, S * 0.06):
            cv.s(q)
    roof = [(cx, ay), (cx + ex, by + S * 0.02), (cx - ex, by + S * 0.02)]
    cv.f(polyp(roof))
    if c >= 3:
        inner = [(cx, ay + S * 0.1), (cx + ex - S * 0.12, by - S * 0.02), (cx - ex + S * 0.12, by - S * 0.02)]
        for q in dots_poly(inner, S * (0.07 if c == 3 else 0.055), S * 0.014):
            cv.f(q)
    # snow on the roof
    t = S * 0.055
    sn = P().M(cx - ex - S * 0.01, by + S * 0.03).L(cx, ay - S * 0.015).L(cx + ex + S * 0.01, by + S * 0.03)
    n = 9
    lx0, ly0 = cx + ex, by + S * 0.03 + t
    for i in range(n):
        u0 = i / n
        u1 = (i + 1) / n
        def pt(u):
            if u <= 0.5:
                k = u / 0.5
                return (lx0 + (cx - lx0) * k, ly0 + (ay + t * 1.2 - ly0) * k)
            k = (u - 0.5) / 0.5
            return (cx + (cx - ex - cx) * k, ay + t * 1.2 + (ly0 - ay - t * 1.2) * k)
        a, b = pt(u0), pt(u1)
        drip = t * (0.9 if i % 2 else 0.4)
        sn.Q((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + drip, *b)
    cv.f(sn.Z())
    # door and windows
    dw, dh = bw * 0.24, bh * 0.6
    dx = cx - dw / 2
    cv.f(P().M(dx, bot).L(dx, bot - dh + dw / 2).C(dx, bot - dh - dw * 0.15, dx + dw, bot - dh - dw * 0.15, dx + dw, bot - dh + dw / 2).L(dx + dw, bot).Z())
    cv.f(circle(dx + dw * 0.78, bot - dh * 0.42, dw * 0.06))
    for side in (-1, 1):
        wx = cx + side * bw * 0.31 - bw * 0.09
        wy = by + bh * 0.2
        ww = bw * 0.18
        cv.f(rrect(wx, wy, ww, ww, 4))
        cv.s(line((wx + ww / 2, wy), (wx + ww / 2, wy + ww)))
        cv.s(line((wx, wy + ww / 2), (wx + ww, wy + ww / 2)))
        if c >= 2:
            cv.f(rrect(wx - ww * 0.08, wy + ww, ww * 1.16, ww * 0.14, 3))
    cv.s(wavy(bx, bx + bw, by + S * 0.035, S * 0.012, 14))
    if c >= 2:  # sweets along the corners
        for k in range(5):
            cv.f(circle(bx + S * 0.03, by + S * 0.08 + k * (bh - S * 0.1) / 4, S * 0.017))
            cv.f(circle(bx + bw - S * 0.03, by + S * 0.08 + k * (bh - S * 0.1) / 4, S * 0.017))
    if c >= 3:  # lollipops
        for side in (-1, 1):
            lx = cx + side * (bw / 2 + S * 0.1)
            cv.f(rrect(lx - S * 0.008, bot - S * 0.22, S * 0.016, S * 0.22, 3))
            cv.f(circle(lx, bot - S * 0.26, S * 0.06))
            sp = P().M(lx, bot - S * 0.26)
            for i in range(1, 25):
                a = i * 0.45
                r = S * 0.0022 * i
                sp.L(lx + r * math.cos(a), bot - S * 0.26 + r * math.sin(a))
            cv.s(sp)


def m_wreath(cv, rng, cx, cy, S, c):
    R = S * 0.33
    n = 22 + 3 * min(c, 4)
    rings = (0.0,) if c <= 1 else (-0.07, 0.07) if c <= 3 else (-0.09, 0.0, 0.09)
    k = 0
    for ri, dr in enumerate(rings):
        for i in range(n):
            a = 2 * math.pi * (i + 0.5 * ri) / n
            rr = R + dr * S
            bx, by = cx + rr * math.cos(a), cy + rr * math.sin(a)
            L = S * (0.15 if c <= 1 else 0.12)
            lf = leaf(bx, by, L, L * 0.42, a + math.pi / 2 + rng.uniform(-0.25, 0.25))
            cv.f(lf)
            if c >= 3:
                tip = (bx + L * 0.75 * math.cos(a + math.pi / 2), by + L * 0.75 * math.sin(a + math.pi / 2))
                cv.s(line((bx, by), tip))
            k += 1
    for i in range(5 if c <= 2 else 8):
        a = 2 * math.pi * i / (5 if c <= 2 else 8) - math.pi / 2 + 0.3
        bx, by = cx + R * math.cos(a), cy + R * math.sin(a)
        for dx, dy in ((-1, 0), (1, 0), (0, -1.1)):
            cv.f(circle(bx + dx * S * 0.02, by + dy * S * 0.02, S * 0.02))
    by = cy + R + S * 0.02
    bw = S * 0.16
    for side in (-1, 1):
        cv.f(P().M(cx, by).L(cx + side * bw * 0.45, by + bw * 1.3).L(cx + side * bw * 0.9, by + bw * 1.15).Z())
    for side in (-1, 1):
        cv.f(P().M(cx, by).C(cx + side * bw * 0.4, by - bw * 0.9, cx + side * bw * 1.6, by - bw * 0.6, cx + side * bw * 1.1, by + bw * 0.2).Q(cx + side * bw * 0.5, by + bw * 0.3, cx, by).Z())
    cv.f(ellipse(cx, by, bw * 0.24, bw * 0.2))
    if c >= 4:
        for q in stripes_poly(rect_pts(cx - bw * 0.24, by - bw * 0.2, bw * 0.48, bw * 0.4), 0, bw * 0.12):
            cv.s(q)


def m_candles(cv, rng, cx, cy, S, c):
    bot = cy + S / 2
    cv.f(rrect(cx - S * 0.45, bot - S * 0.07, S * 0.9, S * 0.07, S * 0.03))
    specs = [(-0.26, 0.48), (0.0, 0.72), (0.26, 0.58)] if c >= 2 else [(0.0, 0.66)]
    for dx, hh in specs:
        w = S * (0.16 if c >= 2 else 0.24)
        x = cx + dx * S - w / 2
        top = bot - S * 0.07 - hh * S
        fy = top - S * 0.02
        cv.s(line((x + w / 2, top), (x + w / 2, fy)))
        cv.f(P().M(x + w / 2, fy - S * 0.13).C(x + w / 2 + S * 0.06, fy - S * 0.05, x + w / 2 + S * 0.04, fy, x + w / 2, fy)
             .C(x + w / 2 - S * 0.04, fy, x + w / 2 - S * 0.06, fy - S * 0.05, x + w / 2, fy - S * 0.13).Z())
        cv.s(P().M(x + w / 2, fy - S * 0.07).C(x + w / 2 + S * 0.02, fy - S * 0.03, x + w / 2, fy - S * 0.01, x + w / 2 - S * 0.01, fy - S * 0.025))
        cv.f(rrect(x, top, w, hh * S, 5))
        if c >= 3:
            for q in stripes_poly(rect_pts(x, top + S * 0.08, w, hh * S - S * 0.1), -0.6, S * (0.07 if c == 3 else 0.05)):
                cv.s(q)
        drip = P().M(x, top + S * 0.02)
        for i in range(4):
            x0, x1 = x + w * i / 4, x + w * (i + 1) / 4
            drip.Q((x0 + x1) / 2, top + S * (0.06 if i % 2 == 0 else 0.03), x1, top + S * 0.02)
        cv.s(drip)
    if c >= 2:
        for k, a in enumerate((-2.9, -0.25)):
            cv.f(holly_leaf(cx + (-1 if k == 0 else 1) * S * 0.36, bot - S * 0.07, S * 0.17, S * 0.08, a))
        for dx in (-0.36, 0.36):
            cv.f(circle(cx + dx * S, bot - S * 0.08, S * 0.022))


def m_gingerbread(cv, rng, cx, cy, S, c):
    top = cy - S / 2
    hr = S * 0.14
    hy = top + hr + S * 0.02
    tw, th = S * 0.34, S * 0.4
    ty = hy + hr * 0.6
    lw_ = S * 0.13
    cv.u(circle(cx, hy, hr))
    cv.u(rrect(cx - tw / 2, ty, tw, th, S * 0.08))
    for side in (-1, 1):  # arms and legs (capsules)
        cv.u(rrect(cx - lw_ / 2, ty + S * 0.06, lw_, S * 0.38, lw_ / 2).rot(cx, ty + S * 0.06 + lw_ / 2, side * -1.25))
        cv.u(rrect(cx - lw_ / 2 + side * S * 0.09, ty + th * 0.6, lw_ * 1.05, S * 0.36, lw_ / 2).rot(cx + side * S * 0.09, ty + th * 0.6, side * -0.35))
    cv.sep()
    # icing
    for side in (-1, 1):
        ang = side * -1.25
        dx, dy = -math.sin(ang), math.cos(ang)  # arm direction
        ox, oy = cx, ty + S * 0.06 + lw_ / 2
        ax, ay = ox + dx * S * 0.27, oy + dy * S * 0.27
        px, py = -dy, dx
        h2 = lw_ * 0.62
        cv.s(P().M(ax - px * h2, ay - py * h2).Q(ax + dx * S * 0.03, ay + dy * S * 0.03, ax + px * h2, ay + py * h2))
        lx = cx + side * S * 0.21
        ly = ty + th * 0.6 + S * 0.27
        cv.s(wavy(lx - S * 0.075, lx + S * 0.075, ly, S * 0.012, 4).rot(lx, ly, side * -0.35))
    cv.f(circle(cx - hr * 0.38, hy - hr * 0.15, hr * 0.12))
    cv.f(circle(cx + hr * 0.38, hy - hr * 0.15, hr * 0.12))
    cv.s(P().M(cx - hr * 0.45, hy + hr * 0.3).Q(cx, hy + hr * 0.7, cx + hr * 0.45, hy + hr * 0.3))
    for k in range(3):
        cv.f(circle(cx, ty + th * (0.38 + 0.22 * k), S * 0.025))
    bw = S * 0.07
    by = ty + S * 0.035
    for side in (-1, 1):
        cv.f(polyp([(cx, by), (cx + side * bw, by - bw * 0.6), (cx + side * bw, by + bw * 0.6)]))
    cv.f(circle(cx, by, bw * 0.28))
    if c >= 3:
        cv.s(wavy(cx - hr * 0.8, cx + hr * 0.8, hy - hr * 0.62, S * 0.01, 6))
    if c >= 4:
        for k in range(6):
            a = math.pi * (0.15 + 0.7 * k / 5)
            cv.f(circle(cx + hr * 0.82 * math.cos(a + math.pi), hy + hr * 0.82 * math.sin(a + math.pi), S * 0.01))


def m_snowman(cv, rng, cx, cy, S, c):
    bot = cy + S / 2
    r1, r2, r3 = S * 0.22, S * 0.16, S * 0.12
    y1 = bot - r1
    y2 = y1 - r1 - r2 * 0.7
    y3 = y2 - r2 - r3 * 0.7
    for side in (-1, 1):  # stick arms
        sx, sy = cx + side * r2 * 0.8, y2 - r2 * 0.1
        ex, ey = cx + side * S * 0.42, y2 - S * 0.16
        cv.f(polyp([(sx, sy - 5), (ex, ey - 3), (ex, ey + 3), (sx, sy + 5)]))
        mx, my = sx + (ex - sx) * 0.7, sy + (ey - sy) * 0.7
        cv.f(polyp([(mx, my - 2), (mx + side * S * 0.03, my - S * 0.07), (mx + side * S * 0.04, my - S * 0.065), (mx + side * 4, my + 2)]))
    cv.f(circle(cx, y1, r1))
    cv.f(circle(cx, y2, r2))
    cv.f(circle(cx, y3, r3))
    # hat
    hw = r3 * 1.5
    cv.f(rrect(cx - hw * 0.6, y3 - r3 * 0.75 - S * 0.17, hw * 1.2, S * 0.18, 6).rot(cx, y3 - r3 * 0.75, -0.12))
    cv.f(rrect(cx - hw, y3 - r3 * 0.85, hw * 2, S * 0.04, 6).rot(cx, y3 - r3 * 0.75, -0.12))
    cv.f(polyp(rect_pts(cx - hw * 0.6, y3 - r3 * 0.75 - S * 0.06, hw * 1.2, S * 0.045)).rot(cx, y3 - r3 * 0.75, -0.12))
    # face
    cv.f(circle(cx - r3 * 0.38, y3 - r3 * 0.2, r3 * 0.1))
    cv.f(circle(cx + r3 * 0.38, y3 - r3 * 0.2, r3 * 0.1))
    cv.f(polyp([(cx, y3 - r3 * 0.05), (cx + r3 * 0.9, y3 + r3 * 0.12), (cx, y3 + r3 * 0.18)]))
    for k in range(5):
        a = math.pi * (0.25 + 0.5 * k / 4)
        cv.f(circle(cx + r3 * 0.6 * math.cos(a), y3 + r3 * 0.15 + r3 * 0.35 * math.sin(a), r3 * 0.05))
    # scarf
    sy = y2 - r2 * 0.85
    scarf = rrect(cx - r2 * 0.95, sy - S * 0.03, r2 * 1.9, S * 0.065, S * 0.03)
    tail = polyp(rect_pts(cx + r2 * 0.25, sy, S * 0.07, S * 0.2)).rot(cx + r2 * 0.25, sy, -0.15)
    cv.f(tail)
    if c >= 3:
        for q in stripes_poly([*rect_pts(cx + r2 * 0.25, sy + S * 0.04, S * 0.07, S * 0.15)], 0, S * 0.035):
            cv.s(q.rot(cx + r2 * 0.25, sy, -0.15))
    cv.f(scarf)
    if c >= 3:
        for k in range(1, 6):
            x = cx - r2 * 0.95 + r2 * 1.9 * k / 6
            cv.s(line((x, sy - S * 0.03), (x - S * 0.01, sy + S * 0.035)))
    for k in range(3):
        cv.f(circle(cx, y2 - r2 * 0.25 + k * r2 * 0.4 + (k * r1 * 0.25 if k == 2 else 0), S * 0.02))
    if c >= 4:
        cv.s(wavy(cx - r1 * 0.75, cx + r1 * 0.75, y1 + r1 * 0.35, S * 0.012, 8))


def m_mug(cv, rng, cx, cy, S, c):
    bot = cy + S / 2
    mw, mh = S * 0.5, S * 0.5
    mx, my = cx - mw / 2 - S * 0.05, bot - S * 0.06 - mh
    cv.f(rrect(cx - S * 0.42, bot - S * 0.07, S * 0.84, S * 0.07, S * 0.035))
    hx = mx + mw
    cv.f(ellipse(hx, my + mh * 0.45, S * 0.16, S * 0.15))
    cv.f(ellipse(hx, my + mh * 0.45, S * 0.09, S * 0.08))
    # marshmallows peeking above the rim
    for k, dx in enumerate((0.25, 0.5, 0.75)):
        cv.f(rrect(mx + mw * dx - S * 0.05, my - S * 0.05 + (k % 2) * S * 0.015, S * 0.1, S * 0.09, S * 0.02).rot(mx + mw * dx, my, (k - 1) * 0.3))
    cv.f(rrect(mx, my, mw, mh, S * 0.05))
    cv.f(rrect(mx - S * 0.015, my - S * 0.01, mw + S * 0.03, S * 0.055, S * 0.025))
    if c >= 3:
        deco_rect(cv, rng, mx + S * 0.03, my + mh * 0.62, mw - S * 0.06, mh * 0.3, c)
    hc_x, hc_y = mx + mw / 2, my + mh * 0.36
    hs = S * 0.1
    heart = (P().M(hc_x, hc_y + hs * 0.85).C(hc_x - hs * 0.95, hc_y + hs * 0.25, hc_x - hs, hc_y - hs * 0.55, hc_x - hs * 0.5, hc_y - hs * 0.62)
             .C(hc_x - hs * 0.2, hc_y - hs * 0.66, hc_x, hc_y - hs * 0.45, hc_x, hc_y - hs * 0.3)
             .C(hc_x, hc_y - hs * 0.45, hc_x + hs * 0.2, hc_y - hs * 0.66, hc_x + hs * 0.5, hc_y - hs * 0.62)
             .C(hc_x + hs, hc_y - hs * 0.55, hc_x + hs * 0.95, hc_y + hs * 0.25, hc_x, hc_y + hs * 0.85).Z())
    if rng.random() < 0.5:
        cv.f(heart)
    else:
        cv.f(polyp(star_pts(hc_x, hc_y, hs, hs * 0.45)))
    for k in range(3):  # steam
        x = mx + mw * (0.3 + 0.2 * k)
        y0 = my - S * 0.08
        cv.s(P().M(x, y0).C(x - S * 0.05, y0 - S * 0.06, x + S * 0.05, y0 - S * 0.1, x, y0 - S * 0.17))
    if c >= 2:  # a cookie on the saucer
        kx, ky = cx + S * 0.3, bot - S * 0.14
        cv.f(circle(kx, ky, S * 0.075))
        for a in range(5):
            cv.f(circle(kx + S * 0.04 * math.cos(a * 1.3), ky + S * 0.04 * math.sin(a * 1.3), S * 0.009))


DRAW = {
    "tree": m_tree, "snowman": m_snowman, "gifts": m_gifts, "ornaments": m_ornaments, "candycane": m_candycane,
    "bells": m_bells, "snowflake": m_snowflake, "stocking": m_stocking, "star": m_star, "house": m_house,
    "wreath": m_wreath, "candles": m_candles, "gingerbread": m_gingerbread, "mug": m_mug,
}


# ------------------------------------------------------------------ background
def small_flake(cv, x, y, r):
    for k in range(3):
        a = math.pi / 3 * k + math.pi / 2
        cv.s(line((x + r * math.cos(a), y + r * math.sin(a)), (x - r * math.cos(a), y - r * math.sin(a))))
    for k in range(6):
        a = math.pi / 3 * k + math.pi / 2
        ex, ey = x + r * 0.65 * math.cos(a), y + r * 0.65 * math.sin(a)
        for s in (-1, 1):
            cv.s(line((ex, ey), (ex + r * 0.3 * math.cos(a + s * 0.8), ey + r * 0.3 * math.sin(a + s * 0.8))))


def background(cv, rng, w, h, box, ground_y, c):
    bx0, by0, bx1, by1 = box
    m = 40.0
    if ground_y is not None:
        p = P().M(-5, ground_y)
        n = 4
        for i in range(n):
            x0, x1 = w * i / n, w * (i + 1) / n
            p.Q((x0 + x1) / 2, ground_y - rng.uniform(15, 45), x1 + (5 if i == n - 1 else 0), ground_y + rng.uniform(-10, 10) if i < n - 1 else ground_y)
        p.L(w + 5, h + 5).L(-5, h + 5).Z()
        cv.f(p)
        if c >= 4:
            for _ in range(6):
                x = rng.uniform(m, w - m)
                y = rng.uniform(ground_y + 30, h - m)
                cv.s(P().M(x - 18, y).Q(x, y - 10, x + 18, y))
    count = {1: 0, 2: 5, 3: 9, 4: 13, 5: 16}[c]
    placed: list[tuple[float, float, float]] = []
    lim_y = (ground_y - 30) if ground_y is not None else h - m
    for _ in range(count):
        for _t in range(60):
            r = rng.uniform(14, 30 if c <= 3 else 24)
            x, y = rng.uniform(m + r, w - m - r), rng.uniform(m + r, lim_y - r)
            if bx0 - r < x < bx1 + r and by0 - r < y < by1 + r:
                continue
            if any(math.dist((x, y), (q[0], q[1])) < r + q[2] + 18 for q in placed):
                continue
            placed.append((x, y, r))
            if rng.random() < 0.65:
                small_flake(cv, x, y, r)
            else:
                cv.f(polyp(star_pts(x, y, r * 0.8, r * 0.35)))
            break
    if c >= 4:  # falling snow dots
        for _ in range(18 if c == 4 else 26):
            for _t in range(30):
                x, y = rng.uniform(m, w - m), rng.uniform(m, lim_y)
                if bx0 - 10 < x < bx1 + 10 and by0 - 10 < y < by1 + 10:
                    continue
                if any(math.dist((x, y), (q[0], q[1])) < q[2] + 14 for q in placed):
                    continue
                placed.append((x, y, 6))
                cv.f(circle(x, y, 6))
                break


# Approximate share of the S×S box each motif really uses (x0, y0, x1, y1 as fractions of S around the centre).
BOX = {"tree": (-0.45, -0.5, 0.45, 0.5), "snowman": (-0.45, -0.5, 0.45, 0.5), "snowflake": (-0.48, -0.48, 0.48, 0.48),
       "stocking": (-0.45, -0.55, 0.55, 0.5), "candles": (-0.48, -0.5, 0.48, 0.5)}


def generate(params: dict, seed: int) -> dict:
    rng = make_rng(seed, 77)
    motif = params.get("motif", "auto")
    if motif not in MOTIFS:
        motif = MOTIFS[rng.randrange(len(MOTIFS))]
    c = max(1, min(5, int(params.get("complexity", 3))))
    scene = params.get("background", True) is not False
    aspect = float(params.get("aspect", 0.77)) or 0.77
    w = W
    h = W / max(0.3, min(3.0, aspect))
    m = 40.0 if c >= 5 and scene else 10.0
    ground_y = h - min(h * 0.13, 170) if scene and c >= 3 else None
    avail_h = (ground_y + 15 if ground_y else h - m) - m
    S = min(w - 2 * m - (80 if scene and c >= 2 else 60), avail_h * (0.82 if scene and c >= 2 else 0.92))
    cx = w / 2
    cy = (ground_y + 15 - S / 2) if ground_y else (h / 2 + (avail_h - S) * 0.15 if scene and c >= 2 else h / 2)
    fx0, fy0, fx1, fy1 = BOX.get(motif, (-0.5, -0.5, 0.5, 0.5))
    box = (cx + fx0 * S, cy + fy0 * S, cx + fx1 * S, cy + fy1 * S)
    cv = Canvas()
    if scene:
        background(cv, rng, w, h, box, ground_y, c)
    DRAW[motif](cv, rng, cx, cy, S, c)
    if scene and c >= 5:  # double frame
        cv.s(rrect(m * 0.5, m * 0.5, w - m, h - m, 26))
        cv.s(rrect(m * 0.5 + 14, m * 0.5 + 14, w - m - 28, h - m - 28, 18))
    paths = [d for d, _ in cv.items]
    styles = "".join(s for _, s in cv.items)
    return {"source": "christmas", "viewBox": [0, 0, w, h], "paths": paths, "styles": styles, "clip": None, "outline": None,
            "motif": motif, "label": MOTIF_LABELS[motif]}
