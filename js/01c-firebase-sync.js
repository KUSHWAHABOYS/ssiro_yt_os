// ============================================================================
// SSIRO YT OS — FIREBASE SYNC (v271): the one place where phone and PC share their data
// ----------------------------------------------------------------------------
// Why it never started before: the page's own security rule blocked the SDK from gstatic.com, and the desktop
// app refused the sign-in window. The SDK is now part of the app (vendor/firebase) and both are allowed.
//  - Live: every device listens to one small document; a change on the phone is on the PC in a few seconds.
//  - Section by section: only the section that changed is sent and read, zipped and AES-encrypted.
//  - Nothing is overwritten: a write is refused when another device wrote first, then both are joined.
//  - First time on a device: its data is joined with what is already in Firebase, never replaced. A copy is kept before.
//  - Google Drive is only a backup now: one encrypted copy per weekday in the app's Drive folder (SSIRO_Backup).
//  - Signed out of Firebase on a device that uses it = sync waits. It never goes back to Drive by itself (two truths).
// Firestore: users/{uid}/sync/{state2|media|locker|presence} and .../parts/{chunk}
// ============================================================================
(function () {
  const CFG = {
    apiKey: "AIzaSyBPFNvhaqiRNlOp-PgAiNRfS08ZU3vG3Yo",
    authDomain: "ssiro-yt-os.firebaseapp.com",
    projectId: "ssiro-yt-os",
    storageBucket: "ssiro-yt-os.firebasestorage.app",
    messagingSenderId: "494530052150",
    appId: "1:494530052150:web:f0f01ba7cf0adba535d897"
  };
  const BACKEND_KEY = 'ssiro_sync_backend', HINT = 'ssiro_fb_hint.json';
  const RULES = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}`;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const T = (hi, en) => { try { return akT(hi, en); } catch (e) { return hi; } };
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const isExe = () => /Electron\//.test(navigator.userAgent);

  const FB = window.SSIRO_FB = { ready: false, user: null, cfg: CFG, err: '', rules: RULES, liveAt: 0 };
  FB.enabled = () => { try { return localStorage.getItem(BACKEND_KEY) === 'firebase'; } catch (e) { return false; } };
  FB.active = () => !!(FB.ready && FB.user && FB.enabled());
  FB.setEnabled = (on) => { try { localStorage.setItem(BACKEND_KEY, on ? 'firebase' : 'drive'); } catch (e) {} };

  const loadScript = (src) => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('load ' + src)); document.head.appendChild(s); });
  let initP = null;
  FB.init = function () {
    if (initP) return initP;
    initP = (async () => {
      if (!(window.firebase && window.firebase.firestore)) for (const f of ['app', 'auth', 'firestore']) await loadScript(`./vendor/firebase/${f}.js`);
      if (!firebase.apps.length) firebase.initializeApp(CFG);
      FB.auth = firebase.auth(); FB.db = firebase.firestore();
      try { await FB.auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL); } catch (e) {}
      await new Promise((res) => FB.auth.onAuthStateChanged((u) => {
        const was = FB.user?.uid || ''; FB.user = u || null; FB.ready = true; res();
        if (was !== (u?.uid || '')) { resetCache(); unwatch(); }
        paint();
        if (u && FB.enabled()) start();
      }));
      return FB;
    })().catch((e) => { FB.err = String(e && e.message || e); FB.ready = true; initP = null; console.warn('[SSIRO_FB]', e); return FB; });
    return initP;
  };

  // ---------- sign-in: one tap, once per device ----------
  function provider(hint) { const p = new firebase.auth.GoogleAuthProvider(); p.setCustomParameters(hint ? { login_hint: hint } : { prompt: 'select_account' }); return p; }
  FB.signIn = async function (hint = '') {
    await FB.init();
    if (!FB.auth) throw new Error(FB.err || 'Firebase not ready');
    if (FB.user) return FB.user;
    if (isExe()) { // the installed desktop app only opens its own address as a window; that window then opens Google
      const w = window.open(`${location.origin}/vendor/firebase/login.html${hint ? '#' + encodeURIComponent(hint) : ''}`, 'ssiro_fb_login', 'width=520,height=680');
      if (!w) throw new Error(T('साइन-इन विंडो नहीं खुली', 'The sign-in window did not open'));
      for (let i = 0; i < 600; i++) { await wait(500); if (FB.user) { try { w.close(); } catch (e) {} return FB.user; } if (w.closed && i > 4) { await wait(1500); if (FB.user) return FB.user; throw Object.assign(new Error(T('साइन-इन पूरा नहीं हुआ', 'Sign-in was not finished')), { code: 'closed' }); } }
      throw new Error(T('साइन-इन पूरा नहीं हुआ', 'Sign-in was not finished'));
    }
    const r = await FB.auth.signInWithPopup(provider(hint));
    FB.user = r.user; return r.user;
  };
  FB.signOut = async function () { unwatch(); resetCache(); try { if (FB.auth) await FB.auth.signOut(); } catch (e) {} FB.user = null; paint(); };

  // ---------- zipped + encrypted text ----------
  const b64 = (u) => { let o = ''; for (let i = 0; i < u.length; i += 32768) o += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(o); };
  async function zip(t) { if (typeof CompressionStream !== 'function') return t; return 'gz:' + b64(new Uint8Array(await new Response(new Blob([t]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer())); }
  async function unzip(t) { if (!t.startsWith('gz:')) return t; return new Response(new Blob([Uint8Array.from(atob(t.slice(3)), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text(); }
  const pass = () => `ssiro-sync|fb|${FB.user.uid}`;

  // ---------- storage ----------
  // Chunks are never changed: every write gets new ones, and the head document points to them. A reader always gets one whole version.
  const CHUNK = 700000, MAX = 900;
  const uidDoc = () => FB.db.collection('users').doc(FB.user.uid);
  const headDoc = (k) => uidDoc().collection('sync').doc(k);
  const chunk = (k, id) => headDoc(k).collection('parts').doc(id);
  const gen = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const clash = () => Object.assign(new Error('another device wrote first'), { conflict: true });
  async function putText(kind, name, text) {
    const g = gen(), n = Math.ceil(text.length / CHUNK); if (n > MAX) throw new Error('too big');
    for (let i = 0; i < n; i++) await chunk(kind, `${name}~${g}~${i}`).set({ c: text.slice(i * CHUNK, (i + 1) * CHUNK) });
    return { g, n };
  }
  async function getText(kind, name, p) { const o = []; for (let i = 0; i < p.n; i++) { const s = await chunk(kind, `${name}~${p.g}~${i}`).get(); if (!s.exists) throw Object.assign(new Error('moved'), { moved: true }); o.push(s.data().c || ''); } return o.join(''); }
  async function drop(kind, name, p) { if (p && p.g) for (let i = 0; i < p.n; i++) { try { await chunk(kind, `${name}~${p.g}~${i}`).delete(); } catch (e) {} } }
  const headOf = async (k) => { const s = await headDoc(k).get(); return s.exists ? s.data() : null; };
  const SEEN = {}; // kind -> version this device already has
  // one blob per kind (photos, Video Locker)
  const blob = (kind) => ({
    async head() { const d = await headOf(kind); return d ? String(d.mt || '') : ''; },
    async read() { for (let i = 0; i < 3; i++) { const d = await headOf(kind); if (!d) return null; try { const t = JSON.parse(await getText(kind, 'b', d.b)); SEEN[kind] = String(d.mt); return t; } catch (e) { if (!e.moved) throw e; await wait(400); } } throw new Error('busy'); },
    async write(body, expect) { // expect: the version this device joined with
      const b = await putText(kind, 'b', body), mt = Date.now(); let old = null;
      try {
        await FB.db.runTransaction(async (tx) => { const s = await tx.get(headDoc(kind)), d = s.exists ? s.data() : null; if (expect !== undefined && String(d?.mt || '') !== String(expect || '')) throw clash(); old = d; tx.set(headDoc(kind), { mt, b, pb: d?.b || null, by: syncDevId() }); });
      } catch (e) { drop(kind, 'b', b); throw e; }
      if (old?.pb) drop(kind, 'b', old.pb); // the version before the last one is no longer needed by anybody
      SEEN[kind] = String(mt); return { id: 'fb', modifiedTime: String(mt) };
    },
    async setAside() { const d = await headOf(kind); if (d) await uidDoc().collection('syncBackup').doc(`${kind}_${Date.now()}`).set(d); return true; }
  });

  // the app's data, one entry per section
  let C = { mt: '', p: {}, v: {} }; // what this device last saw: version, section index, section text
  function resetCache() { C = { mt: '', p: {}, v: {} }; Object.keys(SEEN).forEach(k => delete SEEN[k]); }
  const ST = 'state2';
  const safe = (k) => k.replace(/[^\w-]/g, '_');
  FB.state = {
    async fileId() { const d = await headOf(ST); SYNC.lastMod = d ? String(d.mt) : ''; return d ? 'fb' : ''; },
    async read() {
      for (let t = 0; t < 4; t++) {
        const d = await headOf(ST); if (!d) return null;
        try {
          const data = {}, v = {};
          await Promise.all(Object.entries(d.p || {}).map(async ([k, p]) => {
            if (C.p[k]?.g === p.g && C.v[k] !== undefined) v[k] = C.v[k];
            else { const raw = await getText(ST, safe(k), p); try { v[k] = await unzip(await aesDecryptPayload(raw, pass())); } catch (e) { console.warn('[SSIRO_FB] section', k, e); return; } } // one damaged section never stops the others
            data[k] = JSON.parse(v[k]);
          }));
          C = { mt: String(d.mt), p: d.p || {}, v }; SEEN.state2 = C.mt; SYNC.lastMod = C.mt;
          return { updatedAt: d.updatedAt || 0, data };
        } catch (e) { if (!e.moved) throw e; await wait(500); }
      }
      throw new Error('busy');
    },
    async writeParts(payload, updatedAt, expect) {
      const d0 = await headOf(ST); if (String(d0?.mt || '') !== String(expect || '')) throw clash();
      const P = d0?.p || {}, put = {}, text = {}, key = pass();
      for (const k of Object.keys(payload)) {
        const t = JSON.stringify(payload[k]), h = syncHash(t); text[k] = t;
        if (P[k] && P[k].h === h) continue;
        const r = await putText(ST, safe(k), await aesEncryptPayload(await zip(t), key)); put[k] = { ...r, h, pg: P[k] ? { g: P[k].g, n: P[k].n } : null };
      }
      const keys = Object.keys(put), mt = Date.now(), p = { ...P, ...put };
      const empty = Object.keys(P).filter(k => C.p[k] && !(k in payload) && !SYNC_PARTS[k]); empty.forEach(k => delete p[k]); // he emptied this section here
      if (!keys.length && !empty.length && d0) { return { id: 'fb', modifiedTime: String(d0.mt), same: true }; }
      try { await FB.db.runTransaction(async (tx) => { const s = await tx.get(headDoc(ST)); if (String(s.exists ? s.data().mt : '') !== String(expect || '')) throw clash(); tx.set(headDoc(ST), { v: 2, mt, updatedAt, by: syncDevId(), p }); }); }
      catch (e) { keys.forEach(k => drop(ST, safe(k), put[k])); throw e; }
      keys.forEach(k => { if (P[k]?.pg) drop(ST, safe(k), P[k].pg); });
      C = { mt: String(mt), p, v: { ...C.v, ...text } }; SEEN.state2 = C.mt; SYNC.lastMod = C.mt;
      return { id: 'fb', modifiedTime: String(mt), bytes: 0 };
    }
  };
  const media = blob('media');
  FB.media = { ...media, async fileId() { const m = await media.head(); MEDIA_SYNC.lastMod = m; return m ? 'fb' : ''; }, write: (body) => media.write(body, MEDIA_SYNC.lastMod || '') };
  FB.locker = blob('locker');
  FB.presence = { async read() { return (await headOf('presence'))?.j || null; }, async write(j) { await headDoc('presence').set({ j: JSON.parse(JSON.stringify(j)), mt: Date.now() }); } };

  // ---------- live ----------
  let offs = [], timers = {};
  function unwatch() { offs.forEach(f => { try { f(); } catch (e) {} }); offs = []; Object.values(timers).forEach(clearTimeout); timers = {}; }
  const typing = () => { const a = document.activeElement; return a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && Date.now() - (window.__ssiroLastInputAt || 0) < 4000; };
  function later(kind, fn, ms = 250) { clearTimeout(timers[kind]); timers[kind] = setTimeout(() => { if (typing() || (kind !== 'locker' && typeof SYNC !== 'undefined' && SYNC.busy)) return later(kind, fn, 1500); fn(); }, ms); } // never redraw the screen under his fingers
  function start() {
    if (offs.length || !FB.active()) return;
    if (!window.__ssiroLoaded || !unlocked()) { clearTimeout(timers.start); timers.start = setTimeout(start, 1000); return; } // his data must be on screen first, else an empty app would be sent
    const pull = () => cloudSyncPull({ silent: true }).then(paint).catch(() => {});
    const on = (kind, fn) => offs.push(headDoc(kind).onSnapshot((s) => { FB.liveAt = Date.now(); FB.err = ''; paint(); if (!s.exists || s.metadata?.hasPendingWrites) return; if (String(s.data().mt) !== SEEN[kind]) later(kind, fn); }, (e) => { FB.err = String(e.code || e.message); unwatch(); paint(); if (/permission/.test(FB.err)) showRules(); else setTimeout(start, 30000); }));
    on(ST, pull); on('media', pull); on('locker', () => { try { SSIRO_Locker.cloud(); } catch (e) {} });
    pull();
    try { SSIRO_Presence.reset(); } catch (e) {}
  }

  // ---------- switch a device over ----------
  const hint = {
    async get() { try { const j = await (await driveSyncFetch(`https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${encodeURIComponent(`name='${HINT}'`)}&fields=files(id)&pageSize=1`)).json(); if (!j.files?.[0]) return null; return { id: j.files[0].id, ...(await (await driveSyncFetch(`https://www.googleapis.com/drive/v3/files/${j.files[0].id}?alt=media`)).json()) }; } catch (e) { return null; } },
    async put(id, email) { try { await driveUploadJson(id || '', HINT, JSON.stringify({ email, at: Date.now() })); } catch (e) {} }
  };
  const within = (p, ms) => Promise.race([p, wait(ms)]);
  let HINTED = null;
  FB.connect = async function () {
    const h = HINTED, u = await FB.signIn(h?.email || '');
    if (h?.email && u.email && h.email.toLowerCase() !== u.email.toLowerCase() && !confirm(T(`दूसरे डिवाइस पर ${h.email} से sync चालू है, यहाँ ${u.email} चुना गया। ऐसे दोनों का डेटा अलग रहेगा। फिर भी यही रखें?`, `The other device uses ${h.email}, here you chose ${u.email}. The two would stay separate. Keep it anyway?`))) { await FB.signOut(); throw Object.assign(new Error(T('वही Gmail चुनें: ', 'Choose the same Gmail: ') + h.email), { code: 'other' }); }
    try { await headOf(ST); } catch (e) { if (/permission/i.test(String(e.code || e.message))) { await FB.signOut(); showRules(); throw Object.assign(new Error(T('Firebase के नियम (Rules) लगाने बाकी हैं', 'Firebase rules are not set yet')), { code: 'rules' }); } throw e; }
    if (!FB.enabled()) {
      // the newest Drive copy first, then a safety copy of this device, then over to Firebase
      try { if (hasSyncAccount()) await within(cloudSyncPullData({ silent: true }), 25000); } catch (e) {}
      for (let i = 0; i < 40 && SYNC.busy; i++) await wait(500);
      try { await idbPutKey('ssiro_before_firebase', { at: Date.now(), data: syncStripSec(syncPayload()) }); } catch (e) {}
      FB.setEnabled(true);
      setSyncMeta({ synced: false, remoteMod: '', pushedAt: 0, at: Date.now(), seen: null, base: null }); setMMeta({ synced: false, remoteMod: '', pushedAt: 0 });
      SYNC.err = ''; SYNC.authBad = false; SYNC.blocked = false; SYNC_TOK.at = '';
    }
    if (!h || !h.email) hint.put(h?.id, u.email);
    await cloudSyncPull({ silent: true });
    start(); paint(); try { SSIRO_Locker.cloud(); } catch (e) {}
    if (SYNC.err) throw new Error(SYNC.err);
    return u;
  };
  FB.status = () => !FB.enabled() ? 'off' : !FB.ready ? 'wait' : !FB.user ? 'login' : FB.err || (typeof SYNC !== 'undefined' && SYNC.err) ? 'error' : !navigator.onLine ? 'offline' : SYNC.okAt ? 'live' : 'wait';
  function paint() { try { ssiroPaintFbBtn(); } catch (e) {} try { paintSyncBtn(); } catch (e) {} ask(); }

  function showRules() {
    try {
      openModal('Firebase rules', `<div class="space-y-3 text-xs text-ink"><ol class="list-decimal pl-4 space-y-1"><li>${T('नीचे Copy दबाएँ', 'Press Copy below')}</li><li>${T('Firebase खोलें, जो लिखा है उसे हटाकर यह पेस्ट करें', 'Open Firebase, replace what is there with this')}</li><li>${T('Publish दबाएँ, फिर यहाँ दोबारा साइन इन करें', 'Press Publish, then sign in here again')}</li></ol><pre class="lk-pre">${esc(RULES)}</pre><div class="ak-btn-row"><button type="button" class="ak-btn ak-btn-dark" data-fb="copyrules">Copy</button><a class="ak-btn" target="_blank" rel="noopener noreferrer" href="https://console.firebase.google.com/project/${CFG.projectId}/firestore/rules">Open Firebase</a></div></div>`);
    } catch (e) {}
  }

  // ---------- one card until this device is connected ----------
  const SKIP = 'ssiro_fb_ask';
  const unlocked = () => !document.documentElement.classList.contains('ssiro-auth-locked') && (typeof VAULT_READY === 'undefined' || VAULT_READY);
  function ask() {
    const el = document.getElementById('fbAsk'), want = unlocked() && FB.ready && !FB.active() && navigator.onLine && Date.now() - Number(localStorage.getItem(SKIP) || 0) > (FB.enabled() ? 3600000 : 86400000) && document.getElementById('modalBackdrop')?.classList.contains('hidden') !== false;
    if (!want) { el?.remove(); return; }
    const line = HINTED?.email ? T('वही Gmail चुनें: ', 'Choose the same Gmail: ') + HINTED.email : T('दोनों डिवाइस पर एक ही Gmail चुनें', 'Choose the same Gmail on both devices');
    if (el) { const h = el.querySelector('[data-fb-hint]'); if (h.textContent !== line) h.textContent = line; return; }
    const d = document.createElement('div'); d.id = 'fbAsk'; d.className = 'fb-ask';
    d.innerHTML = `<div class="fb-ask-t"><b>${T('फ़ोन और PC का डेटा एक रखें', 'Keep phone and PC the same')}</b><span data-fb-hint>${esc(line)}</span></div><div class="fb-ask-b"><button type="button" class="ak-btn ak-btn-dark" data-fb="connect">Continue with Google</button><button type="button" class="ak-btn" data-fb="later" aria-label="Later">✕</button></div>`;
    document.body.appendChild(d);
  }
  async function connectClick(b) {
    const t = b?.textContent; if (b) { b.disabled = true; b.textContent = T('जुड़ रहा है…', 'Connecting…'); }
    try { const u = await FB.connect(); showToast(T(`Sync चालू: ${u.email}`, `Sync is on: ${u.email}`)); try { renderAll(); } catch (e) {} }
    catch (e) { const c = String(e.code || ''); if (!/popup-closed|cancelled|^closed$|rules/.test(c)) showToast(/popup-blocked/.test(c) ? T('ब्राउज़र ने विंडो रोकी, इस साइट के लिए popup चालू करें', 'The browser blocked the window: allow pop-ups for this site') : String(e.message || e).slice(0, 160), 'error'); }
    if (b && b.isConnected) { b.disabled = false; b.textContent = t; }
    paint();
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-fb]'); if (!b) return; const a = b.getAttribute('data-fb');
    if (a === 'connect') connectClick(b);
    else if (a === 'later') { try { localStorage.setItem(SKIP, String(Date.now())); } catch (x) {} document.getElementById('fbAsk')?.remove(); }
    else if (a === 'copyrules') copyText(RULES, 'Copied');
    else if (a === 'backup') { b.disabled = true; window.SSIRO_Backup.run(true).then(() => showToast(T('Drive पर बैकअप हो गया', 'Backed up to Drive')), (x) => showToast(String(x.message || x).slice(0, 140), 'error')).finally(() => { b.disabled = false; try { renderAll(); } catch (y) {} }); }
    else if (a === 'restore') window.SSIRO_Backup.choose();
    else if (a === 'restoreone') { if (!confirm(T('इस बैकअप से जो अभी नहीं है, वह वापस जुड़ जाएगा। अभी का कुछ नहीं मिटेगा। आगे बढ़ें?', 'What is missing now comes back from this backup. Nothing of today is deleted. Go on?'))) return; b.disabled = true; window.SSIRO_Backup.restore(b.getAttribute('data-id')).then(() => { closeModal(); showToast(T('बैकअप वापस आ गया', 'Backup restored')); }, (x) => { b.disabled = false; showToast(String(x.message || x).slice(0, 140), 'error'); }); }
  });

  // ---------- Google Drive: a backup, never a second truth ----------
  const BK = 'ssiro_drive_backup_at';
  const bkKey = () => { const c = String(state.oauth?.clientId || DEFAULT_OAUTH_CLIENT_ID || '').trim(); if (!c) throw new Error('login'); return `ssiro-backup|${c}`; };
  const canDrive = () => { try { return !!(syncAuth().rt || (state.oauth?.connected && state.oauth?.accessToken) || syncHomeCh()); } catch (e) { return false; } };
  const files = async () => ((await (await driveSyncFetch(`https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${encodeURIComponent("name contains 'ssiro_backup_'")}&orderBy=modifiedTime%20desc&fields=files(id,name,modifiedTime,size)&pageSize=20`)).json()).files || []);
  window.SSIRO_Backup = {
    last: () => Number(localStorage.getItem(BK) || 0), can: canDrive,
    async run() { // one copy per weekday: seven days back, always the same seven files
      if (!canDrive()) throw new Error(T('Google लॉगिन चाहिए', 'Sign in to Google first'));
      const d = syncStripSec(syncPayload()); // no keys and no logins in the backup
      let locker = null; try { await SSIRO_Locker.loaded; locker = SSIRO_Locker.data(); } catch (e) {}
      const name = `ssiro_backup_${new Date().getDay()}.json`, old = (await files()).find(f => f.name === name);
      await driveUploadJson(old ? old.id : '', name, JSON.stringify({ at: Date.now(), enc: await aesEncryptPayload(await zip(JSON.stringify({ data: d, locker })), bkKey()) }));
      localStorage.setItem(BK, String(Date.now()));
    },
    async choose() {
      try { const L = await files(); openModal('Drive backup', `<div class="ak-list">${L.map(f => `<div class="ak-line"><span class="min-w-0">${esc(new Date(f.modifiedTime).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }))}</span><button type="button" class="ak-btn ak-btn-sm" data-fb="restoreone" data-id="${esc(f.id)}">Restore</button></div>`).join('') || `<div class="ak-sub">${T('अभी कोई बैकअप नहीं', 'No backup yet')}</div>`}</div>`); }
      catch (e) { showToast(T('Drive नहीं खुली: ', 'Drive did not open: ') + String(e.message || e).slice(0, 90), 'error'); }
    },
    async restore(id) {
      const j = await (await driveSyncFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}?alt=media`)).json();
      const b = JSON.parse(await unzip(await aesDecryptPayload(j.enc, bkKey())));
      syncJoin(b.data || {}, 'L'); // adds what is missing, today's version wins
      if (b.locker) await SSIRO_Locker.importText(JSON.stringify({ ssiro_locker_backup: 1, data: b.locker }), true);
      saveStateNow(); cloudSyncMarkDirty(); renderAll();
    }
  };
  setInterval(() => { if (FB.active() && canDrive() && navigator.onLine && Date.now() - window.SSIRO_Backup.last() > 86400000 && !(FB.bkTry > Date.now() - 3600000)) { FB.bkTry = Date.now(); window.SSIRO_Backup.run().catch(() => {}); } }, 300000);

  // the SDK loads a moment after the app is on screen
  setTimeout(() => FB.init().then(async () => { if (!FB.user) { try { if (hasSyncAccount() || canDrive()) HINTED = await hint.get(); } catch (e) {} } ask(); }), FB.enabled() ? 50 : 3500);
  setInterval(() => { ask(); if (offs.length && !unlocked()) unwatch(); else start(); }, 20000);
  window.addEventListener('online', () => { if (FB.active()) { unwatch(); start(); } });
})();
