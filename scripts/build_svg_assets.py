"""Writes the bundled SVG assets (original drawings made for this app) and assets.json.

All shapes use fill="currentColor" for the main body so the "change colour"
difference and colouring work; strokes are black. License: own work, free for
commercial use within books made with the app.
Run: backend/.venv/Scripts/python.exe scripts/build_svg_assets.py
"""
import json
import math
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "resources" / "svg-assets"
LICENSE = "Original de Estudio de Libros (CC0) — uso comercial permitido"
W = "#ffffff"


def star_points(cx, cy, ro, ri, n=5):
    pts = []
    for i in range(n * 2):
        r = ro if i % 2 == 0 else ri
        a = math.pi * i / n - math.pi / 2
        pts.append(f"{cx + r * math.cos(a):.1f},{cy + r * math.sin(a):.1f}")
    return " ".join(pts)


def rays():
    out = []
    for k in range(8):
        a = k * math.pi / 4
        out.append(f"M{50 + 28 * math.cos(a):.1f} {50 + 28 * math.sin(a):.1f}L{50 + 42 * math.cos(a):.1f} {50 + 42 * math.sin(a):.1f}")
    return "".join(out)


def petals():
    out = []
    for k in range(6):
        a = k * math.pi / 3
        out.append(f'<circle cx="{50 + 13 * math.cos(a):.1f}" cy="{38 + 13 * math.sin(a):.1f}" r="10" fill="currentColor"/>')
    return "".join(out)


ASSETS = [
    ("sol", "Sol", "cielo", True, f'<path d="{rays()}"/><circle cx="50" cy="50" r="20" fill="currentColor"/>'),
    ("nube", "Nube", "cielo", False, '<path d="M20 70 A13 13 0 0 1 28 45 A18 18 0 0 1 60 36 A15 15 0 0 1 82 52 A10 10 0 0 1 80 70 Z" fill="currentColor"/>'),
    ("arbol", "Árbol", "naturaleza", False,
     f'<rect x="44" y="58" width="12" height="32" fill="{W}"/><path d="M56 74 L66 66"/>'
     '<path d="M50 12 C70 12 84 26 80 42 C88 52 78 66 64 62 C58 70 40 70 34 62 C18 66 12 50 22 42 C16 26 32 12 50 12 Z" fill="currentColor"/>'),
    ("casa", "Casa", "objetos", False,
     f'<rect x="64" y="20" width="8" height="16" fill="{W}"/><rect x="20" y="45" width="60" height="45" fill="currentColor"/>'
     f'<path d="M14 48 L50 16 L86 48 Z" fill="{W}"/><rect x="28" y="62" width="14" height="28" fill="{W}"/>'
     f'<rect x="56" y="56" width="16" height="14" fill="{W}"/><path d="M64 56 V70 M56 63 H72"/>'),
    ("flor", "Flor", "naturaleza", False,
     f'<path d="M50 55 C50 70 48 80 50 94"/><path d="M50 78 C58 68 70 70 72 72 C66 80 56 82 50 78 Z" fill="{W}"/>'
     f'{petals()}<circle cx="50" cy="38" r="8" fill="{W}"/>'),
    ("estrella", "Estrella", "cielo", True, f'<polygon points="{star_points(50, 54, 40, 17)}" fill="currentColor"/>'),
    ("corazon", "Corazón", "formas", True, '<path d="M50 86 C20 64 10 46 18 32 C26 18 44 20 50 34 C56 20 74 18 82 32 C90 46 80 64 50 86 Z" fill="currentColor"/>'),
    ("pez", "Pez", "animales", False,
     '<path d="M72 50 L90 34 L88 66 Z" fill="currentColor"/><path d="M18 50 C30 28 62 28 74 50 C62 72 30 72 18 50 Z" fill="currentColor"/>'
     f'<circle cx="32" cy="46" r="4" fill="{W}"/><circle cx="32" cy="46" r="1.5" fill="#111"/><path d="M44 36 C48 28 56 28 58 36"/><path d="M40 42 C44 48 44 54 40 58"/>'),
    ("mariposa", "Mariposa", "animales", True,
     '<path d="M48 46 C30 18 10 24 14 40 C16 52 34 54 48 50 Z" fill="currentColor"/><path d="M52 46 C70 18 90 24 86 40 C84 52 66 54 52 50 Z" fill="currentColor"/>'
     '<path d="M48 54 C34 58 22 70 30 80 C38 86 46 72 48 60 Z" fill="currentColor"/><path d="M52 54 C66 58 78 70 70 80 C62 86 54 72 52 60 Z" fill="currentColor"/>'
     f'<ellipse cx="50" cy="52" rx="4" ry="22" fill="{W}"/><path d="M48 31 C44 20 40 16 36 14 M52 31 C56 20 60 16 64 14"/>'),
    ("seta", "Seta", "naturaleza", False,
     f'<path d="M38 54 L36 86 C36 90 64 90 64 86 L62 54 Z" fill="{W}"/><path d="M14 54 C14 26 86 26 86 54 Z" fill="currentColor"/>'
     f'<circle cx="30" cy="44" r="5" fill="{W}"/><circle cx="52" cy="36" r="6" fill="{W}"/><circle cx="70" cy="46" r="4" fill="{W}"/>'),
    ("manzana", "Manzana", "comida", False,
     '<path d="M50 30 C36 20 16 28 18 52 C20 76 38 90 50 82 C62 90 80 76 82 52 C84 28 64 20 50 30 Z" fill="currentColor"/>'
     f'<path d="M50 30 C50 22 52 16 56 12"/><path d="M54 22 C60 12 72 12 74 16 C68 24 60 26 54 22 Z" fill="{W}"/><path d="M30 48 C30 42 34 38 38 36"/>'),
    ("globo", "Globo", "objetos", False,
     '<ellipse cx="50" cy="40" rx="24" ry="28" fill="currentColor"/><path d="M46 68 L54 68 L50 74 Z" fill="currentColor"/>'
     '<path d="M50 74 C44 82 58 86 50 96"/><path d="M38 30 C40 24 44 20 48 20"/>'),
    ("barco", "Barco", "transporte", False,
     f'<path d="M48 66 L48 14"/><path d="M52 18 L52 60 L80 60 Z" fill="{W}"/><path d="M44 26 L44 60 L22 60 Z" fill="currentColor"/>'
     '<path d="M48 14 L58 18 L48 22 Z" fill="#111"/><path d="M12 66 L88 66 L76 84 L24 84 Z" fill="currentColor"/>'),
    ("coche", "Coche", "transporte", False,
     '<path d="M10 66 L14 50 L30 48 L40 34 L70 34 L80 48 L90 52 L90 66 Z" fill="currentColor"/>'
     f'<path d="M44 38 L54 38 L54 48 L36 48 Z" fill="{W}"/><path d="M58 38 L68 38 L76 48 L58 48 Z" fill="{W}"/>'
     f'<circle cx="28" cy="68" r="9" fill="{W}"/><circle cx="72" cy="68" r="9" fill="{W}"/><circle cx="28" cy="68" r="2.5" fill="#111"/><circle cx="72" cy="68" r="2.5" fill="#111"/>'),
    ("pajaro", "Pájaro", "animales", False,
     '<path d="M20 58 L6 50 L8 64 Z" fill="currentColor"/><path d="M44 72 L42 86 M54 72 L56 86"/>'
     '<path d="M20 58 C20 40 40 32 56 38 C62 26 80 26 82 40 C84 52 74 58 66 60 C60 74 30 76 20 58 Z" fill="currentColor"/>'
     f'<path d="M36 52 C44 44 56 46 60 54 C52 60 42 60 36 52 Z" fill="{W}"/><path d="M82 38 L94 42 L82 46 Z" fill="{W}"/><circle cx="72" cy="38" r="3" fill="#111"/>'),
    ("luna", "Luna", "cielo", False, '<path d="M62 12 C38 14 22 34 24 54 C26 76 46 92 70 88 C52 80 42 64 44 48 C46 32 54 18 62 12 Z" fill="currentColor"/>'),
    ("regalo", "Regalo", "objetos", True,
     '<rect x="18" y="44" width="64" height="44" fill="currentColor"/><rect x="14" y="34" width="72" height="12" fill="currentColor"/>'
     f'<rect x="45" y="34" width="10" height="54" fill="{W}"/><path d="M50 34 C40 18 26 22 32 32 C36 36 44 36 50 34 Z" fill="{W}"/><path d="M50 34 C60 18 74 22 68 32 C64 36 56 36 50 34 Z" fill="{W}"/>'),
    ("taza", "Taza", "objetos", False,
     '<path d="M68 44 C86 42 88 66 66 66"/><path d="M20 34 L70 34 L64 82 C62 88 28 88 26 82 Z" fill="currentColor"/>'
     '<path d="M36 24 C32 18 40 14 36 8 M50 24 C46 18 54 14 50 8"/><path d="M14 92 L76 92"/>'),
    ("pelota", "Pelota", "juguetes", True, '<circle cx="50" cy="50" r="36" fill="currentColor"/><path d="M50 14 C34 30 34 70 50 86 M50 14 C66 30 66 70 50 86 M14 50 L86 50"/>'),
    ("caracol", "Caracol", "animales", False,
     f'<path d="M8 82 C20 76 70 76 88 82 C88 88 12 88 8 82 Z" fill="{W}"/><path d="M74 78 C80 64 84 58 82 50 M82 50 L86 38 M82 50 L94 44"/>'
     '<circle cx="46" cy="54" r="26" fill="currentColor"/><path d="M46 54 C46 48 54 48 54 54 C54 62 42 64 38 56 C34 46 46 38 56 42 C66 48 64 66 52 72"/>'),
    ("cometa", "Cometa", "juguetes", False,
     '<path d="M50 8 L80 40 L50 80 L20 40 Z" fill="currentColor"/><path d="M50 8 L50 80 M20 40 L80 40"/>'
     '<path d="M50 80 C44 86 58 88 52 96"/><path d="M48 86 L42 84 L44 90 Z M54 92 L60 90 L58 96 Z" fill="#111"/>'),
    ("hoja", "Hoja", "naturaleza", False,
     '<path d="M20 82 C14 40 44 14 86 14 C86 56 62 86 20 82 Z" fill="currentColor"/><path d="M20 82 L76 24 M40 62 L36 44 M52 50 L50 32 M44 58 L62 58 M58 42 L74 44"/>'),
    ("paraguas", "Paraguas", "objetos", False,
     '<path d="M50 26 L50 82 C50 92 38 92 38 84 M50 26 L50 16"/>'
     '<path d="M10 50 C14 24 86 24 90 50 C84 44 76 44 70 50 C64 44 56 44 50 50 C44 44 36 44 30 50 C24 44 16 44 10 50 Z" fill="currentColor"/>'),
    ("gato", "Gato", "animales", True,
     '<path d="M22 36 L26 12 L42 28 C48 26 52 26 58 28 L74 12 L78 36 C86 50 82 78 50 82 C18 78 14 50 22 36 Z" fill="currentColor"/>'
     f'<ellipse cx="38" cy="50" rx="5" ry="7" fill="{W}"/><ellipse cx="62" cy="50" rx="5" ry="7" fill="{W}"/><circle cx="38" cy="51" r="2" fill="#111"/><circle cx="62" cy="51" r="2" fill="#111"/>'
     '<path d="M46 62 L54 62 L50 67 Z" fill="#111"/><path d="M30 64 L12 60 M30 68 L12 70 M70 64 L88 60 M70 68 L88 70 M50 67 C48 72 44 72 42 70 M50 67 C52 72 56 72 58 70"/>'),
]


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    meta = []
    for fid, name, cat, symmetric, body in ASSETS:
        svg = (
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
            '<g fill="none" stroke="#111111" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">'
            f"{body}</g></svg>\n"
        )
        (OUT / f"{fid}.svg").write_text(svg, encoding="utf-8")
        meta.append({
            "id": fid, "file": f"{fid}.svg", "name": name, "category": cat,
            "license": LICENSE, "commercialUse": True, "differences": True, "symmetric": symmetric, "builtin": True,
        })
    (OUT / "assets.json").write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"{len(meta)} SVG escritos en {OUT}")


if __name__ == "__main__":
    main()
