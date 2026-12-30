// Only for the desktop app (not part of the Chrome extension): gives content_chatgpt.js / content_gemini.js the few
// chrome.* calls they use, so one and the same script fills the page in Chrome and in the app's own panel.
(() => {
  const host = window.ssiroHost;
  const store = {}, subs = [];
  const list = (k) => (typeof k === 'string' ? [k] : Array.isArray(k) ? k : Object.keys(k || {}));
  const change = (ch) => { if (Object.keys(ch).length) subs.forEach(f => { try { f(ch, 'local'); } catch (e) {} }); };
  const later = (cb, v) => { if (cb) setTimeout(() => cb(v), 0); };
  const api = {
    runtime: {
      id: 'ssiro-exe', lastError: undefined,
      sendMessage(m, cb) {
        if (m?.type === 'SSIRO_WHO') return later(cb, { tab: 1 });
        if (m?.type === 'SSIRO_FETCH_IMG') { host.fetchImg(m.url).then(r => later(cb, r), () => later(cb, { ok: false })); return; }
        later(cb, {});
      }
    },
    storage: {
      onChanged: { addListener: (f) => subs.push(f) },
      local: {
        get(k, cb) { const o = {}; list(k).forEach(x => { if (x in store) o[x] = store[x]; }); later(cb, o); },
        remove(k, cb) { list(k).forEach(x => { delete store[x]; }); later(cb); },
        set(o, cb) {
          const ch = {};
          Object.entries(o).forEach(([k, v]) => {
            if (k === 'ssiro_send_result') { host.event({ kind: 'result', r: v }); return; }
            if (k === 'ssiro_returned_thumbs') { host.event({ kind: 'thumbs', images: v }); return; }
            ch[k] = { oldValue: store[k], newValue: v }; store[k] = v;
          });
          change(ch); later(cb);
        }
      }
    }
  };
  Object.defineProperty(globalThis, 'chrome', { value: api, configurable: true, writable: true });

  // Signed out, ChatGPT and Gemini still show a chat box, but pictures cannot be made there: the job waits for the sign-in
  const seen = (el) => Boolean(el && el.getClientRects().length);
  const signedOut = () => Array.from(document.querySelectorAll('[data-testid="login-button"], [data-testid="signup-button"], a[href*="accounts.google.com/ServiceLogin"], a[href*="accounts.google.com/v3/signin"]')).some(seen);
  let job = null, told = false, timer = 0, force = false, okSince = 0;
  const pre = location.hostname === 'gemini.google.com' ? 'ssiro_gemini' : 'ssiro_pending';
  const deliver = () => {
    const j = job; job = null; force = false; told = false; clearInterval(timer); timer = 0;
    host.event({ kind: 'taken' });
    api.storage.local.set({ [`${pre}_prompt`]: j.prompt, [`${pre}_images`]: j.images, [`${pre}_return`]: j.returnImages ? { code: j.code || '' } : null, [`${pre}_ts`]: Date.now(), [`${pre}_tab`]: 1, [`${pre}_from`]: 1 });
  };
  const step = () => {
    if (!job) return;
    if (force) return deliver();
    if (signedOut()) { okSince = 0; if (!told) { told = true; host.event({ kind: 'need_login' }); } return; }
    if (!document.querySelector('[contenteditable="true"], textarea')) { okSince = 0; return; }
    // the login button can appear a moment after the chat box: it must stay away for two seconds
    if (!okSince) okSince = Date.now();
    if (Date.now() - okSince >= 2000) deliver();
  };
  globalThis.ssiroExeStart = () => {
    host.onJob((j) => { job = j; told = false; force = false; okSince = 0; if (!timer) timer = setInterval(step, 400); });
    host.onForce(() => { force = true; step(); });
    host.ready();
  };
})();
