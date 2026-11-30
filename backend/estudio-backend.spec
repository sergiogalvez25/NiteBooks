# PyInstaller spec for the Estudio de Libros backend (one-folder build).
# Build: .venv\Scripts\pyinstaller.exe --noconfirm estudio-backend.spec
from PyInstaller.utils.hooks import collect_submodules

hidden = (
    collect_submodules("uvicorn")
    + collect_submodules("app")
    + ["potrace", "pypdf", "fontTools.ttLib", "fontTools.varLib.instancer"]
)

a = Analysis(
    ["run_backend.py"],
    pathex=["."],
    hiddenimports=hidden,
    excludes=["tkinter", "matplotlib", "pytest", "reportlab"],
    noarchive=False,
)
pyz = PYZ(a.pure)
exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name="estudio-backend",
    console=False,
    upx=False,
)
coll = COLLECT(exe, a.binaries, a.datas, strip=False, upx=False, name="estudio-backend")
