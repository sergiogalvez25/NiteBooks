from typing import Any, Optional

from fastapi import APIRouter
from pydantic import BaseModel

from app.validation.fit import fit_page_boxes
from app.validation.pdf import validate_pdf

router = APIRouter()


class SizeModel(BaseModel):
    widthPt: float
    heightPt: float


class ValidateRequest(BaseModel):
    path: str
    expectedPages: Optional[int] = None
    expectedSizes: Optional[list[SizeModel]] = None


class FitRequest(BaseModel):
    path: str
    sizes: list[SizeModel]


@router.post("/pdf/fit")
def fit(req: FitRequest) -> dict[str, Any]:
    """Crop the page boxes of an exported PDF to the exact sizes (see validation/fit.py)."""
    return {"changed": fit_page_boxes(req.path, [s.model_dump() for s in req.sizes])}


@router.post("/validate/pdf")
def validate(req: ValidateRequest) -> dict[str, Any]:
    sizes = [s.model_dump() for s in req.expectedSizes] if req.expectedSizes else None
    return validate_pdf(req.path, req.expectedPages, sizes).to_dict()
