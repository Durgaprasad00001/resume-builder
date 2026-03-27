/* ============================================================
   google-auth.js — Google Sign-In via Google Identity Services
   Relies on storage.js being loaded first.
   ============================================================ */

const GOOGLE_CLIENT_ID = '94971980015-fik9km5l3auc8dbm4l2l67f90dt085hv.apps.googleusercontent.com';

// ── Decode a JWT payload without verifying signature (client-side only) ──
function decodeJwtPayload(token) {
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64).split('').map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join('')
    );
    return JSON.parse(json);
  } catch (e) {
    console.error('JWT decode failed', e);
    return null;
  }
}

// ── Handle the credential response from Google ──────────────
async function handleGoogleCredential(response) {
  const payload = decodeJwtPayload(response.credential);
  if (!payload) {
    showToast('Google Sign-In failed. Please try again.', 'error');
    return;
  }

  try {
    const res = await fetch('http://localhost:5000/api/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ payload })
    });
    const data = await res.json();
    
    if (data.ok) {
      setCurrentUser(data.user);
      showToast(`Welcome, ${data.user.name.split(' ')[0]}! 🎉`, 'success');
      setTimeout(() => { window.location.href = 'dashboard.html'; }, 500);
    } else {
      showToast(data.error || 'Google Sign-In failed on server.', 'error');
    }
  } catch (err) {
    showToast('Network error verifying Google login.', 'error');
  }
}

// ── Initialize Google Sign-In button ─────────────────────────
// Call this after the GSI script has loaded and the target element exists.
function initGoogleSignIn(containerId) {
  if (!window.google || !window.google.accounts) return;

  google.accounts.id.initialize({
    client_id: GOOGLE_CLIENT_ID,
    callback: handleGoogleCredential,
    auto_select: false,
    cancel_on_tap_outside: true,
  });

  google.accounts.id.renderButton(
    document.getElementById(containerId),
    {
      theme: 'filled_black',   // matches dark UI
      size: 'large',
      width: '100%',
      text: 'signin_with',
      shape: 'rectangular',
      logo_alignment: 'left',
    }
  );
}

// ── One-tap prompt (optional, show on auth page) ─────────────
function showGoogleOneTap() {
  if (!window.google || !window.google.accounts) return;
  google.accounts.id.prompt();
}
