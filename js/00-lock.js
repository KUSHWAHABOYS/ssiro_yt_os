// ===== 👁 show/hide on every password field (so a mistyped key is visible) =====
(function () {
  // ONLY app/sync passwords get the eye. API keys, Client ID/Secret and tokens never do.
  const OK = new Set(['syncPwIn', 'syncPwIn2', 'spOldIn', 'spNewIn', 'lkPin', 'lkNew', 'lkNew2', 'lkOld']);
  const decorate = (i) => {
    if (!OK.has(i.id) || i.dataset.eye || !i.parentNode) return; i.dataset.eye = '1';
    const w = document.createElement('div'); w.style.position = 'relative'; i.parentNode.insertBefore(w, i); w.appendChild(i); i.style.paddingRight = '30px';
    const b = document.createElement('button'); b.type = 'button'; b.textContent = '👁'; b.setAttribute('aria-label', 'Show or hide');
    b.style.cssText = 'position:absolute;right:10px;top:50%;transform:translateY(-50%);background:none;border:0;font-size:11px;opacity:.5;cursor:pointer;padding:2px';
    b.onclick = () => { const hid = i.type === 'password'; i.type = hid ? 'text' : 'password'; b.style.opacity = hid ? '1' : '.5'; if (hid) setTimeout(() => { i.type = 'password'; b.style.opacity = '.5'; }, 8000); };
    i.addEventListener('blur', () => { i.type = 'password'; b.style.opacity = '.5'; });
    w.appendChild(b);
  };
  const scan = (r) => r.querySelectorAll && r.querySelectorAll('input[type=password]').forEach(decorate);
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) { if (n.matches && n.matches('input[type=password]')) decorate(n); scan(n); } }))).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', () => scan(document));
})();
// ===== App PIN Lock (per device; never synced). PIN stored only as a salted PBKDF2 hash. =====
(function () {
  const K = 'ssiro_lock', KA = 'ssiro_lock_att', enc = new TextEncoder();
  const get = () => { try { return JSON.parse(localStorage.getItem(K)) || null; } catch (e) { return null; } };
  const b64 = (u) => btoa(String.fromCharCode(...new Uint8Array(u))), unb64 = (s) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function hashPin(pin, saltB64) {
    const km = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
    return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: unb64(saltB64), iterations: 150000, hash: 'SHA-256' }, km, 256));
  }
  const att = () => { try { return JSON.parse(localStorage.getItem(KA)) || { n: 0, until: 0 }; } catch (e) { return { n: 0, until: 0 }; } };
  const L = window.SSIRO_LOCK = {
    enabled: () => !!get()?.h,
    minutes: () => get()?.m || 5,
    night: () => get()?.n || { on: false, from: 23, to: 6 },
    setNight(on, from, to) { const g = get(); if (g) { g.n = { on: !!on, from: Number(from), to: Number(to) }; localStorage.setItem(K, JSON.stringify(g)); } },
    inNight() { const n = L.night(); if (!n.on) return false; const h = new Date().getHours(); return n.from > n.to ? (h >= n.from || h < n.to) : (h >= n.from && h < n.to); },
    limit() { return L.inNight() ? Math.min(L.minutes(), 3) : L.minutes(); }, // night = lock after 3 idle minutes
    busy() { try { return !!state.ssiroSmart?.running; } catch (e) { return false; } }, // live bot running hands-free → don't lock out the screen
    lockedAt: 0,
    async set(pin, minutes) { const g = get() || {}, salt = b64(crypto.getRandomValues(new Uint8Array(16))); localStorage.setItem(K, JSON.stringify({ ...g, salt, h: await hashPin(pin, salt), m: minutes || g.m || 5 })); localStorage.removeItem(KA); },
    linked: () => !!get()?.u, // lock password is the same as the Sync password
    setLinked(v) { const g = get(); if (g) { g.u = v ? 1 : 0; localStorage.setItem(K, JSON.stringify(g)); } },
    setMinutes(m) { const g = get(); if (g) { g.m = m; localStorage.setItem(K, JSON.stringify(g)); } },
    async verify(pin) {
      const g = get(); if (!g) return true; const a = att();
      if (Date.now() < a.until) return false;
      if ((await hashPin(pin, g.salt)) === g.h) { localStorage.removeItem(KA); return true; }
      const n = a.n + 1; localStorage.setItem(KA, JSON.stringify({ n, until: n % 5 === 0 ? Date.now() + Math.min(600, 30 * (n / 5)) * 1000 : 0 })); return false;
    },
    remove() { localStorage.removeItem(K); localStorage.removeItem(KA); },
    wipeAndReset() { // forgot PIN: erase this device's local data (restorable from Drive sync), then reload
      Object.keys(localStorage).filter(k => k.startsWith('ssiro')).forEach(k => localStorage.removeItem(k));
      try { indexedDB.deleteDatabase('ssiro_yt_os_db'); indexedDB.deleteDatabase('ssiro_vault_keys'); } catch (e) {}
      setTimeout(() => location.reload(), 500);
    },
    show() {
      if (!L.enabled() || document.getElementById('ssiroLock')) return;
      const el = document.createElement('div'); el.id = 'ssiroLock';
      el.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:#fff;display:flex;align-items:center;justify-content:center;font-family:Poppins,sans-serif;padding:24px';
      el.innerHTML = `<div style="width:100%;max-width:320px;text-align:center">
        <div style="font-size:40px">🔒</div><div style="font-weight:700;font-size:18px;margin:6px 0 16px">SSIRO YT OS</div>
        <input id="lkPin" type="password" autocomplete="off" placeholder="Password" style="width:100%;padding:12px;border:1px solid #E7E5DF;border-radius:14px;text-align:center;font-size:18px" />
        <div id="lkErr" style="color:#d92d20;font-size:12px;min-height:18px;margin:6px 0"></div>
        <button id="lkGo" style="width:100%;padding:12px;border:0;border-radius:999px;background:#d92d20;color:#fff;font-weight:700;font-size:14px">Unlock</button>
        <button id="lkForgot" style="margin-top:14px;background:none;border:0;color:#78716c;font-size:12px">Forgot password</button></div>`;
      if (!L.lockedAt) L.lockedAt = Date.now();
      document.body.appendChild(el);
      const pin = el.querySelector('#lkPin'), err = el.querySelector('#lkErr'); pin.focus();
      const go = async () => {
        const a = att(); if (Date.now() < a.until) { err.textContent = `Wait ${Math.ceil((a.until - Date.now()) / 1000)}s`; return; }
        if (await L.verify(pin.value)) {
          el.remove(); L.touch();
          if (L.lockedAt && Date.now() - L.lockedAt > 30 * 60000) { // long absence (e.g. overnight): refresh data from Drive
            try { if (typeof hasSyncAccount === 'function' && hasSyncAccount()) cloudSyncPull({ silent: true }).then(() => { try { renderAll(); } catch (e) {} }).catch(() => {}); } catch (e) {}
          }
          L.lockedAt = 0;
        } else { pin.value = ''; const b = att(); err.textContent = Date.now() < b.until ? `Too many tries · wait ${Math.ceil((b.until - Date.now()) / 1000)}s` : 'Wrong password'; }
      };
      el.querySelector('#lkGo').onclick = go; pin.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
      el.querySelector('#lkForgot').onclick = () => { if (confirm('This erases app data on THIS device (your Drive backup stays). Continue?')) L.wipeAndReset(); };
    },
    last: Date.now(), hiddenAt: 0,
    touch() { L.last = Date.now(); }
  };
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => document.addEventListener(ev, L.touch, { passive: true }));
  document.addEventListener('visibilitychange', () => {
    if (!L.enabled()) return;
    if (document.hidden) L.hiddenAt = Date.now();
    else if (L.hiddenAt && !L.busy() && Date.now() - L.hiddenAt > L.limit() * 60000) L.show();
  });
  setInterval(() => { if (L.enabled() && !L.busy() && Date.now() - L.last > L.limit() * 60000) L.show(); }, 20000);
  if (L.enabled()) { if (document.body) L.show(); else document.addEventListener('DOMContentLoaded', () => L.show()); }
})();

function openLockSettings() {
  const hrs = (sel, lb) => Array.from({ length: 24 }, (_, h) => `<option value="${h}" ${h === Number(sel) ? 'selected' : ''}>${lb} ${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}</option>`).join('');
  const L = window.SSIRO_LOCK, inp = 'w-full px-3 py-2 rounded-xl border border-warmborder text-xs', btn = 'w-full py-2 rounded-full text-xs font-bold';
  if (!L.enabled()) {
    openModal('🔒 App Lock', `${typeof hasSyncPass === 'function' && hasSyncPass() ? `<button id="lkUseSync" class="${btn} bg-ink text-white mb-3">🔗 Use my Sync password</button>` : ''}<input id="lkNew" type="password" placeholder="New password (min 4)" class="${inp}" /><input id="lkNew2" type="password" placeholder="Repeat password" class="${inp} mt-2" /><button id="lkEnable" class="${btn} bg-crimson text-white mt-3">Enable</button>`);
    document.getElementById('lkUseSync')?.addEventListener('click', async () => { await L.set(syncPass()); L.setLinked(true); closeModal(); showToast('App Lock on — same as Sync password'); try { renderAll(); } catch (e) {} });
    document.getElementById('lkEnable').onclick = async () => {
      const a = document.getElementById('lkNew').value.trim(), b = document.getElementById('lkNew2').value.trim();
      if (a.length < 4) { showToast('Min 4 characters', 'error'); return; }
      if (a !== b) { showToast('Passwords differ', 'error'); return; }
      await L.set(a); L.setLinked(false); closeModal(); showToast('App Lock on'); try { renderAll(); } catch (e) {}
    };
    return;
  }
  openModal('🔒 App Lock', `
    <select id="lkMin" class="${inp} bg-white">${[1, 5, 15, 60].map(m => `<option value="${m}" ${L.minutes() === m ? 'selected' : ''}>Auto-lock after ${m} min</option>`).join('')}</select>
    <button id="lkNow" class="${btn} bg-ink text-white mt-2">Lock now</button>
    <div class="mt-3 p-2 rounded-xl bg-[#F7F6F2] border border-warmborder space-y-1.5">
      <label class="flex items-center gap-1.5 text-[11px] font-bold text-ink"><input id="lkNightOn" type="checkbox" ${L.night().on ? 'checked' : ''} /> Night lock (locks after 3 min idle)</label>
      <div class="grid grid-cols-2 gap-2"><select id="lkFrom" class="${inp} bg-white">${hrs(L.night().from, 'From')}</select><select id="lkTo" class="${inp} bg-white">${hrs(L.night().to, 'To')}</select></div>
    </div>
    <input id="lkOld" type="password" placeholder="Current password" class="${inp} mt-3" />
    <input id="lkNew" type="password" placeholder="New password (to change)" class="${inp} mt-2" />
    <div class="grid grid-cols-2 gap-2 mt-2"><button id="lkChange" class="${btn} bg-white border border-warmborder text-ink">Change password</button><button id="lkOff" class="${btn} bg-white border border-red-200 text-crimson">Turn off</button></div>`);
  const nSave = () => L.setNight(document.getElementById('lkNightOn').checked, document.getElementById('lkFrom').value, document.getElementById('lkTo').value);
  ['lkNightOn', 'lkFrom', 'lkTo'].forEach(i => document.getElementById(i).onchange = nSave);
  document.getElementById('lkMin').onchange = (e) => L.setMinutes(Number(e.target.value));
  document.getElementById('lkNow').onclick = () => { closeModal(); L.show(); };
  const old = () => document.getElementById('lkOld').value.trim();
  document.getElementById('lkChange').onclick = async () => {
    const n = document.getElementById('lkNew').value.trim();
    if (!(await L.verify(old()))) { showToast('Wrong password', 'error'); return; }
    if (n.length < 4) { showToast('Min 4 characters', 'error'); return; }
    await L.set(n); L.setLinked(false); closeModal(); showToast('Password changed');
  };
  document.getElementById('lkOff').onclick = async () => {
    if (!(await L.verify(old()))) { showToast('Wrong password', 'error'); return; }
    L.remove(); closeModal(); showToast('App Lock off'); try { renderAll(); } catch (e) {}
  };
}
