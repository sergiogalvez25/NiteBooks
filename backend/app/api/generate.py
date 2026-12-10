from typing import Any, Callable

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.core.rng import item_seed
from app.generators.errors import GenerationError
from app.generators.coloring import christmas, mandala, patterns
from app.generators.handwriting import worksheet
from app.generators.puzzles import arrowword, crossword, differences, kakuro, maze, sudoku, wordsearch

router = APIRouter()

GENERATORS: dict[str, Callable[[dict, int], dict]] = {
    "wordsearch": wordsearch.generate,
    "sudoku": sudoku.generate,
    "maze": maze.generate,
    "crossword": crossword.generate,
    "kakuro": kakuro.generate,
    "arrowword": arrowword.generate,
    "differences": differences.generate,
    "handwriting": worksheet.generate,
    "mandala": lambda p, s: mandala.generate(
        {**p.get("mandala", p), **({"lineWidthPt": p["lineWidthPt"]} if p.get("lineWidthPt") else {})}, s
    ),
    "pattern": lambda p, s: patterns.generate({**p.get("pattern", {}), "aspect": p.get("aspect", 0.77)}, s),
    "christmas": lambda p, s: christmas.generate({**p.get("christmas", {}), "aspect": p.get("aspect", 0.77)}, s),
}

# Internal fields not needed by the renderer (kept out of book.json).
STRIP = {"maze": ("passages", "path", "neighbors")}


def register(kind: str, fn: Callable[[dict, int], dict]) -> None:
    GENERATORS[kind] = fn


class GenerateRequest(BaseModel):
    params: dict[str, Any] = Field(default_factory=dict)
    seed: int = 1
    count: int = 1


@router.post("/generate/{kind}")
def generate(kind: str, req: GenerateRequest) -> dict[str, Any]:
    fn = GENERATORS.get(kind)
    if fn is None:
        raise HTTPException(404, f"Generador desconocido: {kind}")
    items = []
    warnings: list[str] = []
    params = req.params
    try:
        for i in range(max(1, min(12, req.count))):
            out = fn(params, item_seed(req.seed, i))
            if kind == "crossword":
                # several crosswords on one page: the next ones avoid this one's words
                params = {**params, "entries": crossword.mark_used(params.get("entries", []), out)}
            for k in STRIP.get(kind, ()):
                out.pop(k, None)
            for w in out.pop("warnings", []) or []:
                if w not in warnings:
                    warnings.append(w)
            items.append(out)
    except GenerationError as e:
        raise HTTPException(422, str(e)) from e
    return {"items": items, "warnings": warnings}
