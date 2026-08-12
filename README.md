# Nexus AI 🤖✦

A full-stack AI chat platform prototype with multi-provider LLM support,
JWT authentication, and a premium dark-mode UI.

## Features

| Feature | Detail |
|---|---|
| 🔐 Auth | Signup/Login with JWT + bcrypt |
| 🤖 AI Providers | Groq (llama-3.3-70b) + Gemini 2.0 Flash |
| 💬 Streaming | Real-time SSE streaming responses |
| 📝 Markdown | Full markdown + code syntax highlighting |
| 💾 Database | SQLite via SQLAlchemy (persistent history) |
| 🎨 UI | Dark glassmorphism, animated, responsive |

## Quick Start

### 1. Install dependencies

```bash
cd backend
pip install -r requirements.txt
```

### 2. Configure API keys

```bash
# backend/.env already contains your keys
# Verify GEMINI_API_KEY is a valid Google AI Studio key (starts with AIza...)
```

### 3. Run the backend

```bash
cd backend
uvicorn main:app --reload --port 8000
```

### 4. Open the app

Navigate to: **http://localhost:8000/index.html**

Or use the start script from the project root:

```bat
start.bat
```

## Project Structure

```
nexus-ai/
├── backend/
│   ├── main.py            # FastAPI app
│   ├── auth/              # JWT authentication
│   ├── chat/              # Chat agent + providers
│   │   └── providers/     # Groq, Gemini (+ future: OpenAI, Claude...)
│   ├── db/                # SQLAlchemy models + SQLite
│   └── requirements.txt
│
└── frontend/
    ├── index.html         # Auth page
    ├── chat.html          # Chat page
    ├── css/               # Design system + chat styles
    └── js/                # API client + auth + chat logic
```

## Adding a New AI Provider

1. Create `backend/chat/providers/openai_provider.py` implementing `BaseProvider`
2. Register it in `backend/chat/providers/provider_factory.py`:
   ```python
   "openai": OpenAIProvider,
   ```
3. Add the API key to `.env`
4. Add a model button in `frontend/chat.html`

## API Endpoints

| Method | Path | Description |
|---|---|---|
| POST | `/auth/signup` | Register new user |
| POST | `/auth/login`  | Login, get JWT |
| GET  | `/auth/me`     | Current user info |
| GET  | `/chat/providers` | List available LLMs |
| POST | `/chat/conversations` | Create conversation |
| GET  | `/chat/conversations` | List conversations |
| GET  | `/chat/conversations/{id}/messages` | Get messages |
| DELETE | `/chat/conversations/{id}` | Delete conversation |
| POST | `/chat/stream` | Stream AI response (SSE) |

Interactive docs: **http://localhost:8000/docs**

## Tech Stack

- **Backend**: Python 3.11 + FastAPI + SQLAlchemy + SQLite
- **Auth**: JWT (python-jose) + bcrypt (passlib)
- **LLMs**: Groq SDK + Google Generative AI SDK
- **Frontend**: Vanilla HTML/CSS/JS
- **Markdown**: marked.js + highlight.js

---

Built as a commercial-ready prototype. Designed to scale to OpenAI, Claude, Kimi, Alibaba, Xiaomi and beyond.
