/* ===== SSIRO YouTube API quota budget (shared by every part of the app) =====
   YouTube gives each Google Cloud project a daily quota (default 10,000 units, reset at midnight
   Pacific time = 1:30 PM IST in winter, 12:30 PM IST in summer). Every YouTube Data API call in the
   app goes through window.fetch, so this file wraps fetch once and:
     - counts units per Cloud project, per lane and per channel (saved in localStorage per quota day)
     - keeps a reserve for live work and for your own clicks; background jobs stop at their share:
         live (chat polling, bot)  >  manual (your clicks)  >  upload (new-upload autopilot)
         >  background (daily fix, comment monitor, scans)
     - answers quotaExceeded from Google with one clear message and no more calls until reset
     - serves repeated identical reads from a short cache (no units spent)
   Callers can tag a call with fetch(url, { ..., ssiroLane: 'background' }) and can ask first with
   SSIRO_Quota.canSpend(units, lane). Nothing here throws. */
(function () {
  if (window.SSIRO_Quota) return;
  const LS = 'ssiro_yt_quota_v1';
  const MANUAL_RESERVE = 1000, UPLOAD_RESERVE = 700, CACHE_MS = 60000;
  const LANES = ['live', 'manual', 'upload', 'background'];
  const LANE_TXT = {
    live: { hi: 'लाइव', en: 'Live' }, manual: { hi: 'आपके काम', en: 'Your actions' },
    upload: { hi: 'नए अपलोड', en: 'New uploads' }, background: { hi: 'डेली फ़िक्स/कमेंट/स्कैन', en: 'Daily fix/comments/scans' }
  };
  const LANE_COL = { live: '#E63946', manual: '#52525B', upload: '#0EA5E9', background: '#F59E0B' };
  const tr = (x) => (window.SSIRO_Progress && SSIRO_Progress.t) ? SSIRO_Progress.t(x) : (x && typeof x === 'object' ? x.hi : String(x ?? ''));
  const L = () => (window.SSIRO_Progress && SSIRO_Progress.lang && SSIRO_Progress.lang() === 'en') ? 'en' : 'hi';
  const en0 = () => L() === 'en';
  const nf = (n) => Math.round(n).toLocaleString('en-IN');

  // ---------- units per call (YouTube Data API v3 quota table, as published Dec 2026) ----------
  const SEARCH_DAY = 100;
  function costOf(method, path) {
    const p = path.replace(/^\/+/, '').split('?')[0];
    const res = p.split('/')[0] === 'liveChat' ? 'liveChat/' + (p.split('/')[1] || '') : p.split('/')[0];
    const m = (method || 'GET').toUpperCase();
    if (m === 'GET') {
      if (res === 'search') return 1;                            // own bucket: 100 searches a day (SEARCH_DAY)
      if (res === 'captions') return p.includes('/') ? 200 : 50; // download : list
      if (res === 'liveChat/messages') return 5;
      if (res === 'liveChat/moderators') return 50;
      return 1;
    }
    if (res === 'videos' && m === 'POST') return 1;              // upload: own bucket, 100 a day
    if (res === 'captions') return m === 'DELETE' ? 50 : 400;
    if (res === 'liveChat/bans' || res === 'liveChat/moderators') return 200;
    if (res === 'liveChat/messages') return 20;
    if (res === 'liveBroadcasts' || res === 'liveStreams') return 1;
    return 50; // update / insert / delete / rate / thumbnails.set / setModerationStatus
  }

  // ---------- quota day (Pacific) ----------
  function ptParts(t = Date.now()) {
    const f = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
    const o = {}; f.formatToParts(new Date(t)).forEach(x => { o[x.type] = x.value; });
    return o;
  }
  const ptDay = () => { const o = ptParts(); return `${o.year}-${o.month}-${o.day}`; };
  function msToReset() {
    const o = ptParts(), secs = (+o.hour) * 3600 + (+o.minute) * 60 + (+o.second);
    return Math.max(1000, (86400 - secs) * 1000 - (Date.now() % 1000));
  }
  function resetText() {
    const at = new Date(Date.now() + msToReset());
    const time = at.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', hour12: true });
    const sameDay = at.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) === new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    return L() === 'en' ? `${sameDay ? 'today' : 'tomorrow'} ${time} IST` : `${sameDay ? 'आज' : 'कल'} ${time} IST`;
  }

  // ---------- store ----------
  let S = null, saveT = null;
  // v231: other devices (phone / PC) spend from the same Google quota. 02h-presence.js reports their
  // count for today here, so every device stops at the same real total.
  let REMOTE = { day: '', used: 0, lanes: {}, exhaustedUntil: 0, devices: 0 };
  const remote = () => (REMOTE.day === ptDay() ? REMOTE : { used: 0, lanes: {}, exhaustedUntil: 0, devices: 0 });
  const totalUsed = (p, pid) => p.used + (pid === 'oauth' ? remote().used : 0);
  const totalLane = (p, pid, l) => (p.lanes[l] || 0) + (pid === 'oauth' ? (remote().lanes[l] || 0) : 0);
  const exhausted = (p, pid) => { const u = Math.max(p.exhaustedUntil || 0, pid === 'oauth' ? (remote().exhaustedUntil || 0) : 0); return u && Date.now() < u; };
  function load() {
    if (S && S.day === ptDay()) return S;
    let old = null;
    try { old = JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) {}
    const day = ptDay();
    S = (old && old.day === day) ? old : { day, limit: (old && old.limit) || 10000, projects: {}, hist: (old && old.hist) || [] };
    if (old && old.day !== day && old.projects) { // keep a short history for the "typical day" line
      const used = Object.values(old.projects).reduce((a, p) => a + (p.used || 0), 0);
      S.hist = [...(old.hist || []), { day: old.day, used }].slice(-14);
    }
    return S;
  }
  function save() { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) {} }, 400); }
  function proj(pid) {
    const s = load();
    if (!s.projects[pid]) s.projects[pid] = { used: 0, lanes: {}, chans: {}, calls: 0, blocked: 0, exhaustedUntil: 0 };
    return s.projects[pid];
  }
  const limit = () => Math.max(1000, Number(load().limit) || 10000);
  function liveReserve() {
    try { const b = Number(state?.ssiroSmart?.quotaBudget) || 3000; return Math.min(b, limit() * 0.4); } catch (e) { return 3000; }
  }
  // the most a lane may bring today's total up to
  function capFor(lane, pid = 'oauth') {
    const p = proj(pid), lim = limit();
    const liveLeft = Math.max(0, liveReserve() - totalLane(p, pid, 'live'));
    if (lane === 'live') return lim - 50;
    if (lane === 'manual') return lim - liveLeft * 0.5 - 50;
    if (lane === 'upload') return lim - liveLeft - MANUAL_RESERVE;
    return lim - liveLeft - MANUAL_RESERVE - UPLOAD_RESERVE; // background
  }
  function canSpend(units = 1, lane = 'manual', pid = 'oauth') {
    const p = proj(pid);
    if (exhausted(p, pid)) return false;
    return totalUsed(p, pid) + (Number(units) || 0) <= capFor(LANES.includes(lane) ? lane : 'manual', pid);
  }

  // ---------- who / which project ----------
  const listeners = new Set();
  let notifyT = null;
  function notify() { clearTimeout(notifyT); notifyT = setTimeout(() => { listeners.forEach(f => { try { f(); } catch (e) {} }); refreshMeters(); }, 150); }
  function authOf(init) {
    const h = init && init.headers; if (!h) return '';
    const v = (typeof Headers !== 'undefined' && h instanceof Headers) ? h.get('Authorization') : (h.Authorization || h.authorization);
    return String(v || '');
  }
  function projectOf(url, auth) {
    if (/^Bearer /.test(auth)) return 'oauth';
    const k = (url.match(/[?&]key=([^&]+)/) || [])[1];
    return k ? 'key:' + decodeURIComponent(k).slice(-4) : 'oauth';
  }
  function channelOf(auth) {
    try {
      const tok = auth.replace(/^Bearer /, '');
      if (!tok) return 'api-key';
      if (state?.ssiroSmart?.botToken && tok === state.ssiroSmart.botToken) return 'bot';
      const c = (state.savedChannels || []).find(x => x && x.accessToken === tok);
      if (c) return c.id;
      if (tok === state?.oauth?.accessToken) return state.selectedChannel || 'main';
    } catch (e) {}
    return 'main';
  }
  function chName(id) {
    if (id === 'bot') return 'Bot';
    if (id === 'api-key') return 'API key';
    try { return ((state.savedChannels || []).find(c => c.id === id)?.title) || (id === state.selectedChannel ? state.oauth.channelTitle : '') || 'Channel'; } catch (e) { return 'Channel'; }
  }
  function record(pid, lane, ch, units) {
    const p = proj(pid);
    p.used += units; p.calls++;
    p.lanes[lane] = (p.lanes[lane] || 0) + units;
    p.chans[ch] = (p.chans[ch] || 0) + units;
    save(); notify();
  }

  // ---------- short read cache (identical GET within a minute costs nothing) ----------
  const cache = new Map(), inflight = new Map();
  const cacheable = (path) => !/^(liveChat|liveBroadcasts|captions)/.test(path);

  let warnedAt = 0;
  function warn(msg) {
    if (Date.now() - warnedAt < 60000) return; warnedAt = Date.now();
    try { if (typeof showToast === 'function') showToast(msg, 'error'); } catch (e) {}
    try { if (typeof addLog === 'function') addLog('YouTube Quota', msg); } catch (e) {}
  }
  function fakeError(msg, reason) {
    const body = JSON.stringify({ error: { code: 403, message: msg, errors: [{ reason, message: msg, domain: 'ssiro' }] } });
    return new Response(body, { status: 403, headers: { 'Content-Type': 'application/json' } });
  }
  function blockMsg(lane, pid) {
    const p = proj(pid);
    if (exhausted(p, pid))
      return L() === 'en' ? `YouTube daily quota is used up — calls resume ${resetText()}` : `YouTube का आज का कोटा खत्म — ${resetText()} के बाद फिर चलेगा`;
    if (lane === 'background' || lane === 'upload')
      return L() === 'en' ? `Background YouTube work paused for today to keep quota for live and your actions (resets ${resetText()})` : `लाइव और आपके काम के लिए कोटा बचाने को बैकग्राउंड YouTube काम आज के लिए रुका (${resetText()} पर रीसेट)`;
    return L() === 'en' ? `Quota kept for live — this action would use it up (resets ${resetText()})` : `यह काम लाइव के लिए बचा कोटा खा जाता, इसलिए रोका (${resetText()} पर रीसेट)`;
  }

  const realFetch = window.fetch.bind(window);
  window.fetch = async function (input, init) {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    const m = url.match(/^https:\/\/(?:www|youtube)\.googleapis\.com\/(upload\/)?youtube\/v3\/([^?#]*)/);
    if (!m) return realFetch(input, init);
    let sent = false;
    try {
      const method = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
      const path = m[2];
      const units = costOf(method, path);
      const auth = authOf(init);
      const pid = projectOf(url, auth);
      let lane = init && init.ssiroLane;
      if (!LANES.includes(lane)) lane = /^(liveChat|liveBroadcasts|liveStreams)/.test(path) ? 'live' : 'manual';
      const key = method === 'GET' && cacheable(path) ? url + '|' + auth.slice(-16) : '';
      if (key) {
        const c = cache.get(key);
        if (c && Date.now() - c.at < CACHE_MS) return new Response(c.body, { status: 200, headers: { 'Content-Type': 'application/json' } });
        if (inflight.has(key)) { const b = await inflight.get(key).catch(() => null); if (b !== null) return new Response(b, { status: 200, headers: { 'Content-Type': 'application/json' } }); }
      } else if (method !== 'GET') cache.clear(); // a write makes cached reads stale
      const isSearch = method === 'GET' && path.split('/')[0] === 'search';
      if (isSearch && ((proj(pid).search || 0) >= SEARCH_DAY || (proj(pid).searchUntil || 0) > Date.now())) {
        const msg = L() === 'en' ? `Today's 100 YouTube searches are used up (resets ${resetText()})` : `आज की 100 YouTube सर्च पूरी (${resetText()} पर रीसेट)`;
        warn(msg); return fakeError(msg, 'ssiroQuotaBudget');
      }
      if (!canSpend(units, lane, pid)) {
        proj(pid).blocked++; save(); notify();
        const msg = blockMsg(lane, pid); warn(msg);
        return fakeError(msg, 'ssiroQuotaBudget');
      }
      const clean = init ? { ...init } : init; if (clean) delete clean.ssiroLane;
      let done;
      if (key) inflight.set(key, new Promise((r) => { done = r; }));
      let res;
      sent = true;
      try { res = await realFetch(input, clean); }
      catch (e) { if (key) { done(null); inflight.delete(key); } throw e; }
      let quotaHit = false;
      if (res.status === 403 || res.status === 429) {
        const t = await res.clone().text().catch(() => '');
        if (/quotaExceeded|dailyLimitExceeded/.test(t)) {
          quotaHit = true;
          // search has its own daily limit: running out of searches must not stop everything else
          if (isSearch) { proj(pid).searchUntil = Date.now() + msToReset(); save(); notify(); }
          else { proj(pid).exhaustedUntil = Date.now() + msToReset(); save(); notify(); warn(blockMsg(lane, pid)); }
        }
      }
      if (isSearch && !quotaHit) proj(pid).search = (proj(pid).search || 0) + 1;
      if (!quotaHit) record(pid, lane, channelOf(auth), units); // Google does not charge a quotaExceeded reply
      if (key) {
        if (res.ok) { const b = await res.clone().text().catch(() => null); if (b !== null) { cache.set(key, { at: Date.now(), body: b }); if (cache.size > 300) cache.delete(cache.keys().next().value); } done(b); }
        else done(null);
        inflight.delete(key);
      }
      return res;
    } catch (e) {
      if (sent) throw e; // the real call already went out (or failed): never send it twice
      const clean = init ? { ...init } : init; if (clean) delete clean.ssiroLane;
      return realFetch(input, clean);
    }
  };

  // ---------- meter ----------
  function usage(pid = 'oauth') { const p = proj(pid); const lanes = {}; LANES.forEach(l => { const n = totalLane(p, pid, l); if (n) lanes[l] = n; }); return { used: totalUsed(p, pid), here: p.used, others: pid === 'oauth' ? remote().used : 0, limit: limit(), lanes, chans: { ...p.chans }, calls: p.calls, blocked: p.blocked, exhausted: Boolean(exhausted(p, pid)) }; }
  // what this device spent today on the shared OAuth project (sent to the other devices)
  function localReport() { const p = proj('oauth'); return { day: ptDay(), used: p.used, lanes: { ...p.lanes }, exhaustedUntil: p.exhaustedUntil || 0, limit: limit() }; }
  function setRemote(r) {
    const day = ptDay();
    REMOTE = { day, used: Math.max(0, Number(r && r.used) || 0), lanes: (r && r.lanes) || {}, exhaustedUntil: Number(r && r.exhaustedUntil) || 0, devices: Number(r && r.devices) || 0 };
    if (r && Number(r.limit) >= 1000 && Number(r.limit) !== load().limit && r.limitAt > (load().limitAt || 0)) { load().limit = Number(r.limit); load().limitAt = r.limitAt; save(); }
    notify();
  }
  function meterHtml() {
    const s = load(), lim = limit(), p0 = proj('oauth'), u = usage('oauth');
    const p = { used: u.used, lanes: u.lanes, chans: p0.chans, exhaustedUntil: exhausted(p0, 'oauth') ? Math.max(p0.exhaustedUntil || 0, remote().exhaustedUntil || 0) : 0 };
    const pct = (n) => Math.max(0, Math.min(100, n / lim * 100)).toFixed(1);
    const bars = LANES.map(l => p.lanes[l] ? `<div class="h-full" style="background:${LANE_COL[l]};width:${pct(p.lanes[l])}%" title="${tr(LANE_TXT[l])}: ${nf(p.lanes[l])}"></div>` : '').join('');
    const bgCap = capFor('background'), liveLeft = Math.max(0, liveReserve() - (p.lanes.live || 0));
    const legend = LANES.map(l => `<span class="inline-flex items-center gap-1"><i class="inline-block w-2 h-2 rounded-full" style="background:${LANE_COL[l]}"></i>${tr(LANE_TXT[l])} ${nf(p.lanes[l] || 0)}</span>`).join('');
    const devLine = u.others ? `<div class="text-[10px] text-muted">${en0() ? `This device ${nf(u.here)} · other devices ${nf(u.others)} (one shared quota)` : `यह डिवाइस ${nf(u.here)} · दूसरे डिवाइस ${nf(u.others)} (कोटा एक ही है)`}</div>` : '';
    const chans = Object.entries(p.chans).sort((a, b) => b[1] - a[1]).map(([id, n]) => `${chName(id).replace(/[<>&"]/g, '')} ${nf(n)}`).join(' · ');
    const en = L() === 'en';
    let status;
    if (p.exhaustedUntil && Date.now() < p.exhaustedUntil) status = `<span class="text-crimson font-bold">${blockMsg('manual', 'oauth')}</span>`;
    else if (p.used >= bgCap) status = `<span class="text-amber-700 font-semibold">${en ? `Background work paused; ${nf(lim - p.used)} units left for live and your actions` : `बैकग्राउंड काम रुका; लाइव और आपके काम के लिए ${nf(lim - p.used)} यूनिट बचे`}</span>`;
    else status = en ? `Background can use ${nf(bgCap - p.used)} more · ${nf(liveLeft)} kept for live` : `बैकग्राउंड अभी ${nf(bgCap - p.used)} और ले सकता है · लाइव के लिए ${nf(liveLeft)} सुरक्षित`;
    const others = Object.entries(s.projects).filter(([k, v]) => k !== 'oauth' && v.used).map(([k, v]) => `${k.replace('key:', 'API key …')}: ${nf(v.used)}`).join(' · ');
    const hist = (s.hist || []).slice(-7); const avg = hist.length ? hist.reduce((a, h) => a + h.used, 0) / hist.length : 0;
    return `<div data-ytq-meter class="p-2.5 rounded-xl bg-[#F7F6F2] border border-warmborder space-y-1.5">
      <div class="flex items-center justify-between gap-2 text-[11px]"><span class="font-bold text-ink">${en ? 'YouTube API quota today' : 'आज का YouTube API कोटा'}</span>
        <span class="text-muted" style="font-variant-numeric:tabular-nums">${nf(p.used)} / <input data-ytq-limit type="number" min="1000" step="1000" value="${lim}" class="w-16 px-1 py-0 rounded border border-warmborder bg-transparent text-[11px] text-right" title="${en ? 'Your Cloud project daily limit' : 'आपके Cloud प्रोजेक्ट की रोज़ की लिमिट'}"></span></div>
      <div class="relative h-2 rounded-full bg-stone-200 overflow-hidden flex">${bars}<div class="absolute top-0 bottom-0" style="width:2px;background:rgba(24,24,27,.45);left:${pct(bgCap)}%" title="${en ? 'background stops here' : 'यहाँ बैकग्राउंड रुकता है'}"></div></div>
      <div class="flex flex-wrap text-[10px] text-muted" style="gap:2px 10px">${legend}</div>
      <div class="text-[10px] text-muted">${status} · ${en ? 'resets' : 'रीसेट'} ${resetText()}</div>
      ${devLine}
      ${chans ? `<div class="text-[10px] text-muted">${en ? 'By channel (same Cloud project shares this quota)' : 'चैनल के हिसाब से (एक Cloud प्रोजेक्ट के चैनल यही कोटा बाँटते हैं)'}: ${chans}</div>` : ''}
      ${others ? `<div class="text-[10px] text-muted">${others}</div>` : ''}
      ${avg ? `<div class="text-[10px] text-muted">${en ? 'Average day (last ' + hist.length + ')' : 'औसत दिन (पिछले ' + hist.length + ')'}: ${nf(avg)}</div>` : ''}
    </div>`;
  }
  function refreshMeters() {
    try { document.querySelectorAll('[data-ytq-meter]').forEach(el => { if (el.contains(document.activeElement)) return; el.outerHTML = meterHtml(); }); } catch (e) {}
  }
  try {
    document.addEventListener('change', (e) => {
      const t = e.target; if (!t || !t.matches || !t.matches('[data-ytq-limit]')) return;
      const v = Math.round(Number(t.value)); if (v >= 1000) { load().limit = v; load().limitAt = Date.now(); save(); notify(); }
    });
  } catch (e) {}
  setInterval(() => { if (S && S.day !== ptDay()) { load(); save(); notify(); } }, 60000);

  window.SSIRO_Quota = {
    cost: costOf, canSpend, capFor, usage, localReport, setRemote, meterHtml, refresh: refreshMeters, resetText, msToReset,
    onChange(f) { listeners.add(f); return () => listeners.delete(f); },
    setLimit(n) { if (Number(n) >= 1000) { load().limit = Math.round(Number(n)); load().limitAt = Date.now(); save(); notify(); } },
    lanes: LANES
  };
})();
