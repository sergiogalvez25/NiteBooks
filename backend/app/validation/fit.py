"""Exact page sizes for exported PDFs.

Chromium's printToPDF rounds the paper size to 1/100 inch (a 12.4347" KDP cover comes out at
12.43"). The app therefore prints on a page rounded UP to the next 1/100", with the artwork at
its exact size in the top-left corner, and this step crops every page box to the exact size.
Only white margin is removed; the content stream is untouched.
"""
from __future__ import annotations

import os
from pathlib import Path

from pypdf import PdfReader, PdfWriter
from pypdf.generic import RectangleObject


def fit_page_boxes(path: str | Path, sizes: list[dict]) -> int:
    """Crop each page to sizes[i] (pt), keeping the top-left corner. Returns pages changed."""
    path = Path(path)
    reader = PdfReader(str(path))
    writer = PdfWriter(clone_from=reader)
    changed = 0
    for i, page in enumerate(writer.pages):
        exp = sizes[min(i, len(sizes) - 1)]
        w, h = float(exp["widthPt"]), float(exp["heightPt"])
        box = page.mediabox
        left, top = float(box.left), float(box.top)
        cur_w, cur_h = float(box.width), float(box.height)
        if abs(cur_w - w) < 1e-3 and abs(cur_h - h) < 1e-3:
            continue
        rect = RectangleObject([left, top - h, left + w, top])
        page.mediabox = rect
        page.cropbox = rect
        page.trimbox = rect
        page.bleedbox = rect
        page.artbox = rect
        changed += 1
    if changed:
        tmp = path.with_suffix(".fit.tmp")
        with open(tmp, "wb") as f:
            writer.write(f)
        os.replace(tmp, path)
    return changed
