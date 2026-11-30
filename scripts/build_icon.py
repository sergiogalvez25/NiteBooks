"""NiteBooks logo: a bold N, right stem in a different colour.
Writes app/src/assets/logo.svg, app/build/icon.png (512) and app/build/icon.ico.
Run: backend/.venv/Scripts/python.exe scripts/build_icon.py
"""
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
BG = "#151826"
BODY = "#F5F5FA"
ACCENT = "#F5A524"

# Geometry on a 512 grid
R_BG = 112
LEFT = (124, 116, 210, 396)
RIGHT = (302, 116, 388, 396)
DIAG = [(124, 134), (142, 116), (214, 116), (388, 378), (370, 396), (302, 396)]
R_STEM = 16


def svg() -> str:
    pts = " ".join(f"{x},{y}" for x, y in DIAG)
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">'
        f'<rect width="512" height="512" rx="{R_BG}" fill="{BG}"/>'
        f'<rect x="{LEFT[0]}" y="{LEFT[1]}" width="{LEFT[2]-LEFT[0]}" height="{LEFT[3]-LEFT[1]}" rx="{R_STEM}" fill="{BODY}"/>'
        f'<polygon points="{pts}" fill="{BODY}"/>'
        f'<rect x="{RIGHT[0]}" y="{RIGHT[1]}" width="{RIGHT[2]-RIGHT[0]}" height="{RIGHT[3]-RIGHT[1]}" rx="{R_STEM}" fill="{ACCENT}"/>'
        f'<rect x="{RIGHT[0]}" y="{RIGHT[3]-R_STEM}" width="{R_STEM}" height="{R_STEM}" fill="{ACCENT}"/>'
        "</svg>\n"
    )


def raster(size: int = 2048) -> Image.Image:
    k = size / 512
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    s = lambda box: tuple(v * k for v in box)
    d.rounded_rectangle((0, 0, size - 1, size - 1), radius=R_BG * k, fill=BG)
    d.rounded_rectangle(s(LEFT), radius=R_STEM * k, fill=BODY)
    d.polygon([(x * k, y * k) for x, y in DIAG], fill=BODY)
    d.rounded_rectangle(s(RIGHT), radius=R_STEM * k, fill=ACCENT)
    d.rectangle(s((RIGHT[0], RIGHT[3] - R_STEM, RIGHT[0] + R_STEM, RIGHT[3])), fill=ACCENT)
    return img


def main() -> None:
    (ROOT / "app" / "src" / "assets").mkdir(parents=True, exist_ok=True)
    (ROOT / "app" / "src" / "assets" / "logo.svg").write_text(svg(), encoding="utf-8")
    build = ROOT / "app" / "build"
    build.mkdir(exist_ok=True)
    big = raster()
    big.resize((512, 512), Image.LANCZOS).save(build / "icon.png")
    sizes = [16, 24, 32, 48, 64, 128, 256]
    big.resize((256, 256), Image.LANCZOS).save(build / "icon.ico", sizes=[(s, s) for s in sizes])
    print("logo listo")


if __name__ == "__main__":
    main()
