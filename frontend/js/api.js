/**
 * api.js — Centralised API client for Nexus AI
 * All requests go through here so token management is in one place.
 */

const API_BASE = 'http://localhost:8000';

/** Low-level fetch wrapper that injects the JWT header. */
async function apiFetch(path, options = {}) {
  const token = localStorage.getItem('nexus_token');
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (res.status === 401) {
    // Token expired — redirect to login
    localStorage.removeItem('nexus_token');
    localStorage.removeItem('nexus_user');
    window.location.href = '/index.html';
    return;
  }

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.detail || `HTTP ${res.status}`);
  }

  return res;
}

/** GET helper that returns parsed JSON. */
async function apiGet(path) {
  const res = await apiFetch(path);
  return res.json();
}

/** POST helper that sends JSON and returns parsed JSON. */
async function apiPost(path, body) {
  const res = await apiFetch(path, {
    method: 'POST',
    body: JSON.stringify(body),
  });
  return res.json();
}

/** DELETE helper. */
async function apiDelete(path) {
  const res = await apiFetch(path, { method: 'DELETE' });
  return res.json();
}

/**
 * Stream a chat response.
 * Calls onChunk(text) for each piece, onDone() when finished, onError(err) on failure.
 */
async function apiStream(conversationId, message, provider, onChunk, onDone, onError) {
  try {
    const res = await apiFetch('/chat/stream', {
      method: 'POST',
      body: JSON.stringify({ conversation_id: conversationId, message, provider }),
    });

    const reader = res.body.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const rawText = decoder.decode(value, { stream: true });
      const lines = rawText.split('\n');

      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        try {
          const data = JSON.parse(line.slice(6));
          if (data.error) { onError(new Error(data.error)); return; }
          if (data.done)  { onDone(); return; }
          if (data.chunk) { onChunk(data.chunk); }
        } catch {/* skip malformed */ }
      }
    }

    onDone();
  } catch (err) {
    onError(err);
  }
}

// Expose globally
window.NexusAPI = { apiFetch, apiGet, apiPost, apiDelete, apiStream, API_BASE };
