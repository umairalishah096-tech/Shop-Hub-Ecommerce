// Auth Pages JS – Login & Signup
import { loginUser, registerUser, onAuthChange } from './auth.js';

const page     = window.location.pathname;
const isLogin  = page.includes('login');
const isSignup = page.includes('signup');

// Already logged in → redirect
onAuthChange(user => { if (user) location.href = 'index.html'; });

// ── Login ─────────────────────────────────────────────
if (isLogin) {
  document.getElementById('loginForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value.trim();
    const pass  = document.getElementById('loginPassword').value;
    const btn   = document.getElementById('loginBtn');
    const msg   = document.getElementById('authMsg');
    clearMsg(msg);
    if (!email || !pass) { showMsg(msg,'Please fill all fields.','err'); return; }
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Signing in...';
    btn.disabled  = true;
    try {
      await loginUser(email, pass);
      showMsg(msg,'Login successful! Redirecting...','ok');
      setTimeout(() => location.href = 'index.html', 900);
    } catch (err) {
      btn.innerHTML = '<i class="fas fa-sign-in-alt"></i> Sign In';
      btn.disabled  = false;
      showMsg(msg, firebaseErr(err.code), 'err');
    }
  });
}

// ── Signup ────────────────────────────────────────────
if (isSignup) {
  document.getElementById('signupForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const name    = document.getElementById('signupName').value.trim();
    const email   = document.getElementById('signupEmail').value.trim();
    const pass    = document.getElementById('signupPassword').value;
    const confirm = document.getElementById('signupConfirm').value;
    const btn     = document.getElementById('signupBtn');
    const msg     = document.getElementById('authMsg');
    clearMsg(msg);
    if (!name||!email||!pass||!confirm) { showMsg(msg,'Please fill all fields.','err'); return; }
    if (pass.length < 6)  { showMsg(msg,'Password must be 6+ characters.','err'); return; }
    if (pass !== confirm) { showMsg(msg,'Passwords do not match.','err'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { showMsg(msg,'Enter a valid email.','err'); return; }
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Creating Account...';
    btn.disabled  = true;
    try {
      await registerUser(name, email, pass);
      showMsg(msg,'Account created! Redirecting...','ok');
      setTimeout(() => location.href = 'index.html', 1200);
    } catch (err) {
      btn.innerHTML = '<i class="fas fa-user-plus"></i> Create Account';
      btn.disabled  = false;
      showMsg(msg, firebaseErr(err.code), 'err');
    }
  });
}

// ── Helpers ───────────────────────────────────────────
function showMsg(el, text, type) {
  if (!el) return;
  el.className = type === 'err' ? 'auth-msg-err' : 'auth-msg-ok';
  el.innerHTML = `<i class="fas fa-${type==='err'?'exclamation-circle':'check-circle'}"></i> ${text}`;
}
function clearMsg(el) { if (el) { el.className=''; el.innerHTML=''; } }

function firebaseErr(code) {
  const map = {
    'auth/user-not-found':     'No account with this email.',
    'auth/wrong-password':     'Incorrect password.',
    'auth/invalid-credential': 'Invalid email or password.',
    'auth/invalid-email':      'Invalid email address.',
    'auth/email-already-in-use':'Email already registered.',
    'auth/weak-password':      'Password too short (6+ chars).',
    'auth/too-many-requests':  'Too many attempts. Try later.',
    'auth/network-request-failed':'Network error. Check connection.',
    'auth/operation-not-allowed':'Email/Password auth not enabled in Firebase Console.',
  };
  return map[code] || 'Something went wrong. Try again.';
}

window.togglePw = (id, btn) => {
  const inp    = document.getElementById(id);
  const hidden = inp.type === 'password';
  inp.type     = hidden ? 'text' : 'password';
  btn.innerHTML = `<i class="fas fa-eye${hidden?'-slash':''}"></i>`;
};
