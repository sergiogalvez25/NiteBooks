"""Creates static Regular/Bold instances of the bundled variable fonts.

Chromium embeds variable fonts in PDFs as Type 3 glyph procedures; static TrueType
instances are embedded as proper TrueType subsets with their real names.
Run: backend/.venv/Scripts/python.exe scripts/instance_fonts.py
"""
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

FONTS = Path(__file__).resolve().parent.parent / "resources" / "fonts"

# source variable file -> list of (output file, axis values, style name)
JOBS = {
    "PlaywriteES.ttf": [("PlaywriteES-Regular.ttf", {"wght": 400}, "Regular")],
    "Nunito.ttf": [("Nunito-Regular.ttf", {"wght": 400}, "Regular"), ("Nunito-Bold.ttf", {"wght": 700}, "Bold")],
    "Fredoka.ttf": [("Fredoka-Regular.ttf", {"wght": 400, "wdth": 100}, "Regular"), ("Fredoka-Bold.ttf", {"wght": 700, "wdth": 100}, "Bold")],
    "Lora.ttf": [("Lora-Regular.ttf", {"wght": 400}, "Regular"), ("Lora-Bold.ttf", {"wght": 700}, "Bold")],
    "Inter.ttf": [("Inter-Regular.ttf", {"wght": 400, "opsz": 14}, "Regular"), ("Inter-Bold.ttf", {"wght": 700, "opsz": 14}, "Bold")],
}


def main() -> None:
    for src, outs in JOBS.items():
        path = FONTS / src
        if not path.exists():
            print(f"(omitido) {src}")
            continue
        for out, axes, style in outs:
            font = TTFont(str(path))
            axes = {k: v for k, v in axes.items() if k in {a.axisTag for a in font["fvar"].axes}}
            inst = instantiateVariableFont(font, axes, updateFontNames=True)
            inst.save(str(FONTS / out))
            print("creado", out)
        path.unlink()
        print("eliminado", src)


if __name__ == "__main__":
    main()
