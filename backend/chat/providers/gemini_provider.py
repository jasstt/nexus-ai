import asyncio
import os
from typing import AsyncIterator, List, Dict, Tuple

import google.generativeai as genai
from dotenv import load_dotenv

from chat.providers.base import BaseProvider

load_dotenv()

genai.configure(api_key=os.getenv("GEMINI_API_KEY"))

GENERATION_CONFIG = genai.types.GenerationConfig(
    max_output_tokens=4096,
    temperature=0.7,
)


class GeminiProvider(BaseProvider):
    name = "gemini"
    model = "gemini-2.0-flash"
    display_name = "Gemini 2.0 Flash"

    def _build_client(self, system_prompt: str = ""):
        kwargs = {
            "model_name": self.model,
            "generation_config": GENERATION_CONFIG,
        }
        if system_prompt:
            kwargs["system_instruction"] = system_prompt
        return genai.GenerativeModel(**kwargs)

    def _format_history(
        self, messages: List[Dict[str, str]]
    ) -> Tuple[List[Dict], str]:
        """
        Split messages into history (all but last) and the current user input.
        Returns (history, last_user_message).
        """
        history = []
        for msg in messages[:-1]:
            role = "user" if msg["role"] == "user" else "model"
            history.append({"role": role, "parts": [msg["content"]]})
        last = messages[-1]["content"] if messages else ""
        return history, last

    async def stream_chat(
        self,
        messages: List[Dict[str, str]],
        system_prompt: str = "",
    ) -> AsyncIterator[str]:
        client = self._build_client(system_prompt)
        history, last_message = self._format_history(messages)
        chat = client.start_chat(history=history)

        loop = asyncio.get_event_loop()
        response = await loop.run_in_executor(
            None, lambda: chat.send_message(last_message, stream=True)
        )

        for chunk in response:
            if chunk.text:
                yield chunk.text

    async def chat(
        self,
        messages: List[Dict[str, str]],
        system_prompt: str = "",
    ) -> str:
        client = self._build_client(system_prompt)
        history, last_message = self._format_history(messages)
        chat = client.start_chat(history=history)

        loop = asyncio.get_event_loop()
        response = await loop.run_in_executor(
            None, lambda: chat.send_message(last_message)
        )
        return response.text
