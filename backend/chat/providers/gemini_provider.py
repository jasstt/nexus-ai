import asyncio
import os
from typing import AsyncIterator, List, Dict, Tuple

from google import genai
from google.genai import types
from dotenv import load_dotenv

from chat.providers.base import BaseProvider

load_dotenv()


class GeminiProvider(BaseProvider):
    name = "gemini"
    model = "gemini-2.0-flash"
    display_name = "Gemini 2.0 Flash"

    def __init__(self):
        self.client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))

    def _build_contents(
        self,
        messages: List[Dict[str, str]],
        system_prompt: str = "",
    ) -> Tuple[List[types.Content], str]:
        """
        Convert OpenAI-style messages into Gemini Content objects.
        Returns (history_contents, last_user_text).
        """
        contents = []
        for msg in messages[:-1]:
            role = "user" if msg["role"] == "user" else "model"
            contents.append(
                types.Content(role=role, parts=[types.Part(text=msg["content"])])
            )
        last = messages[-1]["content"] if messages else ""
        return contents, last

    async def stream_chat(
        self,
        messages: List[Dict[str, str]],
        system_prompt: str = "",
    ) -> AsyncIterator[str]:
        history, last_message = self._build_contents(messages, system_prompt)

        config = types.GenerateContentConfig(
            system_instruction=system_prompt if system_prompt else None,
            max_output_tokens=4096,
            temperature=0.7,
        )

        # Add the current user message to history
        history.append(
            types.Content(role="user", parts=[types.Part(text=last_message)])
        )

        loop = asyncio.get_event_loop()

        def _sync_stream():
            chunks = []
            for chunk in self.client.models.generate_content_stream(
                model=self.model,
                contents=history,
                config=config,
            ):
                if chunk.text:
                    chunks.append(chunk.text)
            return chunks

        # Run sync streaming in executor, collect all chunks
        chunks = await loop.run_in_executor(None, _sync_stream)
        for chunk in chunks:
            yield chunk

    async def chat(
        self,
        messages: List[Dict[str, str]],
        system_prompt: str = "",
    ) -> str:
        history, last_message = self._build_contents(messages, system_prompt)

        config = types.GenerateContentConfig(
            system_instruction=system_prompt if system_prompt else None,
            max_output_tokens=4096,
            temperature=0.7,
        )

        history.append(
            types.Content(role="user", parts=[types.Part(text=last_message)])
        )

        loop = asyncio.get_event_loop()
        response = await loop.run_in_executor(
            None,
            lambda: self.client.models.generate_content(
                model=self.model,
                contents=history,
                config=config,
            ),
        )
        return response.text
