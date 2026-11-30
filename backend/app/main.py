from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import __version__
from app.api.routes import router


def create_app() -> FastAPI:
    app = FastAPI(title="Estudio de Libros backend", version=__version__)
    # Only reachable on 127.0.0.1; the renderer runs on a dev-server/file origin.
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/health")
    def health() -> dict:
        return {"status": "ok", "version": __version__}

    app.include_router(router)
    return app


app = create_app()
