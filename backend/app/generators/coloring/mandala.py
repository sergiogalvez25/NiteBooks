"""Mandala generator: radial symmetry, concentric layers and motifs. Vector output.

Coordinates live in a 1000×1000 viewBox centred at (500, 500). Every motif is
replicated `axes` times around the centre, so the drawing has exact N-fold symmetry.
"""
from __future__ import annotations

import math
import random

from app.core.rng import make_rng

SIZE = 1000.0
C = SIZE / 2
MOTIFS = ("petal", "leaf", "drop", "arc", "dots")


def _f(v: float) -> str:
    return f"{v:.1f}".rstrip("0").rstrip(".")


def _pt(r: float, a: float) -> tuple[float, float]:
    return C + r * math.cos(a), C + r * math.sin(a)


def _P(r: float, a: float) -> str:
    x, y = _pt(r, a)
    return f"{_f(x)} {_f(y)}"


def circle(r: float) -> str:
    return f"M{_f(C + r)} {_f(C)}A{_f(r)} {_f(r)} 0 1 0 {_f(C - r)} {_f(C)}A{_f(r)} {_f(r)} 0 1 0 {_f(C + r)} {_f(C)}Z"


def small_circle(x: float, y: float, r: float) -> str:
    return f"M{_f(x + r)} {_f(y)}A{_f(r)} {_f(r)} 0 1 0 {_f(x - r)} {_f(y)}A{_f(r)} {_f(r)} 0 1 0 {_f(x + r)} {_f(y)}Z"


def petal(r0: float, r1: float, a: float, half: float, bulge: float = 1.0) -> str:
    """Rounded petal from the inner ring to a tip at r1."""
    rm = r0 + (r1 - r0) * 0.55
    return (
        f"M{_P(r0, a - half)}"
        f"C{_P(rm, a - half * 1.25 * bulge)} {_P(r1 * 0.97, a - half * 0.35)} {_P(r1, a)}"
        f"C{_P(r1 * 0.97, a + half * 0.35)} {_P(rm, a + half * 1.25 * bulge)} {_P(r0, a + half)}"
    )


def leaf(r0: float, r1: float, a: float, half: float) -> list[str]:
    rm = (r0 + r1) / 2
    outline = f"M{_P(r0, a)}Q{_P(rm, a - half * 1.6)} {_P(r1, a)}Q{_P(rm, a + half * 1.6)} {_P(r0, a)}Z"
    vein = f"M{_P(r0 + (r1 - r0) * 0.12, a)}L{_P(r1 - (r1 - r0) * 0.12, a)}"
    sides = []
    for k in (0.35, 0.55, 0.75):
        r = r0 + (r1 - r0) * k
        sides.append(f"M{_P(r, a)}L{_P(r + (r1 - r0) * 0.12, a - half * 0.55)}M{_P(r, a)}L{_P(r + (r1 - r0) * 0.12, a + half * 0.55)}")
    return [outline, vein] + sides


def drop(r0: float, r1: float, a: float, half: float) -> str:
    rb = r0 + (r1 - r0) * 0.38
    return (
        f"M{_P(r1, a)}"
        f"C{_P(rb + (r1 - rb) * 0.4, a - half * 0.5)} {_P(r0, a - half * 1.1)} {_P(r0, a)}"
        f"C{_P(r0, a + half * 1.1)} {_P(rb + (r1 - rb) * 0.4, a + half * 0.5)} {_P(r1, a)}Z"
    )


def scallop(r0: float, r1: float, a0: float, a1: float) -> str:
    """Arc bridging two axes, bulging outward to r1."""
    am = (a0 + a1) / 2
    return f"M{_P(r0, a0)}Q{_P(r1 * 1.08, am)} {_P(r0, a1)}"


def generate(params: dict, seed: int) -> dict:
    """Dispatch: a `style` (other than 'clasico') uses the styled ring engine in `mandalas/`;
    no style (books made before it existed) or 'clasico' keeps the original generator."""
    style = params.get("style")
    if style and style != "clasico":
        from app.generators.coloring.mandalas import generate as styled

        return styled({**params, "style": None if style == "variado" else style}, seed)
    return _classic(params, seed)


def _classic(params: dict, seed: int) -> dict:
    rng = make_rng(seed)
    axes = max(4, min(36, int(params.get("axes", 12))))
    layers = max(2, min(10, int(params.get("layers", 6))))
    complexity = max(1, min(5, int(params.get("complexity", 3))))
    motifs = [m for m in params.get("motifs", MOTIFS) if m in MOTIFS] or list(MOTIFS)

    R = SIZE * 0.47
    center_r = R * (0.08 + rng.random() * 0.04)
    # Uneven ring widths look more organic.
    weights = [0.7 + rng.random() * 0.8 for _ in range(layers)]
    total = sum(weights)
    radii = [center_r]
    for w in weights:
        radii.append(radii[-1] + (R - center_r) * w / total)

    paths: list[str] = [circle(center_r), circle(center_r * 0.45)]
    step = 2 * math.pi / axes
    for i in range(layers):
        r0, r1 = radii[i], radii[i + 1]
        motif = motifs[(i + rng.randrange(len(motifs))) % len(motifs)] if i else rng.choice(motifs)
        offset = step / 2 if i % 2 else 0.0
        reps = axes * (2 if complexity >= 4 and motif in ("drop", "dots") else 1)
        st = 2 * math.pi / reps
        half = st * (0.42 if motif != "leaf" else 0.3)
        for k in range(reps):
            a = k * st + offset - math.pi / 2
            if motif == "petal":
                paths.append(petal(r0, r1, a, half, 1.0 + rng.random() * 0.15 if k == 0 else 1.05))
                if complexity >= 2:
                    paths.append(petal(r0, r0 + (r1 - r0) * 0.62, a, half * 0.55))
            elif motif == "leaf":
                paths.extend(leaf(r0, r1, a, half))
            elif motif == "drop":
                paths.append(drop(r0 + (r1 - r0) * 0.08, r1 - (r1 - r0) * 0.05, a, half))
                if complexity >= 3:
                    paths.append(drop(r0 + (r1 - r0) * 0.3, r1 - (r1 - r0) * 0.3, a, half * 0.45))
            elif motif == "arc":
                paths.append(scallop(r0 + (r1 - r0) * 0.2, r1 * 0.98, a - st / 2, a + st / 2))
                if complexity >= 2:
                    paths.append(scallop(r0 + (r1 - r0) * 0.05, r0 + (r1 - r0) * 0.6, a - st / 2, a + st / 2))
            else:  # dots
                rr = (r1 - r0) * 0.22
                x, y = _pt((r0 + r1) / 2, a)
                paths.append(small_circle(x, y, max(4.0, min(rr, (r0 + r1) / 2 * st * 0.3))))
                if complexity >= 3:
                    x2, y2 = _pt((r0 + r1) / 2, a + st / 2)
                    paths.append(small_circle(x2, y2, max(3.0, min(rr * 0.45, (r0 + r1) / 2 * st * 0.15))))
        paths.append(circle(r1))
        if complexity >= 5 and (r1 - r0) > 25:
            paths.append(circle(r0 + (r1 - r0) * 0.5))
    # Centre flower
    for k in range(axes):
        a = k * step - math.pi / 2
        paths.append(petal(center_r * 0.45, center_r * 0.95, a, step * 0.4))
    return {"source": "mandala", "viewBox": [0, 0, SIZE, SIZE], "paths": paths, "axes": axes, "layers": layers, "radii": radii}
