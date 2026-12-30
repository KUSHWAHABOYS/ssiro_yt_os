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
  const loginEls = () => Array.from(document.querySelectorAll('[data-testid="login-button"], [data-testid="signup-button"], a[href*="accounts.google.com/ServiceLogin"], a[href*="accounts.google.com/v3/signin"]')).filter(seen);
  const signedOut = () => loginEls().length > 0;
  const hasBox = () => Boolean(document.querySelector('[contenteditable="true"], textarea'));
  let job = null, told = false, timer = 0, okSince = 0, clickedAt = 0;
  const pre = location.hostname === 'gemini.google.com' ? 'ssiro_gemini' : 'ssiro_pending';
  const deliver = () => {
    const j = job; job = null; told = false; clearInterval(timer); timer = 0;
    host.event({ kind: 'taken' });
    api.storage.local.set({ [`${pre}_prompt`]: j.prompt, [`${pre}_images`]: j.images, [`${pre}_return`]: j.returnImages ? { code: j.code || '' } : null, [`${pre}_ts`]: Date.now(), [`${pre}_tab`]: 1, [`${pre}_from`]: 1 });
  };
  const step = () => {
    if (!job) return;
    if (signedOut()) { okSince = 0; if (!told) { told = true; host.event({ kind: 'need_login' }); } return; }
    if (!hasBox()) { okSince = 0; return; }
    // the login button can appear a moment after the chat box: it must stay away for two seconds
    if (!okSince) okSince = Date.now();
    if (Date.now() - okSince >= 2000) deliver();
  };
  globalThis.ssiroExeStart = () => {
    host.onJob((j) => { job = j; told = false; okSince = 0; if (!timer) timer = setInterval(step, 400); });
    // the "Sign in" button of the bar above: presses the site's own sign-in button. Pressed again while nothing moved: just send.
    host.onForce(() => {
      const el = loginEls()[0];
      if (el && !(clickedAt && Date.now() - clickedAt > 4000 && job)) { clickedAt = Date.now(); el.click(); return; }
      if (job) deliver();
    });
    // the bar above always knows what this page shows: nothing yet, a sign-in, or ready. Sent as a 'result' because EXE 4.9.0
    // passes on only the kinds it knows.
    let last = '', at = 0;
    const tellPage = () => {
      const now = signedOut() ? 'login' : hasBox() ? 'ok' : 'wait';
      if (now === last && Date.now() - at < 4000) return;
      last = now; at = Date.now(); host.event({ kind: 'result', r: { page: now } });
    };
    tellPage(); setInterval(tellPage, 1000);
    host.ready();
  };
})();
