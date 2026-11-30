"""Clean an imported drawing into pure black line art and optionally vectorize it.

Pipeline (briefing §9.2):
 1. greyscale
 2. adaptive threshold to pure black and white
 3. remove noise / small specks
 4. minimum line width (dilation of the lines)
 5. close small gaps so regions can be coloured
 6. vectorize to SVG with potracer (pure Python)
"""
from __future__ import annotations

import base64
from dataclasses import dataclass
from pathlib import Path

import cv2
import numpy as np

from app.generators.errors import GenerationError

MAX_WORK_PX = 2400  # longest side processed
MAX_VECTOR_PX = 1600  # longest side traced by potrace
PREVIEW_PX = 900


@dataclass
class CleanupParams:
    threshold: int = 15  # adaptive threshold constant C (higher = fewer dark pixels)
    blockSize: int = 31  # adaptive neighbourhood (odd)
    denoise: int = 40  # remove black specks smaller than this area (px at work size)
    minLineWidth: int = 1  # dilation kernel (px); 0/1 = none
    closeGaps: int = 2  # closing kernel (px); 0 = none

    @classmethod
    def from_dict(cls, d: dict) -> "CleanupParams":
        p = cls()
        for k in p.__dict__:
            if k in d and d[k] is not None:
                setattr(p, k, int(d[k]))
        p.blockSize = max(3, p.blockSize | 1)
        return p


def load_image(path: str | Path) -> np.ndarray:
    data = np.fromfile(str(path), dtype=np.uint8)  # works with non-ASCII Windows paths
    img = cv2.imdecode(data, cv2.IMREAD_UNCHANGED)
    if img is None:
        raise GenerationError("No se pudo leer la imagen (formatos: PNG, JPG, WEBP).")
    if img.ndim == 3 and img.shape[2] == 4:  # flatten transparency onto white
        alpha = img[:, :, 3:4].astype(np.float32) / 255.0
        rgb = img[:, :, :3].astype(np.float32)
        img = (rgb * alpha + 255 * (1 - alpha)).astype(np.uint8)
    return img


def to_gray(img: np.ndarray) -> np.ndarray:
    if img.ndim == 2:
        return img
    return cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)


def limit_size(gray: np.ndarray, max_px: int) -> tuple[np.ndarray, float]:
    h, w = gray.shape[:2]
    s = min(1.0, max_px / max(h, w))
    if s < 1.0:
        gray = cv2.resize(gray, (int(w * s), int(h * s)), interpolation=cv2.INTER_AREA)
    return gray, s


def remove_small(mask: np.ndarray, min_area: int) -> np.ndarray:
    """Drop connected components (True = ink) smaller than min_area."""
    if min_area <= 0:
        return mask
    n, labels, stats, _ = cv2.connectedComponentsWithStats(mask.astype(np.uint8), connectivity=8)
    keep = np.zeros(n, dtype=bool)
    keep[1:] = stats[1:, cv2.CC_STAT_AREA] >= min_area
    return keep[labels]


def cleanup(gray: np.ndarray, p: CleanupParams) -> np.ndarray:
    """Returns a boolean ink mask (True = black line)."""
    # A light Gaussian blur tames scanner noise without erasing 1 px lines (a median would).
    g = cv2.GaussianBlur(gray, (3, 3), 0)
    bw = cv2.adaptiveThreshold(g, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY, p.blockSize, p.threshold)
    ink = bw == 0
    ink = remove_small(ink, p.denoise)
    if p.minLineWidth > 1:
        k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (p.minLineWidth, p.minLineWidth))
        ink = cv2.dilate(ink.astype(np.uint8), k) > 0
    if p.closeGaps > 0:
        # A plain closing does not bridge the gap between two thin line ends (the
        # bridge "waist" is narrower than the kernel). Dilate by r and erode by r/2:
        # bridges gaps up to ~1.5·r and leaves lines slightly bolder.
        r = p.closeGaps
        kd = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))
        re_ = max(1, r // 2)
        ke = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * re_ + 1, 2 * re_ + 1))
        ink = cv2.erode(cv2.dilate(ink.astype(np.uint8), kd), ke) > 0
    # Tiny white holes inside lines are noise too.
    holes = remove_small(~ink, max(1, p.denoise // 4))
    ink = ~holes
    return ink


def _xy(p) -> tuple[float, float]:
    if hasattr(p, "x"):
        return float(p.x), float(p.y)
    return float(p[0]), float(p[1])


def vectorize(ink: np.ndarray, turdsize: int = 8) -> tuple[str, int]:
    """Trace the ink mask with potracer. Returns (svg path data, number of curves)."""
    import potrace  # potracer

    bm = potrace.Bitmap(ink)
    plist = bm.trace(turdsize=turdsize, alphamax=1.0, opticurve=True, opttolerance=0.2)
    parts: list[str] = []
    for curve in plist:
        sx, sy = _xy(curve.start_point)
        parts.append(f"M{sx:.1f} {sy:.1f}")
        for seg in curve.segments:
            ex, ey = _xy(seg.end_point)
            if seg.is_corner:
                cx, cy = _xy(seg.c)
                parts.append(f"L{cx:.1f} {cy:.1f}L{ex:.1f} {ey:.1f}")
            else:
                c1x, c1y = _xy(seg.c1)
                c2x, c2y = _xy(seg.c2)
                parts.append(f"C{c1x:.1f} {c1y:.1f} {c2x:.1f} {c2y:.1f} {ex:.1f} {ey:.1f}")
        parts.append("Z")
    return "".join(parts), len(plist)


def png_b64(ink: np.ndarray, max_px: int | None = None) -> str:
    img = np.where(ink, 0, 255).astype(np.uint8)
    if max_px:
        img, _ = limit_size(img, max_px)
    ok, buf = cv2.imencode(".png", img)
    if not ok:
        raise GenerationError("No se pudo codificar la imagen.")
    return base64.b64encode(buf.tobytes()).decode("ascii")


def process(path: str, params: dict, vectorize_out: bool, full: bool) -> dict:
    """Run the pipeline. `full=False` returns only a quick preview."""
    img = load_image(path)
    orig_h, orig_w = img.shape[:2]
    gray, scale = limit_size(to_gray(img), MAX_WORK_PX)
    p = CleanupParams.from_dict(params)
    ink = cleanup(gray, p)
    out: dict = {
        "width": int(ink.shape[1]),
        "height": int(ink.shape[0]),
        "originalWidth": int(orig_w),
        "originalHeight": int(orig_h),
        "inkRatio": float(ink.mean()),
        "preview": png_b64(ink, PREVIEW_PX),
    }
    if not full:
        return out
    if vectorize_out:
        vink, vs = limit_size(ink.astype(np.uint8) * 255, MAX_VECTOR_PX)
        d, n = vectorize(vink > 127)
        vh, vw = vink.shape[:2]
        out["svg"] = (
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {vw} {vh}">'
            f'<path d="{d}" fill="#111111" fill-rule="evenodd"/></svg>'
        )
        out["curves"] = n
    else:
        out["png"] = png_b64(ink)
    return out
