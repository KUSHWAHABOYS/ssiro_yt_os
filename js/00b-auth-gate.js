// ============================================================================
// SSIRO YT OS — FULL-SCREEN AUTHENTICATION GATE (GOOGLE + ID/PASSWORD)
// Hides the entire software UI until signed in; re-locks immediately on logout.
// ============================================================================
(function () {
  const SESSION_KEY = 'ssiro_auth_session';
  const CRED_KEY = 'ssiro_auth_creds';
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
    .sg-logo { position: relative; width: 132px; height: 132px; border-radius: 34px; overflow: hidden; background: #0B0F19;
      box-shadow: 0 0 0 1px rgba(255,255,255,.08), 0 18px 50px rgba(230,57,70,.35), 0 0 80px rgba(230,57,70,.18); animation: sgIn .6s ease both; }
    .sg-logo img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .sg-logo::after { content: ''; position: absolute; inset: 0; border-radius: inherit; background: linear-gradient(135deg, rgba(255,255,255,.18), transparent 45%); pointer-events: none; }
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

  function getSession() {
    try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch (e) { return null; }
  }

  function setSession(data) {
    try { localStorage.setItem(SESSION_KEY, JSON.stringify({ ...data, active: true, at: Date.now() })); } catch (e) {}
  }

  function clearSession() {
    try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
  }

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
          clientId: (state.oauth.clientId || defCid || '').trim(),
          clientSecret: (state.oauth.clientSecret || '').trim()
        };
      }
      return { clientId: defCid, clientSecret: '' };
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
        <div class="sg-logo"><img src="./icon-512.png" alt="SSIRO YT OS" /></div>
        <h1 class="sg-name">SSIRO YT OS</h1>

        <button id="gateGoogleSignInBtn" type="button" class="sg-google">
          <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.6 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z"/>
            <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
            <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.3-2.3 4.3-4.2 5.6l6.2 5.2C40.9 35.4 44 30.1 44 24c0-1.3-.1-2.6-.4-3.9z"/>
          </svg>
          <span>Continue with Google</span>
        </button>
        <div id="gateErrBox" class="sg-err"></div>

        <details id="gateMore" class="sg-more">
          <summary>${T('और विकल्प', 'More options')}</summary>
          <div class="sg-body">
            <div class="sg-sec">
              <div class="sg-sec-h"><span>${T('ID और पासवर्ड', 'ID & password')}</span>
                ${creds ? `<button id="gateToggleSetupBtn" type="button" class="sg-link">${T('नई ID', 'New ID')}</button>` : ''}</div>
              <span id="gateCredTitle" hidden></span>
              <input id="gateUserIdIn" type="text" autocomplete="username" value="${creds ? q(creds.displayId || creds.id) : ''}" placeholder="${T('यूज़र ID या ईमेल', 'User ID or email')}" class="sg-in" />
              <div class="sg-pw">
                <input id="gateUserPwIn" type="password" autocomplete="current-password" placeholder="${T('पासवर्ड', 'Password')}" class="sg-in" />
                <button id="gatePwEyeBtn" type="button" class="sg-eye" title="${T('दिखाएँ / छुपाएँ', 'Show / hide')}">👁</button>
              </div>
              <button id="gateCredSubmitBtn" type="button" class="sg-btn sg-btn-red">${creds ? T('खोलें', 'Unlock') : T('ID सेव करके खोलें', 'Save ID & unlock')}</button>
            </div>
            <div class="sg-hr"></div>
            <div class="sg-sec" id="gateOauthSec">
              <div class="sg-sec-h"><span>Google Client ID ${hasClientId ? '✓' : ''}</span></div>
              <input id="gateOauthClientId" type="text" value="${q(oauthCfg.clientId)}" placeholder="Google OAuth Client ID" class="sg-in" />
              <input id="gateOauthClientSecret" type="password" value="${q(oauthCfg.clientSecret)}" placeholder="${T('Client Secret (वैकल्पिक)', 'Client Secret (optional)')}" class="sg-in" />
              <button id="gateSaveOauthBtn" type="button" class="sg-btn">${T('सेव करें', 'Save')}</button>
            </div>
            <div class="sg-hr"></div>
            <button id="gateResetDeviceBtn" type="button" class="sg-link sg-link-muted">${T('पासवर्ड भूल गए? इस डिवाइस को रीसेट करें', 'Forgot password? Reset this device')}</button>
          </div>
        </details>
      </div>
    `;

    let setupMode = !creds;
    const errBox = gate.querySelector('#gateErrBox');
    const pwIn = gate.querySelector('#gateUserPwIn');
    const idIn = gate.querySelector('#gateUserIdIn');
    const submitBtn = gate.querySelector('#gateCredSubmitBtn');
    const credTitle = gate.querySelector('#gateCredTitle');
    const toggleSetupBtn = gate.querySelector('#gateToggleSetupBtn');

    gate.querySelector('#gatePwEyeBtn')?.addEventListener('click', () => {
      pwIn.type = pwIn.type === 'password' ? 'text' : 'password';
    });

    if (toggleSetupBtn) {
      toggleSetupBtn.addEventListener('click', () => {
        setupMode = !setupMode;
        submitBtn.textContent = setupMode ? T('ID सेव करके खोलें', 'Save ID & unlock') : T('खोलें', 'Unlock');
        toggleSetupBtn.textContent = setupMode ? T('वापस', 'Back') : T('नई ID', 'New ID');
        errBox.textContent = '';
      });
    }

    const saveOauthInputs = () => {
      const cid = (gate.querySelector('#gateOauthClientId')?.value || '').trim();
      const csec = (gate.querySelector('#gateOauthClientSecret')?.value || '').trim();
      if (typeof state !== 'undefined' && state?.oauth) {
        if (cid) state.oauth.clientId = cid;
        state.oauth.clientSecret = csec;
        try { saveState(); } catch (e) {}
      }
      return { cid, csec };
    };

    gate.querySelector('#gateSaveOauthBtn')?.addEventListener('click', () => {
      const { cid } = saveOauthInputs();
      if (!cid) { errBox.textContent = T('Google Client ID पेस्ट करें।', 'Paste a Google Client ID.'); return; }
      errBox.textContent = '';
      if (typeof showToast === 'function') showToast(T('✅ Client ID सेव हो गई', '✅ Client ID saved'));
    });

    gate.querySelector('#gateGoogleSignInBtn')?.addEventListener('click', () => {
      errBox.textContent = '';
      const { cid } = saveOauthInputs();
      if (!cid) {
        errBox.textContent = T('पहले Google Client ID डालें (और विकल्प में)।', 'Add the Google Client ID first (in More options).');
        const det = gate.querySelector('#gateMore');
        if (det) det.open = true;
        setTimeout(() => { const f = gate.querySelector('#gateOauthClientId'); if (f) { f.scrollIntoView({ block: 'center', behavior: 'smooth' }); f.focus(); } }, 50);
        return;
      }
      if (typeof triggerGoogleOAuthConnect === 'function') {
        const ok = triggerGoogleOAuthConnect({ fastReconnect: false, autoSync: true, clientIdOverride: cid });
        if (!ok) errBox.textContent = T('Google लोड हो रहा है — 1 सेकंड बाद फिर दबाएँ।', 'Google is still loading — tap again in a second.');
      } else {
        errBox.textContent = T('ऐप शुरू हो रहा है — 1 सेकंड बाद फिर दबाएँ।', 'App is starting — tap again in a second.');
      }
    });

    const handleCredSubmit = async () => {
      errBox.textContent = '';
      const uid = (idIn.value || '').trim();
      const pw = (pwIn.value || '').trim();
      if (uid.length < 3) { errBox.textContent = T('सही यूज़र ID डालें (कम से कम 3 अक्षर)।', 'Enter a valid user ID (min 3 chars).'); return; }
      if (pw.length < 4) { errBox.textContent = T('पासवर्ड कम से कम 4 अक्षर का हो।', 'Password must be at least 4 characters.'); return; }

      if (setupMode && getCreds()) { // changing the ID needs the current password, else anyone could reset it
        const cur = prompt(T('मौजूदा पासवर्ड', 'Current password'));
        const old = getCreds();
        if (!cur || !(await verifyCreds(old.id || old.displayId || '', cur))) { errBox.textContent = T('मौजूदा पासवर्ड गलत है।', 'Current password is wrong.'); return; }
      }
      if (setupMode || !getCreds()) {
        await saveCreds(uid, pw);
        if (typeof state !== 'undefined' && state?.oauth) {
          state.oauth.userEmail = state.oauth.userEmail || uid;
          state.oauth.authMethod = 'credentials';
          try { saveState(); } catch (e) {}
        }
        window.SSIRO_AUTH.onAuthenticated('credentials', uid);
        if (typeof showToast === 'function') showToast('✅ ID & Password saved — Welcome!');
      } else {
        const valid = await verifyCreds(uid, pw);
        if (!valid) {
          pwIn.value = '';
          errBox.textContent = T('यूज़र ID या पासवर्ड गलत है।', 'Incorrect user ID or password.');
          return;
        }
        window.SSIRO_AUTH.onAuthenticated('credentials', uid);
        if (typeof showToast === 'function') showToast('✅ Signed in');
      }
    };

    submitBtn?.addEventListener('click', handleCredSubmit);
    pwIn?.addEventListener('keydown', (e) => { if (e.key === 'Enter') handleCredSubmit(); });
    idIn?.addEventListener('keydown', (e) => { if (e.key === 'Enter') pwIn?.focus(); });

    gate.querySelector('#gateResetDeviceBtn')?.addEventListener('click', () => {
      if (confirm(T('इस डिवाइस का ऐप डेटा और पासवर्ड मिट जाएगा (Google Drive बैकअप सुरक्षित रहेगा)। आगे बढ़ें?', 'This clears app data & password on THIS device (your Google Drive backup stays safe). Continue?'))) {
        clearSession();
        localStorage.removeItem(CRED_KEY);
        Object.keys(localStorage).filter(k => k.startsWith('ssiro')).forEach(k => localStorage.removeItem(k));
        try { indexedDB.deleteDatabase('ssiro_yt_os_db'); indexedDB.deleteDatabase('ssiro_vault_keys'); } catch (e) {}
        location.reload();
      }
    });
  }

  window.SSIRO_AUTH = {
    isAuthenticated,
    refreshGate: applyGateVisibility,
    onAuthenticated(method = 'google', id = '') {
      // Google unlock: from the locked gate only known Gmail IDs may enter; new IDs are learned only while unlocked.
      if (method === 'google' && typeof state !== 'undefined') {
        const em = String(state?.oauth?.userEmail || '').toLowerCase();
        let allow = []; try { allow = JSON.parse(localStorage.getItem('ssiro_auth_allow') || '[]'); } catch (e) {}
        if (em && !allow.includes(em)) {
          if (allow.length && document.documentElement.classList.contains('ssiro-auth-locked')) {
            try { if (state.oauth.accessToken && window.google?.accounts?.oauth2?.revoke) google.accounts.oauth2.revoke(state.oauth.accessToken, () => {}); } catch (e) {}
            Object.assign(state.oauth, { accessToken: '', refreshToken: '', tokenExpiresAt: 0, connected: false });
            try { saveState(); } catch (e) {}
            const eb = document.getElementById('gateErrBox'); if (eb) eb.textContent = 'This Google account is not allowed.';
            return;
          }
          allow.push(em); localStorage.setItem('ssiro_auth_allow', JSON.stringify(allow.slice(-4)));
        }
      }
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
