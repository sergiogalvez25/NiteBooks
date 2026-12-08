"""Builds the Pinterest publishing plans (pinterest/1) of the NiteBooks series.

    python scripts/build_pin_plans.py            # writes resources/publicaciones/planes/*.json

Each plan has thematic boards, several pins per volume (different images, texts and boards, as
Pinterest favours fresh pins) and a schedule rule that dates them. Links are left empty: add the
Amazon/Etsy link in Publicaciones once each book is live. Load the plans in NiteBooks →
Publicaciones → «Planes de las series» (or «Subir JSON»).
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "resources" / "publicaciones" / "planes"

LIMITS = {"title": 100, "description": 500, "altText": 500, "board": 50}

IMG = {
    "cover": "Pinterest 1 Portada.png",
    "inside": "Pinterest 2 Interior.png",
    "includes": "Pinterest 3 Qué incluye.png",
    "mockup": "Montaje del libro.png",
    "page": "Página de muestra 1.png",
}

NOTE_LINK = "Añade el enlace de Amazon (o Etsy) cuando el libro esté publicado."


def check(plan: dict) -> None:
    for b in plan["boards"]:
        assert len(b["name"]) <= LIMITS["board"], b["name"]
    for p in plan["pins"]:
        for k in ("title", "description", "altText"):
            assert len(p[k]) <= LIMITS[k], (k, len(p[k]), p[k][:60])


def write(slug: str, plan: dict) -> None:
    check(plan)
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / f"{slug}.json").write_text(json.dumps(plan, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{slug}: {len(plan['boards'])} tableros, {len(plan['pins'])} pines")


def interleave(per_volume: list[list[dict]]) -> list[dict]:
    """V1 pin 1, V2 pin 1, V3 pin 1, V1 pin 2… so every volume shows up every few days."""
    out: list[dict] = []
    for i in range(max(len(v) for v in per_volume)):
        for v in per_volume:
            if i < len(v):
                out.append(v[i])
    return out


# ------------------------------------------------------------------ Mente Activa
def mente_activa() -> dict:
    serie = "Mente Activa"
    boards = [
        {"id": "serie", "name": "Mente Activa · Pasatiempos para adultos", "color": "#52796f",
         "description": "La serie Mente Activa: libros de pasatiempos variados a todo color para adultos. Sopas de letras, sudokus, crucigramas, autodefinidos, laberintos y kakuros, con tres niveles de dificultad."},
        {"id": "logica", "name": "Sudokus y juegos de lógica", "color": "#3d6a9e",
         "description": "Sudokus, kakuros y laberintos para entrenar la lógica y la concentración. Ideas de libros de pasatiempos para adultos y pasatiempos imprimibles."},
        {"id": "palabras", "name": "Crucigramas y autodefinidos en español", "color": "#b5543a",
         "description": "Crucigramas, autodefinidos y sopas de letras en español con definiciones originales. Libros de pasatiempos de palabras para todos los niveles."},
        {"id": "regalos", "name": "Regalos para amantes de los pasatiempos", "color": "#e60023",
         "description": "Ideas de regalo para quien disfruta con los pasatiempos: libros de sudokus, crucigramas y juegos de ingenio para Navidad, cumpleaños y el día del padre o de la madre."},
        {"id": "memoria", "name": "Ejercicios para la mente y la memoria", "color": "#7c3aed",
         "description": "Ejercicios para mantener la mente activa: pasatiempos variados, juegos de memoria y de lógica para adultos y mayores."},
    ]
    level = {1: "nivel fácil a medio", 2: "nivel medio", 3: "nivel medio a difícil"}
    tags = ["pasatiempos", "pasatiemposparaadultos", "sudoku", "crucigramas", "autodefinidos", "sopadeletras", "juegosdelogica"]
    vols = []
    for n in (1, 2, 3):
        book = f"{serie} {n}"
        lv = level[n]
        vols.append([
            {"board": "serie", "image": IMG["cover"], "title": f"{book}: 80 pasatiempos variados para adultos ({lv})",
             "description": f"Sopas de letras, sudokus, crucigramas, autodefinidos, laberintos y kakuros que se alternan página a página para no aburrirte nunca. Volumen {n} de la serie {serie}, {lv}, a todo color y con soluciones al final. ¡Guárdalo para tu próximo rato libre!",
             "altText": f"Portada del libro de pasatiempos {book}, 80 pasatiempos variados a color", "hashtags": tags},
            {"board": "palabras", "image": IMG["inside"], "title": f"Crucigramas, autodefinidos y sopas de letras en un solo libro · {book}",
             "description": f"Así es por dentro {book}: crucigramas con definiciones originales en español, autodefinidos, sopas de letras temáticas y mucho más. Ideal para quien disfruta con las palabras. Interior a color y soluciones incluidas.",
             "altText": f"Cuatro páginas interiores de {book}: sopa de letras, sudoku, crucigrama y autodefinido", "hashtags": ["crucigramas", "autodefinidos", "sopadeletras", "pasatiempos", "juegosdepalabras"]},
            {"board": "logica", "image": IMG["includes"], "title": f"20 sudokus, 6 kakuros y 10 laberintos para entrenar la lógica ({lv})",
             "description": f"{book} incluye 20 sudokus, 6 kakuros y 10 laberintos, además de sopas de letras, crucigramas y autodefinidos: 80 pasatiempos en total, {lv}. Perfecto para ejercitar la concentración cada día.",
             "altText": f"Portada de {book} y lista de lo que incluye", "hashtags": ["sudoku", "kakuro", "laberintos", "juegosdelogica", "pasatiempos"]},
            {"board": "regalos", "image": IMG["cover"], "title": f"Regalo para amantes de los pasatiempos: {book}",
             "description": "¿Buscas un regalo original para alguien que no suelta el lápiz? Un libro de 80 pasatiempos variados a todo color: sudokus, crucigramas, sopas de letras, autodefinidos y más. Un detalle que dura semanas.",
             "altText": f"Libro de pasatiempos {book} como idea de regalo", "hashtags": ["ideasderegalo", "regalosoriginales", "pasatiempos", "regalonavidad"]},
            {"board": "memoria", "image": IMG["mockup"], "title": f"Ejercicios para la mente: 80 pasatiempos para cada día ({book})",
             "description": f"Unos minutos al día de pasatiempos variados ayudan a mantener la mente activa. {book} alterna juegos de palabras, de números y de lógica para que cada página sea distinta. {lv.capitalize()}.",
             "altText": f"Montaje del libro {book} con dos páginas interiores", "hashtags": ["mentesana", "ejerciciosmentales", "memoria", "pasatiempos"]},
            {"board": "serie", "image": IMG["inside"], "title": f"Un vistazo al interior de {book}",
             "description": f"Mira cómo son las páginas de {book}: cuadrículas amplias, colores suaves y un pasatiempo distinto en cada página. Soluciones al final para comprobar tus respuestas.",
             "altText": f"Páginas interiores de {book}", "hashtags": tags[:5]},
        ])
    for n, v in enumerate(vols, 1):
        for p in v:
            p["book"] = f"{serie} {n}"
    intro = {"board": "serie", "book": f"{serie} 1", "image": IMG["mockup"], "title": "Mente Activa: la serie de pasatiempos que sube de nivel contigo",
             "description": "Tres volúmenes con 80 pasatiempos variados cada uno: el 1 de nivel fácil a medio, el 2 de nivel medio y el 3 de medio a difícil. Sopas de letras, sudokus, crucigramas, autodefinidos, laberintos y kakuros a todo color.",
             "altText": "Libro Mente Activa 1, primer volumen de la serie", "hashtags": tags}
    pack = {"board": "regalos", "book": f"{serie} 3", "image": IMG["mockup"], "title": "Pack de regalo: los 3 volúmenes de Mente Activa",
            "description": "Regala la serie completa: 240 pasatiempos variados en tres libros de dificultad creciente. Para quien ya lo ha resuelto todo y quiere más reto. Interior a color y soluciones incluidas.",
            "altText": "Libro Mente Activa 3, el volumen más difícil de la serie", "hashtags": ["ideasderegalo", "pasatiempos", "regalonavidad", "sudoku"]}
    # One pin a day. Gift pins before 21 December; boards and volumes alternate.
    K = {"cover": 0, "inside": 1, "includes": 2, "gift": 3, "memory": 4, "peek": 5}
    order = ["intro", (1, "cover"), (2, "gift"), "pack", (1, "inside"), (3, "gift"), (2, "cover"), (1, "gift"), (3, "includes"), (2, "inside"),
             (1, "memory"), (3, "cover"), (2, "includes"), (1, "includes"), (3, "inside"), (2, "memory"), (3, "memory"), (1, "peek"), (2, "peek"), (3, "peek")]
    pins = [intro if o == "intro" else pack if o == "pack" else vols[o[0] - 1][K[o[1]]] for o in order]
    assert len({id(p) for p in pins}) == 20
    for p in pins:
        p["notes"] = NOTE_LINK
        p["link"] = ""
    return {
        "nitebooks": "pinterest/1",
        "name": "Mente Activa (3 volúmenes)",
        "boards": boards,
        "schedule": {"start": "2026-12-14", "everyDays": 1, "times": ["19:30"]},
        "pins": pins,
    }


PLANS = {"mente-activa": mente_activa}

if __name__ == "__main__":
    only = sys.argv[1:]
    for slug, fn in PLANS.items():
        if not only or slug in only:
            write(slug, fn())
