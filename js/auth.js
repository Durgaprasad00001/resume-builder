/* ============================================================
   auth.js — Auth page UI logic (relies on storage.js)
   ============================================================ */

document.addEventListener('DOMContentLoaded', () => {
  if (!document.querySelector('.auth-page')) return;

  redirectIfLoggedIn();

  const tabs = document.querySelectorAll('.auth-tab');
  const loginSection = document.getElementById('login-section');
  const registerSection = document.getElementById('register-section');

  function switchTab(tab) {
    tabs.forEach(t => { t.classList.remove('active'); t.setAttribute('aria-selected', 'false'); });
    tab.classList.add('active');
    tab.setAttribute('aria-selected', 'true');
    const target = tab.dataset.tab;
    if (target === 'login') {
      loginSection.style.display = 'flex';
      registerSection.style.display = 'none';
    } else {
      loginSection.style.display = 'none';
      registerSection.style.display = 'flex';
    }
  }

  tabs.forEach(t => t.addEventListener('click', () => switchTab(t)));

  const params = new URLSearchParams(window.location.search);
  if (params.get('tab') === 'register') {
    switchTab([...tabs].find(t => t.dataset.tab === 'register'));
  }

  // Password toggle
  document.querySelectorAll('.input-eye').forEach(btn => {
    btn.addEventListener('click', () => {
      const input = btn.closest('.input-wrapper').querySelector('input');
      const isPass = input.type === 'password';
      input.type = isPass ? 'text' : 'password';
      btn.innerHTML = isPass
        ? `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`
        : `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
    });
  });

  // Login form
  const loginForm = document.getElementById('login-form');
  loginForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    const errorEl = document.getElementById('login-error');
    document.getElementById('login-email').classList.remove('is-error');
    document.getElementById('login-password').classList.remove('is-error');
    errorEl.textContent = '';

    if (!email || !password) { errorEl.textContent = 'Please fill in all fields.'; return; }

    const btn = loginForm.querySelector('[type=submit]');
    btn.disabled = true; btn.textContent = 'Signing in…';

    setTimeout(async () => {
      const result = await login(email, password);
      if (result.ok) {
        window.location.href = 'dashboard.html';
      } else {
        errorEl.textContent = result.error;
        document.getElementById('login-email').classList.add('is-error');
        document.getElementById('login-password').classList.add('is-error');
        btn.disabled = false; btn.textContent = 'Sign In';
      }
    }, 350);
  });

  // Register form
  const registerForm = document.getElementById('register-form');
  registerForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('reg-name').value.trim();
    const email = document.getElementById('reg-email').value.trim();
    const password = document.getElementById('reg-password').value;
    const errorEl = document.getElementById('register-error');
    errorEl.textContent = '';

    if (!name || !email || !password) { errorEl.textContent = 'Please fill in all fields.'; return; }
    if (password.length < 6) {
      errorEl.textContent = 'Password must be at least 6 characters.';
      document.getElementById('reg-password').classList.add('is-error');
      return;
    }

    const btn = registerForm.querySelector('[type=submit]');
    btn.disabled = true; btn.textContent = 'Creating account…';

    setTimeout(async () => {
      const result = await register(name, email, password);
      if (result.ok) {
        window.location.href = 'dashboard.html';
      } else {
        errorEl.textContent = result.error;
        document.getElementById('reg-email').classList.add('is-error');
        btn.disabled = false; btn.textContent = 'Create Account';
      }
    }, 350);
  });
});
