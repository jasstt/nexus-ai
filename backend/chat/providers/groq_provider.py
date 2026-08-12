import os
from typing import AsyncIterator, List, Dict

from dotenv import load_dotenv
from groq import AsyncGroq

from chat.providers.base import BaseProvider

load_dotenv()


class GroqProvider(BaseProvider):
    name = "groq"
    model = "llama-3.3-70b-versatile"
    display_name = "Groq — Llama 3.3 70B"

    def __init__(self):
        self.client = AsyncGroq(api_key=os.getenv("GROQ_API_KEY"))

    async def stream_chat(
        self,
        messages: List[Dict[str, str]],
        system_prompt: str = "",
    ) -> AsyncIterator[str]:
        full_messages = []
        if system_prompt:
            full_messages.append({"role": "system", "content": system_prompt})
        full_messages.extend(messages)

        stream = await self.client.chat.completions.create(
            model=self.model,
            messages=full_messages,
            stream=True,
            max_tokens=4096,
            temperature=0.7,
        )

        async for chunk in stream:
            delta = chunk.choices[0].delta.content
            if delta:
                yield delta

    async def chat(
        self,
        messages: List[Dict[str, str]],
        system_prompt: str = "",
    ) -> str:
        full_messages = []
        if system_prompt:
            full_messages.append({"role": "system", "content": system_prompt})
        full_messages.extend(messages)

        response = await self.client.chat.completions.create(
            model=self.model,
            messages=full_messages,
            max_tokens=4096,
            temperature=0.7,
        )
        return response.choices[0].message.content
