"""Rasterizer for generated vector art (quality checks and contact sheets).

Only understands the absolute M/L/C/Z commands that the generators emit. Groups
are expanded with their rotations; "f" paths are filled white before stroking.
"""
from __future__ import annotations

import math
import re

import cv2
import numpy as np

_TOK = re.compile(r"[MLCZ]|-?\d+(?:\.\d+)?")


def polylines(d: str, steps: int = 10) -> list[np.ndarray]:
    toks = _TOK.findall(d)
    out: list[list[tuple[float, float]]] = []
    i, cur, cmd = 0, (0.0, 0.0), ""
    while i < len(toks):
        t = toks[i]
        if t in "MLCZ":
            cmd = t
            i += 1
            if t == "Z":
                if out and out[-1]:
                    out[-1].append(out[-1][0])
                continue
        if cmd == "M":
            cur = (float(toks[i]), float(toks[i + 1]))
            out.append([cur])
            i += 2
            cmd = "L"
        elif cmd == "L":
            cur = (float(toks[i]), float(toks[i + 1]))
            out[-1].append(cur)
            i += 2
        elif cmd == "C":
            p1 = (float(toks[i]), float(toks[i + 1]))
            p2 = (float(toks[i + 2]), float(toks[i + 3]))
            p3 = (float(toks[i + 4]), float(toks[i + 5]))
            p0 = cur
            for k in range(1, steps + 1):
                s = k / steps
                m = 1 - s
                out[-1].append((
                    m**3 * p0[0] + 3 * m * m * s * p1[0] + 3 * m * s * s * p2[0] + s**3 * p3[0],
                    m**3 * p0[1] + 3 * m * m * s * p1[1] + 3 * m * s * s * p2[1] + s**3 * p3[1],
                ))
            cur = p3
            i += 6
        else:
            i += 1
    return [np.array(p, dtype=np.float64) for p in out if len(p) >= 2]


def expand(item: dict) -> list[tuple[str, str, float]]:
    """(path, style, rotation in radians) for every drawn copy."""
    out = []
    styles = item.get("styles") if isinstance(item.get("styles"), str) else None
    for i, d in enumerate(item.get("paths", [])):
        out.append((d, styles[i] if styles else "s", 0.0))
    for g in item.get("groups", []):
        n = int(g.get("rot", 1))
        for k in range(n):
            for d, st in zip(g["paths"], g["styles"]):
                out.append((d, st, k * 2 * math.pi / n))
    return out


def render(item: dict, px: int = 800, line_pt: float = 1.2, page_pt: float = 540.0) -> np.ndarray:
    """Grayscale image (255 = paper) of the art at `px` pixels wide."""
    vx, vy, vw, vh = item["viewBox"]
    s = px / vw
    img = np.full((int(round(vh * s)), px), 255, np.uint8)
    thick = max(1, int(round(line_pt / page_pt * px)))
    cx, cy = vx + vw / 2, vy + vh / 2
    cache: dict[str, list[np.ndarray]] = {}
    for d, st, rot in expand(item):
        polys = cache.get(d)
        if polys is None:
            polys = cache[d] = polylines(d)
        cr, sr = math.cos(rot), math.sin(rot)
        pts = []
        for p in polys:
            x, y = p[:, 0] - cx, p[:, 1] - cy
            q = np.stack([(x * cr - y * sr + cx - vx) * s, (x * sr + y * cr + cy - vy) * s], axis=1)
            pts.append(np.round(q * 16).astype(np.int32))
        if st == "f":
            cv2.fillPoly(img, pts, 255, lineType=cv2.LINE_AA, shift=4)
        cv2.polylines(img, pts, False, 0, thickness=thick, lineType=cv2.LINE_AA, shift=4)
    return img


def regions(img: np.ndarray) -> np.ndarray:
    """Areas (px) of the white regions (paper areas to colour), background excluded."""
    mask = (img > 160).astype(np.uint8)
    n, labels, stats, _ = cv2.connectedComponentsWithStats(mask, connectivity=4)
    areas = stats[1:, cv2.CC_STAT_AREA]
    # drop the region touching the image border (outside the mandala)
    border = set(np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))) - {0}
    keep = [a for i, a in enumerate(areas, start=1) if i not in border]
    return np.array(keep, dtype=np.int64)
