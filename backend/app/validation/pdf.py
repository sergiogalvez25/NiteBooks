"""PDF validation after export: page count, page sizes (pt) and embedded fonts."""
from __future__ import annotations

from dataclasses import dataclass, field, asdict
from pathlib import Path
from typing import Iterable

from pypdf import PdfReader
from pypdf.generic import DictionaryObject, IndirectObject

# Exported pages are cropped to the exact size (validation/fit.py), so the check is strict.
SIZE_TOLERANCE_PT = 0.05


@dataclass
class PageInfo:
    index: int
    widthPt: float
    heightPt: float
    ok: bool = True


@dataclass
class FontInfo:
    name: str
    embedded: bool


@dataclass
class Report:
    ok: bool
    pageCount: int
    pages: list[PageInfo] = field(default_factory=list)
    fonts: list[FontInfo] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)

    def to_dict(self) -> dict:
        return asdict(self)


def _resolve(obj):
    return obj.get_object() if isinstance(obj, IndirectObject) else obj


def _font_embedded(font: DictionaryObject) -> bool:
    subtype = font.get("/Subtype")
    if subtype == "/Type3":
        return True  # glyphs are defined inside the PDF
    if subtype == "/Type0":
        desc = _resolve(font.get("/DescendantFonts"))
        if not desc:
            return False
        font = _resolve(desc[0])
    fd = _resolve(font.get("/FontDescriptor"))
    if not fd:
        return False
    return any(k in fd for k in ("/FontFile", "/FontFile2", "/FontFile3"))


def _iter_fonts(resources, seen: set[int]) -> Iterable[tuple[str, DictionaryObject]]:
    resources = _resolve(resources)
    if not resources:
        return
    fonts = _resolve(resources.get("/Font"))
    if fonts:
        for key_name, ref in fonts.items():
            f = _resolve(ref)
            key = getattr(ref, "idnum", None) or id(f)
            if key in seen:
                continue
            seen.add(key)
            if f.get("/Subtype") == "/Type3":
                yield f"Type 3 ({str(key_name)[1:]})", f
            else:
                yield str(f.get("/BaseFont", "/(sin nombre)"))[1:], f
    xobjects = _resolve(resources.get("/XObject"))
    if xobjects:
        for _, ref in xobjects.items():
            x = _resolve(ref)
            if x.get("/Subtype") == "/Form" and "/Resources" in x:
                yield from _iter_fonts(x["/Resources"], seen)


def validate_pdf(
    path: str | Path,
    expected_pages: int | None = None,
    expected_sizes: list[dict] | None = None,
    tolerance: float = SIZE_TOLERANCE_PT,
) -> Report:
    path = Path(path)
    if not path.exists():
        return Report(ok=False, pageCount=0, errors=[f"No existe el archivo {path.name}"])
    try:
        reader = PdfReader(str(path))
    except Exception as e:  # noqa: BLE001
        return Report(ok=False, pageCount=0, errors=[f"PDF ilegible: {e}"])

    rep = Report(ok=True, pageCount=len(reader.pages))
    if expected_pages is not None and rep.pageCount != expected_pages:
        rep.errors.append(f"El PDF tiene {rep.pageCount} páginas; se esperaban {expected_pages}.")

    bad_sizes = 0
    seen: set[int] = set()
    fonts: dict[str, bool] = {}
    for i, page in enumerate(reader.pages):
        box = page.mediabox
        w, h = float(box.width), float(box.height)
        ok = True
        if expected_sizes:
            exp = expected_sizes[min(i, len(expected_sizes) - 1)]
            ok = abs(w - exp["widthPt"]) <= tolerance and abs(h - exp["heightPt"]) <= tolerance
            if not ok:
                bad_sizes += 1
        rep.pages.append(PageInfo(index=i + 1, widthPt=round(w, 3), heightPt=round(h, 3), ok=ok))
        for name, font in _iter_fonts(page.get("/Resources"), seen):
            emb = _font_embedded(font)
            fonts[name] = fonts.get(name, True) and emb

    if bad_sizes:
        exp = expected_sizes[0]
        rep.errors.append(
            f"{bad_sizes} página(s) no miden {exp['widthPt']:.2f} × {exp['heightPt']:.2f} pt (tolerancia {tolerance} pt)."
        )
    rep.fonts = [FontInfo(name=n, embedded=e) for n, e in sorted(fonts.items())]
    not_embedded = [f.name for f in rep.fonts if not f.embedded]
    if not_embedded:
        rep.errors.append("Fuentes no incrustadas: " + ", ".join(not_embedded))
    if any(f.name.startswith("Type 3") for f in rep.fonts):
        rep.warnings.append(
            "Incluye glifos Type 3 (texto punteado de caligrafía o fuentes variables): van incrustados como dibujos vectoriales y KDP los acepta."
        )
    if reader.is_encrypted:
        rep.errors.append("El PDF está cifrado; KDP no lo acepta.")
    rep.ok = not rep.errors
    return rep
