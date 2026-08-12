/**
 * auth.js — Login / Signup page logic for Nexus AI
 */

// ─── DOM refs ─────────────────────────────────────────────────────
const tabLogin   = document.getElementById('tab-login');
const tabSignup  = document.getElementById('tab-signup');
const formLogin  = document.getElementById('form-login');
const formSignup = document.getElementById('form-signup');
const btnLogin   = document.getElementById('btn-login');
const btnSignup  = document.getElementById('btn-signup');
const errorLogin  = document.getElementById('error-login');
const errorSignup = document.getElementById('error-signup');

const API_BASE = 'http://localhost:8000';

// ─── Redirect if already logged in ────────────────────────────────
if (localStorage.getItem('nexus_token')) {
  window.location.href = `${window.location.origin}/chat.html`;
}

// ─── Helpers ──────────────────────────────────────────────────────
function showTab(tab) {
  if (tab === 'login') {
    tabLogin.classList.add('active');
    tabSignup.classList.remove('active');
    formLogin.classList.remove('hidden');
    formSignup.classList.add('hidden');
    errorLogin.classList.add('hidden');
    errorSignup.classList.add('hidden');
  } else {
    tabSignup.classList.add('active');
    tabLogin.classList.remove('active');
    formSignup.classList.remove('hidden');
    formLogin.classList.add('hidden');
    errorLogin.classList.add('hidden');
    errorSignup.classList.add('hidden');
  }
}

function showError(el, message) {
  const span = el.querySelector('span:last-child');
  if (span) span.textContent = message;
  else el.textContent = message;
  el.classList.remove('hidden');
}

function hideError(el) {
  el.classList.add('hidden');
}

function setLoading(btn, loading) {
  if (loading) {
    btn.disabled = true;
    btn.dataset.original = btn.innerHTML;
    btn.innerHTML = `<div class="spinner"></div> <span>Please wait…</span>`;
  } else {
    btn.disabled = false;
    btn.innerHTML = btn.dataset.original;
  }
}

function saveSession(token, user) {
  localStorage.setItem('nexus_token', token);
  localStorage.setItem('nexus_user', JSON.stringify(user));
}

function redirectToChat() {
  // Works whether served from localhost:8000 or opened as file
  const base = window.location.href.replace('index.html', '');
  window.location.href = base + 'chat.html';
}

// ─── API call helper ──────────────────────────────────────────────
async function apiPost(path, body) {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.detail || `Server error (${res.status})`);
  }
  return data;
}

// ─── Server status check ──────────────────────────────────────────
const serverStatus = document.getElementById('server-status');

async function checkServer() {
  try {
    const res = await fetch(`${API_BASE}/auth/me`, {
      method: 'GET',
      headers: { 'Authorization': 'Bearer fake' }
    });
    // Any response (even 401) means server is up
    serverStatus.textContent = 'Server connected';
    serverStatus.className = 'server-pill ok';
  } catch {
    serverStatus.textContent = 'Server offline — run start.bat first!';
    serverStatus.className = 'server-pill error';
  }
}
checkServer();

// ─── Tab switching ─────────────────────────────────────────────────
tabLogin.addEventListener('click',  () => showTab('login'));
tabSignup.addEventListener('click', () => showTab('signup'));

// ─── Login ─────────────────────────────────────────────────────────
formLogin.addEventListener('submit', async (e) => {
  e.preventDefault();
  hideError(errorLogin);

  const email    = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;

  if (!email || !password) {
    showError(errorLogin, 'Please enter your email and password.');
    return;
  }

  setLoading(btnLogin, true);
  try {
    const data = await apiPost('/auth/login', { email, password });
    saveSession(data.access_token, data.user);
    btnLogin.innerHTML = '✓ Success! Redirecting…';
    setTimeout(redirectToChat, 700);
  } catch (err) {
    showError(errorLogin, err.message || 'Login failed. Check your email and password.');
    setLoading(btnLogin, false);
  }
});

// ─── Signup ────────────────────────────────────────────────────────
formSignup.addEventListener('submit', async (e) => {
  e.preventDefault();
  hideError(errorSignup);

  const username  = document.getElementById('signup-username').value.trim();
  const email     = document.getElementById('signup-email').value.trim();
  const password  = document.getElementById('signup-password').value;
  const password2 = document.getElementById('signup-password2').value;

  if (!username || !email || !password) {
    showError(errorSignup, 'Please fill in all fields.');
    return;
  }
  if (password !== password2) {
    showError(errorSignup, 'Passwords do not match.');
    return;
  }
  if (password.length < 6) {
    showError(errorSignup, 'Password must be at least 6 characters.');
    return;
  }

  setLoading(btnSignup, true);
  try {
    const data = await apiPost('/auth/signup', { username, email, password });
    saveSession(data.access_token, data.user);
    btnSignup.innerHTML = '✓ Account created! Redirecting…';
    setTimeout(redirectToChat, 700);
  } catch (err) {
    showError(errorSignup, err.message || 'Signup failed. Try a different email or username.');
    setLoading(btnSignup, false);
  }
});

// ─── Password visibility toggles ──────────────────────────────────
document.querySelectorAll('.btn-toggle-pw').forEach(btn => {
  btn.addEventListener('click', () => {
    const input = document.getElementById(btn.dataset.target);
    const isText = input.type === 'text';
    input.type = isText ? 'password' : 'text';
    btn.textContent = isText ? '👁' : '🙈';
  });
});
