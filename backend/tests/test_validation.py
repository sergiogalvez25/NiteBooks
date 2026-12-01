from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

from app.main import create_app
from app.validation.pdf import validate_pdf

FONTS = Path(__file__).resolve().parents[2] / "resources" / "fonts"


def make_pdf(path: Path, pages: int, size=(432, 648), embedded=True) -> Path:
    if embedded:
        pdfmetrics.registerFont(TTFont("AtkinsonTest", str(FONTS / "AtkinsonHyperlegible-Regular.ttf")))
        font = "AtkinsonTest"
    else:
        font = "Helvetica"
    c = canvas.Canvas(str(path), pagesize=size, initialFontName=font)
    for i in range(pages):
        c.setFont(font, 12)
        c.drawString(72, 72, f"Página {i + 1}")
        c.showPage()
    c.save()
    return path


def test_valid_pdf(tmp_path):
    f = make_pdf(tmp_path / "ok.pdf", 24)
    rep = validate_pdf(f, 24, [{"widthPt": 432, "heightPt": 648}])
    assert rep.ok, rep.errors
    assert rep.pageCount == 24
    assert all(p.ok for p in rep.pages)
    assert rep.fonts and all(x.embedded for x in rep.fonts)


def test_wrong_count_and_size(tmp_path):
    f = make_pdf(tmp_path / "bad.pdf", 3, size=(612, 792))
    rep = validate_pdf(f, 24, [{"widthPt": 432, "heightPt": 648}])
    assert not rep.ok
    assert any("24" in e for e in rep.errors)
    assert any("no miden" in e for e in rep.errors)


def test_not_embedded_font(tmp_path):
    f = make_pdf(tmp_path / "helv.pdf", 1, embedded=False)
    rep = validate_pdf(f, 1)
    assert not rep.ok
    assert any("no incrustadas" in e for e in rep.errors)


def test_missing_file(tmp_path):
    rep = validate_pdf(tmp_path / "nope.pdf")
    assert not rep.ok


def test_fit_crops_rounded_pages_to_the_exact_size(tmp_path):
    # Chromium rounds 12.4347" up to the next 1/100" page; fit crops back to the exact size.
    exact_w, exact_h = 12.4347 * 72, 9.25 * 72
    f = make_pdf(tmp_path / "cover.pdf", 1, size=(12.44 * 72, 9.25 * 72))
    assert not validate_pdf(f, 1, [{"widthPt": exact_w, "heightPt": exact_h}]).ok
    client = TestClient(create_app())
    r = client.post("/pdf/fit", json={"path": str(f), "sizes": [{"widthPt": exact_w, "heightPt": exact_h}]})
    assert r.status_code == 200 and r.json()["changed"] == 1
    rep = validate_pdf(f, 1, [{"widthPt": exact_w, "heightPt": exact_h}])
    assert rep.ok, rep.errors
    from pypdf import PdfReader

    page = PdfReader(str(f)).pages[0]
    assert float(page.mediabox.top) == pytest.approx(exact_h)  # top-left kept
    assert float(page.trimbox.width) == pytest.approx(exact_w)
    assert "gina 1" in page.extract_text()


@pytest.mark.parametrize("pages", [24, 30])
def test_endpoint(tmp_path, pages):
    f = make_pdf(tmp_path / "e.pdf", pages)
    client = TestClient(create_app())
    r = client.post("/validate/pdf", json={"path": str(f), "expectedPages": pages, "expectedSizes": [{"widthPt": 432, "heightPt": 648}]})
    assert r.status_code == 200
    body = r.json()
    assert body["ok"] is True
    assert body["pageCount"] == pages
