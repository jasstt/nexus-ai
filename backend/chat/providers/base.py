from abc import ABC, abstractmethod
from typing import AsyncIterator, List, Dict


class BaseProvider(ABC):
    """Abstract base class for all LLM providers."""
    name: str
    model: str
    display_name: str

    @abstractmethod
    async def stream_chat(
        self,
        messages: List[Dict[str, str]],
        system_prompt: str = "",
    ) -> AsyncIterator[str]:
        """Yield text chunks as they arrive from the LLM."""
        pass

    @abstractmethod
    async def chat(
        self,
        messages: List[Dict[str, str]],
        system_prompt: str = "",
    ) -> str:
        """Return the full response as a single string."""
        pass
