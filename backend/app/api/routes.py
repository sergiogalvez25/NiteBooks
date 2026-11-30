from typing import Any, Optional

from fastapi import APIRouter
from pydantic import BaseModel

from app.validation.pdf import validate_pdf

router = APIRouter()


class SizeModel(BaseModel):
    widthPt: float
    heightPt: float


class ValidateRequest(BaseModel):
    path: str
    expectedPages: Optional[int] = None
    expectedSizes: Optional[list[SizeModel]] = None


@router.post("/validate/pdf")
def validate(req: ValidateRequest) -> dict[str, Any]:
    sizes = [s.model_dump() for s in req.expectedSizes] if req.expectedSizes else None
    return validate_pdf(req.path, req.expectedPages, sizes).to_dict()
