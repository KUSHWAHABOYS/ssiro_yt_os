/* ===== SSIRO Presence (v231): phone + PC work as one =====
   Google's YouTube quota is ONE per Cloud project, and phone + PC are separate browsers. Before this,
   each device counted its own quota and each ran every 24x7 job, so the same work was done twice and a
   video's title could be changed twice.
   Now every device writes a tiny, plain status file in the Drive app folder (same Google account as
   Drive Sync, nothing secret in it) once a minute:
     - which devices are open (phone / PC), and
     - how much YouTube quota each one spent today, and
     - a lease: the ONE device that runs the 24x7 jobs. A PC wins over a phone; a device that stops
       writing for 4 minutes (closed, phone locked) hands over to the next one.
   Without a Drive Sync account nothing changes (one device = it runs everything).
   API: SSIRO_Presence.status() · beat() */
(function () {
  if (window.SSIRO_Presence) return;
  const FILE = 'ssiro_presence.json';
  const BEAT_MS = 60000, FRESH_MS = 4 * 60000, KEEP_DAYS = 30;
  const L = () => (window.SSIRO_Progress && SSIRO_Progress.lang && SSIRO_Progress.lang() === 'en') ? 'en' : 'hi';
  const P = { fileId: '', busy: false, readAt: 0, startAt: Date.now(), mine: false, holder: null, devices: {}, err: '', confirmT: null };

  const me = () => { try { return syncDevId(); } catch (e) { return 'dev'; } };
  const myKind = () => { try { return (window.SSIRO_Device && SSIRO_Device.kind && SSIRO_Device.kind()) || 'desktop'; } catch (e) { return 'desktop'; } };
  const rank = (k) => (k === 'desktop' ? 0 : k === 'tablet' ? 1 : 2); // lower = preferred runner
  const kindName = (k) => (k === 'desktop' ? 'PC' : k === 'tablet' ? (L() === 'en' ? 'tablet' : 'टैबलेट') : (L() === 'en' ? 'phone' : 'फ़ोन'));
  const syncOn = () => { try { return typeof hasSyncAccount === 'function' && hasSyncAccount() && !(typeof SYNC !== 'undefined' && SYNC.authBad && Date.now() - (SYNC.badAt || 0) < 10 * 60000); } catch (e) { return false; } };

  // ---------- pure decision (tested in node) ----------
  // pres = { devices: {id:{kind,at,since}}, lease: {dev, at} }; returns the device id that should run the jobs
  function pickRunner(pres, now) {
    const devs = (pres && pres.devices) || {};
    const fresh = Object.entries(devs).filter(([, d]) => d && now - (d.at || 0) < FRESH_MS);
    if (!fresh.length) return '';
    const lease = pres.lease || null;
    const holder = lease && devs[lease.dev] && now - (devs[lease.dev].at || 0) < FRESH_MS && now - (lease.at || 0) < FRESH_MS ? lease.dev : '';
    const best = fresh.slice().sort((a, b) => rank(a[1].kind) - rank(b[1].kind) || (a[1].since || 0) - (b[1].since || 0) || (a[0] < b[0] ? -1 : 1))[0][0];
    if (!holder) return best;
    // a fresh PC takes the work from a phone/tablet; otherwise the current holder keeps it (no ping-pong)
    return rank(devs[best].kind) < rank(devs[holder].kind) ? best : holder;
  }
  // other devices' quota today, summed
  function othersQuota(pres, myId, day) {
    const o = { used: 0, lanes: {}, exhaustedUntil: 0, devices: 0, limit: 0, limitAt: 0 };
    Object.entries((pres && pres.devices) || {}).forEach(([id, d]) => {
      if (id === myId || !d || !d.quota || d.quota.day !== day) return;
      o.devices++; o.used += Number(d.quota.used) || 0;
      Object.entries(d.quota.lanes || {}).forEach(([l, n]) => { o.lanes[l] = (o.lanes[l] || 0) + (Number(n) || 0); });
      o.exhaustedUntil = Math.max(o.exhaustedUntil, Number(d.quota.exhaustedUntil) || 0);
      if ((d.quota.limitAt || 0) > o.limitAt) { o.limitAt = d.quota.limitAt; o.limit = d.quota.limit; }
    });
    return o;
  }

  // ---------- Drive file ----------
  async function fileId() {
    if (P.fileId) return P.fileId;
    const q = encodeURIComponent(`name='${FILE}'`);
    const j = await (await driveSyncFetch(`https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id)&orderBy=createdTime&pageSize=1`)).json();
    P.fileId = (j.files && j.files[0] && j.files[0].id) || '';
    return P.fileId;
  }
  const fb = () => { try { return SSIRO_FB.active(); } catch (e) { return false; } }; // v271: on Firebase the status lives there, not in Drive
  async function read() {
    if (fb()) { const j = await SSIRO_FB.presence.read(); return { devices: (j && j.devices) || {}, lease: (j && j.lease) || null }; }
    const id = await fileId();
    if (!id) return { devices: {}, lease: null };
    try {
      const j = await (await driveSyncFetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`)).json();
      return { devices: (j && j.devices) || {}, lease: (j && j.lease) || null };
    } catch (e) {
      if (/drive 404/.test(String(e && e.message))) { P.fileId = ''; return { devices: {}, lease: null }; }
      throw e;
    }
  }
  async function write(pres) {
    if (fb()) return SSIRO_FB.presence.write(pres);
    const f = await driveUploadJson(P.fileId, FILE, JSON.stringify(pres));
    if (f && f.id) P.fileId = f.id;
  }

  function quotaDay() { try { return SSIRO_Quota.localReport().day; } catch (e) { return ''; } }
  function jobRuns() {
    try { const j = SSIRO_24x7.status().jobs || {}; const o = {}; Object.entries(j).forEach(([k, v]) => { if (v && v.last) o[k] = v.last; }); return o; } catch (e) { return {}; }
  }

  async function beat() {
    if (P.busy) return;
    if (!syncOn()) { P.readAt = 0; return; }
    P.busy = true;
    try {
      const now = Date.now(), id = me();
      const pres = await read();
      const prev = pres.devices[id] || {};
      pres.devices[id] = {
        kind: myKind(), at: now, since: prev.since && now - prev.at < FRESH_MS ? prev.since : now,
        app: /Electron\//.test(navigator.userAgent) ? 'exe' : 'web', visible: !document.hidden,
        quota: (window.SSIRO_Quota && SSIRO_Quota.localReport) ? SSIRO_Quota.localReport() : null,
        runs: jobRuns()
      };
      Object.keys(pres.devices).forEach(k => { if (now - (pres.devices[k].at || 0) > KEEP_DAYS * 86400000) delete pres.devices[k]; });
      const runner = pickRunner(pres, now);
      const wasMine = P.mine;
      if (runner === id) pres.lease = { dev: id, at: now };
      await write(pres);
      P.devices = pres.devices; P.readAt = Date.now(); P.err = '';
      try { window.SSIRO_Quota && SSIRO_Quota.setRemote(othersQuota(pres, id, quotaDay())); } catch (e) {}
      if (runner === id && !wasMine) {
        // taking over: check a moment later that no other device wrote its own lease at the same time
        clearTimeout(P.confirmT);
        P.holder = null;
        P.confirmT = setTimeout(async () => {
          try {
            const again = await read();
            if (again.lease && again.lease.dev === id) { P.mine = true; P.holder = id; adoptRuns(again, id); }
            else { P.mine = false; P.holder = again.lease ? again.lease.dev : null; }
          } catch (e) { P.mine = false; }
          paint();
        }, 6000);
      } else {
        P.mine = runner === id;
        P.holder = runner || null;
      }
    } catch (e) {
      P.err = String((e && e.message) || e).slice(0, 80);
    }
    P.busy = false;
    paint();
  }
  // the new runner learns when the other device last ran each job, so a job just done there is not repeated here
  function adoptRuns(pres, myId) {
    try {
      const other = {};
      Object.entries(pres.devices || {}).forEach(([k, d]) => { if (k !== myId && d && d.runs) Object.entries(d.runs).forEach(([j, t]) => { other[j] = Math.max(other[j] || 0, Number(t) || 0); }); });
      if (SSIRO_24x7.adoptRuns) SSIRO_24x7.adoptRuns(other);
    } catch (e) {}
  }
  function paint() { try { window.SSIRO_24x7 && SSIRO_24x7.paintCard(); } catch (e) {} }

  // ---------- gate for the 24x7 runner ----------
  function gate() {
    if (!syncOn()) return { ok: true };
    const now = Date.now();
    if (!P.readAt) {
      // first minute and a half: wait for the first check, so two devices never both start
      if (now - P.startAt < 90000) return { ok: false, label: { hi: 'डिवाइस जाँच रहा है', en: 'Checking devices' } };
      return { ok: true }; // Drive not reachable: this device works alone (as before)
    }
    if (now - P.readAt > 6 * 60000) return { ok: true }; // lost touch with Drive for long: don't stop the work
    if (P.mine) return { ok: true };
    const h = P.holder && P.devices[P.holder];
    if (!h) return { ok: false, label: { hi: 'डिवाइस जाँच रहा है', en: 'Checking devices' } };
    const n = kindName(h.kind);
    return { ok: false, label: { hi: `${n} पर चल रहा है`, en: `Running on ${n}` } };
  }

  function start() {
    try { if (window.SSIRO_24x7 && SSIRO_24x7.setGate) SSIRO_24x7.setGate(gate); } catch (e) {}
    setTimeout(beat, 4000);
    setInterval(beat, BEAT_MS);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(beat, 1500); });
    window.addEventListener('online', () => setTimeout(beat, 2000));
  }

  window.SSIRO_Presence = { reset: () => { P.fileId = ''; P.readAt = 0; P.devices = {}; P.mine = false; P.holder = null; setTimeout(beat, 3000); }, me, beat, gate, pickRunner, othersQuota, status: () => ({ mine: P.mine, holder: P.holder, devices: JSON.parse(JSON.stringify(P.devices)), readAt: P.readAt, err: P.err }) };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
