// ============================================================================
// SSIRO YT OS — FULL-SCREEN AUTHENTICATION GATE (ONE-TAP GOOGLE)
// Hides the entire software UI until signed in; re-locks immediately on logout.
// ============================================================================
(function () {
  const SESSION_KEY = 'ssiro_auth_session';
  const CRED_KEY = 'ssiro_auth_creds';
  const PUB_CID_KEY = 'ssiro_oauth_cid_pub';
  // The Google OAuth Client ID is public (it ships inside every web app that uses Google sign-in), so it lives in plain storage:
  // logout, a lost vault key or a slow-loading state never make the app ask for it again.
  const LEGACY_CID_KEY = 'ssiro_glogin_cid'; // where the Dec 10 sign-in kept it; still read so a Client ID saved back then is found again
  // v246: accept a Client ID however it was pasted: with spaces or line breaks (also inside), quotes, hidden characters,
  // a capital letter, inside a setup link or a JSON file, or without the .apps.googleusercontent.com ending.
  const cleanCid = (t) => {
    let raw = String(t || '');
    try { const m = raw.match(/[#&?]cid=([^&\s]+)/); if (m) raw = decodeURIComponent(m[1]); } catch (e) {}
    raw = raw.replace(/[\u200B-\u200D\u2060\uFEFF\u00A0]/g, '').replace(/\s+/g, '').replace(/["'`“”‘’<>]/g, '');
    const f = raw.match(/([A-Za-z0-9][\w-]*)\.apps\.googleusercontent\.com/i);
    if (f) return `${f[1]}.apps.googleusercontent.com`;
    const bare = raw.match(/^(\d{5,}-[A-Za-z0-9_]{8,})(\.apps.*)?$/);
    return bare ? `${bare[1]}.apps.googleusercontent.com` : raw;
  };
  window.ssiroCleanCid = cleanCid;
  const okCid = (v) => /^[\w-]+\.apps\.googleusercontent\.com$/.test(cleanCid(v));
  window.ssiroPubCid = () => {
    try {
      const a = (localStorage.getItem(PUB_CID_KEY) || '').trim();
      if (okCid(a)) return a;
      const b = (localStorage.getItem(LEGACY_CID_KEY) || '').trim();
      if (okCid(b)) { localStorage.setItem(PUB_CID_KEY, b); return b; }
    } catch (e) {}
    const c = cookieCid(); // backup copy: survives a cleared localStorage
    if (okCid(c)) { try { localStorage.setItem(PUB_CID_KEY, c); } catch (e) {} return c; }
    return '';
  };
  // Three copies of the public Client ID (localStorage + cookie + its own IndexedDB, which no app wipe touches),
  // so a logout, a dropped session or a partly cleared browser never asks for it again.
  const CID_DB = 'ssiro_cfg_store';
  function cookieCid() {
    try { const m = document.cookie.match(/(?:^|;\s*)ssiro_cid=([^;]+)/); return m ? decodeURIComponent(m[1]).trim() : ''; } catch (e) { return ''; }
  }
  function cidDb(mode, fn) {
    return new Promise((res) => {
      try {
        const rq = indexedDB.open(CID_DB, 1);
        rq.onupgradeneeded = () => rq.result.createObjectStore('kv');
        rq.onsuccess = () => { try { const tx = rq.result.transaction('kv', mode); const r = fn(tx.objectStore('kv')); tx.oncomplete = () => res(r && 'result' in r ? r.result : true); tx.onerror = () => res(''); } catch (e) { res(''); } };
        rq.onerror = () => res('');
      } catch (e) { res(''); }
    });
  }
  window.ssiroRememberCid = (cid) => {
    const v = cleanCid(cid);
    if (!okCid(v)) return;
    try { if (localStorage.getItem(PUB_CID_KEY) !== v) localStorage.setItem(PUB_CID_KEY, v); } catch (e) {}
    try {
      if (cookieCid() !== v) {
        const dir = location.pathname.replace(/[^/]*$/, '') || '/';
        document.cookie = `ssiro_cid=${encodeURIComponent(v)};max-age=315360000;path=${dir};SameSite=Lax${location.protocol === 'https:' ? ';Secure' : ''}`;
      }
    } catch (e) {}
    cidDb('readwrite', (st) => st.put(v, 'cid'));
  };
  // One-time setup link: opening the app as …#cid=<Client ID> saves it on this device, then the link part is wiped from the address bar.
  try {
    const m = String(location.hash || '').match(/[#&]cid=([^&]+)/);
    if (m) {
      const v = cleanCid(decodeURIComponent(m[1]));
      if (okCid(v)) window.ssiroRememberCid(v);
      history.replaceState(null, '', location.pathname + location.search);
    }
  } catch (e) {}
  // On start: if the fast copies were cleared, bring the Client ID back from IndexedDB and hide the Client ID box.
  (function restoreCid() {
    const have = window.ssiroPubCid();
    if (have) { window.ssiroRememberCid(have); return; }
    cidDb('readonly', (st) => st.get('cid')).then((v) => {
      if (!okCid(v) || v === have) return;
      window.ssiroRememberCid(v);
      try { if (typeof state !== 'undefined' && state?.oauth && !state.oauth.clientId) state.oauth.clientId = v; } catch (e) {}
      const once = document.getElementById('gateOnce'); if (once) once.hidden = true;
      const gb = document.getElementById('gateGoogleSignInBtn'); if (gb) gb.hidden = false;
    });
  })();
  const enc = new TextEncoder();

  // Inject CSS rule immediately so the app shell never flashes before login check
  const styleEl = document.createElement('style');
  styleEl.id = 'ssiroAuthGateCss';
  styleEl.textContent = `
    html.ssiro-auth-locked body > header,
    html.ssiro-auth-locked .ssiro-workspace-shell,
    html.ssiro-auth-locked #ssiroDesktopStatusBar,
    html.ssiro-auth-locked body > div.max-w-\\[1440px\\],
    html.ssiro-auth-locked #mobileBottomNav,
    html.ssiro-auth-locked #floatingChatFab,
    html.ssiro-auth-locked #floatingChatDrawer,
    html.ssiro-auth-locked #mobileDrawer,
    html.ssiro-auth-locked #mobileDrawerBackdrop {
      display: none !important;
    }
    html.ssiro-auth-locked body {
      overflow: hidden !important;
    }
    #ssiroAuthGate { position: fixed; inset: 0; z-index: 2147482000; display: flex; align-items: center; justify-content: center; padding: 20px; overflow-y: auto;
      background: radial-gradient(1200px 600px at 50% -10%, rgba(230,57,70,.22), transparent 60%), radial-gradient(900px 500px at 50% 110%, rgba(59,130,246,.12), transparent 60%), #070A12;
      font-family: inherit; color: #F4F4F5; }
    #ssiroAuthGate * { box-sizing: border-box; }
    .sg-card { width: 100%; max-width: 380px; margin: auto; display: flex; flex-direction: column; align-items: center; gap: 18px; padding: 28px 22px 22px; }
    .sg-logo { position: relative; width: clamp(96px, 26vw, 124px); aspect-ratio: 1 / 1; flex: none; border-radius: 28px; overflow: hidden; background: #FFFFFF;
      box-shadow: 0 0 0 1px rgba(255,255,255,.08), 0 18px 50px rgba(230,57,70,.35), 0 0 80px rgba(230,57,70,.18); animation: sgIn .6s ease both; }
    .sg-logo img { width: 100%; height: 100%; object-fit: contain; display: block; }
    .sg-name { margin: 2px 0 0; font-size: 28px; line-height: 1.1; font-weight: 800; letter-spacing: .02em; text-align: center;
      background: linear-gradient(90deg, #FFFFFF, #FCA5A5); -webkit-background-clip: text; background-clip: text; color: transparent; animation: sgIn .6s .08s ease both; }
    .sg-google { width: 100%; display: flex; align-items: center; justify-content: center; gap: 12px; padding: 14px 18px; border-radius: 16px; border: 0; cursor: pointer;
      background: #FFFFFF; color: #18181B; font-size: 15px; font-weight: 700; box-shadow: 0 10px 30px rgba(0,0,0,.35); transition: transform .15s ease, box-shadow .15s ease; animation: sgIn .6s .16s ease both; }
    .sg-google:hover { transform: translateY(-1px); box-shadow: 0 14px 34px rgba(0,0,0,.45); }
    .sg-google:active { transform: scale(.98); }
    .sg-err { min-height: 16px; font-size: 12px; font-weight: 600; color: #FCA5A5; text-align: center; margin-top: -8px; }
    .sg-err:empty { display: none; }
    .sg-more { width: 100%; border-radius: 16px; border: 1px solid rgba(255,255,255,.08); background: rgba(255,255,255,.03); }
    .sg-more > summary { list-style: none; display: flex; align-items: center; justify-content: center; gap: 6px; min-height: 42px; cursor: pointer; font-size: 12.5px; font-weight: 600; color: #A1A1AA; user-select: none; }
    .sg-more > summary::-webkit-details-marker { display: none; }
    .sg-more > summary::after { content: ''; width: 7px; height: 7px; margin-left: 4px; border-right: 2px solid currentColor; border-bottom: 2px solid currentColor; transform: rotate(45deg) translateY(-2px); transition: transform .2s ease; }
    .sg-more[open] > summary::after { transform: rotate(-135deg); }
    .sg-more[open] > summary { color: #F4F4F5; }
    .sg-body { padding: 0 14px 14px; display: flex; flex-direction: column; gap: 14px; }
    .sg-sec { display: flex; flex-direction: column; gap: 8px; }
    .sg-sec-h { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 12px; font-weight: 700; color: #E4E4E7; }
    .sg-in { width: 100%; padding: 10px 12px; border-radius: 12px; border: 1px solid rgba(255,255,255,.12); background: rgba(255,255,255,.05); color: #F4F4F5; font-size: 13px; }
    .sg-in::placeholder { color: #71717A; }
    .sg-in:focus { outline: none; border-color: rgba(252,165,165,.6); }
    .sg-pw { position: relative; }
    .sg-pw .sg-in { padding-right: 38px; }
    .sg-eye { position: absolute; right: 8px; top: 50%; transform: translateY(-50%); background: none; border: 0; color: #A1A1AA; cursor: pointer; font-size: 13px; }
    .sg-btn { width: 100%; padding: 10px 12px; border-radius: 12px; border: 1px solid rgba(255,255,255,.14); background: rgba(255,255,255,.06); color: #F4F4F5; font-size: 12.5px; font-weight: 700; cursor: pointer; }
    .sg-btn:hover { background: rgba(255,255,255,.1); }
    .sg-btn-red { background: #E63946; border-color: #E63946; color: #FFFFFF; }
    .sg-btn-red:hover { background: #DC2626; }
    .sg-link { background: none; border: 0; padding: 0; font-size: 11.5px; font-weight: 600; color: #FCA5A5; cursor: pointer; }
    .sg-link-muted { color: #71717A; font-weight: 500; }
    .sg-hr { height: 1px; background: rgba(255,255,255,.08); }
    .sg-once { width: 100%; display: flex; flex-direction: column; gap: 8px; padding: 14px; border-radius: 16px; border: 1px solid rgba(252,165,165,.25); background: rgba(230,57,70,.07); }
    .sg-once[hidden] { display: none; }
    .sg-once-h { font-size: 12px; font-weight: 700; color: #FECACA; }
    .sg-steps { margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 4px; font-size: 12px; line-height: 1.5; color: #D4D4D8; }
    .sg-steps b { color: #FFFFFF; word-break: break-all; }
    .sg-how > summary { cursor: pointer; font-size: 12px; font-weight: 600; color: #FCA5A5; padding: 4px 0; }
    .sg-how[open] > summary { margin-bottom: 6px; }
    .sg-google[hidden] { display: none; }
    .sg-note { margin: 0; font-size: 12px; line-height: 1.55; color: #A1A1AA; text-align: center; }
    @keyframes sgIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
    @media (prefers-reduced-motion: reduce) { .sg-logo, .sg-name, .sg-google { animation: none; } }
  `;
  (document.head || document.documentElement).appendChild(styleEl);

  const b64 = (u) => btoa(String.fromCharCode(...new Uint8Array(u)));
  const unb64 = (s) => Uint8Array.from(atob(s), c => c.charCodeAt(0));

  async function hashPassword(pw, saltB64) {
    const km = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
    return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: unb64(saltB64), iterations: 150000, hash: 'SHA-256' }, km, 256));
  }

  // v243: the signed-in mark also lives in a cookie and in IndexedDB, so a browser that clears only part of the
  // site's storage (or an update) never signs him out. Only Log out (or a device wipe) removes all three copies.
  const SES_COOKIE = 'ssiro_ses';
  const cookieDir = () => location.pathname.replace(/[^/]*$/, '') || '/';
  function sesCookie() { try { const m = document.cookie.match(/(?:^|;\s*)ssiro_ses=([^;]+)/); return m ? decodeURIComponent(m[1]) : ''; } catch (e) { return ''; } }
  function writeSesCookie(v) {
    try { document.cookie = `${SES_COOKIE}=${v ? encodeURIComponent(v) : ''};max-age=${v ? 315360000 : 0};path=${cookieDir()};SameSite=Lax${location.protocol === 'https:' ? ';Secure' : ''}`; } catch (e) {}
  }
  function getSession() {
    try { const s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); if (s && s.active) return s; } catch (e) {}
    const c = sesCookie(); // localStorage was cleared but the cookie stayed: put the mark back
    if (c && c !== '0') {
      const s = { method: c, id: '', active: true, at: Date.now() };
      try { localStorage.setItem(SESSION_KEY, JSON.stringify(s)); } catch (e) {}
      return s;
    }
    return null;
  }

  function setSession(data) {
    const s = { ...data, active: true, at: Date.now() };
    try { localStorage.setItem(SESSION_KEY, JSON.stringify(s)); } catch (e) {}
    writeSesCookie(String(data.method || 'google').replace(/[^a-z]/g, '') || 'google'); // no email in the cookie
    cidDb('readwrite', (st) => st.put({ method: s.method, active: true, at: s.at }, 'sess'));
  }

  function clearSession() {
    try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
    writeSesCookie('');
    cidDb('readwrite', (st) => st.delete('sess'));
  }
  window.__ssiroClearSession = clearSession;
  // Last copy: IndexedDB (async). If the fast copies are gone but this one stayed, sign back in quietly.
  if (!getSession()) {
    cidDb('readonly', (st) => st.get('sess')).then((v) => {
      if (!v || !v.active || getSession()) return;
      setSession({ method: v.method || 'google', id: '' });
      try { applyGateVisibility(); } catch (e) {}
      try { if (typeof renderAll === 'function') renderAll(); } catch (e) {}
    });
  }
  try { if (navigator.storage?.persist) navigator.storage.persist().catch(() => {}); } catch (e) {} // ask the browser not to clear this app's storage

  function getCreds() {
    try { return JSON.parse(localStorage.getItem(CRED_KEY) || 'null'); } catch (e) { return null; }
  }

  async function saveCreds(userId, password) {
    const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
    const hash = await hashPassword(password, salt);
    localStorage.setItem(CRED_KEY, JSON.stringify({ id: userId.trim().toLowerCase(), displayId: userId.trim(), salt, hash }));
  }

  async function verifyCreds(userId, password) {
    const c = getCreds();
    if (!c || !c.hash || !c.salt) return false;
    if (userId.trim().toLowerCase() !== c.id) return false;
    const h = await hashPassword(password, c.salt);
    return h === c.hash;
  }

  function isAuthenticated() {
    const s = getSession();
    if (s && s.active) return true;
    return false;
  }

  function applyGateVisibility() {
    const authed = isAuthenticated();
    document.documentElement.classList.toggle('ssiro-auth-locked', !authed);
    const gate = document.getElementById('ssiroAuthGate');
    if (authed) {
      if (gate) gate.remove();
    } else {
      renderAuthGate();
    }
  }

  // Apply lock class immediately before DOM paints
  if (!isAuthenticated()) {
    document.documentElement.classList.add('ssiro-auth-locked');
  }

  function getSavedOauthConfig() {
    try {
      const defCid = (typeof DEFAULT_OAUTH_CLIENT_ID === 'string' ? DEFAULT_OAUTH_CLIENT_ID : '').trim();
      if (typeof state !== 'undefined' && state?.oauth) {
        return {
          clientId: (state.oauth.clientId || defCid || window.ssiroPubCid() || '').trim(),
          clientSecret: (state.oauth.clientSecret || '').trim()
        };
      }
      return { clientId: defCid || window.ssiroPubCid(), clientSecret: '' };
    } catch (e) {}
    return { clientId: '', clientSecret: '' };
  }

  function renderAuthGate() {
    if (isAuthenticated()) return;
    if (!document.body) {
      document.addEventListener('DOMContentLoaded', renderAuthGate, { once: true });
      return;
    }

    let gate = document.getElementById('ssiroAuthGate');
    if (!gate) {
      gate = document.createElement('div');
      gate.id = 'ssiroAuthGate';
      document.body.appendChild(gate);
    }

    const oauthCfg = getSavedOauthConfig();
    const creds = getCreds();
    const hasClientId = Boolean(oauthCfg.clientId);

    let lang = 'hi'; try { lang = localStorage.getItem('ssiro_ui_lang') === 'en' ? 'en' : 'hi'; } catch (e) {}
    const T = (hi, en) => (lang === 'en' ? en : hi);
    const q = (v) => String(v || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    gate.innerHTML = `
      <div class="sg-card">
        <div class="sg-logo"><img src="./icons/icon-512.png?v=190" alt="SSIRO YT OS" width="512" height="512" /></div>
        <h1 class="sg-name">SSIRO YT OS</h1>

        <button id="gateGoogleSignInBtn" type="button" class="sg-google" ${hasClientId ? '' : 'hidden'}>
          <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.6 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z"/>
            <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
            <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.3-2.3 4.3-4.2 5.6l6.2 5.2C40.9 35.4 44 30.1 44 24c0-1.3-.1-2.6-.4-3.9z"/>
          </svg>
          <span>Continue with Google</span>
        </button>
        <div id="gateErrBox" class="sg-err"></div>

        <div id="gateOnce" class="sg-once" ${hasClientId ? 'hidden' : ''}>
          <div class="sg-once-h">Set up Google sign-in</div>
          <ul class="sg-steps"><li>PC वाले app में Autopilot → Google → QR दबाएँ और phone के camera से scan करें, टाइप नहीं करना पड़ेगा</li><li>या Client ID / setup link कॉपी करके 📋 दबाएँ</li><li>फिर यह इस डिवाइस पर हमेशा सेव रहेगी</li></ul>
          <div style="display:flex;gap:8px"><input id="gateOauthClientId" type="text" inputmode="url" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" value="" placeholder="…apps.googleusercontent.com" class="sg-in" style="flex:1;min-width:0" />
          <button id="gatePasteCidBtn" type="button" class="sg-in" style="width:46px;flex:none;cursor:pointer;font-size:18px;padding:0" title="Paste" aria-label="Paste">📋</button></div>
          <button id="gateSaveOauthBtn" type="button" class="sg-btn sg-btn-red">Save &amp; Continue with Google</button>
          <details class="sg-how"><summary>How to get a Client ID</summary>
            <ul class="sg-steps">
              <li>console.cloud.google.com पर नया प्रोजेक्ट बनाएँ</li>
              <li>APIs चालू करें: YouTube Data v3, YouTube Analytics, Google Drive</li>
              <li>OAuth consent screen बनाएँ, अपनी Gmail को Test user में जोड़ें</li>
              <li>Credentials → OAuth client ID → Web application</li>
              <li>Authorized JavaScript origins में यह डालें: <b>${q(location.origin)}</b></li>
              <li>बनी Client ID कॉपी करके ऊपर डालें</li>
            </ul>
          </details>
        </div>

      </div>
    `;

    const errBox = gate.querySelector('#gateErrBox');
    const pwIn = gate.querySelector('#gateUserPwIn');
    const idIn = gate.querySelector('#gateUserIdIn');
    const submitBtn = gate.querySelector('#gateCredSubmitBtn');
    const cidIn = gate.querySelector('#gateOauthClientId');
    const isCid = (v) => /^[\w-]+\.apps\.googleusercontent\.com$/.test(String(v || ''));
    // a pasted setup link (…#cid=…) or any text holding the Client ID works too
    const pickCid = (t) => cleanCid(t);
    cidIn?.addEventListener('input', () => { const v = pickCid(cidIn.value); if (isCid(v) && v !== cidIn.value) cidIn.value = v; });

    gate.querySelector('#gatePwEyeBtn')?.addEventListener('click', () => {
      pwIn.type = pwIn.type === 'password' ? 'text' : 'password';
    });

    // The Client ID is read fresh at tap time: the app's saved state may finish loading after this screen was drawn.
    const currentCid = () => {
      const typed = pickCid(cidIn?.value || '');
      if (isCid(typed)) return typed;
      return (getSavedOauthConfig().clientId || '').trim();
    };
    const rememberCid = (cid) => {
      if (!isCid(cid)) return;
      try { window.ssiroRememberCid?.(cid); } catch (e) {}
      if (typeof state !== 'undefined' && state?.oauth) { state.oauth.clientId = cid; try { saveState(); } catch (e) {} }
    };
    const startGoogle = () => {
      errBox.textContent = '';
      const cid = currentCid();
      if (!cid) {
        const once = gate.querySelector('#gateOnce');
        if (once) once.hidden = false;
        const tv = pickCid(cidIn?.value || '');
        if (/^GOCSPX/i.test(tv)) { errBox.textContent = T('यह Client Secret है। Client ID डालें, जो …apps.googleusercontent.com पर खत्म होती है।', 'That is the Client Secret. Paste the Client ID, which ends in …apps.googleusercontent.com.'); return; }
        if (/^AIza/.test(tv)) { errBox.textContent = T('यह API key है। Client ID डालें, जो …apps.googleusercontent.com पर खत्म होती है।', 'That is an API key. Paste the Client ID, which ends in …apps.googleusercontent.com.'); return; }
        errBox.textContent = (cidIn?.value || '').trim() ? T('यह Client ID सही नहीं लगती। वह …apps.googleusercontent.com पर खत्म होती है।', 'That doesn’t look like a Client ID. It ends in …apps.googleusercontent.com.') : T('पहले Google Client ID डालें, बस एक बार।', 'Add the Google Client ID first, just once.');
        setTimeout(() => cidIn?.focus(), 50);
        return;
      }
      rememberCid(cid);
      if (typeof triggerGoogleOAuthConnect === 'function') {
        const ok = triggerGoogleOAuthConnect({ fastReconnect: false, autoSync: true, clientIdOverride: cid });
        if (!ok) errBox.textContent = T('Google लोड हो रहा है, 1 सेकंड बाद फिर दबाएँ।', 'Google is still loading, tap again in a second.');
      } else {
        errBox.textContent = T('ऐप शुरू हो रहा है, 1 सेकंड बाद फिर दबाएँ।', 'App is starting, tap again in a second.');
      }
    };

    gate.querySelector('#gateGoogleSignInBtn')?.addEventListener('click', startGoogle);
    gate.querySelector('#gateSaveOauthBtn')?.addEventListener('click', startGoogle);
    gate.querySelector('#gatePasteCidBtn')?.addEventListener('click', async () => {
      let t = '';
      try { t = await navigator.clipboard.readText(); } catch (e) {}
      const v = pickCid(t);
      if (isCid(v)) { cidIn.value = v; startGoogle(); }
      else { errBox.textContent = T('Clipboard में Client ID नहीं मिली। PC से QR scan करें।', 'No Client ID in the clipboard. Scan the QR from the PC.'); }
    });
    cidIn?.addEventListener('keydown', (e) => { if (e.key === 'Enter') startGoogle(); });

    const handleCredSubmit = async () => {
      errBox.textContent = '';
      const uid = (idIn?.value || '').trim();
      const pw = (pwIn?.value || '').trim();
      if (uid.length < 3 || pw.length < 4) { errBox.textContent = T('ID और पासवर्ड डालें।', 'Enter your ID and password.'); return; }
      const valid = await verifyCreds(uid, pw);
      if (!valid) {
        pwIn.value = '';
        errBox.textContent = T('यूज़र ID या पासवर्ड गलत है।', 'Incorrect user ID or password.');
        return;
      }
      window.SSIRO_AUTH.onAuthenticated('credentials', uid);
      if (typeof showToast === 'function') showToast(T('✅ खुल गया', '✅ Signed in'));
    };

    submitBtn?.addEventListener('click', handleCredSubmit);
    pwIn?.addEventListener('keydown', (e) => { if (e.key === 'Enter') handleCredSubmit(); });
    idIn?.addEventListener('keydown', (e) => { if (e.key === 'Enter') pwIn?.focus(); });

    gate.querySelector('#gateResetDeviceBtn')?.addEventListener('click', () => {
      if (confirm(T('इस डिवाइस का ऐप डेटा मिट जाएगा (Google Drive बैकअप सुरक्षित रहेगा)। आगे बढ़ें?', 'This clears app data on THIS device (your Google Drive backup stays safe). Continue?'))) {
        const keepCid = (window.ssiroPubCid ? window.ssiroPubCid() : '');
        try { window.__ssiroSaveCancel?.(true); } catch (e) {}
        clearSession();
        localStorage.removeItem(CRED_KEY);
        Object.keys(localStorage).filter(k => k.startsWith('ssiro')).forEach(k => localStorage.removeItem(k));
        if (keepCid) { try { window.ssiroRememberCid?.(keepCid); } catch (e) {} } // the public Client ID is a setting, not data
        try { indexedDB.deleteDatabase('ssiro_yt_os_db'); indexedDB.deleteDatabase('ssiro_vault_keys'); } catch (e) {}
        location.reload();
      }
    });
  }

  // Google allowlist check. Returns false (and signs the new account out) when the locked gate refuses it.
  // Callers run it right after the profile fetch and BEFORE any data sync.
  function googleAllowed() {
    if (typeof state === 'undefined') return true;
    const em = String(state?.oauth?.userEmail || '').toLowerCase();
    let allow = []; try { allow = JSON.parse(localStorage.getItem('ssiro_auth_allow') || '[]'); } catch (e) {}
    const locked = document.documentElement.classList.contains('ssiro-auth-locked');
    const en = localStorage.getItem('ssiro_ui_lang') === 'en';
    if (!em) { // profile could not be read: never let an unknown account through the locked gate
      if (allow.length && locked) {
        const eb = document.getElementById('gateErrBox'); if (eb) eb.textContent = en ? 'Could not read the Google account. Try again.' : 'Google ID पढ़ी नहीं जा सकी। फिर से कोशिश करें।';
        return false;
      }
      return true;
    }
    if (allow.includes(em)) return true;
    if (allow.length && locked) {
      try { if (state.oauth.accessToken && window.google?.accounts?.oauth2?.revoke) google.accounts.oauth2.revoke(state.oauth.accessToken, () => {}); } catch (e) {}
      Object.assign(state.oauth, { accessToken: '', refreshToken: '', tokenExpiresAt: 0, connected: false });
      try { saveState(); } catch (e) {}
      const eb = document.getElementById('gateErrBox'); if (eb) eb.textContent = en ? 'This Google account is new on this device. Open with your usual account, then add it inside under Channels.' : 'यह Google ID इस डिवाइस पर नई है। पहले अपनी पुरानी ID से खोलें, फिर अंदर “चैनल” में इसे जोड़ें।';
      return false;
    }
    allow.push(em);
    const max = (typeof MAX_CONNECTED_CHANNELS === 'number' ? MAX_CONNECTED_CHANNELS : 5);
    if (allow.length > max) allow = [allow[0], ...allow.slice(-(max - 1))]; // the first (main) ID is never evicted
    localStorage.setItem('ssiro_auth_allow', JSON.stringify(allow));
    return true;
  }

  window.SSIRO_AUTH = {
    isAuthenticated,
    refreshGate: applyGateVisibility,
    googleAllowed,
    onAuthenticated(method = 'google', id = '') {
      // Google unlock: from the locked gate only known Gmail IDs may enter; new IDs are learned only while unlocked.
      if (method === 'google' && typeof state !== 'undefined' && !googleAllowed()) return;
      setSession({ method, id: id || (typeof state !== 'undefined' ? (state?.oauth?.userEmail || state?.oauth?.channelTitle || 'user') : 'user') });
      applyGateVisibility();
      try { if (typeof renderAll === 'function') renderAll(); } catch (e) {}
      if (method === 'credentials' && typeof attemptSilentOAuthRefresh === 'function') {
        setTimeout(() => attemptSilentOAuthRefresh(), 600);
      }
    },
    logout() {
      clearSession();
      applyGateVisibility();
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', applyGateVisibility);
  } else {
    applyGateVisibility();
  }
})();
