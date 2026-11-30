from pathlib import Path

from fastapi import APIRouter, HTTPException
from fontTools.ttLib import TTFont
from pydantic import BaseModel

router = APIRouter()


class FontRequest(BaseModel):
    path: str


@router.post("/fonts/inspect")
def inspect_font(req: FontRequest) -> dict:
    """Family name, embedding permission and vertical metrics of a TTF/OTF."""
    p = Path(req.path)
    if not p.exists():
        raise HTTPException(404, "No existe el archivo de fuente.")
    try:
        f = TTFont(str(p), lazy=True)
    except Exception as e:  # noqa: BLE001
        raise HTTPException(422, f"No es una fuente válida: {e}") from e
    upm = f["head"].unitsPerEm
    os2 = f["OS/2"] if "OS/2" in f else None
    hhea = f["hhea"]
    name = f["name"]
    family = name.getDebugName(16) or name.getDebugName(1) or p.stem
    license_desc = name.getDebugName(13) or ""
    license_url = name.getDebugName(14) or ""
    fs_type = int(getattr(os2, "fsType", 0)) if os2 is not None else 0
    # fsType bit 1 (value 2) = restricted license embedding: cannot be embedded in PDFs.
    restricted = bool(fs_type & 0x2)
    return {
        "family": family,
        "licenseDescription": license_desc[:400],
        "licenseUrl": license_url,
        "embeddable": not restricted,
        "fsType": fs_type,
        "metrics": {
            "unitsPerEm": upm,
            "ascender": hhea.ascent,
            "descender": hhea.descent,
            "xHeight": (getattr(os2, "sxHeight", 0) or int(upm * 0.5)) if os2 is not None else int(upm * 0.5),
            "capHeight": (getattr(os2, "sCapHeight", 0) or int(upm * 0.7)) if os2 is not None else int(upm * 0.7),
        },
    }
