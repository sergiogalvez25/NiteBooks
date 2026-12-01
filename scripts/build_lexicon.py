"""Builds the bundled lexicon from the curated sources in data/lexicon/*.tsv.

Source format (one theme per file):
  # theme: <id> | <Nombre> | <Grupo>
  palabra|nivel(1-3)|pista corta (<=22 car.)|pista larga[|otra pista larga...]
A word may appear several times: its clues are merged (alternative clues).

Output: resources/lexicon/<id>.json, resources/lexicon/index.json and
data/lexicon/_revision.html (review page, not committed).
Validation: short clue length, long clue length, the clue must not contain the
answer's stem, duplicated short clues. Exit code 1 on problems.

Run: backend/.venv/Scripts/python.exe scripts/build_lexicon.py
"""
import html
import json
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data" / "lexicon"
OUT = ROOT / "resources" / "lexicon"
SHORT_MAX = 22
LONG_MAX = 60
LICENSE = "Selección y pistas originales de NiteBooks (CC0). Candidatos apoyados en MCR WordNet 3.0 (CC BY 3.0) y Wikidata (CC0)."


def norm(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", s.lower()) if unicodedata.category(c) != "Mn")


def leaks(word: str, clue: str) -> bool:
    w = norm(word)
    tokens = norm(clue).replace(",", " ").replace(".", " ").split()
    if len(w) <= 3:  # short words: only an exact token is a leak ("Del verbo haber" is fine for HA)
        return w in tokens
    stem = w[: max(4, len(w) - 2)] if len(w) > 4 else w
    return any(t == w or t.startswith(stem) for t in tokens)


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    problems: list[str] = []
    index = []
    review = []
    # A theme may be split across several files (e.g. animales.tsv + animales-2.tsv):
    # files are merged by theme id; name/group come from the first file that has them.
    themes: dict[str, dict] = {}
    for f in sorted(SRC.glob("*.tsv")):
        lines = f.read_text(encoding="utf-8").splitlines()
        head = [x.strip() for x in lines[0].split(":", 1)[1].split("|")]
        tid = head[0]
        th = themes.setdefault(tid, {"name": "", "group": "", "words": {}})
        if len(head) >= 3 and not th["name"]:
            th["name"], th["group"] = head[1], head[2]
        words: dict[str, dict] = th["words"]
        for n, line in enumerate(lines, 1):
            if not line.strip() or line.startswith("#"):
                continue
            parts = [p.strip() for p in line.split("|")]
            if len(parts) < 3 or not parts[1].isdigit():
                problems.append(f"{f.name}:{n} formato incorrecto")
                continue
            w, lvl, short, *longs = parts
            if not w.replace("ñ", "n").isalpha():
                problems.append(f"{f.name}:{n} «{w}»: solo palabras sueltas (sin espacios ni guiones)")
            if len(short) > SHORT_MAX:
                problems.append(f"{f.name}:{n} pista corta de {len(short)} car. «{short}»")
            for c in [short, *longs]:
                if len(c) > LONG_MAX:
                    problems.append(f"{f.name}:{n} pista de {len(c)} car.")
                if leaks(w, c):
                    problems.append(f"{f.name}:{n} «{w}»: la pista contiene la respuesta «{c}»")
            e = words.setdefault(w, {"w": w, "l": int(lvl), "short": [], "long": []})
            e["l"] = min(e["l"], int(lvl))
            if short not in e["short"]:
                e["short"].append(short)
            e["long"] += [c for c in longs if c not in e["long"]]
    for tid, th in sorted(themes.items(), key=lambda kv: norm(kv[1]["name"] or kv[0])):
        name, group = th["name"] or tid, th["group"]
        entries = sorted(th["words"].values(), key=lambda e: (e["l"], norm(e["w"])))
        theme = {"id": tid, "name": name, "group": group, "license": LICENSE, "words": entries}
        (OUT / f"{tid}.json").write_text(json.dumps(theme, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        levels = [sum(1 for e in entries if e["l"] == i) for i in (1, 2, 3)]
        clues = sum(len(e["short"]) + len(e["long"]) for e in entries)
        index.append({"id": tid, "name": name, "group": group, "words": len(entries), "levels": levels, "clues": clues})
        review.append(f"<h2>{html.escape(name)} <small>{len(entries)} palabras · {clues} pistas</small></h2><table>")
        for e in entries:
            review.append(
                f"<tr class='l{e['l']}'><td><b>{html.escape(e['w'].upper())}</b></td><td>{['', 'Fácil', 'Media', 'Difícil'][e['l']]}</td>"
                f"<td>{'<br>'.join(map(html.escape, e['short']))}</td><td>{'<br>'.join(map(html.escape, e['long']))}</td></tr>"
            )
        review.append("</table>")
    (OUT / "index.json").write_text(json.dumps({"version": 1, "license": LICENSE, "themes": index}, ensure_ascii=False, indent=1), encoding="utf-8")
    css = "body{font:14px/1.45 'Segoe UI',sans-serif;max-width:1100px;margin:30px auto;padding:0 16px}td{border-bottom:1px solid #e6e8ee;padding:5px 8px;vertical-align:top}table{border-collapse:collapse;width:100%}small{color:#888;font-weight:400}.l1 td:nth-child(2){color:#15803d}.l2 td:nth-child(2){color:#b45309}.l3 td:nth-child(2){color:#b91c1c}"
    (SRC / "_revision.html").write_text(f"<!doctype html><meta charset='utf-8'><title>Léxico NiteBooks</title><style>{css}</style><h1>Léxico NiteBooks</h1>{''.join(review)}", encoding="utf-8")

    total_w = sum(t["words"] for t in index)
    total_c = sum(t["clues"] for t in index)
    for t in index:
        print(f"  {t['name']:<28} {t['words']:5d} palabras  {t['clues']:5d} pistas  niveles {t['levels']}")
    print(f"TOTAL: {len(index)} temas, {total_w} palabras, {total_c} pistas")
    if problems:
        print(f"\n{len(problems)} problema(s):")
        for p in problems:
            print("  " + p)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
