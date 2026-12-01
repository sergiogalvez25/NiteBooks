"""Builds the bundled design templates (resources/templates.json) and their palettes.

A template is a partial book format: frame, palette, fonts, header, page numbers and
`design` (header style, ornament, backdrop, title colour). It never changes the trim size,
bleed or margins. Palette roles: [ink, accent, second accent, light].
Run: backend/.venv/Scripts/python.exe scripts/build_templates.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / "resources"

P, H, C = "puzzles", "handwriting", "coloring"

# id, name, description, book types, palette, title font, body font,
# frame (style, width, colour role, padding), header (style, size, align, show), ornament, backdrop,
# title colour, page number (style, position), tags
T = [
    # ------------------------------------------------------------- puzzles
    ("clasico-elegante", "Clásico elegante", "Serif con filetes dorados. Para adultos y regalos.", [P], ["#1f2a44", "#8c6d3f", "#c9a96e", "#efe6d5"], "playfair", "lora", ("thick_thin", 1, 0, 10), ("flourish", 24, "center", True), "none", "none", "ink", ("dashes", "bottom-center"), ["adultos", "elegante"]),
    ("sopa-de-colores", "Sopa de colores", "Cinta de color y estrellas. Alegre para todas las edades.", [P], ["#1d3557", "#e63946", "#f4a261", "#a8dadc"], "baloo2", "nunito", ("rounded", 1.5, 1, 10), ("banner", 22, "center", True), "stars", "none", "ink", ("pill", "bottom-center"), ["infantil", "color"]),
    ("cuaderno-de-viaje", "Cuaderno de viaje", "Letra rotulada y soles. Ideal para pasatiempos de vacaciones.", [P, H], ["#264653", "#2a9d8f", "#e9c46a", "#f1e9d2"], "amatic", "nunito", ("dashed", 1.2, 1, 10), ("pill", 30, "center", True), "suns", "none", "ink", ("plain", "bottom-outside"), ["viajes", "verano"]),
    ("mente-zen", "Mente zen", "Tonos salvia, hojas y mucho aire. Relajante.", [P, C], ["#2f3e46", "#52796f", "#84a98c", "#cad2c5"], "comfortaa", "quicksand", ("none", 1, 0, 8), ("underline", 22, "center", True), "leaves", "none", "accent", ("badge", "bottom-center"), ["adultos", "relax"]),
    ("letra-grande", "Letra grande", "Máxima legibilidad para mayores: títulos grandes y alto contraste.", [P], ["#111111", "#1b4965", "#5fa8d3", "#cae9ff"], "atkinson", "atkinson", ("simple", 1.5, 0, 8), ("plain", 28, "center", True), "none", "header", "ink", ("plain", "bottom-center"), ["mayores", "letra grande"]),
    ("retro-70", "Retro 70", "Naranjas cálidos, marco ondulado y cintas.", [P], ["#3d2c2e", "#d95d39", "#f0a202", "#f7e3af"], "righteous", "nunito", ("wavy", 1.2, 1, 8), ("ribbon", 22, "center", True), "suns", "none", "ink", ("pill", "bottom-center"), ["retro", "color"]),
    ("noche-estrellada", "Noche estrellada", "Azul noche y estrellas doradas.", [P, C], ["#14213d", "#3a0ca3", "#fca311", "#e5e5e5"], "fredoka", "nunito", ("stitched", 1.2, 0, 8), ("banner", 22, "center", True), "stars", "none", "ink", ("badge", "bottom-center"), ["noche", "espacio"]),
    ("jardin-ingles", "Jardín inglés", "Festón, flores y pestaña de color.", [P], ["#3a5a40", "#bc4749", "#f2a65a", "#f2e8cf"], "playfair", "lora", ("scallop", 1, 0, 8), ("tab", 22, "center", True), "flowers", "none", "ink", ("dashes", "bottom-center"), ["flores", "primavera"]),
    ("marino", "Marino", "Azules de mar, burbujas y olas.", [P], ["#023047", "#219ebc", "#ffb703", "#d6f0f7"], "baloo2", "nunito", ("wavy", 1.2, 1, 8), ("pill", 22, "center", True), "bubbles", "none", "ink", ("badge", "bottom-outside"), ["mar", "verano"]),
    ("detective", "Detective", "Sepia, mayúsculas romanas y doble filete. Misterio para adultos.", [P], ["#2b2b2b", "#7f5539", "#b08968", "#ede0d4"], "cinzel", "lora", ("double", 1, 0, 10), ("flourish", 22, "center", True), "geo", "none", "ink", ("dashes", "bottom-outside"), ["adultos", "misterio"]),
    ("fiesta-pop", "Fiesta pop", "Rosa y azul eléctrico, puntos y destellos.", [P, H], ["#2d0a4e", "#ff006e", "#3a86ff", "#ffe5f1"], "bubblegum", "nunito", ("dotted", 1.2, 1, 10), ("banner", 24, "center", True), "sparkles", "none", "ink", ("pill", "bottom-center"), ["infantil", "fiesta"]),
    ("navidad", "Navidad", "Rojo y verde, copos de nieve y cintas.", [P, H, C], ["#1b4332", "#c1121f", "#2d6a4f", "#fdf0d5"], "sniglet", "nunito", ("decorative", 1, 0, 8), ("ribbon", 22, "center", True), "snow", "none", "ink", ("badge", "bottom-center"), ["navidad", "invierno"]),
    ("otono", "Otoño", "Ocres, hojas y esquinas marcadas.", [P], ["#432818", "#bb9457", "#99582a", "#ffe6a7"], "playfair", "nunito", ("corners", 1.5, 1, 10), ("underline", 22, "center", True), "leaves", "none", "ink", ("plain", "bottom-center"), ["otoño"]),
    ("minimal-moderno", "Minimal moderno", "Sin marco, banda suave y tipografía limpia.", [P, H, C], ["#111827", "#6366f1", "#22d3ee", "#eef2ff"], "inter", "inter", ("none", 1, 0, 8), ("plain", 20, "left", True), "none", "header", "ink", ("page_n", "bottom-outside"), ["moderno", "minimal"]),
    ("geometrico", "Geométrico", "Triángulos, esquinas y morados grisáceos.", [P], ["#22223b", "#4a4e69", "#9a8c98", "#f2e9e4"], "righteous", "atkinson", ("corners", 1.5, 0, 10), ("tab", 22, "center", True), "geo", "none", "ink", ("pill", "bottom-outside"), ["moderno"]),
    ("musica", "Música", "Notas musicales y rojos vivos.", [P, C], ["#2b2d42", "#ef233c", "#8d99ae", "#edf2f4"], "fredoka", "nunito", ("rounded", 1.2, 0, 10), ("pill", 22, "center", True), "notes", "none", "ink", ("badge", "bottom-center"), ["música"]),
    # ------------------------------------------------------------- handwriting
    ("arcoiris-escolar", "Arcoíris escolar", "Colores de colegio y estrellas. Para los más pequeños.", [H], ["#22223b", "#ef476f", "#06d6a0", "#fff1d6"], "baloo2", "andika", ("rounded", 1.5, 1, 10), ("banner", 22, "center", True), "stars", "none", "ink", ("badge", "bottom-center"), ["infantil", "colegio"]),
    ("pizarra-azul", "Pizarra azul", "Pespunte, pestaña y destellos.", [H], ["#1d3557", "#457b9d", "#e63946", "#f1faee"], "patrick-hand", "andika", ("stitched", 1.2, 1, 8), ("tab", 26, "center", True), "sparkles", "none", "ink", ("pill", "bottom-center"), ["colegio"]),
    ("animalitos", "Animalitos", "Huellas, festón y verdes suaves.", [H, C], ["#3d405b", "#e07a5f", "#81b29a", "#f4f1de"], "sniglet", "andika", ("scallop", 1.2, 1, 8), ("pill", 22, "center", True), "paws", "none", "ink", ("badge", "bottom-center"), ["animales", "infantil"]),
    ("jardin-de-letras", "Jardín de letras", "Flores, cintas y colores vivos.", [H], ["#2b2d42", "#f15bb5", "#00bbf9", "#fff6c9"], "fredoka", "andika", ("wavy", 1.2, 1, 8), ("ribbon", 22, "center", True), "flowers", "none", "ink", ("pill", "bottom-center"), ["flores", "infantil"]),
    ("montessori-natural", "Montessori natural", "Verdes naturales y hojas, sin estridencias.", [H], ["#344e41", "#588157", "#a3b18a", "#e9edc9"], "quicksand", "andika", ("simple", 1, 1, 10), ("underline", 22, "center", True), "leaves", "none", "accent", ("plain", "bottom-center"), ["montessori", "natural"]),
    ("espacio", "Espacio", "Morados, naranja y estrellas.", [H, C], ["#10002b", "#5a189a", "#ff9e00", "#e0c3fc"], "righteous", "andika", ("dotted", 1.2, 1, 10), ("banner", 22, "center", True), "stars", "none", "ink", ("badge", "bottom-center"), ["espacio"]),
    ("oceano", "Océano", "Azules, burbujas y marco de olas.", [H, C], ["#03045e", "#0077b6", "#00b4d8", "#caf0f8"], "baloo2", "andika", ("wavy", 1.2, 1, 8), ("pill", 22, "center", True), "bubbles", "card", "ink", ("badge", "bottom-center"), ["mar"]),
    ("dulce", "Dulce", "Rosas, corazones y festón.", [H, C], ["#590d22", "#ff4d6d", "#ffb3c1", "#fff0f3"], "bubblegum", "andika", ("scallop", 1.2, 1, 8), ("pill", 24, "center", True), "hearts", "none", "ink", ("pill", "bottom-center"), ["corazones", "kawaii"]),
    ("caligrafia-elegante", "Caligrafía elegante", "Para adultos: serif, filete doble y tonos tostados.", [H], ["#2b2118", "#a47148", "#d4a373", "#faedcd"], "playfair", "lora", ("thick_thin", 1, 0, 10), ("flourish", 22, "center", True), "none", "none", "ink", ("dashes", "bottom-center"), ["adultos", "lettering"]),
    ("cuaderno-clasico", "Cuaderno clásico", "Como un cuaderno escolar: margen rojo y título a la izquierda.", [H, P], ["#111111", "#c1121f", "#669bbc", "#fdf0d5"], "andika", "andika", ("none", 1, 0, 8), ("underline", 22, "left", True), "none", "none", "ink", ("plain", "bottom-outside"), ["colegio", "clásico"]),
    ("sol-y-verano", "Sol y verano", "Naranjas, soles y cintas.", [H, C], ["#370617", "#f48c06", "#ffba08", "#fff3d6"], "fredoka", "andika", ("rounded", 1.5, 1, 10), ("ribbon", 22, "center", True), "suns", "none", "ink", ("badge", "bottom-center"), ["verano"]),
    ("invierno", "Invierno", "Azules fríos, copos y pespunte.", [H, C], ["#14213d", "#4361ee", "#4cc9f0", "#e7f0ff"], "comfortaa", "andika", ("stitched", 1.2, 1, 8), ("tab", 22, "center", True), "snow", "none", "ink", ("pill", "bottom-center"), ["invierno"]),
    ("granja", "Granja", "Tierra, verdes y esquinas.", [H, P], ["#40310f", "#bc6c25", "#606c38", "#fefae0"], "sniglet", "andika", ("corners", 1.5, 1, 10), ("banner", 22, "center", True), "leaves", "none", "ink", ("badge", "bottom-outside"), ["granja", "animales"]),
    ("notas-musicales", "Notas musicales", "Morados, notas y marco discontinuo.", [H], ["#22223b", "#7209b7", "#f72585", "#f8edff"], "caveat", "andika", ("dashed", 1.2, 1, 10), ("pill", 28, "center", True), "notes", "none", "ink", ("pill", "bottom-center"), ["música"]),
    # ------------------------------------------------------------- coloring
    ("mandala-zen", "Mandala zen", "Filete doble y malvas. Clásico para mandalas.", [C], ["#2b2d42", "#6d597a", "#b56576", "#f4e9f1"], "cinzel", "lora", ("thick_thin", 1, 0, 10), ("flourish", 22, "center", False), "none", "none", "accent", ("dashes", "bottom-center"), ["adultos", "mandalas"]),
    ("bosque-magico", "Bosque mágico", "Festón y hojas en verdes profundos.", [C], ["#1b4332", "#2d6a4f", "#95d5b2", "#e9f5ec"], "playfair", "lora", ("scallop", 1.2, 1, 10), ("flourish", 22, "center", False), "leaves", "none", "accent", ("plain", "bottom-center"), ["naturaleza"]),
    ("kawaii", "Kawaii", "Corazones, redondeado y pastel.", [C, H], ["#3c096c", "#ff70a6", "#70d6ff", "#fff0f6"], "bubblegum", "nunito", ("rounded", 1.5, 1, 12), ("pill", 24, "center", False), "hearts", "none", "ink", ("badge", "bottom-center"), ["kawaii", "infantil"]),
    ("mar-profundo", "Mar profundo", "Marco de olas y burbujas.", [C], ["#03045e", "#023e8a", "#48cae4", "#e0f7fc"], "baloo2", "nunito", ("wavy", 1.2, 1, 10), ("pill", 22, "center", False), "bubbles", "none", "ink", ("badge", "bottom-center"), ["mar"]),
    ("flores-silvestres", "Flores silvestres", "Marco decorativo y flores. Portadilla manuscrita.", [C], ["#5f0f40", "#9a031e", "#fb8b24", "#fde8e9"], "pacifico", "nunito", ("decorative", 1, 1, 10), ("flourish", 26, "center", False), "flowers", "none", "accent", ("plain", "bottom-center"), ["flores"]),
    ("galaxia", "Galaxia", "Puntos y estrellas en morado y oro.", [C], ["#240046", "#7b2cbf", "#ffd60a", "#efe5ff"], "righteous", "nunito", ("dotted", 1.5, 1, 12), ("banner", 22, "center", False), "stars", "none", "ink", ("badge", "bottom-center"), ["espacio"]),
    ("amigos-del-bosque", "Amigos del bosque", "Pespunte y huellas en tonos tierra.", [C], ["#3e2723", "#8d6e63", "#a5a58d", "#f5ebe0"], "sniglet", "nunito", ("stitched", 1.2, 1, 10), ("pill", 22, "center", False), "paws", "none", "ink", ("pill", "bottom-center"), ["animales"]),
    ("solo-dibujo", "Solo el dibujo", "Sin marco ni adornos: todo el espacio para colorear.", [C], ["#111111", "#555555", "#999999", "#eeeeee"], "quicksand", "quicksand", ("none", 1, 0, 8), ("plain", 20, "center", False), "none", "none", "ink", ("plain", "bottom-center"), ["minimal"]),
    ("art-deco", "Art déco", "Esquinas doradas, triángulos y mayúsculas romanas.", [C, P], ["#1a1a1a", "#b08d57", "#d4af37", "#f6f1e7"], "cinzel", "lora", ("corners", 2, 1, 12), ("flourish", 22, "center", False), "geo", "none", "accent", ("dashes", "bottom-center"), ["adultos", "elegante"]),
    ("verano-feliz", "Verano feliz", "Soles y marco discontinuo en naranjas.", [C], ["#3d1d00", "#fb5607", "#ffbe0b", "#fff4dc"], "fredoka", "nunito", ("dashed", 1.5, 1, 10), ("ribbon", 22, "center", False), "suns", "none", "ink", ("badge", "bottom-center"), ["verano"]),
    ("vintage", "Vintage", "Doble filete, destellos y tonos crema.", [C, P], ["#3c2f2f", "#854442", "#be9b7b", "#fff4e6"], "playfair", "lora", ("double", 1, 0, 10), ("flourish", 22, "center", False), "sparkles", "none", "accent", ("dashes", "bottom-outside"), ["vintage"]),
    ("arcoiris", "Arcoíris", "Página tintada con tarjeta blanca y estrellas.", [C, H], ["#22223b", "#ff595e", "#1982c4", "#fff3c4"], "baloo2", "nunito", ("scallop", 1.2, 1, 10), ("banner", 22, "center", False), "stars", "card", "ink", ("badge", "bottom-center"), ["infantil", "color"]),
    ("primavera", "Primavera", "Flores, ondas y tarjeta sobre fondo suave.", [C], ["#2d3a1f", "#e76f51", "#90be6d", "#f1f8e9"], "comfortaa", "nunito", ("wavy", 1, 1, 10), ("underline", 22, "center", False), "flowers", "card", "accent", ("pill", "bottom-center"), ["primavera", "flores"]),
    ("ritmo", "Ritmo", "Notas musicales y marco de puntos.", [C], ["#1b1b3a", "#693668", "#a74482", "#f8eaf3"], "amatic", "nunito", ("dotted", 1.5, 1, 12), ("pill", 30, "center", False), "notes", "none", "accent", ("pill", "bottom-center"), ["música"]),
]


# Cover (front composition) follows the header style unless overridden; background per mood.
COVER_BY_HEADER = {"banner": "band", "ribbon": "stripes", "pill": "arch", "tab": "split", "flourish": "frame", "underline": "centered", "plain": "band"}
COVER_LAYOUT = {"letra-grande": "band", "minimal-moderno": "split", "solo-dibujo": "frame", "mente-zen": "centered", "mandala-zen": "centered", "galaxia": "centered", "noche-estrellada": "centered"}
COVER_BG = {
    "clasico-elegante": "dark", "detective": "dark", "noche-estrellada": "dark", "galaxia": "dark", "espacio": "dark", "art-deco": "dark",
    "mandala-zen": "dark", "fiesta-pop": "accent", "retro-70": "accent", "sol-y-verano": "accent", "verano-feliz": "accent", "dulce": "accent",
}


def build():
    templates, palettes, seen = [], [], set()
    for (tid, name, desc, types, pal, tf, bf, frame, header, orn, backdrop, title_color, number, tags) in T:
        fstyle, fwidth, fcolor_role, fpad = frame
        hstyle, hsize, halign, hshow = header
        nstyle, npos = number
        templates.append({
            "id": f"tpl-{tid}",
            "name": name,
            "description": desc,
            "bookTypes": types,
            "tags": tags,
            "builtin": True,
            "cover": {"layout": COVER_LAYOUT.get(tid, COVER_BY_HEADER[hstyle]), "background": COVER_BG.get(tid, "light")},
            "format": {
                "frame": {"style": fstyle, "widthPt": fwidth, "color": pal[fcolor_role], "paddingPt": fpad},
                "palette": pal,
                "fonts": {"title": tf, "body": bf},
                "header": {"show": hshow, "showTheme": True, "sizePt": hsize, "align": halign},
                "pageNumbers": {"show": True, "style": nstyle, "position": npos, "sizePt": 10},
                "design": {"header": hstyle, "ornament": orn, "backdrop": backdrop, "titleColor": title_color},
            },
        })
        key = tuple(pal)
        if key not in seen:
            seen.add(key)
            palettes.append({"id": f"pal-{tid}", "name": name, "colors": pal, "builtin": True})
    return templates, palettes


def main():
    templates, new_palettes = build()
    ids = [t["id"] for t in templates]
    assert len(ids) == len(set(ids)), "ids repetidos"
    (ROOT / "templates.json").write_text(json.dumps(templates, ensure_ascii=False, indent=1) + "\n", "utf-8")
    pf = ROOT / "palettes.json"
    pals = [p for p in json.loads(pf.read_text("utf-8")) if not p["id"].startswith("pal-")]
    pf.write_text(json.dumps(pals + new_palettes, ensure_ascii=False) + "\n", "utf-8")
    by_type = {t: sum(1 for x in templates if t in x["bookTypes"]) for t in (P, H, C)}
    print(f"{len(templates)} plantillas", by_type, f"· {len(pals) + len(new_palettes)} paletas")


if __name__ == "__main__":
    main()
