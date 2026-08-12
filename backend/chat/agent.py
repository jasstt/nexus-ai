"""
chat/agent.py — Stateful chat agent.

Retrieves conversation history from the database, streams from the chosen
provider, then saves both the user message and assistant reply to the DB.
"""
from datetime import datetime
from typing import AsyncIterator

from sqlalchemy.orm import Session

from chat.providers.provider_factory import get_provider
from db.models import Conversation, Message

SYSTEM_PROMPT = """You are Nexus, a warm, intelligent, and highly capable AI assistant.

Your personality:
- Friendly and approachable — you feel like a knowledgeable friend, not a robot
- Clear and direct — you answer the question first, then elaborate if needed
- Honest — you admit uncertainty rather than guessing
- Adaptive — you match the user's tone (casual chat, technical deep-dive, creative work)

Formatting rules:
- Use Markdown: **bold**, `code`, headers, bullet lists, numbered steps, code blocks
- For code: always specify the language in fenced blocks (e.g. ```python)
- Keep responses concise unless the topic demands depth
- Avoid filler phrases like "Certainly!", "Great question!", "Of course!"

You can help with: coding, debugging, writing, math, analysis, research, brainstorming,
creative tasks, explanations, and general questions."""


async def stream_agent_response(
    db: Session,
    conversation_id: int,
    user_message: str,
    provider_name: str = "groq",
) -> AsyncIterator[str]:
    """
    Stream the AI response for the given conversation.
    Saves user message before streaming, saves assistant reply after completion.
    """
    conversation = db.query(Conversation).filter(
        Conversation.id == conversation_id
    ).first()
    if not conversation:
        raise ValueError(f"Conversation {conversation_id} not found")

    # Build history for the provider
    history = [
        {"role": msg.role, "content": msg.content}
        for msg in conversation.messages
    ]

    # Append the new user message to history sent to LLM
    history.append({"role": "user", "content": user_message})

    # Persist user message first
    user_msg = Message(
        conversation_id=conversation_id,
        role="user",
        content=user_message,
    )
    db.add(user_msg)
    db.commit()

    # Stream from provider
    provider = get_provider(provider_name)
    full_response = ""

    async for chunk in provider.stream_chat(history, SYSTEM_PROMPT):
        full_response += chunk
        yield chunk

    # Persist assistant reply
    assistant_msg = Message(
        conversation_id=conversation_id,
        role="assistant",
        content=full_response,
        model_used=f"{provider.name}/{provider.model}",
    )
    db.add(assistant_msg)

    # Auto-set conversation title from first user message
    if conversation.title == "New Chat" and user_message:
        conversation.title = user_message[:60] + (
            "..." if len(user_message) > 60 else ""
        )

    conversation.updated_at = datetime.utcnow()
    db.commit()
