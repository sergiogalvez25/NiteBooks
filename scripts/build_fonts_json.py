"""Builds resources/fonts/fonts.json with license info and vertical metrics.

Run: backend/.venv/Scripts/python.exe scripts/build_fonts_json.py
Licenses were verified from the OFL.txt shipped in github.com/google/fonts (ofl/ folder).
"""
import json
from pathlib import Path

from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
FONTS = ROOT / "resources" / "fonts"

OFL = "SIL Open Font License 1.1"
FONTS_DEF = [
    # id, family, file, bold file, license file, url, category, handwriting
    ("playwrite-es", "Playwrite ES", "PlaywriteES-Regular.ttf", None, "playwritees-OFL.txt",
     "https://fonts.google.com/specimen/Playwrite+ES", "handwriting", True),
    ("playwrite-es-guides", "Playwrite ES Guides", "PlaywriteESGuides-Regular.ttf", None, "playwriteesguides-OFL.txt",
     "https://fonts.google.com/specimen/Playwrite+ES+Guides", "handwriting", True),
    ("andika", "Andika", "Andika-Regular.ttf", "Andika-Bold.ttf", "andika-OFL.txt",
     "https://fonts.google.com/specimen/Andika", "print-learning", True),
    ("nunito", "Nunito", "Nunito-Regular.ttf", "Nunito-Bold.ttf", "nunito-OFL.txt",
     "https://fonts.google.com/specimen/Nunito", "sans", False),
    ("fredoka", "Fredoka", "Fredoka-Regular.ttf", "Fredoka-Bold.ttf", "fredoka-OFL.txt",
     "https://fonts.google.com/specimen/Fredoka", "display", False),
    ("lora", "Lora", "Lora-Regular.ttf", "Lora-Bold.ttf", "lora-OFL.txt",
     "https://fonts.google.com/specimen/Lora", "serif", False),
    ("atkinson", "Atkinson Hyperlegible", "AtkinsonHyperlegible-Regular.ttf", "AtkinsonHyperlegible-Bold.ttf",
     "atkinsonhyperlegible-OFL.txt", "https://fonts.google.com/specimen/Atkinson+Hyperlegible", "sans", False),
    ("inter", "Inter", "Inter-Regular.ttf", "Inter-Bold.ttf", "inter-OFL.txt",
     "https://fonts.google.com/specimen/Inter", "sans", False),
]


def metrics(path: Path) -> dict:
    f = TTFont(path)
    upm = f["head"].unitsPerEm
    os2 = f["OS/2"]
    hhea = f["hhea"]
    return {
        "unitsPerEm": upm,
        "ascender": hhea.ascent,
        "descender": hhea.descent,
        "xHeight": getattr(os2, "sxHeight", 0) or int(upm * 0.5),
        "capHeight": getattr(os2, "sCapHeight", 0) or int(upm * 0.7),
    }


def main() -> None:
    out = []
    for fid, family, file, bold, lic, url, cat, hw in FONTS_DEF:
        lic_text = (FONTS / "licenses" / lic).read_text(encoding="utf-8")
        assert "SIL OPEN FONT LICENSE" in lic_text.upper(), f"{lic} is not OFL"
        out.append({
            "id": fid,
            "family": family,
            "file": file,
            "boldFile": bold,
            "license": OFL,
            "licenseFile": f"licenses/{lic}",
            "url": url,
            "commercialUse": True,
            "category": cat,
            "handwriting": hw,
            "builtin": True,
            "metrics": metrics(FONTS / file),
        })
    (FONTS / "fonts.json").write_text(json.dumps(out, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"fonts.json: {len(out)} fuentes")


if __name__ == "__main__":
    main()
