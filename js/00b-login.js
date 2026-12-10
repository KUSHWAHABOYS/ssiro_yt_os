// ===== Google sign-in gate + Sign out (wipes this device after saving to Drive) =====
// Off by default. When ON: app shows only "Sign in with Google" until you sign in; idle → signs out (data stays, locked);
// "Sign out" → saves to Drive, erases this device, and next sign-in brings everything back from Drive.
(function () {
  const K = 'ssiro_glogin', KC = 'ssiro_glogin_cid', BOOT = 'ssiro_boot.json';
  const SCOPE = 'https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/drive.appdata';
  const F = (...a) => (typeof __origFetch === 'function' ? __origFetch : fetch)(...a);
  const get = () => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch (e) { return {}; } };
  const put = (o) => { try { localStorage.setItem(K, JSON.stringify({ ...get(), ...o })); } catch (e) {} };
  const sha = async (s) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('ssiro|' + s)))).map(b => b.toString(16).padStart(2, '0')).join('');
  const toast = (m, t) => { try { showToast(m, t); } catch (e) {} };
  const cidNow = () => { let c = ''; try { c = String(state.oauth.clientId || '').trim(); } catch (e) {} return c || localStorage.getItem(KC) || window.SSIRO_CLIENT_ID || ''; };
  let TOK = { at: '', exp: 0, sub: '' }, last = Date.now();

  const G = window.SSIRO_LOGIN = {
    on: () => !!get().on,
    idle: () => (get().idle === undefined ? 120 : get().idle),
    authed: () => !!get().sess,
    waitGIS: () => new Promise((res, rej) => { let n = 0; const t = setInterval(() => { if (window.google?.accounts?.oauth2) { clearInterval(t); res(); } else if (++n > 60) { clearInterval(t); rej(new Error('Google not loaded')); } }, 250); }),
    async signIn() {
      const cid = cidNow(); if (!cid) throw new Error('no-cid');
      await G.waitGIS();
      const r = await new Promise((res, rej) => google.accounts.oauth2.initTokenClient({
        client_id: cid, scope: SCOPE, prompt: 'select_account',
        callback: (x) => (x && x.access_token ? res(x) : rej(new Error((x && x.error) || 'cancelled'))),
        error_callback: (e) => rej(new Error((e && e.type) || 'cancelled'))
      }).requestAccessToken());
      const u = await (await F('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: 'Bearer ' + r.access_token } })).json().catch(() => ({}));
      if (!u.email) throw new Error('no-email');
      const h = await sha(String(u.email).toLowerCase()), g = get();
      if (g.owner && g.owner !== h) throw new Error('other-account');
      TOK = { at: r.access_token, exp: Date.now() + (Number(r.expires_in) || 3000) * 1000, sub: String(u.sub || u.email) };
      localStorage.setItem(KC, cid);
      last = Date.now(); put({ on: 1, owner: h, sess: 1, seen: last });
      return TOK;
    },
    // ---- Drive "boot" file: lets a wiped device restore Client Secret + sync login after Google sign-in ----
    async bootFind(tok) { const j = await (await F(`https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${encodeURIComponent(`name='${BOOT}'`)}&fields=files(id)&pageSize=1`, { headers: { Authorization: 'Bearer ' + tok } })).json(); return j.files?.[0]?.id || ''; },
    bootKey: () => `ssiro-boot|${cidNow()}|${TOK.sub}`,
    async bootWrite() {
      const o = state.oauth || {}, a = (() => { try { return JSON.parse(localStorage.getItem('ssiro_sync_auth')) || {}; } catch (e) { return {}; } })();
      const rt = a.rt ? vdec(a.rt, 'sync_rt') : '';
      if (!TOK.at || !o.clientSecret || !rt) return false;
      const enc = await aesEncryptPayload(JSON.stringify({ sec: o.clientSecret, rt }), G.bootKey());
      const id = await G.bootFind(TOK.at), b = 'ssiroB' + Date.now();
      const body = `--${b}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(id ? {} : { name: BOOT, parents: ['appDataFolder'] })}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify({ enc })}\r\n--${b}--`;
      const r = await F(`https://www.googleapis.com/upload/drive/v3/files${id ? '/' + id : ''}?uploadType=multipart`, { method: id ? 'PATCH' : 'POST', headers: { Authorization: 'Bearer ' + TOK.at, 'Content-Type': `multipart/related; boundary=${b}` }, body });
      return r.ok;
    },
    async bootRestore() { // only when this device has no Client Secret / sync login (fresh or wiped)
      const a = (() => { try { return JSON.parse(localStorage.getItem('ssiro_sync_auth')) || {}; } catch (e) { return {}; } })();
      if ((state.oauth.clientSecret || '') && a.rt) return false;
      const id = await G.bootFind(TOK.at); if (!id) return false;
      const j = await (await F(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`, { headers: { Authorization: 'Bearer ' + TOK.at } })).json();
      const d = JSON.parse(await aesDecryptPayload(j.enc, G.bootKey()));
      state.oauth.clientId = cidNow(); state.oauth.clientSecret = d.sec;
      localStorage.setItem('ssiro_sync_auth', JSON.stringify({ rt: venc(d.rt, 'sync_rt') }));
      try { SYNC_TOK.at = ''; } catch (e) {}
      saveState();
      await cloudSyncPull({ silent: false });
      try { renderAll(); } catch (e) {}
      return true;
    },
    async afterSignIn() {
      try { if (!(await G.bootRestore())) await G.bootWrite(); } catch (e) { toast('Restore failed — ' + (e.message || e), 'error'); }
    },
    async signOut() {
      const canWipe = typeof hasSyncAccount === 'function' && hasSyncAccount();
      if (!canWipe) { put({ sess: 0 }); toast('Signed out (no Drive sync → data kept)'); G.gate(); return; }
      try { saveState(); } catch (e) {}
      for (let i = 0; i < 20 && SYNC.busy; i++) await new Promise(r => setTimeout(r, 300));
      try { await cloudSyncPush(); } catch (e) {}
      try { await cloudMediaPush(); } catch (e) {}
      const m = syncMeta();
      if (SYNC.err || MEDIA_SYNC.err || (m.at && (m.pushedAt || 0) < m.at)) { toast('Drive save failed — not signed out', 'error'); return; }
      try { await G.bootWrite(); } catch (e) {}
      const keep = { [KC]: localStorage.getItem(KC) || cidNow() };
      Object.keys(localStorage).forEach(k => localStorage.removeItem(k));
      Object.entries(keep).forEach(([k, v]) => v && localStorage.setItem(k, v));
      localStorage.setItem(K, JSON.stringify({ on: 1, idle: G.idle(), sess: 0 }));
      try { sessionStorage.clear(); } catch (e) {}
      try { indexedDB.deleteDatabase('ssiro_yt_os_db'); indexedDB.deleteDatabase('ssiro_vault_keys'); } catch (e) {}
      try { caches.keys().then(ks => ks.filter(k => /media|thumb/i.test(k)).forEach(k => caches.delete(k))); } catch (e) {}
      setTimeout(() => location.reload(), 600);
    },
    gate() {
      if (!G.on() || G.authed() || document.getElementById('ssiroGate')) return;
      const el = document.createElement('div'); el.id = 'ssiroGate';
      el.style.cssText = 'position:fixed;inset:0;z-index:2147483300;background:#fff;display:flex;align-items:center;justify-content:center;font-family:Poppins,sans-serif;padding:24px';
      const need = !cidNow();
      el.innerHTML = `<div style="width:100%;max-width:320px;text-align:center">
        <div style="font-size:40px">🔐</div><div style="font-weight:700;font-size:18px;margin:6px 0 18px">SSIRO YT OS</div>
        ${need ? '<input id="glCid" type="password" autocomplete="off" placeholder="Client ID (one time)" style="width:100%;padding:12px;border:1px solid #E7E5DF;border-radius:14px;text-align:center;font-size:13px;margin-bottom:10px" />' : ''}
        <button id="glGo" style="width:100%;padding:12px;border:0;border-radius:999px;background:#d92d20;color:#fff;font-weight:700;font-size:14px">Sign in with Google</button>
        <div id="glErr" style="color:#d92d20;font-size:12px;min-height:18px;margin-top:10px"></div></div>`;
      document.body.appendChild(el);
      const err = el.querySelector('#glErr'), go = el.querySelector('#glGo');
      go.onclick = async () => {
        const ci = el.querySelector('#glCid'); if (ci && ci.value.trim()) localStorage.setItem(KC, ci.value.trim());
        if (!cidNow()) { err.textContent = 'Enter Client ID'; return; }
        go.disabled = true; err.textContent = '';
        try { await G.signIn(); el.remove(); await G.afterSignIn(); }
        catch (e) { go.disabled = false; err.textContent = e.message === 'other-account' ? 'Use the owner Google account' : e.message === 'cancelled' || e.message === 'popup_closed' ? '' : 'Sign-in failed — try again'; }
      };
    },
    settings() {
      const inp = 'w-full px-3 py-2 rounded-xl border border-warmborder text-xs', btn = 'w-full py-2 rounded-full text-xs font-bold';
      if (!G.on()) {
        openModal('🔑 Google Sign-in', `<button id="glOn" class="${btn} bg-crimson text-white">Turn on</button>`);
        document.getElementById('glOn').onclick = async () => {
          if (!cidNow()) { closeModal(); toast('Add Client ID first', 'info'); return; }
          try { await G.signIn(); await G.afterSignIn(); put({ on: 1, idle: G.idle() }); closeModal(); toast('Google sign-in on'); try { renderAll(); } catch (e) {} }
          catch (e) { toast('Sign-in failed — try again', 'error'); }
        };
        return;
      }
      openModal('🔑 Google Sign-in', `
        <select id="glIdle" class="${inp} bg-white">${[[0, 'Never'], [30, '30 min'], [120, '2 hours'], [480, '8 hours']].map(([v, l]) => `<option value="${v}" ${G.idle() === v ? 'selected' : ''}>Auto sign-out: ${l}</option>`).join('')}</select>
        <button id="glOut" class="${btn} bg-ink text-white mt-3">Sign out</button>
        <button id="glOff" class="${btn} bg-white border border-red-200 text-crimson mt-2">Turn off</button>`);
      document.getElementById('glIdle').onchange = (e) => put({ idle: Number(e.target.value) });
      document.getElementById('glOut').onclick = () => { if (confirm('Sign out? Data is saved to Drive and erased from this device.')) { closeModal(); G.signOut(); } };
      document.getElementById('glOff').onclick = () => { put({ on: 0, sess: 0 }); closeModal(); toast('Google sign-in off'); try { renderAll(); } catch (e) {} };
    },
    touch() { last = Date.now(); },
    check() {
      if (!G.on() || !G.authed()) return;
      const m = G.idle(); if (!m) return;
      let busy = false; try { busy = !!(window.SSIRO_LOCK && SSIRO_LOCK.busy()); } catch (e) {}
      if (!busy && Date.now() - last > m * 60000) { put({ sess: 0 }); G.gate(); }
    }
  };
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => document.addEventListener(ev, G.touch, { passive: true }));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) G.check(); });
  setInterval(() => { G.check(); if (G.on() && G.authed()) put({ seen: last }); }, 20000);
  { const g = get(); if (g.on && g.sess && g.idle !== 0 && Date.now() - (g.seen || 0) > (g.idle === undefined ? 120 : g.idle) * 60000) put({ sess: 0 }); }
  const boot = () => { G.gate(); };
  if (document.body) boot(); else document.addEventListener('DOMContentLoaded', boot);
})();
