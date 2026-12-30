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
  const SHIM_V = 263; // raise it together with AI_SHIM_V in js/03c-ai-run.js: a page that still runs an older copy is loaded again
  const BOOT = Math.random().toString(36).slice(2, 8);
  const LIMIT = /(reached|hit|exceeded)[^.\n]{0,60}\blimit|\blimit\b[^.\n]{0,40}\b(resets?|will reset|reached)|too many (requests|images|files)|try again (after|tomorrow|in \d+)|upload limit|quota/i;
  const chatPath = () => (/^\/(?:(?:g\/[\w-]+\/)?c|app)\/[\w-]{6,}/.exec(location.pathname) || [''])[0];
  const pause = (ms) => new Promise(r => setTimeout(r, ms));
  const pressed = new Set(); // designs whose Send was pressed in this page: they are never "not sent"
  let run = null, lastId = ''; // the job this page is busy with
  const say = (st, more = {}) => { if (run) run.st = st; host.event({ kind: 'result', r: { run: run?.id || more.run || '', st, chat: chatPath(), boot: BOOT, ...more } }); };
  // ---- v262: finding the finished picture. ChatGPT puts a made picture outside the parts of the page that are marked as its
  // answer, so no single mark is trusted: every large picture on the page counts, unless it is his own or was there before. ----
  const OWN_ZONE = 'form, nav, aside, rich-textarea, [contenteditable="true"], uploader-file-preview, #ssiro-bridge-toast';
  const USER_ZONE = '[data-message-author-role="user"], [data-turn="user"], user-query, user-query-content, .user-query-container';
  const near = (el, sel) => { for (let e = el; e;) { if (e.closest?.(sel)) return true; e = e.getRootNode?.()?.host || null; } return false; };
  // the address without its signature, which the sites renew all the time
  const picKey = (u) => { try { if (!/^https?:/.test(u)) return u.length > 300 ? u.slice(0, 200) + u.length : u; const x = new URL(u), id = x.searchParams.get('id'); return x.host + x.pathname + (id ? `?${id}` : ''); } catch (e) { return String(u); } };
  const allRoots = () => { const out = [document]; for (let i = 0; i < out.length && i < 60; i++) out[i].querySelectorAll('*').forEach(e => { if (e.shadowRoot) out.push(e.shadowRoot); }); return out; };
  // sure: a loaded <img>. Not sure (canvas, CSS picture): may be a placeholder, so it is only offered, never taken by itself.
  const scan = () => {
    const out = [];
    allRoots().forEach(root => root.querySelectorAll('img, canvas, [style*="background-image"]').forEach(el => {
      const tag = el.tagName, b = el.getBoundingClientRect(), nw = tag === 'IMG' ? el.naturalWidth : tag === 'CANVAS' ? el.width : 0, nh = tag === 'IMG' ? el.naturalHeight : tag === 'CANVAS' ? el.height : 0;
      const src = tag === 'IMG' ? el.currentSrc || el.src : tag === 'CANVAS' ? '' : (/url\(["']?([^"')]+)/.exec(el.style.backgroundImage) || [])[1] || '';
      if (Math.max(nw, b.width) < 200 || Math.max(nh, b.height) < 110 || (tag !== 'CANVAS' && !src)) return;
      if (near(el, OWN_ZONE)) return;
      if (tag === 'IMG' && !nw && el.loading === 'lazy') el.loading = 'eager';
      out.push({ el, tag, src, key: tag === 'CANVAS' ? `canvas${nw}x${nh}` : picKey(src), nw, nh, w: Math.round(b.width), h: Math.round(b.height), user: near(el, USER_ZONE), sure: tag === 'IMG' && el.complete && nw >= 256 && nh >= 144 });
    }));
    return out;
  };
  // his own photos of a run, as tiny grey pictures: they tell his photos from a made one when the page does not mark his message.
  // Kept in this tab only, so they are still known when the chat is opened again.
  const tiny = (img) => { try { const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, 96, 96); const d = x.getImageData(0, 0, 96, 96).data, o = Array(144).fill(0); for (let y = 0; y < 96; y++) for (let z = 0; z < 96; z++) { const k = (y * 96 + z) * 4; o[(y >> 3) * 12 + (z >> 3)] += (d[k] * 3 + d[k + 1] * 6 + d[k + 2]) / 640; } return o.map(Math.round); } catch (e) { return null; } };
  const CTX = (() => { try { return JSON.parse(sessionStorage.getItem('ssiro_ctx') || '[]'); } catch (e) { return []; } })();
  const ctxOf = (id) => CTX.find(x => x.id === id) || null;
  const keepCtx = (c) => { const i = CTX.findIndex(x => x.id === c.id); if (i >= 0) CTX.splice(i, 1); CTX.push(c); while (CTX.length > 8) CTX.shift(); try { sessionStorage.setItem('ssiro_ctx', JSON.stringify(CTX)); } catch (e) {} };
  const loadPic = (d) => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = d; });
  const isMine = (x, c) => {
    if (!c?.fp?.length) return false;
    if (x.fp === undefined) x.fp = tiny(x.el);
    return c.fp.some(f => x.fp && f.t ? x.fp.reduce((n, v, i) => n + Math.abs(v - f.t[i]), 0) / 144 < 4 : f.w === x.nw && f.h === x.nh);
  };
  // pictures of the newest answer, newest last; each one once
  const lastUser = () => { const u = globalThis.ssiroSite?.users() || []; return u[u.length - 1] || null; };
  const freshPics = (c, list = scan()) => {
    const u = lastUser(), by = new Map(), before = new Set(c?.before || []);
    list.filter(x => x.sure && !x.user && !before.has(x.key) && (u ? u.compareDocumentPosition(x.el.getRootNode().host || x.el) & Node.DOCUMENT_POSITION_FOLLOWING : !isMine(x, c))).forEach(x => { by.delete(x.key); by.set(x.key, x); });
    return [...by.values()];
  };
  let movedAt = Date.now(); // when the page last changed in a way that matters
  const eye = new MutationObserver((l) => { if (l.some(m => (m.target.nodeType === 1 ? m.target : m.target.parentElement)?.id !== 'ssiro-bridge-toast')) movedAt = Date.now(); });
  const stopOn = () => { const b = globalThis.ssiroSite?.stopBtn(); return Boolean(b && seen(b)); };
  // For the "Copy report" button: numbers and kinds only. No text of the chat, no names, no addresses with ids.
  const probe = () => {
    const S = globalThis.ssiroSite; if (!S) return null;
    const c = ctxOf(run?.id || lastId), list = scan(), fr = new Set(freshPics(c, list).map(x => x.key));
    const way = (el) => { const o = []; for (let e = el.parentElement, i = 0; e && i < 9 && e !== document.body; e = e.parentElement, i++) { const a = ['data-turn', 'data-message-author-role', 'role', 'data-testid'].filter(k => e.hasAttribute(k)).map(k => `[${k}=${e.getAttribute(k).replace(/[^a-z-]/gi, '').slice(0, 28)}]`).join(''), k = [...e.classList].filter(z => /image|gen|result/i.test(z)).slice(0, 2).map(z => '.' + z.replace(/[^\w/-]/g, '').slice(0, 24)).join(''); o.push(e.tagName.toLowerCase() + a + k); } return o.join('<'); };
    const from = (u) => { try { const x = new URL(u); return x.protocol === 'https:' ? x.host + x.pathname.split('/').map(z => /\d|.{17}/.test(z) ? '*' : z).join('/') : x.protocol; } catch (e) { return ''; } };
    return { users: S.users().length, bots: S.bots().length, siteImgs: S.images().length, stop: S.stopBtn() ? (stopOn() ? 'on' : 'hidden') : 'no', box: Boolean(S.editor()), send: Boolean(S.sendBtn()), chat: Boolean(chatPath()), quiet: Math.round((Date.now() - movedAt) / 1000), run: run?.st || '', fresh: fr.size,
      pics: list.sort((a, b) => b.nw * b.nh - a.nw * a.nh).slice(0, 10).map(x => ({ t: x.tag, n: `${x.nw}x${x.nh}`, s: `${x.w}x${x.h}`, ok: x.sure, user: x.user, mine: isMine(x, c), fresh: fr.has(x.key), from: from(x.src), in: way(x.el) })) };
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
    const ctx = { id: m.id, before: scan().filter(x => !x.user).map(x => x.key), fp: [] }, bots = S.bots().length, users = S.users().length, base = previews(), mine = () => run?.id === m.id;
    lastId = m.id;
    for (const d of images) { const im = await loadPic(d); if (im) ctx.fp.push({ w: im.naturalWidth, h: im.naturalHeight, t: tiny(im) }); }
    if (!mine()) return;
    keepCtx(ctx);
    S.badge(`SSIRO ${m.code}: ${files.length} photos + prompt`, false);
    say('up', { want: files.length, have: 0 });
    S.insert(S.editor(), m.text);
    if (files.length) S.attach(S.editor(), files);
    // wait for the pictures to be in the box and for Send to come alive; a slow line may take minutes
    const t0 = Date.now(); let calm = 0, seenN = -1, have = 0, grew = Date.now();
    for (;;) {
      await pause(500);
      if (!mine()) return; // stopped by him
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
    pressed.add(m.id); say('click', { want: files.length, have });
    await pause(150);
    for (let i = 0; i < 2; i++) {
      canSend()?.click();
      for (let k = 0; k < 24; k++) { await pause(500); if (S.boxLen() < want * 0.5 || S.users().length > users) { S.badge(`SSIRO ${m.code}: sent`, true); say('making', { want: files.length, have });
        for (let q = 0; q < 40 && S.users().length <= users; q++) await pause(500); // his message must stand in the chat first
        return watch(ctx, bots); } }
    }
    say('err', { why: 'send', want: files.length, have });
  }
  // Follows the answer until the finished picture stands still. When the page has been quiet for a minute without a picture that
  // can be recognised, the app is told ("maybe"), so nothing waits for this one; the look-out goes on for as long as the page is here.
  async function watch(ctx, bots) {
    const id = run.id, S = globalThis.ssiroSite, t0 = Date.now(); let prev = '', since = 0, text = '', textAt = Date.now(), told = '';
    lastId = id; movedAt = Date.now();
    while (run?.id === id) {
      await pause(1500);
      if (run?.id !== id) return;
      const list = scan(), fresh = freshPics(ctx, list), key = fresh.map(x => x.key + x.nw).join('|'), stop = stopOn();
      if (key && key !== prev) { prev = key; since = Date.now(); } // a picture that is only being drawn again is not a new one
      if (key && Date.now() - since > (stop ? 25000 : 2800)) { S.badge('SSIRO: picture ready', true); say('made', { n: fresh.length }); run = null; return; }
      if (key) continue;
      const p = pageSays(bots), now = p.bot + p.alert;
      if (now !== text) { text = now; textAt = Date.now(); }
      if (signedOut()) { if (told !== 'login') { told = 'login'; say('err', { why: 'login' }); } continue; }
      if (LIMIT.test(p.alert) || (LIMIT.test(p.bot.slice(0, 700)) && Date.now() - textAt > 4000 && !stop)) { say('err', { why: 'limit', text: (LIMIT.test(p.alert) ? p.alert : p.bot).slice(0, 160) }); run = null; return; }
      const quiet = Date.now() - Math.max(movedAt, textAt);
      if (quiet > (stop ? 120000 : 60000) && told !== 'end') {
        told = 'end';
        const making = /creating|generating|getting started|almost|बन रह/i.test(p.bot.slice(-200)), some = list.some(x => !x.user && !(ctx?.before || []).includes(x.key) && !isMine(x, ctx));
        say(p.bot && !making && !some ? 'err' : 'maybe', { why: 'noimg' });
      }
      if (Date.now() - t0 > 20 * 60000) { if (told !== 'end') say('maybe'); run = null; return; }
    }
  }
  // auto: exactly the pictures of the newest answer. His "Bring picture" (last): the newest one that is not his own, also one he
  // opened large, and as the last resort a picture that is drawn on the page in another way.
  async function runTake(m) {
    const c = ctxOf(m.id); let all = scan(), fresh = freshPics(c, all);
    for (let i = 0; i < 8 && !fresh.length && !all.some(x => !x.user && !isMine(x, c)); i++) { await pause(1000); all = scan(); fresh = freshPics(c, all); } // a chat that was just opened
    let list = fresh.slice(lastUser() ? -3 : -1);
    if (!list.length && m.last) {
      const rest = all.filter(x => !x.user && !isMine(x, c)), old = new Set(c?.before || []), size = (x) => x.w * x.h;
      const sure = rest.filter(x => x.sure && !old.has(x.key));
      list = (sure.length ? sure.slice(-1) : rest.filter(x => x.sure).slice(-1).concat(rest.filter(x => !x.sure && x.w >= 300).sort((a, b) => size(b) - size(a))).slice(0, 1));
    }
    const out = [];
    for (const x of list) {
      const el = x.tag === 'IMG' || x.tag === 'CANVAS' ? x.el : await loadPic(x.src);
      const d = x.tag === 'CANVAS' ? (() => { try { return el.toDataURL('image/jpeg', 0.92); } catch (e) { return ''; } })() : el ? await ssiroSite.grab(el) : '';
      if (d) out.push(d);
    }
    if (out.length) { host.event({ kind: 'thumbs', images: out.map((d, i) => ({ label: `RUN~${m.code}~${m.id}~${i}`, dataUrl: d })) }); if (run?.id === m.id) run = null; }
    host.event({ kind: 'result', r: { run: m.id, st: out.length ? 'got' : 'err', chat: chatPath(), boot: BOOT, n: out.length, total: all.length, why: out.length ? '' : list.length ? 'grab' : 'nopic', info: probe() } });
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
    else if (m.cmd === 'watch') { run = { id: m.id, st: 'making' }; say('making'); watch(ctxOf(m.id), 0).catch(() => {}); lastUser()?.scrollIntoView({ block: 'start' }); }
    else if (m.cmd === 'take') runTake(m).catch(() => host.event({ kind: 'result', r: { run: m.id, st: 'err', why: 'grab', boot: BOOT } }));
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
    eye.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['src'] });
    host.onJob((j) => {
      const m0 = readMeta(j.prompt);
      if (m0?.cmd === 'stop') { // Skip / Cancel: before the press of Send nothing goes out any more; after it only the look-out ends
        const late = pressed.has(m0.id) || (run?.id === m0.id && ['click', 'making'].includes(run.st));
        job = null; clearInterval(timer); timer = 0; host.event({ kind: 'taken' });
        if ((!late || m0.drop) && run?.id === m0.id) run = null;
        host.event({ kind: 'result', r: { run: m0.id, st: late ? 'late' : 'stopped', chat: chatPath(), boot: BOOT } });
        return;
      }
      job = j; told = false; okSince = 0; if (!timer) timer = setInterval(step, 400);
    });
    // the "Sign in" button of the bar above: presses the site's own sign-in button. Pressed again while nothing moved: just send.
    host.onForce(() => {
      const el = loginEls()[0];
      if (el && !(clickedAt && Date.now() - clickedAt > 4000 && job)) { clickedAt = Date.now(); el.click(); return; }
      if (job) { const m = readMeta(job.prompt); if (m) deliverRun(m, job.images || []); else deliver(); }
    });
    // the bar above always knows what this page shows: nothing yet, a sign-in, or ready. Sent as a 'result' because EXE 4.9.0
    // passes on only the kinds it knows.
    let last = '', at = 0, beat = 0;
    const tellPage = () => {
      const now = signedOut() ? 'login' : hasBox() ? 'ok' : 'wait';
      if (now === last && Date.now() - at < 4000) return;
      last = now; at = Date.now(); host.event({ kind: 'result', r: { page: now, v: SHIM_V, boot: BOOT, run: run?.id || (job && readMeta(job.prompt)?.id) || '', chat: chatPath(), ...(beat++ % 2 ? {} : { info: probe() }) } });
    };
    tellPage(); setInterval(tellPage, 1000);
    host.ready();
  };
})();
