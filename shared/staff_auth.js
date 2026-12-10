/**
 * Staff sign-in gate (shared by Kellogg, Command Center, BFRDP and Whiteboard dashboards).
 *
 * - Hides the whole page until a staff member signs in with a VERIFIED email.
 * - Approval = a document at Firestore `staff/{email}` (managed by an admin).
 * - Real enforcement lives in Firestore/Storage security rules; this file is the front door.
 * - Dashboards wrap their startup code in `whenStaffReady(fn)` so no data is requested before login.
 *
 * Requires firebase-app-compat, firebase-auth-compat and firebase-firestore-compat to be loaded first.
 */
(function () {
  var firebaseConfig = {
    apiKey: "AIzaSyBnTnx7-DIPo2fv-q169akzKgJxVS2Jk4Q",
    authDomain: "kellogg-dashboard.firebaseapp.com",
    projectId: "kellogg-dashboard",
    storageBucket: "kellogg-dashboard.firebasestorage.app",
    messagingSenderId: "527209517018",
    appId: "1:527209517018:web:15e9cb82173bd5e83e7ae3"
  };

  // ===== MASTER SWITCH =====
  // true  = staff must sign in (needs Email/Password enabled in Firebase + published rules)
  // false = sign-in is OFF; pages open normally (TEMPORARY - data is not protected while off)
  var GATE_ENABLED = false;

  var callbacks = [];
  var staffReady = false;
  var domReady = document.readyState !== 'loading';
  window.STAFF = null;

  if (!GATE_ENABLED) {
    window.STAFF = { email: 'sign-in-off', role: 'admin', name: 'Sign-in is off' };
    staffReady = true;
    window.whenStaffReady = function (fn) {
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
      else fn();
    };
    var showOffBar = function () {
      if (document.getElementById('staffOffBar')) return;
      var b = document.createElement('div');
      b.id = 'staffOffBar';
      b.textContent = 'Staff sign-in is temporarily OFF';
      b.style.cssText = 'position:fixed;top:8px;right:10px;z-index:99990;background:#b45309;color:#fff;padding:4px 10px;border-radius:999px;font:600 11px Inter,-apple-system,sans-serif';
      document.body.appendChild(b);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', showOffBar); else showOffBar();
    return;
  }

  function flush() {
    if (!(staffReady && domReady)) return;
    var list = callbacks.splice(0);
    list.forEach(function (fn) { try { fn(); } catch (e) { console.error(e); } });
  }
  window.whenStaffReady = function (fn) { callbacks.push(fn); flush(); };

  // ---- lock the page immediately ----
  var style = document.createElement('style');
  style.id = 'staffAuthStyle';
  style.textContent =
    'html.staff-locked body > *:not(#staffAuthOverlay){display:none!important}' +
    'html.staff-locked,html.staff-locked body{background:#0f2a20!important;min-height:100vh}' +
    '#staffAuthOverlay{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:1.25rem;background:radial-gradient(circle at top,#134e3a 0%,#07261c 72%);font-family:Inter,-apple-system,BlinkMacSystemFont,sans-serif}' +
    '#staffAuthOverlay .sa-card{width:100%;max-width:420px;background:#fff;border-radius:16px;padding:2rem 1.75rem;box-shadow:0 24px 60px rgba(0,0,0,.45);text-align:center}' +
    '#staffAuthOverlay h2{margin:0 0 .4rem;font-size:1.3rem;color:#0f172a}' +
    '#staffAuthOverlay p{margin:0 0 1rem;font-size:.85rem;line-height:1.5;color:#475569}' +
    '#staffAuthOverlay input{width:100%;box-sizing:border-box;padding:.75rem .9rem;margin-bottom:.6rem;font-size:.95rem;border:2px solid #cbd5e1;border-radius:10px;outline:none}' +
    '#staffAuthOverlay input:focus{border-color:#2d6a4f}' +
    '#staffAuthOverlay button.sa-primary{width:100%;padding:.8rem;border:none;border-radius:10px;background:linear-gradient(135deg,#1b4332,#2d6a4f);color:#fff;font-weight:700;font-size:.92rem;cursor:pointer;margin-top:.2rem}' +
    '#staffAuthOverlay button.sa-link{background:none;border:none;color:#2d6a4f;font-weight:600;font-size:.82rem;cursor:pointer;margin:.5rem .35rem 0}' +
    '#staffAuthOverlay .sa-msg{min-height:1.2rem;margin-top:.6rem;font-size:.82rem;font-weight:600;color:#b91c1c}' +
    '#staffAuthOverlay .sa-ok{color:#166534}' +
    '#staffUserBar{position:fixed;top:8px;right:10px;z-index:99990;display:flex;gap:8px;align-items:center;background:rgba(15,42,32,.92);color:#fff;padding:5px 10px;border-radius:999px;font:600 11px Inter,-apple-system,sans-serif}' +
    '#staffUserBar button{background:#fff;color:#14532d;border:none;border-radius:999px;padding:3px 9px;font-weight:700;font-size:11px;cursor:pointer}' +
    '@media print{#staffUserBar{display:none!important}}';
  (document.head || document.documentElement).appendChild(style);
  document.documentElement.classList.add('staff-locked');

  // ---- firebase ----
  if (typeof firebase === 'undefined' || !firebase.auth) {
    console.error('staff_auth: Firebase Auth SDK not loaded.');
    return;
  }
  if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
  var auth = firebase.auth();
  try { auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL); } catch (e) {}

  var overlay = null;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function ensureOverlay() {
    if (overlay && document.body && document.body.contains(overlay)) return overlay;
    overlay = document.createElement('div');
    overlay.id = 'staffAuthOverlay';
    (document.body || document.documentElement).appendChild(overlay);
    return overlay;
  }

  function friendly(err) {
    var c = (err && err.code) || '';
    if (c === 'auth/invalid-credential' || c === 'auth/wrong-password' || c === 'auth/user-not-found' || c === 'auth/invalid-login-credentials') return 'Email or password is not correct.';
    if (c === 'auth/email-already-in-use') return 'That email already has an account. Use Sign In.';
    if (c === 'auth/weak-password') return 'Choose a password with at least 8 characters.';
    if (c === 'auth/invalid-email') return 'That email address does not look right.';
    if (c === 'auth/too-many-requests') return 'Too many tries. Wait a few minutes and try again.';
    if (c === 'auth/operation-not-allowed') return 'Email sign-in is not turned on yet. Ask Desi.';
    if (c === 'auth/network-request-failed') return 'No connection. Check your internet and try again.';
    return (err && err.message) || 'Something went wrong. Try again.';
  }

  function showLogin(mode, note) {
    mode = mode || 'signin';
    var o = ensureOverlay();
    var isUp = mode === 'signup';
    o.innerHTML =
      '<div class="sa-card">' +
      '<div style="font-size:2rem">🌱</div>' +
      '<h2>Staff Sign-In</h2>' +
      '<p>' + (isUp ? 'Create your account with your work email. You will get a message to verify it, then an admin must approve you.' : 'This portal is for UTRGV Agroecology and Sentli staff only.') + '</p>' +
      '<input id="saEmail" type="email" autocomplete="username" placeholder="Work email">' +
      '<input id="saPass" type="password" autocomplete="' + (isUp ? 'new-password' : 'current-password') + '" placeholder="Password' + (isUp ? ' (8+ characters)' : '') + '">' +
      '<button class="sa-primary" id="saGo">' + (isUp ? 'Create Account' : 'Sign In') + '</button>' +
      '<div class="sa-msg ' + (note && note.ok ? 'sa-ok' : '') + '" id="saMsg">' + esc(note ? note.text : '') + '</div>' +
      '<div>' +
      '<button class="sa-link" id="saSwitch">' + (isUp ? 'I already have an account' : 'Create an account') + '</button>' +
      (isUp ? '' : '<button class="sa-link" id="saReset">Forgot password?</button>') +
      '</div></div>';
    var msg = function (t, ok) { var m = document.getElementById('saMsg'); m.textContent = t; m.className = 'sa-msg' + (ok ? ' sa-ok' : ''); };
    document.getElementById('saSwitch').onclick = function () { showLogin(isUp ? 'signin' : 'signup'); };
    var reset = document.getElementById('saReset');
    if (reset) reset.onclick = function () {
      var em = document.getElementById('saEmail').value.trim();
      if (!em) { msg('Type your email above first.'); return; }
      auth.sendPasswordResetEmail(em).then(function () { msg('Password reset email sent. Check your inbox.', true); }, function (e) { msg(friendly(e)); });
    };
    var go = function () {
      var em = document.getElementById('saEmail').value.trim();
      var pw = document.getElementById('saPass').value;
      if (!em || !pw) { msg('Enter your email and password.'); return; }
      var btn = document.getElementById('saGo'); btn.disabled = true; msg('One moment...', true);
      var p = isUp
        ? auth.createUserWithEmailAndPassword(em, pw).then(function (cred) { return cred.user.sendEmailVerification(); })
        : auth.signInWithEmailAndPassword(em, pw);
      p.then(function () { /* onAuthStateChanged continues */ }, function (e) { btn.disabled = false; msg(friendly(e)); });
    };
    document.getElementById('saGo').onclick = go;
    document.getElementById('saPass').onkeydown = function (e) { if (e.key === 'Enter') go(); };
  }

  function showVerify(user) {
    var o = ensureOverlay();
    o.innerHTML =
      '<div class="sa-card"><div style="font-size:2rem">✉️</div><h2>Verify your email</h2>' +
      '<p>We sent a verification link to <strong>' + esc(user.email) + '</strong>. Click it, then come back and press the button below.</p>' +
      '<button class="sa-primary" id="saCheck">I verified my email</button>' +
      '<div class="sa-msg" id="saMsg"></div>' +
      '<div><button class="sa-link" id="saResend">Resend email</button><button class="sa-link" id="saOut">Sign out</button></div></div>';
    var msg = function (t, ok) { var m = document.getElementById('saMsg'); m.textContent = t; m.className = 'sa-msg' + (ok ? ' sa-ok' : ''); };
    document.getElementById('saCheck').onclick = function () {
      user.reload().then(function () {
        if (auth.currentUser && auth.currentUser.emailVerified) { return auth.currentUser.getIdToken(true).then(function () { handleUser(auth.currentUser); }); }
        msg('Not verified yet. Click the link in the email first.');
      }, function (e) { msg(friendly(e)); });
    };
    document.getElementById('saResend').onclick = function () { user.sendEmailVerification().then(function () { msg('Sent again. Check your inbox and spam.', true); }, function (e) { msg(friendly(e)); }); };
    document.getElementById('saOut').onclick = function () { auth.signOut(); };
  }

  function showNotApproved(email) {
    var o = ensureOverlay();
    o.innerHTML =
      '<div class="sa-card"><div style="font-size:2rem">🔒</div><h2>Waiting for approval</h2>' +
      '<p><strong>' + esc(email) + '</strong> is signed in, but has not been approved for staff access yet. Ask Desi to add this email, then press the button.</p>' +
      '<button class="sa-primary" id="saRetry">Check again</button>' +
      '<div><button class="sa-link" id="saOut">Sign out</button></div></div>';
    document.getElementById('saRetry').onclick = function () { handleUser(auth.currentUser); };
    document.getElementById('saOut').onclick = function () { auth.signOut(); };
  }

  function addUserBar() {
    if (document.getElementById('staffUserBar')) return;
    var bar = document.createElement('div');
    bar.id = 'staffUserBar';
    bar.innerHTML = '<span>' + esc(window.STAFF.email) + (window.STAFF.role === 'admin' ? ' · admin' : '') + '</span><button id="staffOutBtn">Sign out</button>';
    document.body.appendChild(bar);
    document.getElementById('staffOutBtn').onclick = function () { auth.signOut().then(function () { location.reload(); }); };
  }

  function handleUser(user) {
    if (!user || user.isAnonymous) {
      if (user && user.isAnonymous) auth.signOut();
      showLogin('signin'); return;
    }
    if (!user.emailVerified) { showVerify(user); return; }
    var email = (user.email || '').toLowerCase();
    firebase.firestore().collection('staff').doc(email).get().then(function (snap) {
      if (!snap.exists) { showNotApproved(email); return; }
      var d = snap.data() || {};
      window.STAFF = { email: email, role: d.role || 'editor', name: d.name || '' };
      if (window.STAFF.role === 'viewer') document.documentElement.classList.add('role-viewer');
      if (!staffReady) {
        staffReady = true;
        document.documentElement.classList.remove('staff-locked');
        if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
        if (domReady) addUserBar();
        flush();
      }
    }).catch(function (e) {
      console.warn('staff check failed', e);
      showNotApproved(email);
    });
  }

  auth.onAuthStateChanged(function (user) {
    if (staffReady && user) return; // already in
    if (staffReady && !user) { location.reload(); return; }
    handleUser(user);
  });

  if (!domReady) {
    document.addEventListener('DOMContentLoaded', function () {
      domReady = true;
      if (staffReady) addUserBar();
      flush();
    });
  }
})();
