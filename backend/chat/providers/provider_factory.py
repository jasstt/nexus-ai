"""
Provider Factory — register and retrieve LLM providers.

To add a new provider (e.g. OpenAI):
  1. Create openai_provider.py implementing BaseProvider.
  2. Import it here and add to _REGISTRY.
"""
from typing import Dict, Type

from chat.providers.base import BaseProvider
from chat.providers.groq_provider import GroqProvider
from chat.providers.gemini_provider import GeminiProvider

# ─── Registry ─────────────────────────────────────────────────────────────────
_REGISTRY: Dict[str, Type[BaseProvider]] = {
    "groq": GroqProvider,
    "gemini": GeminiProvider,
    # Future providers — uncomment when ready:
    # "openai":    OpenAIProvider,
    # "claude":    ClaudeProvider,
    # "kimi":      KimiProvider,
    # "alibaba":   AlibabaProvider,
    # "xiaomi":    XiaomiProvider,
}
# ──────────────────────────────────────────────────────────────────────────────


def get_provider(name: str) -> BaseProvider:
    cls = _REGISTRY.get(name)
    if cls is None:
        raise ValueError(
            f"Unknown provider '{name}'. Available: {list(_REGISTRY)}"
        )
    return cls()


def list_providers() -> list[dict]:
    """Return metadata for all registered providers."""
    providers = []
    for key, cls in _REGISTRY.items():
        instance = cls.__new__(cls)
        providers.append({
            "id": key,
            "name": getattr(cls, "display_name", key),
            "model": getattr(cls, "model", ""),
        })
    return providers
