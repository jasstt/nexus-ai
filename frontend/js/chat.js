/**
 * chat.js — Full chat interface logic for Nexus AI
 * Handles: conversations, streaming messages, markdown rendering,
 *          model switching, sidebar, and session.
 */

const { apiGet, apiPost, apiDelete, apiStream } = window.NexusAPI;

// ─── State ────────────────────────────────────────────────────────
let currentConvId   = null;
let currentProvider = 'groq';
let isStreaming      = false;
let currentUser     = JSON.parse(localStorage.getItem('nexus_user') || 'null');

// ─── DOM refs ─────────────────────────────────────────────────────
const convList     = document.getElementById('conv-list');
const messagesArea = document.getElementById('messages-area');
const chatInput    = document.getElementById('chat-input');
const btnSend      = document.getElementById('btn-send');
const chatTitle    = document.getElementById('chat-title');
const modelBtns    = document.querySelectorAll('.model-btn');
const userNameEl   = document.getElementById('user-name');
const userEmailEl  = document.getElementById('user-email');
const userAvatarEl = document.getElementById('user-avatar');

// ─── Markdown renderer setup ──────────────────────────────────────
marked.setOptions({
  breaks: true,
  gfm: true,
  highlight: (code, lang) => {
    if (lang && hljs.getLanguage(lang)) {
      return hljs.highlight(code, { language: lang }).value;
    }
    return hljs.highlightAuto(code).value;
  }
});

// ─── Toast ────────────────────────────────────────────────────────
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const icons = { success: '✓', error: '✕', info: 'ℹ' };
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span>${icons[type]}</span><span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 4000);
}

// ─── Auth guard ───────────────────────────────────────────────────
if (!localStorage.getItem('nexus_token')) {
  window.location.href = '/index.html';
}

// ─── Populate user info ───────────────────────────────────────────
function initUserInfo() {
  if (!currentUser) return;
  userNameEl.textContent  = currentUser.username || 'User';
  userEmailEl.textContent = currentUser.email || '';
  userAvatarEl.textContent = (currentUser.username || 'U')[0].toUpperCase();
}

// ─── Model switcher ───────────────────────────────────────────────
modelBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    modelBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentProvider = btn.dataset.provider;
    showToast(`Switched to ${btn.textContent.trim()}`, 'info');
  });
});

// ─── Render conversations sidebar ─────────────────────────────────
async function loadConversations() {
  try {
    const convs = await apiGet('/chat/conversations');
    renderConvList(convs);
  } catch (err) {
    console.error('Failed to load conversations:', err);
  }
}

function renderConvList(convs) {
  convList.innerHTML = '';

  if (convs.length === 0) {
    convList.innerHTML = `
      <div style="padding:1rem 0.75rem;color:var(--text-muted);font-size:0.82rem;text-align:center;">
        No conversations yet.<br>Start a new chat!
      </div>`;
    return;
  }

  convs.forEach(conv => {
    const item = document.createElement('div');
    item.className = `conv-item${conv.id === currentConvId ? ' active' : ''}`;
    item.dataset.id = conv.id;

    const modelEmoji = conv.model === 'gemini' ? '✦' : '⚡';

    item.innerHTML = `
      <span class="conv-item-icon">${modelEmoji}</span>
      <span class="conv-item-title" title="${escapeHtml(conv.title)}">${escapeHtml(conv.title)}</span>
      <button class="conv-item-delete" data-id="${conv.id}" title="Delete">✕</button>
    `;

    item.addEventListener('click', (e) => {
      if (e.target.classList.contains('conv-item-delete')) return;
      openConversation(conv.id, conv.title);
    });

    item.querySelector('.conv-item-delete').addEventListener('click', async (e) => {
      e.stopPropagation();
      await deleteConversation(conv.id);
    });

    convList.appendChild(item);
  });
}

// ─── Open conversation ────────────────────────────────────────────
async function openConversation(convId, title) {
  currentConvId = convId;
  chatTitle.textContent = title || 'New Chat';
  messagesArea.innerHTML = '';

  // Update sidebar highlight
  document.querySelectorAll('.conv-item').forEach(el => {
    el.classList.toggle('active', Number(el.dataset.id) === convId);
  });

  try {
    const messages = await apiGet(`/chat/conversations/${convId}/messages`);
    if (messages.length === 0) {
      renderEmptyState();
      return;
    }
    messages.forEach(msg => renderMessage(msg.role, msg.content, msg.model_used, false));
    scrollBottom();
  } catch (err) {
    showToast('Failed to load messages.', 'error');
  }
}

// ─── New chat ─────────────────────────────────────────────────────
async function newChat() {
  try {
    const conv = await apiPost('/chat/conversations', { model: currentProvider });
    currentConvId = conv.id;
    chatTitle.textContent = 'New Chat';
    messagesArea.innerHTML = '';
    renderEmptyState();
    await loadConversations();
  } catch (err) {
    showToast('Failed to create conversation.', 'error');
  }
}

// ─── Delete conversation ──────────────────────────────────────────
async function deleteConversation(convId) {
  try {
    await apiDelete(`/chat/conversations/${convId}`);
    if (currentConvId === convId) {
      currentConvId = null;
      messagesArea.innerHTML = '';
      renderEmptyState();
      chatTitle.textContent = 'Nexus AI';
    }
    await loadConversations();
    showToast('Conversation deleted.', 'info');
  } catch (err) {
    showToast('Failed to delete.', 'error');
  }
}

// ─── Send message ─────────────────────────────────────────────────
async function sendMessage(messageText) {
  if (isStreaming || !messageText.trim()) return;

  // Create conversation if none exists
  if (!currentConvId) {
    await newChat();
  }

  const text = messageText.trim();
  chatInput.value = '';
  autoResizeTextarea();

  // Remove empty state
  const empty = messagesArea.querySelector('.messages-empty');
  if (empty) empty.remove();

  // Render user bubble
  renderMessage('user', text, null, true);
  scrollBottom();

  // Start streaming
  isStreaming = true;
  btnSend.disabled = true;

  // Create assistant bubble with typing indicator
  const assistantRow = createMessageRow('assistant');
  const msgText = assistantRow.querySelector('.msg-text');
  const typingEl = document.createElement('div');
  typingEl.className = 'typing-indicator';
  typingEl.innerHTML = `<div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div>`;
  msgText.appendChild(typingEl);
  messagesArea.appendChild(assistantRow);
  scrollBottom();

  let fullContent = '';
  let streamingContent = '';

  await apiStream(
    currentConvId,
    text,
    currentProvider,
    // onChunk
    (chunk) => {
      if (typingEl.parentNode) typingEl.remove();

      streamingContent += chunk;
      fullContent += chunk;

      // Render markdown of accumulated content + cursor
      msgText.innerHTML = marked.parse(streamingContent) + '<span class="stream-cursor"></span>';
      addCodeCopyButtons(msgText);
      scrollBottom();
    },
    // onDone
    async () => {
      // Final render without cursor
      msgText.innerHTML = marked.parse(fullContent);
      addCodeCopyButtons(msgText);
      addMessageActions(assistantRow, fullContent);
      isStreaming = false;
      btnSend.disabled = false;
      chatInput.focus();
      scrollBottom();
      // Refresh sidebar to update title
      await loadConversations();
      // Update header title
      const convs = await apiGet('/chat/conversations').catch(() => []);
      const current = convs.find(c => c.id === currentConvId);
      if (current) chatTitle.textContent = current.title;
    },
    // onError
    (err) => {
      if (typingEl.parentNode) typingEl.remove();
      msgText.innerHTML = `<span style="color:var(--error)">⚠ ${err.message}</span>`;
      isStreaming = false;
      btnSend.disabled = false;
      showToast('Stream failed: ' + err.message, 'error');
    }
  );
}

// ─── Render a complete message row ────────────────────────────────
function renderMessage(role, content, modelUsed, animate) {
  const row = createMessageRow(role, animate);
  const msgText = row.querySelector('.msg-text');

  if (role === 'assistant') {
    msgText.innerHTML = marked.parse(content);
    addCodeCopyButtons(msgText);
    addMessageActions(row, content);
  } else {
    msgText.textContent = content;
  }

  messagesArea.appendChild(row);
}

function createMessageRow(role) {
  const row = document.createElement('div');
  row.className = `message-row ${role}`;

  const initials = role === 'user'
    ? (currentUser?.username || 'U')[0].toUpperCase()
    : '✦';

  const metaName  = role === 'user' ? (currentUser?.username || 'You') : 'Nexus';
  const timeStr   = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  row.innerHTML = `
    <div class="message-wrapper">
      <div class="message-content-row">
        <div class="msg-avatar ${role}">${initials}</div>
        <div class="msg-body">
          <div class="msg-meta">
            <span class="msg-sender">${metaName}</span>
            <span class="msg-time">${timeStr}</span>
          </div>
          <div class="msg-text"></div>
          <div class="msg-actions"></div>
        </div>
      </div>
    </div>`;

  return row;
}

// ─── Message actions (copy, etc.) ─────────────────────────────────
function addMessageActions(row, content) {
  const actionsEl = row.querySelector('.msg-actions');
  if (!actionsEl || row.dataset.role === 'user') return;

  actionsEl.innerHTML = `
    <button class="msg-action-btn btn-copy-msg">
      📋 Copy
    </button>`;

  actionsEl.querySelector('.btn-copy-msg').addEventListener('click', () => {
    navigator.clipboard.writeText(content);
    showToast('Copied to clipboard!', 'success');
  });
}

// ─── Code block copy buttons ──────────────────────────────────────
function addCodeCopyButtons(container) {
  container.querySelectorAll('pre').forEach(pre => {
    if (pre.querySelector('.code-header')) return; // already added

    const code = pre.querySelector('code');
    const langMatch = code?.className?.match(/language-(\w+)/);
    const lang = langMatch ? langMatch[1] : 'code';

    const header = document.createElement('div');
    header.className = 'code-header';
    header.innerHTML = `
      <span class="code-lang">${lang}</span>
      <button class="btn-copy-code">📋 Copy</button>`;

    header.querySelector('.btn-copy-code').addEventListener('click', function () {
      navigator.clipboard.writeText(code?.textContent || '');
      this.textContent = '✓ Copied!';
      this.classList.add('copied');
      setTimeout(() => {
        this.textContent = '📋 Copy';
        this.classList.remove('copied');
      }, 2000);
    });

    pre.insertBefore(header, pre.firstChild);
  });
}

// ─── Empty state / suggestions ────────────────────────────────────
function renderEmptyState() {
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const name = currentUser?.username || 'there';

  const suggestions = [
    '💡 Explain quantum computing simply',
    '🐍 Write a Python web scraper',
    '✍️ Help me write a cover letter',
    '📊 Analyze this data set',
    '🔧 Debug my JavaScript code',
    '🌍 Translate to Spanish',
  ];

  messagesArea.innerHTML = `
    <div class="messages-empty">
      <div class="messages-empty-icon">✦</div>
      <h2>${greeting}, ${name}!</h2>
      <p>I'm Nexus — your intelligent AI assistant.<br>What can I help you with today?</p>
      <div class="suggestion-chips">
        ${suggestions.map(s => `<button class="chip">${s}</button>`).join('')}
      </div>
    </div>`;

  // Chip click → fill input
  messagesArea.querySelectorAll('.chip').forEach(chip => {
    chip.addEventListener('click', () => {
      chatInput.value = chip.textContent.replace(/^[\p{Emoji}\s]+/u, '').trim();
      chatInput.focus();
      autoResizeTextarea();
    });
  });
}

// ─── Textarea auto-resize ─────────────────────────────────────────
function autoResizeTextarea() {
  chatInput.style.height = 'auto';
  chatInput.style.height = Math.min(chatInput.scrollHeight, 180) + 'px';
}

chatInput.addEventListener('input', autoResizeTextarea);

chatInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessage(chatInput.value);
  }
});

btnSend.addEventListener('click', () => sendMessage(chatInput.value));

// ─── Scroll to bottom ─────────────────────────────────────────────
function scrollBottom() {
  messagesArea.scrollTop = messagesArea.scrollHeight;
}

// ─── Utils ────────────────────────────────────────────────────────
function escapeHtml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// ─── Logout ───────────────────────────────────────────────────────
document.getElementById('btn-logout').addEventListener('click', () => {
  localStorage.removeItem('nexus_token');
  localStorage.removeItem('nexus_user');
  window.location.href = '/index.html';
});

// ─── New chat button ──────────────────────────────────────────────
document.getElementById('btn-new-chat').addEventListener('click', newChat);

// ─── Init ─────────────────────────────────────────────────────────
(async function init() {
  initUserInfo();
  await loadConversations();
  renderEmptyState();
  chatInput.focus();
})();
