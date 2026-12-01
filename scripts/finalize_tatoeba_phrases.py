import json, sys
src, out = sys.argv[1:3]
drop = {1125368, 2138191, 2590681, 5035051, 7777937, 10966958, 11518521, 3936018, 3028, 10111181}
rows = [r for r in json.load(open(src, encoding="utf-8")) if r["id"] not in drop]
doc = {
    "id": "tatoeba-es",
    "name": "Frases de Tatoeba (español)",
    "license": "CC BY 2.0 FR",
    "source": "https://tatoeba.org",
    "attribution": "Algunas frases proceden de Tatoeba (tatoeba.org), licencia CC BY 2.0 FR.",
    "notes": "Selección filtrada por NiteBooks: 3-7 palabras, sin nombres propios ni temas delicados, con al menos un sustantivo concreto. 'id' = número de frase en tatoeba.org/sentences/show/<id>. Niveles: 1 corta, 2 media, 3 larga.",
    "phrases": rows,
}
with open(out, "w", encoding="utf-8", newline="\n") as f:
    f.write(json.dumps(doc, ensure_ascii=False, separators=(",", ":")).replace('},{"id"', '},\n{"id"'))
print(len(rows), {l: sum(1 for r in rows if r["l"] == l) for l in (1, 2, 3)})
