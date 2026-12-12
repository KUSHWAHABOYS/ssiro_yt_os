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
      gate.className = 'fixed inset-0 flex items-center justify-center p-4 overflow-y-auto';
      gate.style.cssText = 'position:fixed;inset:0;z-index:2147482000;background:#F7F6F2;display:flex;align-items:center;justify-content:center;padding:16px;overflow-y:auto;';
      document.body.appendChild(gate);
    }

    const oauthCfg = getSavedOauthConfig();
    const creds = getCreds();
    const hasClientId = Boolean(oauthCfg.clientId);

    gate.innerHTML = `
      <div class="w-full max-w-md bg-white rounded-3xl shadow-2xl p-6 sm:p-7 space-y-5 my-auto" style="border:1px solid #E7E5DF;">
        <!-- Brand Header -->
        <div class="text-center space-y-2">
          <div class="w-16 h-16 rounded-2xl mx-auto flex items-center justify-center shadow-md overflow-hidden" style="background:#0B0F19;">
            <img src="./icon-192.png" alt="SSIRO YT" class="w-full h-full object-cover" />
          </div>
          <div>
            <h1 class="text-xl font-extrabold tracking-tight" style="color:#18181B;">SSIRO YT OS</h1>
            <p class="text-xs mt-0.5" style="color:#71717A;">Sign in to unlock YouTube Studio, Analytics, Drive &amp; Search Console</p>
          </div>
          <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold" style="background:#F7F6F2;border:1px solid #E7E5DF;color:#52525B;">
            <span>PC Software</span> • <span>Mobile App</span> • <span>Web</span>
          </div>
        </div>

        <!-- 1-Click Google Sign-In -->
        <div class="space-y-2.5">
          <button id="gateGoogleSignInBtn" type="button" class="w-full py-3 px-4 rounded-2xl font-bold text-sm flex items-center justify-center gap-2.5 shadow-sm transition cursor-pointer" style="background:#18181B;color:#FFFFFF;">
            <svg width="18" height="18" viewBox="0 0 48 48">
              <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.6 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z"/>
              <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
              <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
              <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.3-2.3 4.3-4.2 5.6l6.2 5.2C40.9 35.4 44 30.1 44 24c0-1.3-.1-2.6-.4-3.9z"/>
            </svg>
            <span>Continue with Google</span>
          </button>
          <p class="text-[11px] text-center leading-relaxed" style="color:#71717A;">
            Auto-syncs YouTube, Analytics, Google Drive &amp; Search Console immediately on login.
          </p>

          <details ${hasClientId ? '' : 'open'} class="rounded-2xl px-3 py-2 text-xs" style="background:#F7F6F2;border:1px solid #E7E5DF;">
            <summary class="cursor-pointer font-semibold text-[11px] select-none" style="color:#18181B;">
              ${hasClientId ? '⚙️ Google OAuth Client ID (Configured)' : '⚙️ Setup Google OAuth Client ID (First Time)'}
            </summary>
            <div class="mt-2.5 space-y-2">
              <input id="gateOauthClientId" type="text" value="${(oauthCfg.clientId || '').replace(/"/g, '&quot;')}" placeholder="Paste Google OAuth Client ID..." class="w-full px-3 py-2 rounded-xl bg-white text-xs focus:outline-none" style="border:1px solid #E7E5DF;color:#18181B;" />
              <input id="gateOauthClientSecret" type="password" value="${(oauthCfg.clientSecret || '').replace(/"/g, '&quot;')}" placeholder="Client Secret (optional — for permanent login)" class="w-full px-3 py-2 rounded-xl bg-white text-xs focus:outline-none" style="border:1px solid #E7E5DF;color:#18181B;" />
              <button id="gateSaveOauthBtn" type="button" class="w-full py-1.5 rounded-xl bg-white text-[11px] font-bold transition cursor-pointer" style="border:1px solid #E7E5DF;color:#18181B;">
                Save OAuth Config
              </button>
            </div>
          </details>
        </div>

        <div class="flex items-center gap-3">
          <div class="h-px flex-1" style="background:#E7E5DF;"></div>
          <span class="text-[10px] font-bold uppercase tracking-wider" style="color:#71717A;">OR ID &amp; Password</span>
          <div class="h-px flex-1" style="background:#E7E5DF;"></div>
        </div>

        <!-- ID & Password Login / Setup -->
        <div class="space-y-2.5">
          <div class="flex items-center justify-between">
            <span id="gateCredTitle" class="text-xs font-bold" style="color:#18181B;">
              ${creds ? 'Sign in with ID & Password' : 'Create Software ID & Password'}
            </span>
            ${creds ? `<button id="gateToggleSetupBtn" type="button" class="text-[11px] font-semibold hover:underline" style="color:#D92D20;">Change / New ID</button>` : ''}
          </div>
          <input id="gateUserIdIn" type="text" autocomplete="username" value="${creds ? (creds.displayId || creds.id || '').replace(/"/g, '&quot;') : ''}" placeholder="User ID or Email (e.g. admin@ssiro.in)" class="w-full px-3 py-2.5 rounded-xl bg-white text-xs focus:outline-none" style="border:1px solid #E7E5DF;color:#18181B;" />
          <div class="relative">
            <input id="gateUserPwIn" type="password" autocomplete="current-password" placeholder="Password (min 4 chars)" class="w-full px-3 py-2.5 pr-9 rounded-xl bg-white text-xs focus:outline-none" style="border:1px solid #E7E5DF;color:#18181B;" />
            <button id="gatePwEyeBtn" type="button" class="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs opacity-60 hover:opacity-100" title="Show/Hide Password">👁</button>
          </div>
          <div id="gateErrBox" class="text-[11px] font-semibold min-h-[16px]" style="color:#D92D20;"></div>
          <button id="gateCredSubmitBtn" type="button" class="w-full py-2.5 rounded-2xl font-bold text-xs shadow-sm transition cursor-pointer" style="background:#D92D20;color:#FFFFFF;">
            ${creds ? 'Unlock Software' : 'Save ID & Unlock Software'}
          </button>
        </div>

        <div class="pt-1 text-center">
          <button id="gateResetDeviceBtn" type="button" class="text-[11px] transition" style="color:#71717A;">
            Forgot Password? Reset Local Device
          </button>
        </div>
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
        credTitle.textContent = setupMode ? 'Set New Software ID & Password' : 'Sign in with ID & Password';
        submitBtn.textContent = setupMode ? 'Save ID & Unlock Software' : 'Unlock Software';
        toggleSetupBtn.textContent = setupMode ? 'Back to Sign In' : 'Change / New ID';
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
      if (!cid) { errBox.textContent = 'Please paste a Google OAuth Client ID.'; return; }
      errBox.textContent = '';
      if (typeof showToast === 'function') showToast('✅ OAuth Client ID saved');
    });

    gate.querySelector('#gateGoogleSignInBtn')?.addEventListener('click', () => {
      errBox.textContent = '';
      const { cid } = saveOauthInputs();
      if (!cid) {
        errBox.textContent = 'Paste your Google OAuth Client ID above first.';
        const det = gate.querySelector('details');
        if (det) det.open = true;
        return;
      }
      if (typeof triggerGoogleOAuthConnect === 'function') {
        const ok = triggerGoogleOAuthConnect({ fastReconnect: false, autoSync: true, clientIdOverride: cid });
        if (!ok) errBox.textContent = 'Google Sign-In is still loading — please click again in 1 second.';
      } else {
        errBox.textContent = 'App still initializing — please wait a second and retry.';
      }
    });

    const handleCredSubmit = async () => {
      errBox.textContent = '';
      const uid = (idIn.value || '').trim();
      const pw = (pwIn.value || '').trim();
      if (uid.length < 3) { errBox.textContent = 'Enter a valid User ID or Email (min 3 chars).'; return; }
      if (pw.length < 4) { errBox.textContent = 'Password must be at least 4 characters.'; return; }

      if (setupMode && getCreds()) { // changing the ID needs the current password, else anyone could reset it
        const cur = prompt('Current password');
        const old = getCreds();
        if (!cur || !(await verifyCreds(old.id || old.displayId || '', cur))) { errBox.textContent = 'Current password is wrong.'; return; }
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
          errBox.textContent = 'Incorrect User ID or Password.';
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
      if (confirm('This will clear local app data & password on THIS device (your Google Drive backup stays safe). Continue?')) {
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
