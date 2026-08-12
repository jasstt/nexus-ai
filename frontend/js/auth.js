/**
 * auth.js — Login / Signup page logic for Nexus AI
 */

const { apiPost, API_BASE } = window.NexusAPI;

// ─── DOM refs ─────────────────────────────────────────────────────
const tabLogin     = document.getElementById('tab-login');
const tabSignup    = document.getElementById('tab-signup');
const formLogin    = document.getElementById('form-login');
const formSignup   = document.getElementById('form-signup');
const btnLogin     = document.getElementById('btn-login');
const btnSignup    = document.getElementById('btn-signup');

// ─── Helpers ──────────────────────────────────────────────────────
function showTab(tab) {
  if (tab === 'login') {
    tabLogin.classList.add('active');
    tabSignup.classList.remove('active');
    formLogin.classList.remove('hidden');
    formSignup.classList.add('hidden');
  } else {
    tabSignup.classList.add('active');
    tabLogin.classList.remove('active');
    formSignup.classList.remove('hidden');
    formLogin.classList.add('hidden');
  }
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

function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const icons = { success: '✓', error: '✕', info: 'ℹ' };
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span>${icons[type]}</span><span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 4000);
}

function saveSession(token, user) {
  localStorage.setItem('nexus_token', token);
  localStorage.setItem('nexus_user', JSON.stringify(user));
}

// ─── Redirect if already logged in ────────────────────────────────
if (localStorage.getItem('nexus_token')) {
  window.location.href = '/chat.html';
}

// ─── Tab switching ─────────────────────────────────────────────────
tabLogin.addEventListener('click',  () => showTab('login'));
tabSignup.addEventListener('click', () => showTab('signup'));

// ─── Login ─────────────────────────────────────────────────────────
formLogin.addEventListener('submit', async (e) => {
  e.preventDefault();
  const email    = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;

  if (!email || !password) {
    showToast('Please fill in all fields.', 'error');
    return;
  }

  setLoading(btnLogin, true);
  try {
    const data = await apiPost('/auth/login', { email, password });
    saveSession(data.access_token, data.user);
    showToast('Welcome back! Redirecting…', 'success');
    setTimeout(() => { window.location.href = '/chat.html'; }, 600);
  } catch (err) {
    showToast(err.message || 'Login failed.', 'error');
    setLoading(btnLogin, false);
  }
});

// ─── Signup ────────────────────────────────────────────────────────
formSignup.addEventListener('submit', async (e) => {
  e.preventDefault();
  const username  = document.getElementById('signup-username').value.trim();
  const email     = document.getElementById('signup-email').value.trim();
  const password  = document.getElementById('signup-password').value;
  const password2 = document.getElementById('signup-password2').value;

  if (!username || !email || !password) {
    showToast('Please fill in all fields.', 'error');
    return;
  }
  if (password !== password2) {
    showToast('Passwords do not match.', 'error');
    return;
  }
  if (password.length < 6) {
    showToast('Password must be at least 6 characters.', 'error');
    return;
  }

  setLoading(btnSignup, true);
  try {
    const data = await apiPost('/auth/signup', { username, email, password });
    saveSession(data.access_token, data.user);
    showToast('Account created! Redirecting…', 'success');
    setTimeout(() => { window.location.href = '/chat.html'; }, 600);
  } catch (err) {
    showToast(err.message || 'Signup failed.', 'error');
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
