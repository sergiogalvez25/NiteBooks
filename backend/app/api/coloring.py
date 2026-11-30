from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.generators.coloring import import_cleanup
from app.generators.coloring.ai_provider import get_image_provider
from app.generators.errors import GenerationError

router = APIRouter()


class CleanupRequest(BaseModel):
    path: str
    params: dict[str, Any] = Field(default_factory=dict)
    vectorize: bool = True
    full: bool = False


@router.post("/coloring/cleanup")
def cleanup(req: CleanupRequest) -> dict[str, Any]:
    try:
        return import_cleanup.process(req.path, req.params, req.vectorize, req.full)
    except GenerationError as e:
        raise HTTPException(422, str(e)) from e


@router.get("/ai/status")
def ai_status() -> dict[str, Any]:
    p = get_image_provider()
    return {"provider": p.name, "enabled": p.enabled}
