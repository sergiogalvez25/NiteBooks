"""python -I add_fonts.py <download dir> <repo resources/fonts dir>"""
import json
import shutil
import sys
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

src, dst = Path(sys.argv[1]), Path(sys.argv[2])
NEEDED = "áéíóúüñÁÉÍÓÚÜÑ¿¡«»"

# id, family, category, regular source, bold source (or None), variable?, license key
FONTS = [
    ("baloo2", "Baloo 2", "display", "Baloo2[wght].ttf", "var", "baloo2"),
    ("comfortaa", "Comfortaa", "display", "Comfortaa[wght].ttf", "var", "comfortaa"),
    ("quicksand", "Quicksand", "sans", "Quicksand[wght].ttf", "var", "quicksand"),
    ("playfair", "Playfair Display", "serif", "PlayfairDisplay[wght].ttf", "var", "playfairdisplay"),
    ("caveat", "Caveat", "handwriting", "Caveat[wght].ttf", "var", "caveat"),
    ("cinzel", "Cinzel", "serif", "Cinzel[wght].ttf", "var", "cinzel"),
    ("amatic", "Amatic SC", "display", "AmaticSC-Regular.ttf", "AmaticSC-Bold.ttf", "amaticsc"),
    ("patrick-hand", "Patrick Hand", "handwriting", "PatrickHand-Regular.ttf", None, "patrickhand"),
    ("pacifico", "Pacifico", "display", "Pacifico-Regular.ttf", None, "pacifico"),
    ("righteous", "Righteous", "display", "Righteous-Regular.ttf", None, "righteous"),
    ("sniglet", "Sniglet", "display", "Sniglet-Regular.ttf", "Sniglet-ExtraBold.ttf", "sniglet"),
    ("bubblegum", "Bubblegum Sans", "display", "BubblegumSans-Regular.ttf", None, "bubblegumsans"),
]

entries = []
for fid, family, cat, reg, bold, lic in FONTS:
    stem = family.replace(" ", "")
    if bold == "var":
        font = TTFont(str(src / reg))
        axes = {a.axisTag: (a.minValue, a.maxValue) for a in font["fvar"].axes}
        lo, hi = axes["wght"]
        outs = [(f"{stem}-Regular.ttf", max(lo, min(hi, 400))), (f"{stem}-Bold.ttf", max(lo, min(hi, 700)))]
        for out, w in outs:
            inst = instantiateVariableFont(TTFont(str(src / reg)), {"wght": w}, updateFontNames=True)
            inst.save(str(dst / out))
        reg_out, bold_out = outs[0][0], outs[1][0]
    else:
        reg_out = f"{stem}-Regular.ttf"
        shutil.copy(src / reg, dst / reg_out)
        bold_out = None
        if bold:
            bold_out = f"{stem}-Bold.ttf"
            shutil.copy(src / bold, dst / bold_out)
    f = TTFont(str(dst / reg_out))
    cmap = f.getBestCmap()
    missing = [c for c in NEEDED if ord(c) not in cmap]
    os2, head, hhea = f["OS/2"], f["head"], f["hhea"]
    shutil.copy(src / f"{lic}-OFL.txt", dst / "licenses" / f"{fid}-OFL.txt")
    entries.append({
        "id": fid,
        "family": family,
        "file": reg_out,
        "boldFile": bold_out,
        "license": "SIL Open Font License 1.1",
        "licenseFile": f"licenses/{fid}-OFL.txt",
        "url": f"https://fonts.google.com/specimen/{family.replace(' ', '+')}",
        "commercialUse": True,
        "category": cat,
        "handwriting": False,
        "builtin": True,
        "metrics": {
            "unitsPerEm": head.unitsPerEm,
            "ascender": hhea.ascent,
            "descender": hhea.descent,
            "xHeight": getattr(os2, "sxHeight", 0) or int(head.unitsPerEm * 0.5),
            "capHeight": getattr(os2, "sCapHeight", 0) or int(head.unitsPerEm * 0.7),
        },
    })
    print(fid, reg_out, bold_out, "FALTAN:" + "".join(missing) if missing else "ok")

fj = dst / "fonts.json"
data = json.loads(fj.read_text("utf-8"))
ids = {e["id"] for e in data}
data += [e for e in entries if e["id"] not in ids]
fj.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", "utf-8")
print("fuentes:", len(data))
