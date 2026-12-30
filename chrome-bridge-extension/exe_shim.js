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
  // ---- v261: one design = one job with a name. Every step is told to the app, so nothing fails silently and nothing goes twice. ----
  // The app puts [[ssiro:{...}]] in front of the prompt: {cmd: send|take|watch, id, code, chat, skip}
  const readMeta = (p) => { const m = /^\[\[ssiro:(\{.*?\})\]\]\n/.exec(p || ''); if (!m) return null; try { return { ...JSON.parse(m[1]), text: p.slice(m[0].length) }; } catch (e) { return null; } };
  const BOOT = Math.random().toString(36).slice(2, 8);
  const LIMIT = /(reached|hit|exceeded)[^.\n]{0,60}\blimit|\blimit\b[^.\n]{0,40}\b(resets?|will reset|reached)|too many (requests|images|files)|try again (after|tomorrow|in \d+)|upload limit|quota/i;
  const chatPath = () => (/^\/(c|app)\/[\w-]{6,}/.exec(location.pathname) || [''])[0];
  const pause = (ms) => new Promise(r => setTimeout(r, ms));
  let run = null; // the job this page is busy with
  const say = (st, more = {}) => { if (run) run.st = st; host.event({ kind: 'result', r: { run: run?.id || more.run || '', st, chat: chatPath(), boot: BOOT, ...more } }); };
  const pics = () => { const by = new Map(); (globalThis.ssiroSite?.images() || []).forEach(im => { const k = im.currentSrc || im.src; if (k && !by.has(k)) by.set(k, im); }); return [...by.entries()]; };
  // the newest answer only: pictures that stand after his last message and were not on the page before
  const freshPics = (skip, before) => {
    const u = globalThis.ssiroSite?.users() || [], last = u[u.length - 1], all = pics();
    return (last ? all.filter(([, im]) => last.compareDocumentPosition(im) & Node.DOCUMENT_POSITION_FOLLOWING) : all.slice(skip || 0)).filter(([k]) => !before?.has(k));
  };
  const previews = () => {
    const ed = ssiroSite.editor(), zone = ed && (ed.closest('form') || ed.closest('fieldset') || ed.parentElement?.parentElement?.parentElement);
    if (!zone) return 0;
    return Math.max(zone.querySelectorAll('img').length, zone.querySelectorAll('[style*="background-image"]').length, zone.querySelectorAll('button[aria-label*="Remove"]').length);
  };
  const canSend = () => { const b = ssiroSite.sendBtn(); return b && !b.disabled && b.getAttribute('aria-disabled') !== 'true' ? b : null; };
  const pageSays = (botsBefore) => { const b = ssiroSite.bots(), last = b.length > botsBefore ? b[b.length - 1].innerText || '' : ''; const al = [...document.querySelectorAll('[role="alert"], [data-testid*="toast"]')].map(x => x.innerText || '').join(' '); return { bot: last.trim(), alert: al.trim() }; };

  async function runSend(m, images) {
    const S = globalThis.ssiroSite, files = images.map((d, i) => S.file(d, i)).filter(Boolean), want = S.bare(m.text).length;
    run = { id: m.id, st: 'up' };
    const skip = pics().length, before = new Set(pics().map(([k]) => k)), bots = S.bots().length, users = S.users().length, base = previews();
    S.badge(`SSIRO ${m.code}: ${files.length} photos + prompt`, false);
    say('up', { want: files.length, have: 0 });
    S.insert(S.editor(), m.text);
    if (files.length) S.attach(S.editor(), files);
    // wait for the pictures to be in the box and for Send to come alive; a slow line may take minutes
    const t0 = Date.now(); let calm = 0, seenN = -1, have = 0, grew = Date.now();
    for (;;) {
      await pause(500);
      const say1 = pageSays(bots);
      if (LIMIT.test(say1.alert)) return say('err', { why: 'limit', text: say1.alert.slice(0, 160) });
      have = Math.min(files.length, Math.max(0, previews() - base));
      if (have !== seenN) { seenN = have; grew = Date.now(); calm = 0; say('up', { want: files.length, have }); }
      if (S.boxLen() < want * 0.9 && Date.now() - t0 > 1500) { const ed = S.editor(); if (ed) { try { if (ed.tagName !== 'TEXTAREA') ed.innerHTML = ''; } catch (e) {} S.insert(ed, m.text); } }
      const all = have >= files.length || (S.attachCount() > 0 && Date.now() - grew > 15000); // some layouts of the sites cannot be counted
      calm = canSend() && all && S.boxLen() >= want * 0.9 ? calm + 1 : 0;
      if (calm >= 4) break;
      if (Date.now() - t0 > 240000 || (Date.now() - grew > 90000 && navigator.onLine)) return say('err', { why: S.boxLen() < want * 0.9 ? 'box' : files.length && !have ? 'photos' : 'send', want: files.length, have });
    }
    // the click: said before it happens, so the app never sends this design again by itself after this point
    say('click', { want: files.length, have });
    await pause(150);
    for (let i = 0; i < 2; i++) {
      canSend()?.click();
      for (let k = 0; k < 24; k++) { await pause(500); if (S.boxLen() < want * 0.5 || S.users().length > users) { S.badge(`SSIRO ${m.code}: sent`, true); say('making', { want: files.length, have });
        for (let q = 0; q < 40 && S.users().length <= users; q++) await pause(500); // his message must stand in the chat first
        return watch(skip, bots, before); } }
    }
    say('err', { why: 'send', want: files.length, have });
  }
  // Follows the answer until the finished picture stands still. Only pictures that were not in this chat before count.
  async function watch(skip, bots, before) {
    const id = run.id, S = globalThis.ssiroSite, t0 = Date.now(); let prev = '', still = 0, text = '', textAt = Date.now(), told = '';
    while (run?.id === id) {
      await pause(1500);
      const fresh = freshPics(skip, before), key = fresh.map(([k, im]) => k + im.naturalWidth).join('|');
      still = key && key === prev ? still + 1 : 0; prev = key;
      if (key && still >= 2 && (!S.stopBtn() || still >= 8)) { S.badge('SSIRO: picture ready', true); say('made', { n: fresh.length, at: skip }); run = null; return; }
      if (key) continue;
      const p = pageSays(bots), now = p.bot + p.alert;
      if (now !== text) { text = now; textAt = Date.now(); }
      if (signedOut()) { if (told !== 'login') { told = 'login'; say('err', { why: 'login' }); } continue; }
      if (LIMIT.test(p.alert) || (LIMIT.test(p.bot.slice(0, 700)) && Date.now() - textAt > 4000 && !S.stopBtn())) { say('err', { why: 'limit', text: (LIMIT.test(p.alert) ? p.alert : p.bot).slice(0, 160) }); run = null; return; }
      if (text && !S.stopBtn() && Date.now() - textAt > 90000 && told !== 'noimg') { told = 'noimg'; say('err', { why: 'noimg' }); }
      if (Date.now() - t0 > 15 * 60000) { say('err', { why: 'slow' }); run = null; return; }
    }
  }
  async function runTake(m) {
    const all = pics(), list = m.last ? all.slice(-1) : freshPics(m.skip).slice(-3), out = [];
    for (const [, im] of list) { const d = await ssiroSite.grab(im); if (d) { out.push(d); im.dataset.ssiroReturned = '1'; } }
    if (out.length) host.event({ kind: 'thumbs', images: out.map((d, i) => ({ label: `RUN~${m.code}~${m.id}~${i}`, dataUrl: d })) });
    say(out.length ? 'got' : 'err', { run: m.id, n: out.length, total: all.length, why: out.length ? '' : list.length ? 'grab' : 'nopic' });
  }
  // the right chat first: each design keeps its own chat, corrections go back into it
  const goChat = (m) => {
    if (!m.chat || location.pathname === m.chat) return true;
    let tried = 0; try { const o = JSON.parse(sessionStorage.getItem('ssiro_go') || '{}'); tried = o.id === m.id ? o.at : 0; sessionStorage.setItem('ssiro_go', JSON.stringify({ id: m.id, at: tried || Date.now() })); } catch (e) {}
    if (tried) return Date.now() - tried > 20000 ? 'gone' : false;
    location.assign(m.chat); return false;
  };
  const deliverRun = (m, images) => {
    job = null; told = false; clearInterval(timer); timer = 0; host.event({ kind: 'taken' });
    if (m.cmd === 'send') runSend(m, images).catch(() => { say('err', { run: m.id, why: 'page' }); }).finally(() => { if (run?.id === m.id && run.st === 'err') run = null; });
    else if (m.cmd === 'watch') { run = { id: m.id, st: 'making' }; say('making'); watch(m.skip || 0, 0).catch(() => {}); }
    else if (m.cmd === 'take') runTake(m).catch(() => say('err', { run: m.id, why: 'grab' }));
  };

  const step = () => {
    if (!job) return;
    if (signedOut()) { okSince = 0; if (!told) { told = true; host.event({ kind: 'need_login' }); } return; }
    if (!hasBox()) { okSince = 0; return; }
    // the login button can appear a moment after the chat box: it must stay away for two seconds
    if (!okSince) okSince = Date.now();
    if (Date.now() - okSince < 2000) return;
    const m = readMeta(job.prompt);
    if (!m) return deliver();
    const at = goChat(m);
    if (at === true) return deliverRun(m, job.images || []);
    if (at === 'gone') { job = null; clearInterval(timer); timer = 0; host.event({ kind: 'taken' }); say('err', { run: m.id, why: 'chat' }); }
  };
  globalThis.ssiroExeStart = () => {
    host.onJob((j) => { job = j; told = false; okSince = 0; if (!timer) timer = setInterval(step, 400); });
    // the "Sign in" button of the bar above: presses the site's own sign-in button. Pressed again while nothing moved: just send.
    host.onForce(() => {
      const el = loginEls()[0];
      if (el && !(clickedAt && Date.now() - clickedAt > 4000 && job)) { clickedAt = Date.now(); el.click(); return; }
      if (job) { const m = readMeta(job.prompt); if (m) deliverRun(m, job.images || []); else deliver(); }
    });
    // the bar above always knows what this page shows: nothing yet, a sign-in, or ready. Sent as a 'result' because EXE 4.9.0
    // passes on only the kinds it knows.
    let last = '', at = 0;
    const tellPage = () => {
      const now = signedOut() ? 'login' : hasBox() ? 'ok' : 'wait';
      if (now === last && Date.now() - at < 4000) return;
      last = now; at = Date.now(); host.event({ kind: 'result', r: { page: now, boot: BOOT, run: run?.id || (job && readMeta(job.prompt)?.id) || '', chat: chatPath() } });
    };
    tellPage(); setInterval(tellPage, 1000);
    host.ready();
  };
})();
