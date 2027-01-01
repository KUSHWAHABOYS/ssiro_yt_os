// ============================================================================
// SSIRO YT OS — FIREBASE BACKEND (persistent Google login + Firestore sync)
// ----------------------------------------------------------------------------
// Additive & OFF by default. When the user turns it On (localStorage flag) and
// signs in, phone/PC sync runs through their own Firestore project instead of
// Google Drive. The cloud only ever stores the SAME AES-encrypted blob the app
// already used for Drive — Firestore (Google) cannot read it. If Firebase is
// off or unavailable, nothing changes: Drive sync keeps working exactly as before.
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
  const SDK = '10.14.1';
  const BACKEND_KEY = 'ssiro_sync_backend';

  const FB = window.SSIRO_FB = { ready: false, user: null, cfg: CFG, err: '' };
  FB.enabled = () => { try { return localStorage.getItem(BACKEND_KEY) === 'firebase'; } catch (e) { return false; } };
  FB.active = () => !!(FB.ready && FB.user && FB.enabled());
  FB.setEnabled = (on) => { try { localStorage.setItem(BACKEND_KEY, on ? 'firebase' : 'drive'); } catch (e) {} };

  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src; s.async = true;
      s.onload = res; s.onerror = () => rej(new Error('load ' + src));
      document.head.appendChild(s);
    });
  }

  let initP = null;
  FB.init = function () {
    if (initP) return initP;
    initP = (async () => {
      if (!(window.firebase && window.firebase.apps)) {
        await loadScript(`https://www.gstatic.com/firebasejs/${SDK}/firebase-app-compat.js`);
        await loadScript(`https://www.gstatic.com/firebasejs/${SDK}/firebase-auth-compat.js`);
        await loadScript(`https://www.gstatic.com/firebasejs/${SDK}/firebase-firestore-compat.js`);
      }
      if (!firebase.apps.length) firebase.initializeApp(CFG);
      FB.auth = firebase.auth();
      FB.db = firebase.firestore();
      try { await FB.auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL); } catch (e) {}
      try { await FB.db.enablePersistence({ synchronizeTabs: true }); } catch (e) {} // offline cache
      FB.auth.onAuthStateChanged((u) => {
        FB.user = u || null; FB.ready = true;
        try { if (typeof paintSyncBtn === 'function') paintSyncBtn(); } catch (e) {}
        try { if (typeof window.ssiroPaintFbBtn === 'function') window.ssiroPaintFbBtn(); } catch (e) {}
        if (u && FB.enabled()) {
          try { if (typeof cloudSyncMarkDirty === 'function') {} } catch (e) {}
          try { if (typeof cloudSyncPull === 'function') cloudSyncPull({ silent: true }).then(() => { try { renderAll(); } catch (e) {} }).catch(() => {}); } catch (e) {}
        }
      });
      // finish a redirect sign-in (mobile)
      try { await FB.auth.getRedirectResult(); } catch (e) {}
      return FB;
    })().catch((e) => { FB.err = String(e && e.message || e); FB.ready = true; console.warn('[SSIRO_FB] init failed', e); return FB; });
    return initP;
  };

  FB.signIn = async function () {
    await FB.init();
    if (!FB.auth) throw new Error(FB.err || 'Firebase not ready');
    const prov = new firebase.auth.GoogleAuthProvider();
    prov.setCustomParameters({ prompt: 'select_account' });
    try {
      const r = await FB.auth.signInWithPopup(prov);
      return r.user;
    } catch (e) {
      // popups are often blocked on phones → fall back to redirect
      if (e && /popup|blocked|cancelled|closed/i.test(String(e.code || e.message))) {
        await FB.auth.signInWithRedirect(prov);
        return null;
      }
      throw e;
    }
  };
  FB.signOut = async function () { try { await FB.auth && FB.auth.signOut(); } catch (e) {} };

  // ---- storage backend: one AES-encrypted JSON blob per kind, chunked under Firestore's 1 MiB limit ----
  const CHUNK = 700000;
  const uidDoc = () => FB.db.collection('users').doc(FB.user.uid);
  const mainDoc = (kind) => uidDoc().collection('sync').doc(kind);

  async function readBlob(kind) {
    const snap = await mainDoc(kind).get();
    if (!snap.exists) return null;
    const d = snap.data() || {};
    let body = d.body || '';
    if (d.chunks) {
      const parts = [];
      for (let i = 0; i < d.chunks; i++) {
        const cs = await mainDoc(kind).collection('parts').doc(String(i)).get();
        parts.push((cs.data() || {}).c || '');
      }
      body = parts.join('');
    }
    if (!body) return null;
    try { return JSON.parse(body); } catch (e) { return null; }
  }
  async function writeBlob(kind, body) {
    const mt = Date.now();
    if (body.length <= CHUNK) {
      await mainDoc(kind).set({ body, chunks: 0, mt, updatedAt: mt });
    } else {
      const n = Math.ceil(body.length / CHUNK);
      for (let i = 0; i < n; i++) {
        await mainDoc(kind).collection('parts').doc(String(i)).set({ c: body.slice(i * CHUNK, (i + 1) * CHUNK) });
      }
      await mainDoc(kind).set({ body: '', chunks: n, mt, updatedAt: mt });
    }
    return { id: 'fb', modifiedTime: String(mt) };
  }
  async function setAside(kind) {
    try {
      const s = await mainDoc(kind).get();
      if (s.exists) {
        const ref = uidDoc().collection('syncBackup').doc(kind + '_' + Date.now()), n = (s.data() || {}).chunks || 0;
        for (let i = 0; i < n; i++) { const c = await mainDoc(kind).collection('parts').doc(String(i)).get(); if (c.exists) await uidDoc().collection('syncBackup').doc(ref.id + '_part' + i).set(c.data()); } // v269: long copies are kept whole
        await ref.set(s.data());
      }
    } catch (e) {}
    return true;
  }

  FB.state = {
    fileId: async () => { const s = await mainDoc('state').get(); try { SYNC.lastMod = s.exists ? String((s.data() || {}).mt || '') : ''; } catch (e) {} return s.exists ? 'fb' : ''; },
    read: () => readBlob('state'),
    write: (body) => writeBlob('state', body),
    setAside: () => setAside('state')
  };
  FB.media = {
    fileId: async () => { const s = await mainDoc('media').get(); try { MEDIA_SYNC.lastMod = s.exists ? String((s.data() || {}).mt || '') : ''; } catch (e) {} return s.exists ? 'fb' : ''; },
    read: () => readBlob('media'),
    write: (body) => writeBlob('media', body),
    setAside: () => setAside('media')
  };

  FB.locker = { // Video Locker: its own copy, apart from the daily sync
    head: async () => { const s = await mainDoc('locker').get(); return s.exists ? String((s.data() || {}).mt || '') : ''; },
    read: () => readBlob('locker'),
    write: (body) => writeBlob('locker', body),
    setAside: () => setAside('locker')
  };

  // Only touch the network/SDK when the user has actually chosen Firebase.
  if (FB.enabled()) FB.init();
})();
