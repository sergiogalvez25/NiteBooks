from pathlib import Path

from fastapi.testclient import TestClient

from app.main import create_app

FONTS = Path(__file__).resolve().parents[2] / "resources" / "fonts"
client = TestClient(create_app())


def test_inspect_ofl_font():
    r = client.post("/fonts/inspect", json={"path": str(FONTS / "Nunito-Regular.ttf")})
    assert r.status_code == 200
    body = r.json()
    assert body["family"] == "Nunito"
    assert body["embeddable"] is True
    assert body["metrics"]["unitsPerEm"] > 0


def test_inspect_invalid(tmp_path):
    bad = tmp_path / "x.ttf"
    bad.write_bytes(b"not a font")
    assert client.post("/fonts/inspect", json={"path": str(bad)}).status_code == 422
    assert client.post("/fonts/inspect", json={"path": str(tmp_path / "nope.ttf")}).status_code == 404
