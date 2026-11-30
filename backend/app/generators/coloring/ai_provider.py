"""AI image provider interface (FUTURE — not implemented, briefing §9.4).

Planned flow: description → image → the same cleanup as imported images
(import_cleanup.process) → book.containsAI = true automatically.
A future GeminiProvider (paid API, separate from any subscription) would implement
ImageProvider. For now only DisabledProvider exists.
"""
from __future__ import annotations

from abc import ABC, abstractmethod

from app.generators.errors import GenerationError


class ImageProvider(ABC):
    name: str = "base"
    enabled: bool = False

    @abstractmethod
    def generate(self, prompt: str, width: int, height: int) -> bytes:
        """Return PNG bytes for the prompt."""


class DisabledProvider(ImageProvider):
    name = "disabled"
    enabled = False

    def generate(self, prompt: str, width: int, height: int) -> bytes:
        raise GenerationError("La generación de imágenes con IA todavía no está disponible (próximamente).")


class WordSuggestionProvider(ABC):
    """Future: AI suggestions for word lists (same disabled pattern)."""

    enabled: bool = False

    @abstractmethod
    def suggest(self, theme: str, count: int) -> list[str]: ...


class DisabledWordProvider(WordSuggestionProvider):
    def suggest(self, theme: str, count: int) -> list[str]:
        raise GenerationError("Las sugerencias de palabras con IA todavía no están disponibles (próximamente).")


def get_image_provider() -> ImageProvider:
    return DisabledProvider()
