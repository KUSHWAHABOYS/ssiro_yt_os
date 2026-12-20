/* ===== SSIRO Revenue & Growth: the channel's full earnings ledger and the road to earning more =====
   Data: YouTube Analytics API (scope yt-analytics-monetary.readonly), per channel with that channel's own
   login (uapToken). Analytics calls do not use the YouTube Data API daily quota; the few title lookups
   (videos.list, 1 unit per 50 videos) go through the shared quota manager in the 'manual' lane.
   Results are cached per channel + currency for 6 hours (localStorage 'ssiro_rev_v1').
   Everything marked "अनुमान / estimate" is a projection from your own past numbers, never real earnings.

   Sections: सार (overview) · वीडियो · Live/Long/Shorts · अनुमान (forecast + what-if) · टॉपिक · अब क्या करें · नीश */

const REV_LS = 'ssiro_rev_v1';
const REV_TTL = 6 * 3600 * 1000;
const REV_RUN = { busy: {}, tried: {}, err: {} };
const REV_DEMO_ID = '__demo__';

// ---------- small helpers ----------
const revLang = () => (window.SSIRO_Progress && SSIRO_Progress.lang && SSIRO_Progress.lang() === 'en') ? 'en' : 'hi';
const RT = (hi, en) => (window.ssiroPick ? window.ssiroPick(hi, en) : (revLang() === 'en' ? en : hi));
const revEsc = (s) => (typeof escapeHtml === 'function' ? escapeHtml(s) : String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
const revN = (x) => { const n = Number(x); return Number.isFinite(n) ? n : 0; };
const revCur = () => (state.revenueCurrency === 'USD' ? 'USD' : 'INR');
const revSym = () => (revCur() === 'USD' ? '$' : '₹');
function revMoney(n, { short = false, sign = false } = {}) {
  const v = revN(n), a = Math.abs(v), s = sign && v > 0 ? '+' : (v < 0 ? '−' : '');
  const sym = revSym();
  if (short && revCur() === 'INR') {
    if (a >= 1e7) return `${s}${sym}${(a / 1e7).toFixed(a >= 1e8 ? 0 : 1)} Cr`;
    if (a >= 1e5) return `${s}${sym}${(a / 1e5).toFixed(a >= 1e6 ? 0 : 1)} L`;
    if (a >= 1e3) return `${s}${sym}${(a / 1e3).toFixed(a >= 1e4 ? 0 : 1)}k`;
  }
  if (short && revCur() === 'USD' && a >= 1e3) return `${s}${sym}${(a / 1e3).toFixed(a >= 1e4 ? 0 : 1)}k`;
  const dec = a < 100 ? 2 : 0;
  return `${s}${sym}${a.toLocaleString(revCur() === 'INR' ? 'en-IN' : 'en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec })}`;
}
const revNum = (n) => Math.round(revN(n)).toLocaleString('en-IN');
const revShortNum = (n) => { const a = revN(n); return a >= 1e7 ? (a / 1e7).toFixed(1) + ' Cr' : a >= 1e5 ? (a / 1e5).toFixed(1) + ' L' : a >= 1e3 ? (a / 1e3).toFixed(1) + 'k' : String(Math.round(a)); };
const revPct = (x, d = 0) => `${revN(x) > 0 ? '+' : ''}${revN(x).toFixed(d)}%`;
const revDayIST = (offset = 0) => new Date(Date.now() + 5.5 * 3600000 - offset * 86400000).toISOString().slice(0, 10);
const revAddDays = (d, n) => new Date(new Date(d + 'T00:00:00Z').getTime() + n * 86400000).toISOString().slice(0, 10);
function revQuantile(arr, q) {
  const a = arr.filter(Number.isFinite).sort((x, y) => x - y);
  if (!a.length) return 0;
  const p = (a.length - 1) * q, lo = Math.floor(p), hi = Math.ceil(p);
  return a[lo] + (a[hi] - a[lo]) * (p - lo);
}
function revUi() {
  if (!state.revUi || typeof state.revUi !== 'object') state.revUi = {};
  const u = state.revUi;
  if (!u.tab) u.tab = 'overview';
  if (![28, 90, 365].includes(u.period)) u.period = 28;
  if (!u.vSort) u.vSort = 'rev';
  if (!u.vType) u.vType = 'all';
  if (!u.vShow) u.vShow = 25;
  if (!u.whatIf) u.whatIf = { long: 0, live: 0, shorts: 0, rpm: 0 };
  return u;
}
function revChannelId() {
  const u = revUi();
  if (u.chId === REV_DEMO_ID) return REV_DEMO_ID;
  const chans = state.savedChannels || [];
  if (u.chId && chans.some(c => c.id === u.chId)) return u.chId;
  return state.selectedChannel || chans[0]?.id || '';
}
const revChannel = (chId) => (state.savedChannels || []).find(c => c.id === chId) || null;

// ---------- cache ----------
function revCacheAll() { try { return JSON.parse(localStorage.getItem(REV_LS)) || {}; } catch (e) { return {}; } }
function revCacheGet(chId, cur = revCur()) {
  if (chId === REV_DEMO_ID) return revDemoData();
  return revCacheAll()[`${chId}|${cur}`] || null;
}
function revCacheSet(chId, cur, data) {
  const all = revCacheAll();
  all[`${chId}|${cur}`] = data;
  // keep it small: 4 entries max (2 channels × 2 currencies)
  const keys = Object.keys(all).sort((a, b) => (all[b].at || 0) - (all[a].at || 0));
  keys.slice(4).forEach(k => delete all[k]);
  try { localStorage.setItem(REV_LS, JSON.stringify(all)); }
  catch (e) { // storage full: drop the yearly per-day detail of other entries, then retry
    Object.keys(all).forEach(k => { if (k !== `${chId}|${cur}`) delete all[k]; });
    try { localStorage.setItem(REV_LS, JSON.stringify(all)); } catch (er) {}
  }
}

// ---------- YouTube Analytics ----------
async function revQuery(tok, params) {
  const qs = new URLSearchParams({ ids: 'channel==MINE', ...params }).toString();
  const r = await fetchWithTimeout(`https://youtubeanalytics.googleapis.com/v2/reports?${qs}`, { headers: { Authorization: `Bearer ${tok}` }, cache: 'no-store', ssiroLane: 'manual' }, 25000);
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    const msg = String(j?.error?.message || `Analytics ${r.status}`);
    const reason = String(j?.error?.errors?.[0]?.reason || j?.error?.status || '');
    let code = 'bad';
    if (r.status === 401) code = 'auth';
    else if (r.status === 403) code = /insufficient|scope|ACCESS_TOKEN_SCOPE/i.test(msg + reason) ? 'scope' : 'forbidden';
    throw Object.assign(new Error(msg.replace(/<[^>]+>/g, '').slice(0, 200)), { code, status: r.status });
  }
  const j = await r.json();
  const cols = (j.columnHeaders || []).map(c => c.name);
  return (j.rows || []).map(row => Object.fromEntries(cols.map((c, i) => [c, row[i]])));
}
// Try the richest metric set first; if YouTube refuses a combination (400), fall back to fewer metrics.
async function revQueryTry(tok, base, metricSets) {
  let last;
  for (const m of metricSets) {
    try { return await revQuery(tok, { ...base, metrics: m }); }
    catch (e) { last = e; if (e.code !== 'bad') throw e; }
  }
  throw last;
}
const REV_M_DAY = ['views,estimatedMinutesWatched,estimatedRevenue,estimatedAdRevenue,grossRevenue,cpm,playbackBasedCpm,monetizedPlaybacks,adImpressions', 'views,estimatedRevenue,estimatedAdRevenue,cpm,monetizedPlaybacks', 'views,estimatedRevenue'];
const REV_M_VID = ['views,estimatedRevenue,estimatedAdRevenue,cpm,playbackBasedCpm,monetizedPlaybacks,estimatedMinutesWatched', 'views,estimatedRevenue'];

async function revFetchChannel(chId, { force = false, quiet = false } = {}) {
  if (!chId || chId === REV_DEMO_ID || REV_RUN.busy[chId]) return;
  const cur = revCur();
  const old = revCacheGet(chId, cur);
  if (!force && old && Date.now() - (old.at || 0) < REV_TTL && !old.errCode) return;
  REV_RUN.busy[chId] = true; REV_RUN.tried[chId] = true; delete REV_RUN.err[chId];
  if (state.activeTab === 'revenue') try { renderAll(); } catch (e) {}
  const job = (!quiet && window.SSIRO_Progress) ? SSIRO_Progress.begin({ hi: 'कमाई का हिसाब ला रहा है', en: 'Loading earnings' }, { expectMs: 15000 }) : null;
  try {
    const tok = typeof uapToken === 'function' ? await uapToken(chId) : (chId === state.selectedChannel ? state.oauth.accessToken : '');
    if (!tok) throw Object.assign(new Error(RT('इस चैनल पर Google लॉगिन नहीं है', 'No Google login for this channel')), { code: 'nologin' });
    const end = revDayIST(2), s365 = revAddDays(end, -364), s28 = revAddDays(end, -27), p28e = revAddDays(end, -28), p28s = revAddDays(end, -55);
    const s90 = revAddDays(end, -89);
    job?.step({ hi: 'रोज़ की कमाई (365 दिन)', en: 'Daily earnings (365 days)' }, 5, 35);
    const days = await revQueryTry(tok, { startDate: s365, endDate: end, dimensions: 'day', sort: 'day', currency: cur }, REV_M_DAY);
    job?.step({ hi: 'हर वीडियो की कमाई', en: 'Earnings per video' }, 35, 70);
    const vidBase = { dimensions: 'video', sort: '-estimatedRevenue', maxResults: 200, currency: cur };
    const [v365, v28, vPrev, t28, t90, t365] = await Promise.allSettled([
      revQueryTry(tok, { ...vidBase, startDate: s365, endDate: end }, REV_M_VID),
      revQuery(tok, { ...vidBase, startDate: s28, endDate: end, metrics: 'views,estimatedRevenue' }),
      revQuery(tok, { ...vidBase, startDate: p28s, endDate: p28e, metrics: 'views,estimatedRevenue' }),
      revQuery(tok, { startDate: s28, endDate: end, dimensions: 'creatorContentType', metrics: 'views,estimatedRevenue', currency: cur }),
      revQuery(tok, { startDate: s90, endDate: end, dimensions: 'creatorContentType', metrics: 'views,estimatedRevenue', currency: cur }),
      revQuery(tok, { startDate: s365, endDate: end, dimensions: 'creatorContentType', metrics: 'views,estimatedRevenue', currency: cur })
    ]);
    if (v365.status === 'rejected') throw v365.reason;
    const val = (p) => (p.status === 'fulfilled' ? p.value : null);
    job?.step({ hi: 'वीडियो के नाम और लंबाई', en: 'Video titles and length' }, 70, 92);
    const meta = { ...(old?.meta || {}) };
    await revFillMeta(chId, [...new Set([...(val(v365) || []), ...(val(v28) || [])].map(r => r.video))], meta);
    const data = {
      at: Date.now(), cur, end, chId,
      days: days.map(d => ({ d: d.day, v: revN(d.views), m: revN(d.estimatedMinutesWatched), r: revN(d.estimatedRevenue), a: revN(d.estimatedAdRevenue), g: revN(d.grossRevenue), c: revN(d.cpm), pc: revN(d.playbackBasedCpm), mp: revN(d.monetizedPlaybacks), ai: revN(d.adImpressions) })),
      v365: (val(v365) || []).map(x => ({ id: x.video, v: revN(x.views), r: revN(x.estimatedRevenue), a: revN(x.estimatedAdRevenue), c: revN(x.cpm), pc: revN(x.playbackBasedCpm), mp: revN(x.monetizedPlaybacks), m: revN(x.estimatedMinutesWatched) })),
      v28: (val(v28) || []).map(x => ({ id: x.video, v: revN(x.views), r: revN(x.estimatedRevenue) })),
      vPrev: (val(vPrev) || []).map(x => ({ id: x.video, v: revN(x.views), r: revN(x.estimatedRevenue) })),
      types: { 28: revTypeRows(val(t28)), 90: revTypeRows(val(t90)), 365: revTypeRows(val(t365)) },
      meta, aiTopics: old?.aiTopics || null, aiNiches: old?.aiNiches || null
    };
    revCacheSet(chId, cur, data);
    const tot = data.days.reduce((s, d) => s + d.r, 0);
    job?.done(tot > 0 ? { hi: 'कमाई का हिसाब तैयार', en: 'Earnings ready' } : { hi: 'डेटा आया, पर कमाई शून्य है', en: 'Data loaded, earnings are zero' });
  } catch (e) {
    REV_RUN.err[chId] = { code: e.code || 'bad', msg: String(e.message || e).slice(0, 200), at: Date.now() };
    job?.fail({ hi: revErrText(e.code).title, en: revErrText(e.code, 'en').title });
  } finally {
    REV_RUN.busy[chId] = false;
    if (state.activeTab === 'revenue' || state.activeTab === 'dashboard') try { renderAll(); } catch (e) {}
  }
}
function revTypeRows(rows) {
  if (!rows) return null;
  const map = { LIVE_STREAM: 'live', SHORTS: 'shorts', VIDEO_ON_DEMAND: 'long' };
  const o = { live: { v: 0, r: 0 }, long: { v: 0, r: 0 }, shorts: { v: 0, r: 0 }, other: { v: 0, r: 0 } };
  rows.forEach(x => { const k = map[x.creatorContentType] || 'other'; o[k].v += revN(x.views); o[k].r += revN(x.estimatedRevenue); });
  return o;
}
// Titles, thumbnails, length and live/short for each video id (state.videos first, then videos.list for the rest).
async function revFillMeta(chId, ids, meta) {
  const local = chId === state.selectedChannel ? (state.videos || []) : [];
  ids.forEach(id => {
    if (meta[id]) return;
    const v = local.find(x => x.id === id);
    if (v) {
      const sec = typeof parseIsoDuration === 'function' ? parseIsoDuration(v.duration || '').seconds : 0;
      meta[id] = { t: String(v.title || '').slice(0, 140), th: v.thumbUrl ? String(v.thumbUrl).split('?')[0] : '', s: sec, k: revTypeFromLocal(v.type, sec), p: v.publishedAt || '' };
    }
  });
  const missing = ids.filter(id => !meta[id] && /^[\w-]{11}$/.test(id));
  for (let i = 0; i < missing.length && i < 400; i += 50) {
    const chunk = missing.slice(i, i + 50);
    try {
      const j = await uapApi(chId, 'GET', 'videos', { params: { part: 'snippet,contentDetails,liveStreamingDetails', id: chunk.join(','), maxResults: 50 }, cost: 1 });
      (j.items || []).forEach(it => {
        const sec = typeof parseIsoDuration === 'function' ? parseIsoDuration(it.contentDetails?.duration || '').seconds : 0;
        const live = Boolean(it.liveStreamingDetails?.actualStartTime);
        meta[it.id] = { t: String(it.snippet?.title || '').slice(0, 140), th: it.snippet?.thumbnails?.medium?.url || '', s: sec, k: live ? 'live' : (sec > 0 && sec <= 180 ? 'shorts' : 'long'), p: it.snippet?.publishedAt || '' };
      });
    } catch (e) { if (e.code === 'quota') break; }
  }
}
function revTypeFromLocal(type, sec) {
  if (type === 'Live' || type === 'Live Stream') return 'live';
  if (type === 'Short') return 'shorts';
  if (type === 'Video' || type === 'Long Video') return 'long';
  return sec > 0 && sec <= 180 ? 'shorts' : 'long';
}
function revErrText(code, lang = revLang()) {
  const hi = lang !== 'en';
  const T = {
    scope: [hi ? 'कमाई देखने की अनुमति अभी नहीं मिली' : 'Revenue permission not granted yet', hi ? 'Google साइन-इन एक बार फिर करें और "YouTube की कमाई की रिपोर्ट देखें" वाली अनुमति पर टिक रहने दें।' : 'Sign in with Google once more and keep the "view monetary YouTube Analytics reports" box ticked.'],
    forbidden: [hi ? 'इस चैनल की कमाई देखने का अधिकार नहीं' : 'No access to this channel\'s revenue', hi ? 'आप इस चैनल पर मैनेजर हैं पर कमाई देखने का अधिकार नहीं है। चैनल का मालिक YouTube Studio → Settings → Permissions में आपको "Manager" या "Viewer (revenue देख सके)" भूमिका दे, फिर यहाँ ↻ दबाएँ।' : 'You manage this channel but cannot see its revenue. The owner can give you a role that includes revenue in YouTube Studio → Settings → Permissions, then press ↻ here.'],
    nologin: [hi ? 'इस चैनल पर लॉगिन नहीं है' : 'This channel is not signed in', hi ? 'Connect → "+ Add another channel" से इस चैनल पर Google लॉगिन करें।' : 'Use Connect → "+ Add another channel" to sign in to this channel.'],
    auth: [hi ? 'Google लॉगिन का समय खत्म' : 'Google login expired', hi ? 'Connect दबाकर फिर से लॉगिन करें।' : 'Press Connect and sign in again.'],
    bad: [hi ? 'YouTube से कमाई का डेटा नहीं मिला' : 'Could not load revenue from YouTube', hi ? 'थोड़ी देर बाद ↻ दबाएँ। अगर बार-बार हो तो चैनल की मॉनेटाइज़ेशन स्थिति देखें।' : 'Try ↻ again in a while. If it keeps failing, check the channel\'s monetization status.']
  };
  const x = T[code] || T.bad;
  return { title: x[0], body: x[1] };
}

// ============================================================================
// ANALYSIS (pure functions on the cached data)
// ============================================================================
function revSumDays(days) {
  const o = { r: 0, a: 0, g: 0, v: 0, m: 0, mp: 0, ai: 0, n: days.length, cW: 0, cN: 0 };
  days.forEach(d => { o.r += d.r; o.a += d.a; o.g += d.g; o.v += d.v; o.m += d.m; o.mp += d.mp; o.ai += d.ai; if (d.c > 0) { const w = d.ai || d.mp || 1; o.cW += d.c * w; o.cN += w; } });
  o.rpm = o.v > 0 ? o.r / o.v * 1000 : 0;
  o.cpm = o.ai > 0 && o.g > 0 ? o.g / o.ai * 1000 : (o.cN ? o.cW / o.cN : 0);
  o.monPct = o.v > 0 && o.mp > 0 ? Math.min(100, o.mp / o.v * 100) : 0;
  o.perDay = o.n ? o.r / o.n : 0;
  return o;
}
function revPeriod(data, n) {
  const days = data.days || [];
  const cur = days.slice(-n), prev = days.slice(-2 * n, -n);
  const a = revSumDays(cur), b = revSumDays(prev);
  const ch = (x, y) => (y > 0 ? (x - y) / y * 100 : null);
  return { cur: a, prev: b, prevOk: prev.length >= n * 0.9, dRev: ch(a.r, b.r), dRpm: ch(a.rpm, b.rpm), dCpm: ch(a.cpm, b.cpm), dViews: ch(a.v, b.v), days: cur };
}
function revMonthly(data) {
  const by = {};
  (data.days || []).forEach(d => { const k = d.d.slice(0, 7); (by[k] = by[k] || { k, r: 0, v: 0, n: 0 }); by[k].r += d.r; by[k].v += d.v; by[k].n++; });
  return Object.values(by).sort((a, b) => a.k.localeCompare(b.k)).map(m => ({ ...m, rpm: m.v ? m.r / m.v * 1000 : 0, full: m.n >= 27 }));
}
function revWeekday(data) {
  const w = Array.from({ length: 7 }, () => ({ r: 0, n: 0 }));
  (data.days || []).slice(-91).forEach(d => { const k = new Date(d.d + 'T00:00:00Z').getUTCDay(); w[k].r += d.r; w[k].n++; });
  return w.map(x => (x.n ? x.r / x.n : 0));
}
function revRpmBand(data) {
  const r = (data.days || []).slice(-90).filter(d => d.v >= 50).map(d => d.r / d.v * 1000);
  const p50 = revQuantile(r, 0.5) || 0;
  return { p25: revQuantile(r, 0.25), p50, p75: revQuantile(r, 0.75), lo: p50 ? Math.max(0.7, Math.min(0.95, revQuantile(r, 0.25) / p50)) : 0.8, hi: p50 ? Math.min(1.35, Math.max(1.05, revQuantile(r, 0.75) / p50)) : 1.2 };
}
function revVideos(data) {
  const m28 = Object.fromEntries((data.v28 || []).map(x => [x.id, x]));
  const mPrev = Object.fromEntries((data.vPrev || []).map(x => [x.id, x]));
  const seen = new Set();
  const list = (data.v365 || []).map(x => { seen.add(x.id); return x; });
  (data.v28 || []).forEach(x => { if (!seen.has(x.id)) list.push({ ...x, a: 0, c: 0, pc: 0, mp: 0, m: 0 }); });
  const rows = list.map(x => {
    const mt = data.meta?.[x.id] || {};
    const r28 = m28[x.id]?.r || 0, rPrev = mPrev[x.id]?.r || 0;
    return {
      id: x.id, title: mt.t || x.id, thumb: mt.th || (/^[\w-]{11}$/.test(x.id) ? `https://i.ytimg.com/vi/${x.id}/mqdefault.jpg` : ''),
      sec: mt.s || 0, kind: mt.k || 'long', pub: mt.p || '',
      r: x.r, v: x.v, rpm: x.v > 0 ? x.r / x.v * 1000 : 0, cpm: x.c || 0, monPct: x.v > 0 && x.mp ? Math.min(100, x.mp / x.v * 100) : 0,
      r28, v28: m28[x.id]?.v || 0, rPrev, trend: rPrev > 0 ? (r28 - rPrev) / rPrev * 100 : (r28 > 0 ? 100 : 0)
    };
  });
  const totR = rows.reduce((s, x) => s + x.r, 0) || 1;
  const sortedR = rows.map(x => x.r).sort((a, b) => b - a);
  const topCut = sortedR[Math.max(0, Math.floor(rows.length * 0.1) - 1)] || Infinity;
  const kindRpm = revKindRpm(rows);
  rows.forEach(x => {
    x.share = x.r / totR * 100;
    const b = [];
    if (x.r > 0 && x.r >= topCut) b.push({ k: 'top', t: RT('⭐ कमाऊ', '⭐ Top earner'), c: 'rv-b-gold' });
    if (x.r28 > 0 && x.rPrev > 0 && x.trend >= 20) b.push({ k: 'up', t: RT('📈 बढ़ रही', '📈 Rising'), c: 'rv-b-green' });
    if (x.rPrev > 0 && x.trend <= -30) b.push({ k: 'down', t: RT('📉 घट रही', '📉 Falling'), c: 'rv-b-red' });
    if (x.r > 0 && x.r28 === 0 && x.kind !== 'live') b.push({ k: 'sleep', t: RT('💤 सो गई', '💤 Asleep'), c: 'rv-b-gray' });
    if (x.kind === 'long' && x.sec > 0 && x.sec < 480) b.push({ k: 'short8', t: RT('⏱ 8 मिनट से छोटी', '⏱ Under 8 min'), c: 'rv-b-amber' });
    const kr = kindRpm[x.kind] || 0;
    if (x.v >= 1500 && kr > 0 && x.rpm < kr * 0.6) b.push({ k: 'lowrpm', t: RT('🔧 RPM कम', '🔧 Low RPM'), c: 'rv-b-amber' });
    if (x.v >= 1500 && kr > 0 && x.rpm > kr * 1.4) b.push({ k: 'hirpm', t: RT('💎 ऊँचा RPM', '💎 High RPM'), c: 'rv-b-blue' });
    x.badges = b;
  });
  return rows;
}
function revKindRpm(rows) {
  const o = {};
  ['live', 'long', 'shorts'].forEach(k => { const s = rows.filter(x => x.kind === k); const v = s.reduce((a, x) => a + x.v, 0); o[k] = v ? s.reduce((a, x) => a + x.r, 0) / v * 1000 : 0; });
  return o;
}
// Live / Long / Shorts for a period: YouTube's own split when available, else from the per-video rows.
function revTypeSplit(data, n, rows) {
  const api = data.types?.[n];
  const has = api && (api.live.r + api.long.r + api.shorts.r + api.live.v + api.long.v + api.shorts.v) > 0;
  let o;
  if (has) o = { live: { ...api.live }, long: { ...api.long }, shorts: { ...api.shorts }, src: 'api' };
  else {
    o = { live: { v: 0, r: 0 }, long: { v: 0, r: 0 }, shorts: { v: 0, r: 0 }, src: 'videos' };
    const useR = n <= 28 ? 'r28' : 'r', useV = n <= 28 ? 'v28' : 'v';
    const f = n <= 28 ? 1 : Math.min(1, n / 365); // per-video r/v cover 365 days: scale down to the period
    rows.forEach(x => { const k = o[x.kind] ? x.kind : 'long'; o[k].r += (x[useR] || 0) * f; o[k].v += (x[useV] || 0) * f; });
  }
  const tr = o.live.r + o.long.r + o.shorts.r || 1, tv = o.live.v + o.long.v + o.shorts.v || 1;
  ['live', 'long', 'shorts'].forEach(k => {
    o[k].rpm = o[k].v ? o[k].r / o[k].v * 1000 : 0;
    o[k].rShare = o[k].r / tr * 100; o[k].vShare = o[k].v / tv * 100;
    o[k].count = rows.filter(x => x.kind === k && (n <= 28 ? x.r28 || x.v28 : x.r || x.v)).length;
  });
  return o;
}
function revForecastVideo(v, views, kindRpm, band) {
  const rpm = v && v.v >= 1500 && v.rpm > 0 ? v.rpm : (kindRpm[v?.kind || 'long'] || band.p50 || 0);
  const mid = views / 1000 * rpm;
  return { rpm, low: mid * band.lo, mid, high: mid * band.hi, own: Boolean(v && v.v >= 1500) };
}
// Next 3 calendar months: last-28-day daily pace, 90-day trend, and your own month-by-month pattern of last year.
function revProjection(data) {
  const days = data.days || [];
  if (days.length < 30) return null;
  const last28 = days.slice(-28), base = last28.reduce((s, d) => s + d.r, 0) / last28.length;
  const d90 = days.slice(-90), n = d90.length;
  const xm = (n - 1) / 2, ym = d90.reduce((s, d) => s + d.r, 0) / n;
  let num = 0, den = 0; d90.forEach((d, i) => { num += (i - xm) * (d.r - ym); den += (i - xm) ** 2; });
  let slope = den ? num / den : 0;
  slope = Math.max(-base / 120, Math.min(base / 120, slope)); // a trend can't move more than ~25%/month here
  const mon = revMonthly(data), fac = {};
  let seasonal = false;
  if (days.length >= 330) {
    const full = mon.filter(m => m.full), avg = full.reduce((s, m) => s + m.r / m.n, 0) / (full.length || 1);
    full.forEach(m => { fac[m.k.slice(5)] = avg > 0 ? Math.max(0.6, Math.min(1.5, (m.r / m.n) / avg)) : 1; });
    seasonal = full.length >= 10;
  }
  const band = revRpmBand(data);
  const endD = new Date(data.end + 'T00:00:00Z');
  const curMM = String(endD.getUTCMonth() + 1).padStart(2, '0');
  const out = [];
  for (let i = 1; i <= 3; i++) {
    const dt = new Date(Date.UTC(endD.getUTCFullYear(), endD.getUTCMonth() + i, 1));
    const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const dim = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0)).getUTCDate();
    const ahead = (dt - endD) / 86400000 + dim / 2;
    const sf = seasonal && fac[mm] && fac[curMM] ? fac[mm] / fac[curMM] : 1;
    const mid = Math.max(0, (base + slope * ahead) * sf) * dim;
    out.push({ k: `${dt.getUTCFullYear()}-${mm}`, mid, low: mid * band.lo, high: mid * band.hi });
  }
  return { base, slope, seasonal, months: out };
}
// Topic money map from your own titles (no AI needed): words that appear in 3+ videos.
const REV_STOP = new Set('का की के में है हैं और से को पर क्या ये यह वो वह एक नहीं भी तो था थे थी ही लिए कैसे क्यों सच पूरा पूरी भाग आप हम मैं इस उस कौन जब तक बाद पहले बहुत सब कुछ कर करो किया गया गई होता होती होते रहा रही वाला वाली वाले साथ जो जी अब सबसे बड़ा बड़ी नया नई part the of and in a to is vs on for with by an or at from this that how why what who full video live new episode ep official hindi shorts short facts fact decodingindology sanatansamiksha sanaatansamiksha samiksha decoding indology 2024 2025 2026 viral trending'.split(/\s+/));
function revTitleWords(t) {
  return [...new Set(String(t || '').toLowerCase().replace(/#[^\s#]+/g, ' ').split(/[^a-zऀ-ॿ]+/).map(w => w.replace(/[।॥]/g, '')).filter(w => w.length >= 3 && !REV_STOP.has(w)))];
}
function revTopics(rows, data) {
  if (data?.aiTopics?.groups?.length) {
    const byId = Object.fromEntries(rows.map(r => [r.id, r]));
    return data.aiTopics.groups.map(g => revTopicAgg(g.name, (g.ids || []).map(id => byId[id]).filter(Boolean), true)).filter(t => t.n >= 2).sort((a, b) => b.rpm - a.rpm);
  }
  const map = {};
  rows.filter(r => r.v > 0).forEach(r => revTitleWords(r.title).forEach(w => { (map[w] = map[w] || []).push(r); }));
  let topics = Object.entries(map).filter(([, l]) => l.length >= 3).map(([w, l]) => revTopicAgg(w, l, false));
  // drop words that only mirror a bigger topic (same videos)
  topics.sort((a, b) => b.v - a.v);
  const kept = [];
  topics.forEach(t => { const dup = kept.some(k => { const inter = t.ids.filter(id => k.ids.includes(id)).length; return inter >= t.ids.length * 0.85; }); if (!dup) kept.push(t); });
  return kept.slice(0, 18).sort((a, b) => b.rpm - a.rpm);
}
function revTopicAgg(name, list, ai) {
  const r = list.reduce((s, x) => s + x.r, 0), v = list.reduce((s, x) => s + x.v, 0);
  return { name, ai, n: list.length, ids: list.map(x => x.id), r, v, rpm: v ? r / v * 1000 : 0, perVid: list.length ? r / list.length : 0, best: [...list].sort((a, b) => b.r - a.r)[0] };
}
// "What to do now": concrete steps, each with its reason in your numbers and a rough monthly gain (estimate).
function revActions(data, rows) {
  const p28 = revPeriod(data, 28), monthNow = p28.cur.r / 28 * 30;
  const kr = revKindRpm(rows), split = revTypeSplit(data, 90, rows);
  const acts = [];
  const add = (o) => acts.push({ gain: 0, go: '', ...o });
  // 1. 8+ minutes → mid-roll ads
  const longs = rows.filter(x => x.kind === 'long' && x.sec > 0);
  const under8 = longs.filter(x => x.sec < 480), over8 = longs.filter(x => x.sec >= 480);
  const rpmOf = (l) => { const v = l.reduce((s, x) => s + x.v, 0); return v ? l.reduce((s, x) => s + x.r, 0) / v * 1000 : 0; };
  const rU = rpmOf(under8), rO = rpmOf(over8);
  if (under8.length >= 2 && rO > rU) {
    const v28 = under8.reduce((s, x) => s + x.v28, 0);
    add({ id: 'mid', icon: '⏱', title: RT('लंबे वीडियो 8 मिनट से ऊपर रखें', 'Keep long videos above 8 minutes'),
      why: RT(`8+ मिनट वाले वीडियो का RPM ${revMoney(rO)} है, छोटे वालों का ${revMoney(rU)}। 8 मिनट के बाद बीच में ऐड (mid-roll) लग पाते हैं।`, `Videos of 8+ min earn ${revMoney(rO)} per 1,000 views, shorter ones ${revMoney(rU)}. Mid-roll ads are allowed only from 8 minutes.`),
      steps: [RT('अगला लंबा वीडियो 8-15 मिनट का बनाएँ', 'Make the next long video 8-15 minutes'), RT('YouTube Studio → Monetization → Ad breaks: mid-roll "Auto" चालू करें', 'YouTube Studio → Monetization → Ad breaks: turn mid-rolls on (Auto)'), RT('ऐड ब्रेक सीन बदलने की जगह पर रखें, बीच वाक्य में नहीं', 'Put breaks at scene changes, never mid-sentence')],
      gain: v28 / 28 * 30 / 1000 * (rO - rU) * 0.7, go: 'script' });
  }
  // 2. Live ads
  if (kr.live > 0 && kr.long > 0 && kr.live < kr.long * 0.8 && split.live.v > 0) {
    const liveMonthV = split.live.v / 90 * 30;
    add({ id: 'live', icon: '🔴', title: RT('लाइव में ऐड ठीक से चलाएँ', 'Run ads properly in lives'),
      why: RT(`लाइव का RPM ${revMoney(kr.live)} है, लंबे वीडियो का ${revMoney(kr.long)}। लाइव में लोग देर तक रुकते हैं, ऐड की जगह बनती है।`, `Lives earn ${revMoney(kr.live)} per 1,000 views vs ${revMoney(kr.long)} for long videos. Viewers stay long in lives, so there is room for ads.`),
      steps: [RT('लाइव शुरू करने से पहले Monetization टैब में pre-roll और mid-roll चालू करें', 'Before going live, turn on pre-roll and mid-roll in the Monetization tab'), RT('हर 15-20 मिनट पर, सवाल-जवाब के बीच, "Insert ad" दबाएँ', 'Press "Insert ad" every 15-20 minutes, between questions'), RT('लाइव खत्म होने पर रिप्ले के लिए भी mid-roll रखें', 'Keep mid-rolls on the replay too')],
      gain: liveMonthV / 1000 * (kr.long * 0.8 - kr.live) * 0.6, go: 'ssiro_smart' });
  }
  // 3. Shorts → long videos
  if (split.shorts.vShare > 25 && split.shorts.rShare < split.shorts.vShare / 3) {
    const moveV = split.shorts.v / 90 * 30 * 0.02;
    add({ id: 'shorts', icon: '📱', title: RT('Shorts के दर्शकों को लंबे वीडियो तक लाएँ', 'Send Shorts viewers to long videos'),
      why: RT(`Shorts से ${split.shorts.vShare.toFixed(0)}% व्यू आते हैं पर कमाई सिर्फ़ ${split.shorts.rShare.toFixed(0)}%। Shorts का RPM बहुत कम होता है।`, `Shorts bring ${split.shorts.vShare.toFixed(0)}% of views but only ${split.shorts.rShare.toFixed(0)}% of earnings. Shorts pay very little per view.`),
      steps: [RT('हर Short में "Related video" से पूरा वीडियो जोड़ें', 'Link the full video in every Short ("Related video")'), RT('Short का अंत "पूरी बहस लिंक में" जैसी लाइन से करें', 'End each Short with a line pointing to the full debate'), RT('पिन किए कमेंट में लंबे वीडियो का लिंक', 'Pin a comment with the long video link')],
      gain: moveV / 1000 * (kr.long || 0), go: 'repurpose' });
  }
  // 4. Make more of the topics that pay best
  const topics = revTopics(rows, data).filter(t => t.v >= 3000);
  if (topics.length >= 3) {
    const top = topics.slice(0, 3), avgRpm = p28.cur.rpm || revSumDays(data.days.slice(-90)).rpm;
    if (top[0].rpm > avgRpm * 1.15) {
      add({ id: 'topic', icon: '🎯', title: RT(`इन टॉपिक पर और वीडियो: ${top.map(t => t.name).join(', ')}`, `More videos on: ${top.map(t => t.name).join(', ')}`),
        why: RT(`इन टॉपिक का RPM ${revMoney(top[0].rpm)} तक है, चैनल का औसत ${revMoney(avgRpm)}। एक ही व्यू पर ज़्यादा कमाई।`, `These topics earn up to ${revMoney(top[0].rpm)} per 1,000 views vs your average ${revMoney(avgRpm)}.`),
        steps: [RT('अगले 4 वीडियो में से 2 इन टॉपिक पर रखें', 'Put 2 of the next 4 videos on these topics'), RT('Planner में इन्हें जोड़ें', 'Add them in Planner'), RT('पुराने कमाऊ वीडियो का भाग-2 बनाएँ', 'Make part 2 of the old top earners')],
        gain: ((p28.cur.rpm || 0) > 0 ? monthNow / p28.cur.rpm : 0) * 0.15 * (top[0].rpm - avgRpm), go: 'planner' });
    }
  }
  // 5. Revive old earners that are falling
  const falling = rows.filter(x => x.badges.some(b => b.k === 'down' || b.k === 'sleep') && x.r >= (rows[4]?.r || 0) * 0.3).slice(0, 5);
  if (falling.length) {
    const lost = falling.reduce((s, x) => s + Math.max(0, x.rPrev - x.r28), 0);
    add({ id: 'revive', icon: '♻️', title: RT(`${falling.length} पुराने कमाऊ वीडियो फिर से जगाएँ`, `Revive ${falling.length} old earners`),
      why: RT(`ये वीडियो पहले अच्छा कमाते थे, अब पिछले 28 दिन में ${revMoney(lost)} कम कमाया।`, `These used to earn well; in the last 28 days they made ${revMoney(lost)} less.`),
      steps: [RT('नया टाइटल और थंबनेल (SEO Surgeon / Thumbnail Lab)', 'New title and thumbnail (SEO Surgeon / Thumbnail Lab)'), RT('नए वीडियो के end screen में इन्हें जोड़ें', 'Add them to the end screen of new videos'), RT('कम्युनिटी पोस्ट में फिर से शेयर करें', 'Share again in a community post')],
      gain: lost / 28 * 30 * 0.4, go: 'seo', list: falling.map(x => x.title) });
  }
  // 6. Seasonality (your own pattern, else the usual January dip after year-end ad budgets)
  const mon = revMonthly(data);
  const nowMM = (data.end || '').slice(5, 7);
  if (nowMM === '11' || nowMM === '12') {
    add({ id: 'season', icon: '📅', title: RT('अभी साल का सबसे महँगा ऐड-समय है', 'Ad prices peak now'),
      why: RT('अक्टूबर-दिसंबर में कंपनियाँ ज़्यादा ऐड देती हैं, CPM ऊँचा रहता है; जनवरी में आम तौर पर गिरता है।', 'Advertisers spend most in Oct-Dec, so CPM is high; it usually drops in January.'),
      steps: [RT('दिसंबर में लंबे वीडियो ज़्यादा डालें', 'Upload more long videos in December'), RT('सबसे अच्छे टॉपिक इसी महीने', 'Use your best topics this month'), RT('जनवरी की कम कमाई के लिए पहले से तैयार रहें', 'Expect a lower January')],
      gain: 0, go: 'planner' });
  }
  // 7. Other income the API can't see
  const kit = state.channelKits?.[data.chId] || {};
  const kitTxt = JSON.stringify(kit).toLowerCase();
  add({ id: 'fan', icon: '💛', title: RT('Super Chat, Super Thanks और Membership जाँचें', 'Check Super Chat, Super Thanks and Memberships'),
    why: RT('ये कमाई इस रिपोर्ट में नहीं आती, पर रोज़ लाइव वाले चैनल के लिए अच्छी हो सकती है।', 'This income is not in this report, but it can be strong for a channel that goes live daily.'),
    steps: [RT('YouTube Studio → Earn → Supers और Memberships चालू हैं?', 'YouTube Studio → Earn → are Supers and Memberships on?'), RT('लाइव में Super Chat वालों का नाम लेकर धन्यवाद', 'Thank Super Chat senders by name in the live'), RT('Membership के लिए 1-2 खास फ़ायदे (PDF, सवाल पहले)', '1-2 member perks (PDFs, questions first)')],
    gain: 0, go: 'ssiro_smart' });
  if (!/store|ebook|shop|kitab|book|pdf|instamojo|razorpay|gumroad|cosmofeed|payhip/.test(kitTxt)) {
    add({ id: 'store', icon: '📚', title: RT('डिस्क्रिप्शन में अपनी ebook/स्टोर का लिंक', 'Add your ebook/store link to descriptions'),
      why: RT('आपकी ebook की माँग अच्छी रही है; चैनल किट में स्टोर का लिंक नहीं मिला।', 'Your ebooks sell well; no store link was found in the channel kit.'),
      steps: [RT('SEO Surgeon → चैनल किट में स्टोर लिंक जोड़ें', 'SEO Surgeon → channel kit: add the store link'), RT('हर लाइव में एक बार किताब का ज़िक्र', 'Mention the book once per live'), RT('पिन कमेंट में लिंक', 'Link in pinned comment')],
      gain: 0, go: 'seo' });
  }
  acts.forEach(a => { a.gain = Math.max(0, revN(a.gain)); });
  return acts.sort((a, b) => (b.gain - a.gain));
}
// Niches next to your subject. Suggestions only: check them against your own topic map.
function revNicheIdeas() {
  return [
    { n: RT('UPSC/प्रतियोगी परीक्षा: प्राचीन इतिहास, कला-संस्कृति', 'Exam prep: ancient history, art & culture'), why: RT('आपकी शिलालेख/पुरातत्व वाली पकड़ सीधे काम आती है; शिक्षा वाले विज्ञापन देने वाले ज़्यादा पैसा देते हैं।', 'Your inscription/archaeology depth fits directly; education advertisers pay more.'), tier: 3, fmt: RT('15-25 मिनट के लेक्चर, सीरीज़', '15-25 min lectures, series') },
    { n: RT('अंग्रेज़ी में Indology / Ancient India', 'Indology / Ancient India in English'), why: RT('विदेश (US/UK/कनाडा) के दर्शकों पर CPM कई गुना होता है; वही रिसर्च, दूसरी भाषा।', 'Viewers in the US/UK/Canada bring much higher CPM; same research, another language.'), tier: 3, fmt: RT('8-12 मिनट डॉक्यूमेंट्री, AI डबिंग', '8-12 min documentaries, AI dubbing') },
    { n: RT('पुरातत्व स्थल / म्यूज़ियम टूर (हेरिटेज ट्रैवल)', 'Heritage sites & museum tours'), why: RT('ट्रैवल और होटल के विज्ञापन; आपके फ़ील्ड आर्कियोलॉजी के काम से वीडियो बनते हैं।', 'Travel and hotel advertisers; built from your field archaeology work.'), tier: 2, fmt: RT('10-15 मिनट, लोकेशन पर', '10-15 min, on location') },
    { n: RT('ऐतिहासिक किताबें और स्रोत-समीक्षा', 'History books & source reviews'), why: RT('किताबों के विज्ञापन + आपकी अपनी ebook की बिक्री साथ में।', 'Book advertisers plus your own ebook sales.'), tier: 2, fmt: RT('8-12 मिनट समीक्षा', '8-12 min reviews') },
    { n: RT('प्राचीन भारत का विज्ञान, धातु-कला, सिक्के', 'Ancient Indian science, metallurgy, coins'), why: RT('जिज्ञासा वाला बड़ा दर्शक वर्ग; सबूत-आधारित अंदाज़ आपकी पहचान है।', 'A large curious audience; your evidence-first style stands out.'), tier: 2, fmt: RT('8-14 मिनट', '8-14 min') },
    { n: RT('बहस के बेहतरीन हिस्से (क्लिप संकलन)', 'Debate highlight compilations'), why: RT('रोज़ के लाइव से 10-12 मिनट के संकलन: mid-roll वाली लंबाई, कम मेहनत।', 'From daily lives, 10-12 min compilations: mid-roll length, little extra work.'), tier: 1, fmt: RT('10-12 मिनट', '10-12 min') }
  ];
}

// ============================================================================
// SAMPLE DATA (clearly labelled) — lets you see the tab before signing in, and lets us test it
// ============================================================================
function revDemoData() {
  if (window.__revDemo && window.__revDemo.cur === revCur()) return window.__revDemo;
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const k = revCur() === 'USD' ? 1 / 84 : 1;
  const end = revDayIST(2), days = [];
  for (let i = 364; i >= 0; i--) {
    const d = revAddDays(end, -i), mm = +d.slice(5, 7), wd = new Date(d + 'T00:00:00Z').getUTCDay();
    const season = { 1: 0.78, 2: 0.85, 3: 1.05, 4: 0.88, 5: 0.92, 6: 0.95, 7: 0.97, 8: 1.0, 9: 1.03, 10: 1.12, 11: 1.22, 12: 1.3 }[mm];
    const v = Math.round((14000 + (364 - i) * 9) * (wd === 0 ? 1.18 : 1) * (0.85 + rnd() * 0.3));
    const rpm = (38 + rnd() * 10) * season * k;
    const r = v / 1000 * rpm, g = r / 0.55, ai = v * 0.9;
    days.push({ d, v, m: v * 7.5, r, a: r * 0.93, g, c: g / ai * 1000, pc: g / v * 1000 * 1.1, mp: v * 0.62, ai });
  }
  const titles = ['बुद्ध से पहले बुद्धिज़्म? शिलालेखों का सच', 'अशोक के शिलालेख: ब्राह्मी लिपि का प्रमाण', 'क्या रामायण दशरथ जातक की नकल है?', 'Out of Africa Debate | सबूत क्या कहते हैं', 'संस्कृत vs पाली: कौन पुरानी?', 'सांची स्तूप का असली इतिहास', 'हड़प्पा लिपि पढ़ी गई?', 'Theist vs Atheist Debate | खुली चर्चा', 'नकली वेद: Ezourvedam की कहानी', 'भारत की सबसे प्राचीन प्रतिमा', 'त्रिरत्न या सदाशिव? Elephanta', 'अंबेडकर और शूद्र: किताब क्या कहती है', 'कनकमुनि स्तंभ: निगली सागर', 'भरहुत स्तूप के शिलालेख', 'दुर्गा मूर्ति और सोनागाछी की मिट्टी'];
  const v365 = [], v28 = [], vPrev = [], meta = {};
  for (let i = 0; i < 60; i++) {
    const id = 'demo' + String(i).padStart(7, '0');
    const kind = i % 7 === 3 ? 'shorts' : i % 3 === 0 ? 'live' : 'long';
    const sec = kind === 'shorts' ? 55 : kind === 'live' ? 3600 + i * 40 : (i % 4 === 1 ? 300 + i * 3 : 600 + i * 15);
    const v = Math.round((kind === 'shorts' ? 60000 : 9000) * Math.pow(0.93, i) * (0.6 + rnd()));
    const rpm = (kind === 'shorts' ? 3 : kind === 'live' ? 26 : sec < 480 ? 30 : 46) * (0.8 + rnd() * 0.5) * k;
    const r = v / 1000 * rpm;
    v365.push({ id, v, r, a: r * 0.93, c: rpm * 1.9, pc: rpm * 2, mp: v * 0.6, m: v * 6 });
    const f28 = i < 12 ? 0.35 : 0.12 * rnd(), fp = i < 12 ? 0.25 : 0.14 * rnd();
    v28.push({ id, v: Math.round(v * f28), r: r * f28 }); vPrev.push({ id, v: Math.round(v * fp), r: r * fp });
    meta[id] = { t: titles[i % titles.length] + (i >= titles.length ? ` (भाग ${Math.floor(i / titles.length) + 1})` : ''), th: '', s: sec, k: kind, p: revAddDays(end, -i * 6) };
  }
  window.__revDemo = { at: Date.now(), cur: revCur(), end, chId: REV_DEMO_ID, demo: true, days, v365, v28, vPrev, types: { 28: null, 90: null, 365: null }, meta };
  return window.__revDemo;
}

// ============================================================================
// VIEW
// ============================================================================
const REV_TABS = [
  ['overview', '📊', 'सार', 'Overview'], ['videos', '🎬', 'वीडियो', 'Videos'], ['types', '🔀', 'Live · Long · Shorts', 'Live · Long · Shorts'],
  ['forecast', '🔮', 'अनुमान', 'Forecast'], ['topics', '🎯', 'टॉपिक', 'Topics'], ['actions', '🚀', 'अब क्या करें', 'What to do'], ['niche', '🧭', 'नीश', 'Niches']
];
function revInfo(hi, en) { return `<div class="rv-means"><span>ℹ️</span>${RT(hi, en)}</div>`; }
function revDelta(p, invert = false) {
  if (p == null || !Number.isFinite(p)) return '<span class="rv-delta rv-delta-n">—</span>';
  const good = invert ? p < 0 : p >= 0;
  return `<span class="rv-delta ${Math.abs(p) < 1 ? 'rv-delta-n' : good ? 'rv-delta-up' : 'rv-delta-down'}">${p >= 0 ? '▲' : '▼'} ${Math.abs(p).toFixed(Math.abs(p) < 10 ? 1 : 0)}%</span>`;
}
function revKindName(k) { return { live: RT('लाइव', 'Live'), long: RT('लंबे वीडियो', 'Long videos'), shorts: 'Shorts' }[k] || k; }

function renderRevenueView() {
  const u = revUi();
  const chId = revChannelId();
  const chans = state.savedChannels || [];
  const data = chId ? revCacheGet(chId) : null;
  const busy = Boolean(REV_RUN.busy[chId]);
  const err = REV_RUN.err[chId];
  const loggedIn = chId === REV_DEMO_ID || (typeof uapHasLogin === 'function' ? uapHasLogin(chId) : Boolean(state.oauth?.accessToken));
  // first open (or stale): load once per session, never in a loop
  if (chId && chId !== REV_DEMO_ID && loggedIn && !busy && !REV_RUN.tried[chId] && (!data || Date.now() - (data.at || 0) > REV_TTL)) setTimeout(() => revFetchChannel(chId), 50);

  const chPills = `
    <div class="rv-pills">
      ${chans.map(c => `<button type="button" class="rv-pill ${c.id === chId ? 'rv-pill-on' : ''}" data-rev-ch="${revEsc(c.id)}">${c.avatar ? `<img src="${revEsc(c.avatar)}" alt="" class="rv-av">` : ''}${revEsc(String(c.title || 'Channel').slice(0, 22))}</button>`).join('')}
      <button type="button" class="rv-pill ${chId === REV_DEMO_ID ? 'rv-pill-on' : ''}" data-rev-ch="${REV_DEMO_ID}" title="${RT('नमूना डेटा', 'Sample data')}">🧪 ${RT('नमूना', 'Sample')}</button>
    </div>`;
  const right = `
    <div class="rv-cur">
      <button type="button" class="${revCur() === 'INR' ? 'on' : ''}" data-rev-cur="INR">₹ INR</button><button type="button" class="${revCur() === 'USD' ? 'on' : ''}" data-rev-cur="USD">$ USD</button>
    </div>
    ${chId !== REV_DEMO_ID ? `<button type="button" id="revRefreshBtn" class="rv-btn" ${busy ? 'disabled' : ''}>${busy ? '⏳' : '↻'} ${RT('ताज़ा करें', 'Refresh')}</button>` : ''}`;

  let body = '';
  if (!chans.length && chId !== REV_DEMO_ID) body = revEmptyCard('🔌', RT('पहले YouTube चैनल जोड़ें', 'Connect a YouTube channel first'), RT('Connect दबाकर Google से लॉगिन करें। तब तक 🧪 नमूना दबाकर देख सकते हैं कि यह टैब कैसा दिखेगा।', 'Press Connect and sign in with Google. Meanwhile press 🧪 Sample to see how this tab looks.'), `<button type="button" class="rv-btn rv-btn-main" id="revConnectBtn">+ Connect</button>`);
  else if (busy && !data) body = revSkeleton();
  else if (err && (!data || err.at > (data.at || 0))) body = revErrorCard(err, chId) + (data ? revBody(data, u) : '');
  else if (!loggedIn && !data) body = revErrorCard({ code: 'nologin' }, chId);
  else if (!data) body = revSkeleton();
  else body = revBody(data, u);

  const stamp = data && !data.demo ? `<span class="rv-stamp">${RT('अपडेट', 'Updated')} ${new Date(data.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })} · ${RT('डेटा', 'data till')} ${data.end}</span>` : '';
  return `
    ${moduleHeader('revenue', right)}
    <div class="rv-top">${chPills}${stamp}</div>
    ${data?.demo ? `<div class="rv-demo">🧪 ${RT('यह नमूना डेटा है — असली कमाई नहीं। अपना हिसाब देखने के लिए ऊपर अपना चैनल चुनें।', 'This is sample data, not real earnings. Pick your channel above to see yours.')}</div>` : ''}
    ${body}
  `;
}
function revEmptyCard(icon, title, text, btn = '') {
  return `<div class="bento-card rv-empty"><div class="rv-empty-ic">${icon}</div><h3>${title}</h3><p>${text}</p>${btn}</div>`;
}
function revSkeleton() {
  return `<div class="rv-grid4">${'<div class="bento-card rv-skel"></div>'.repeat(4)}</div><div class="bento-card rv-skel" style="height:280px"></div><div class="rv-hint-center">${RT('YouTube से कमाई का हिसाब आ रहा है…', 'Fetching earnings from YouTube…')}</div>`;
}
function revErrorCard(err, chId) {
  const t = revErrText(err.code);
  const isSel = chId === state.selectedChannel;
  let btn = '';
  if (err.code === 'scope' || err.code === 'auth') btn = `<button type="button" class="rv-btn rv-btn-main" data-rev-grant="${isSel ? 'main' : 'add'}">🔐 ${RT('कमाई की अनुमति के साथ दोबारा साइन-इन', 'Sign in again with revenue permission')}</button>`;
  else if (err.code === 'nologin') btn = `<button type="button" class="rv-btn rv-btn-main" data-rev-grant="add">+ ${RT('इस चैनल पर लॉगिन', 'Sign in to this channel')}</button>`;
  else btn = `<button type="button" class="rv-btn" id="revRetryBtn">↻ ${RT('फिर कोशिश', 'Try again')}</button>`;
  return `<div class="bento-card rv-alert rv-alert-${err.code === 'bad' ? 'amber' : 'red'}">
    <div class="rv-alert-ic">${err.code === 'forbidden' ? '🔒' : err.code === 'scope' ? '🔐' : '⚠️'}</div>
    <div class="rv-alert-tx"><b>${t.title}</b><p>${t.body}</p>${err.msg && err.code === 'bad' ? `<p class="rv-small">${revEsc(err.msg)}</p>` : ''}<div class="rv-row">${btn}<button type="button" class="rv-btn rv-btn-soft" data-rev-ch="${REV_DEMO_ID}">🧪 ${RT('तब तक नमूना देखें', 'See sample meanwhile')}</button></div></div>
  </div>`;
}

function revBody(data, u) {
  const tot365 = (data.days || []).reduce((s, d) => s + d.r, 0), v365 = (data.days || []).reduce((s, d) => s + d.v, 0);
  const notMon = !data.demo && tot365 === 0;
  const tabs = `<div class="rv-tabs">${REV_TABS.map(([id, ic, hi, en]) => `<button type="button" class="rv-tab ${u.tab === id ? 'on' : ''}" data-rev-tab="${id}"><span>${ic}</span>${RT(hi, en)}</button>`).join('')}</div>`;
  const warn = notMon ? `<div class="bento-card rv-alert rv-alert-amber"><div class="rv-alert-ic">💤</div><div class="rv-alert-tx"><b>${RT('पिछले 365 दिन में कमाई शून्य दिख रही है', 'Earnings show zero for the last 365 days')}</b><p>${RT(`व्यू ${revNum(v365)} आए, पर कमाई 0। हो सकता है चैनल पर मॉनेटाइज़ेशन बंद हो, या यह लॉगिन कमाई नहीं देख सकता। नीचे के अनुमान आपके निश के आम RPM से हैं।`, `${revNum(v365)} views but 0 earnings. Monetization may be off, or this login can't see revenue. Estimates below use typical RPM for your niche.`)}</p></div></div>` : '';
  const rows = revVideos(data);
  let inner = '';
  try {
    if (u.tab === 'videos') inner = revVideosTab(data, rows, u);
    else if (u.tab === 'types') inner = revTypesTab(data, rows, u);
    else if (u.tab === 'forecast') inner = revForecastTab(data, rows, u);
    else if (u.tab === 'topics') inner = revTopicsTab(data, rows, u);
    else if (u.tab === 'actions') inner = revActionsTab(data, rows, u);
    else if (u.tab === 'niche') inner = revNicheTab(data, rows, u);
    else inner = revOverviewTab(data, rows, u);
  } catch (e) { inner = `<div class="bento-card rv-alert rv-alert-amber"><div class="rv-alert-tx"><b>${RT('यह हिस्सा नहीं बन पाया', 'This part could not be built')}</b><p class="rv-small">${revEsc(String(e.message || e).slice(0, 160))}</p></div></div>`; }
  return `${warn}${tabs}${inner}`;
}
function revPeriodChips(u) {
  return `<div class="rv-seg">${[[28, RT('28 दिन', '28 days')], [90, RT('90 दिन', '90 days')], [365, RT('365 दिन', '365 days')]].map(([n, t]) => `<button type="button" class="${u.period === n ? 'on' : ''}" data-rev-period="${n}">${t}</button>`).join('')}</div>`;
}

// ----- सार / Overview -----
function revOverviewTab(data, rows, u) {
  const P = revPeriod(data, u.period), c = P.cur;
  const mon = revMonthly(data);
  const full = mon.filter(m => m.full);
  const lastM = full[full.length - 1], prevM = full[full.length - 2];
  const mom = lastM && prevM && prevM.r > 0 ? (lastM.r - prevM.r) / prevM.r * 100 : null;
  const curMon = mon[mon.length - 1];
  const dim = curMon ? new Date(Date.UTC(+curMon.k.slice(0, 4), +curMon.k.slice(5, 7), 0)).getUTCDate() : 30;
  const pace = curMon && !curMon.full && curMon.n >= 5 ? curMon.r / curMon.n * dim : null;
  const other = Math.max(0, c.r - c.a);
  const top = [...rows].sort((a, b) => (u.period <= 28 ? b.r28 - a.r28 : b.r - a.r))[0];
  const wd = revWeekday(data), wdN = RT('रवि सोम मंगल बुध गुरु शुक्र शनि', 'Sun Mon Tue Wed Thu Fri Sat').split(' ');
  const bestWd = wd.indexOf(Math.max(...wd));
  const tiles = [
    { l: RT('कुल कमाई', 'Total earnings'), v: revMoney(c.r), d: revDelta(P.prevOk ? P.dRev : null), m: RT(`पिछले ${u.period} दिन में YouTube से आपका हिस्सा (टैक्स कटने से पहले)।`, `Your share from YouTube in the last ${u.period} days (before tax).`) },
    { l: 'RPM', v: revMoney(c.rpm), d: revDelta(P.prevOk ? P.dRpm : null), m: RT('हर 1,000 व्यू पर आपकी असली कमाई। यही सबसे ज़रूरी नंबर है।', 'What you really earn per 1,000 views. The number that matters most.') },
    { l: 'CPM', v: c.cpm ? revMoney(c.cpm) : '—', d: revDelta(P.prevOk ? P.dCpm : null), m: RT('विज्ञापन देने वाले 1,000 ऐड दिखाने के लिए कितना देते हैं (YouTube का हिस्सा मिलाकर)।', 'What advertisers pay per 1,000 ad views (including YouTube\'s share).') },
    { l: RT('ऐड वाले व्यू', 'Views with ads'), v: c.monPct ? `${c.monPct.toFixed(0)}%` : '—', d: '', m: RT(`${revShortNum(c.mp)} व्यू पर कम से कम एक ऐड चला। जितना ज़्यादा, उतनी कमाई।`, `${revShortNum(c.mp)} views showed at least one ad. Higher is better.`) },
    { l: RT('रोज़ औसत', 'Per day'), v: revMoney(c.perDay), d: '', m: RT(`इस रफ़्तार से महीना ≈ ${revMoney(c.perDay * 30)}।`, `At this pace a month ≈ ${revMoney(c.perDay * 30)}.`) },
    { l: RT('व्यू', 'Views'), v: revShortNum(c.v), d: revDelta(P.prevOk ? P.dViews : null), m: RT(`${revShortNum(c.m / 60)} घंटे देखा गया।`, `${revShortNum(c.m / 60)} hours watched.`) }
  ];
  return `
    <div class="rv-bar-line">${revPeriodChips(u)}</div>
    <div class="rv-hero bento-card">
      <div class="rv-hero-l">
        <div class="rv-hero-k">${RT(`पिछले ${u.period} दिन की कमाई`, `Earnings, last ${u.period} days`)}</div>
        <div class="rv-hero-v">${revMoney(c.r)}</div>
        <div class="rv-hero-s">${revDelta(P.prevOk ? P.dRev : null)} <span>${RT('पिछले इतने ही दिनों से', 'vs the period before')}</span></div>
        <div class="rv-hero-mini">
          ${lastM ? `<div><span>${RT('पिछला पूरा महीना', 'Last full month')}</span><b>${revMoney(lastM.r)}</b>${revDelta(mom)}</div>` : ''}
          ${pace ? `<div><span>${RT('इस महीने की रफ़्तार', 'This month\'s pace')}</span><b>≈ ${revMoney(pace)}</b><em>${RT('अनुमान', 'estimate')}</em></div>` : ''}
          ${top ? `<div><span>${RT('सबसे कमाऊ वीडियो', 'Top video')}</span><b class="rv-ell">${revEsc(top.title)}</b></div>` : ''}
        </div>
      </div>
      <div class="rv-hero-r"><canvas id="revSpark"></canvas></div>
    </div>
    <div class="rv-grid3">
      ${tiles.map(t => `<div class="bento-card rv-tile"><div class="rv-tile-l">${t.l}</div><div class="rv-tile-v">${t.v} ${t.d}</div>${revInfo(t.m, t.m)}</div>`).join('')}
    </div>
    <div class="bento-card rv-card">
      <div class="rv-card-h"><h3>${RT('रोज़ की कमाई और RPM', 'Daily earnings and RPM')}</h3><span class="rv-small">${RT('बार = कमाई · लाइन = RPM', 'bars = earnings · line = RPM')}</span></div>
      <div class="rv-chart rv-chart-lg"><canvas id="revDailyChart"></canvas></div>
      ${revInfo('जिन दिनों RPM की लाइन ऊपर है, उस दिन के वीडियो/टॉपिक पर ध्यान दें — वहाँ ऐड महँगे बिके।', 'On days the RPM line is high, ads sold dearer — look at what you posted then.')}
    </div>
    <div class="rv-grid2">
      <div class="bento-card rv-card">
        <div class="rv-card-h"><h3>${RT('महीने दर महीने', 'Month by month')}</h3>${mom != null ? `<span>${RT('पिछला महीना', 'Last month')} ${revDelta(mom)}</span>` : ''}</div>
        <div class="rv-chart"><canvas id="revMonthChart"></canvas></div>
      </div>
      <div class="bento-card rv-card">
        <div class="rv-card-h"><h3>${RT('हफ़्ते के दिन', 'Day of week')}</h3><span class="rv-small">${RT('पिछले 90 दिन, रोज़ औसत', 'last 90 days, avg per day')}</span></div>
        <div class="rv-chart"><canvas id="revWeekChart"></canvas></div>
        ${revInfo(`${wdN[bestWd]} को सबसे ज़्यादा कमाई होती है। बड़ा वीडियो या खास लाइव उसी दिन या एक दिन पहले रखें।`, `${wdN[bestWd]} earns the most. Put a big video or special live on that day or the day before.`)}
      </div>
    </div>
    <div class="bento-card rv-card">
      <div class="rv-card-h"><h3>${RT('पैसा कहाँ से आया', 'Where the money came from')}</h3></div>
      <div class="rv-split">
        <div class="rv-split-bar"><span style="width:${c.r ? (c.a / c.r * 100).toFixed(1) : 100}%" class="rv-sb-ad"></span><span style="width:${c.r ? (other / c.r * 100).toFixed(1) : 0}%" class="rv-sb-pr"></span></div>
        <div class="rv-legend"><span><i class="rv-sb-ad"></i>${RT('विज्ञापन', 'Ads')} ${revMoney(c.a)}</span><span><i class="rv-sb-pr"></i>${RT('YouTube Premium व अन्य', 'YouTube Premium & other')} ${revMoney(other)}</span></div>
      </div>
      ${revInfo('Super Chat, Super Thanks और Membership की कमाई YouTube इस रिपोर्ट में नहीं भेजता — वह YouTube Studio → Earn में दिखती है।', 'Super Chat, Super Thanks and Membership income is not in this report — see YouTube Studio → Earn.')}
    </div>
  `;
}

// ----- वीडियो / Videos -----
function revVideosTab(data, rows, u) {
  const q = String(u.vQuery || '').toLowerCase();
  let list = rows.filter(x => (u.vType === 'all' || x.kind === u.vType) && (!q || x.title.toLowerCase().includes(q)));
  const key = { rev: 'r', rpm: 'rpm', views: 'v', r28: 'r28', trend: 'trend' }[u.vSort] || 'r';
  list.sort((a, b) => b[key] - a[key]);
  const shown = list.slice(0, u.vShow);
  const counts = { top: 0, up: 0, down: 0, sleep: 0, short8: 0, lowrpm: 0 };
  rows.forEach(x => x.badges.forEach(b => { if (b.k in counts) counts[b.k]++; }));
  const kr = revKindRpm(rows);
  const sortBtn = (k, t) => `<button type="button" class="${u.vSort === k ? 'on' : ''}" data-rev-vsort="${k}">${t}</button>`;
  const typeBtn = (k, t) => `<button type="button" class="${u.vType === k ? 'on' : ''}" data-rev-vtype="${k}">${t}</button>`;
  return `
    <div class="rv-grid3 rv-grid-badges">
      ${[['top', '⭐', RT('कमाऊ वीडियो', 'Top earners'), RT('सबसे ऊपर के 10%', 'top 10%')], ['up', '📈', RT('बढ़ रहे', 'Rising'), RT('28 दिन में 20%+ ज़्यादा', '+20% in 28 days')], ['down', '📉', RT('घट रहे', 'Falling'), RT('28 दिन में 30%+ कम', '−30% in 28 days')], ['sleep', '💤', RT('सो गए', 'Asleep'), RT('28 दिन से कमाई नहीं', 'no earnings in 28 days')], ['short8', '⏱', RT('8 मिनट से छोटे', 'Under 8 min'), RT('mid-roll नहीं लगते', 'no mid-rolls')], ['lowrpm', '🔧', RT('RPM कम', 'Low RPM'), RT('अपनी किस्म के औसत से 40% कम', '40% below their type')]].map(([k, ic, t, s]) => `<div class="bento-card rv-btile"><span class="rv-btile-ic">${ic}</span><div><b>${counts[k]}</b><div>${t}</div><small>${s}</small></div></div>`).join('')}
    </div>
    <div class="bento-card rv-card">
      <div class="rv-card-h"><h3>${RT('सबसे ज़्यादा कमाने वाले 10 वीडियो', 'Top 10 earning videos')}</h3><span class="rv-small">${RT('365 दिन', '365 days')}</span></div>
      <div class="rv-chart rv-chart-lg"><canvas id="revTopChart"></canvas></div>
    </div>
    <div class="bento-card rv-card">
      <div class="rv-toolbar">
        <input type="search" id="revVQuery" class="rv-input" placeholder="${RT('वीडियो खोजें…', 'Search videos…')}" value="${revEsc(u.vQuery || '')}">
        <div class="rv-seg">${typeBtn('all', RT('सब', 'All'))}${typeBtn('long', RT('लंबे', 'Long'))}${typeBtn('live', RT('लाइव', 'Live'))}${typeBtn('shorts', 'Shorts')}</div>
        <div class="rv-seg">${sortBtn('rev', RT('कमाई', 'Earnings'))}${sortBtn('r28', RT('28 दिन', '28 days'))}${sortBtn('rpm', 'RPM')}${sortBtn('views', RT('व्यू', 'Views'))}${sortBtn('trend', RT('रुझान', 'Trend'))}</div>
      </div>
      <div class="rv-table">
        <div class="rv-tr rv-th"><div>${RT('वीडियो', 'Video')}</div><div>${RT('कमाई (365 दिन)', 'Earnings (365d)')}</div><div>RPM</div><div>${RT('28 दिन', '28 days')}</div><div>${RT('स्थिति', 'Status')}</div></div>
        ${shown.map(x => `
          <details class="rv-tr-wrap">
            <summary class="rv-tr">
              <div class="rv-vid">${x.thumb ? `<img src="${revEsc(x.thumb)}" alt="" loading="lazy">` : '<span class="rv-noth">▶</span>'}<div><div class="rv-vt">${revEsc(x.title)}</div><div class="rv-small">${revKindName(x.kind)}${x.sec ? ' · ' + revDur(x.sec) : ''} · ${revShortNum(x.v)} ${RT('व्यू', 'views')}</div></div></div>
              <div><b>${revMoney(x.r)}</b><div class="rv-meter"><span style="width:${Math.min(100, x.share * 3).toFixed(1)}%"></span></div><div class="rv-small">${x.share.toFixed(1)}% ${RT('हिस्सा', 'share')}</div></div>
              <div><b>${x.v ? revMoney(x.rpm) : '—'}</b></div>
              <div><b>${revMoney(x.r28)}</b><div class="rv-small">${x.rPrev > 0 ? revDelta(x.trend) : ''}</div></div>
              <div class="rv-badges">${x.badges.map(b => `<span class="rv-badge ${b.c}">${b.t}</span>`).join('') || '<span class="rv-small">—</span>'}</div>
            </summary>
            <div class="rv-detail">${revVideoDetail(x, kr, revRpmBand(data))}</div>
          </details>`).join('') || `<div class="rv-hint-center">${RT('कोई वीडियो नहीं मिला', 'No videos found')}</div>`}
      </div>
      ${list.length > shown.length ? `<button type="button" class="rv-btn rv-more" data-rev-more="1">${RT(`और दिखाएँ (${list.length - shown.length} बाकी)`, `Show more (${list.length - shown.length} left)`)}</button>` : ''}
      ${revInfo('वीडियो पर टैप करें: अनुमान, कमियाँ और सुधार का रास्ता खुलेगा। YouTube सिर्फ़ ऊपर के 200 वीडियो का अलग हिसाब देता है।', 'Tap a video for its forecast, weak points and fixes. YouTube gives per-video detail for the top 200 only.')}
    </div>`;
}
const revDur = (s) => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), ss = s % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}` : `${m}:${String(ss).padStart(2, '0')}`; };
function revVideoDetail(x, kr, band) {
  const fc = [10000, 50000, 100000, 500000].map(n => ({ n, f: revForecastVideo(x, n, kr, band) }));
  const tips = [];
  if (x.badges.some(b => b.k === 'short8')) tips.push(RT('8 मिनट से छोटा है — ऐसे टॉपिक का अगला वीडियो 8+ मिनट रखें ताकि mid-roll लगे।', 'Under 8 min — make the next one on this topic 8+ min so mid-rolls run.'));
  if (x.badges.some(b => b.k === 'lowrpm')) tips.push(RT('RPM कम है — ऐसा टॉपिक/टाइटल विज्ञापन वालों के लिए कम आकर्षक हो सकता है, या ऐड ब्रेक कम हैं। Studio में ऐड सेटिंग देखें।', 'Low RPM — the topic may attract fewer advertisers, or there are few ad breaks. Check ad settings in Studio.'));
  if (x.badges.some(b => b.k === 'down' || b.k === 'sleep')) tips.push(RT('कमाई घटी है — नया टाइटल/थंबनेल और नए वीडियो के end screen में जोड़ना मदद करेगा।', 'Earnings fell — a new title/thumbnail and adding it to new end screens will help.'));
  if (x.badges.some(b => b.k === 'top' || b.k === 'hirpm')) tips.push(RT('यह कमाऊ टॉपिक है — इसका भाग-2 या जुड़ा हुआ वीडियो बनाएँ।', 'A money topic — make a part 2 or a related video.'));
  const local = (state.videos || []).some(v => v.id === x.id);
  return `
    <div class="rv-det-grid">
      <div>
        <div class="rv-det-h">🔮 ${RT('अगर यह वीडियो इतना चले', 'If this video reaches')} <em>${RT('अनुमान', 'estimate')}</em></div>
        <div class="rv-fc-mini">${fc.map(({ n, f }) => `<div><span>${revShortNum(n)} ${RT('व्यू', 'views')}</span><b>${revMoney(f.mid)}</b><small>${revMoney(f.low, { short: true })}–${revMoney(f.high, { short: true })}</small></div>`).join('')}</div>
        <div class="rv-small">${fc[0].f.own ? RT(`इसी वीडियो के RPM (${revMoney(fc[0].f.rpm)}) से`, `From this video's own RPM (${revMoney(fc[0].f.rpm)})`) : RT(`कम व्यू हैं, इसलिए ${revKindName(x.kind)} के औसत RPM (${revMoney(fc[0].f.rpm)}) से`, `Few views, so from the average ${revKindName(x.kind)} RPM (${revMoney(fc[0].f.rpm)})`)}</div>
      </div>
      <div>
        <div class="rv-det-h">🛠 ${RT('क्या करें', 'What to do')}</div>
        ${tips.length ? `<ul class="rv-ul">${tips.map(t => `<li>${t}</li>`).join('')}</ul>` : `<div class="rv-small">${RT('यह वीडियो ठीक चल रहा है।', 'This video is doing fine.')}</div>`}
        <div class="rv-row">
          ${local ? `<button type="button" class="rv-btn rv-btn-xs" data-rev-go="seo" data-rev-vid="${revEsc(x.id)}">✏️ ${RT('SEO सुधारें', 'Fix SEO')}</button><button type="button" class="rv-btn rv-btn-xs" data-rev-go="thumbnail" data-rev-vid="${revEsc(x.id)}">🖼 ${RT('थंबनेल', 'Thumbnail')}</button>` : ''}
          ${/^[\w-]{11}$/.test(x.id) ? `<a class="rv-btn rv-btn-xs" target="_blank" rel="noopener" href="https://studio.youtube.com/video/${encodeURIComponent(x.id)}/monetization/ads">💰 ${RT('Studio में ऐड सेटिंग', 'Ad settings in Studio')}</a>` : ''}
        </div>
      </div>
    </div>`;
}

// ----- Live · Long · Shorts -----
function revTypesTab(data, rows, u) {
  const s = revTypeSplit(data, u.period, rows);
  const best = ['live', 'long', 'shorts'].sort((a, b) => s[b].rpm - s[a].rpm)[0];
  const ins = [];
  if (s.shorts.vShare > s.shorts.rShare * 2 && s.shorts.vShare > 15) ins.push(RT(`Shorts ${s.shorts.vShare.toFixed(0)}% व्यू लाते हैं पर ${s.shorts.rShare.toFixed(0)}% कमाई — Shorts को लंबे वीडियो तक पहुँचाने का रास्ता बनाएँ।`, `Shorts bring ${s.shorts.vShare.toFixed(0)}% of views but ${s.shorts.rShare.toFixed(0)}% of earnings — use them to send people to long videos.`));
  if (s.live.rpm && s.long.rpm && s.live.rpm < s.long.rpm * 0.8) ins.push(RT(`लाइव का RPM लंबे वीडियो से ${((1 - s.live.rpm / s.long.rpm) * 100).toFixed(0)}% कम है — लाइव में mid-roll ऐड ज़्यादा डालें।`, `Live RPM is ${((1 - s.live.rpm / s.long.rpm) * 100).toFixed(0)}% below long videos — insert more mid-roll ads in lives.`));
  if (s.live.rShare > 40) ins.push(RT('आपकी आधी के करीब कमाई लाइव से है — रोज़ का लाइव आपकी कमाई की रीढ़ है, समय पक्का रखें।', 'Close to half your earnings come from lives — keep the daily live at a fixed time.'));
  return `
    <div class="rv-bar-line">${revPeriodChips(u)}<span class="rv-small">${s.src === 'api' ? RT('YouTube की अपनी गिनती', 'YouTube\'s own split') : RT('वीडियो के हिसाब से जोड़कर (ऊपर के 200)', 'Added up from videos (top 200)')}</span></div>
    <div class="rv-grid3">
      ${['live', 'long', 'shorts'].map(k => `
        <div class="bento-card rv-type rv-type-${k}">
          <div class="rv-type-h"><span>${{ live: '🔴', long: '🎬', shorts: '📱' }[k]}</span><b>${revKindName(k)}</b>${k === best ? `<em>${RT('सबसे ऊँचा RPM', 'Best RPM')}</em>` : ''}</div>
          <div class="rv-type-v">${revMoney(s[k].r)}</div>
          <div class="rv-type-g"><div><span>RPM</span><b>${s[k].v ? revMoney(s[k].rpm) : '—'}</b></div><div><span>${RT('व्यू', 'Views')}</span><b>${revShortNum(s[k].v)}</b></div><div><span>${RT('वीडियो', 'Videos')}</span><b>${s[k].count}</b></div></div>
          <div class="rv-two"><div><small>${RT('कमाई का हिस्सा', 'Share of earnings')}</small><div class="rv-meter rv-meter-lg"><span style="width:${s[k].rShare.toFixed(1)}%"></span></div><b>${s[k].rShare.toFixed(0)}%</b></div><div><small>${RT('व्यू का हिस्सा', 'Share of views')}</small><div class="rv-meter rv-meter-lg rv-meter-gray"><span style="width:${s[k].vShare.toFixed(1)}%"></span></div><b>${s[k].vShare.toFixed(0)}%</b></div></div>
        </div>`).join('')}
    </div>
    <div class="rv-grid2">
      <div class="bento-card rv-card"><div class="rv-card-h"><h3>${RT('व्यू का हिस्सा vs कमाई का हिस्सा', 'Share of views vs share of earnings')}</h3></div><div class="rv-chart"><canvas id="revTypeChart"></canvas></div></div>
      <div class="bento-card rv-card"><div class="rv-card-h"><h3>${RT('इसका मतलब', 'What it means')}</h3></div>
        ${ins.length ? `<ul class="rv-ul rv-ul-lg">${ins.map(t => `<li>${t}</li>`).join('')}</ul>` : `<p class="rv-small">${RT('तीनों का संतुलन ठीक है।', 'The three are well balanced.')}</p>`}
        ${revInfo('RPM हर किस्म का अलग होता है: Shorts में ऐड कम बिकते हैं, लंबे वीडियो में 8 मिनट के बाद बीच के ऐड लगते हैं।', 'RPM differs by type: Shorts sell few ads; long videos get mid-rolls after 8 minutes.')}
      </div>
    </div>`;
}

// ----- अनुमान / Forecast -----
function revForecastTab(data, rows, u) {
  const kr = revKindRpm(rows), band = revRpmBand(data);
  const pick = rows.find(x => x.id === u.fcVid) || rows[0];
  const views = Math.max(1000, revN(u.fcViews) || 100000);
  const f = revForecastVideo(pick, views, kr, band);
  const proj = revProjection(data);
  const s90 = revTypeSplit(data, 90, rows);
  const wi = u.whatIf;
  const base = { live: s90.live.v / 90 * 30, long: s90.long.v / 90 * 30, shorts: s90.shorts.v / 90 * 30 };
  const nowM = base.live / 1000 * s90.live.rpm + base.long / 1000 * s90.long.rpm + base.shorts / 1000 * s90.shorts.rpm;
  const rpmUp = 1 + wi.rpm / 100;
  const newM = (base.live * (1 + wi.live / 100) / 1000 * s90.live.rpm + base.long * (1 + wi.long / 100) / 1000 * s90.long.rpm + base.shorts * (1 + wi.shorts / 100) / 1000 * s90.shorts.rpm) * rpmUp;
  const slider = (k, label, max, hint) => `<label class="rv-sl"><span>${label}</span><input type="range" min="0" max="${max}" step="5" value="${wi[k]}" data-rev-wi="${k}"><b>+${wi[k]}%</b><small>${hint}</small></label>`;
  const mName = (k) => new Date(k + '-01T00:00:00Z').toLocaleDateString(revLang() === 'en' ? 'en-IN' : 'hi-IN', { month: 'long', year: 'numeric' });
  return `
    <div class="rv-estimate">🔮 ${RT('इस हिस्से के सारे नंबर आपके पिछले डेटा से बने अनुमान हैं, पक्की कमाई नहीं।', 'Every number here is an estimate from your past data, not guaranteed earnings.')}</div>
    <div class="rv-grid2">
      <div class="bento-card rv-card">
        <div class="rv-card-h"><h3>🎬 ${RT('एक वीडियो कितना कमा सकता है', 'What one video can earn')}</h3></div>
        <select id="revFcVid" class="rv-input">${rows.slice(0, 200).map(x => `<option value="${revEsc(x.id)}" ${x.id === pick?.id ? 'selected' : ''}>${revEsc(x.title.slice(0, 80))}</option>`).join('')}</select>
        <label class="rv-sl rv-sl-big"><span>${RT('अगर व्यू हों', 'If it gets')}</span><input type="range" min="1000" max="1000000" step="1000" value="${views}" id="revFcViews"><b id="revFcViewsTxt">${revShortNum(views)} ${RT('व्यू', 'views')}</b></label>
        <div class="rv-fc">
          <div><small>${RT('कम', 'Low')}</small><b>${revMoney(f.low)}</b></div>
          <div class="rv-fc-mid"><small>${RT('सबसे संभावित', 'Most likely')}</small><b id="revFcMid">${revMoney(f.mid)}</b></div>
          <div><small>${RT('ज़्यादा', 'High')}</small><b>${revMoney(f.high)}</b></div>
        </div>
        ${revInfo(f.own ? `इसी वीडियो का RPM ${revMoney(f.rpm)} है; दायरा आपके रोज़ के RPM के उतार-चढ़ाव से।` : `इस वीडियो के व्यू कम हैं, इसलिए ${revKindName(pick?.kind)} का औसत RPM ${revMoney(f.rpm)} लिया।`, f.own ? `This video's RPM is ${revMoney(f.rpm)}; the range comes from your daily RPM swings.` : `Few views, so the average ${revKindName(pick?.kind)} RPM ${revMoney(f.rpm)} is used.`)}
      </div>
      <div class="bento-card rv-card">
        <div class="rv-card-h"><h3>📈 ${RT('अगले 3 महीने', 'Next 3 months')}</h3>${proj ? `<span class="rv-small">${proj.seasonal ? RT('आपके पिछले साल के महीनों के पैटर्न समेत', 'includes your own monthly pattern from last year') : RT('पिछले 90 दिन के रुझान से', 'from the last 90 days trend')}</span>` : ''}</div>
        ${proj ? `<div class="rv-chart"><canvas id="revProjChart"></canvas></div>
        <div class="rv-proj">${proj.months.map(m => `<div><span>${mName(m.k)}</span><b>${revMoney(m.mid)}</b><small>${revMoney(m.low, { short: true })} – ${revMoney(m.high, { short: true })}</small></div>`).join('')}</div>` : `<p class="rv-small">${RT('कम से कम 30 दिन का डेटा चाहिए।', 'Needs at least 30 days of data.')}</p>`}
      </div>
    </div>
    <div class="bento-card rv-card">
      <div class="rv-card-h"><h3>🧮 ${RT('अगर ऐसा करें तो कमाई कितनी', 'What if you do this')}</h3><button type="button" class="rv-btn rv-btn-xs rv-btn-soft" data-rev-wireset="1">↺ ${RT('शून्य', 'Reset')}</button></div>
      <div class="rv-wi">
        <div class="rv-wi-sl">
          ${slider('long', RT('लंबे वीडियो के व्यू', 'Long video views'), 200, RT('ज़्यादा वीडियो/बेहतर थंबनेल', 'more videos / better thumbnails'))}
          ${slider('live', RT('लाइव के व्यू', 'Live views'), 200, RT('सही समय, प्रचार', 'right time, promotion'))}
          ${slider('shorts', RT('Shorts के व्यू', 'Shorts views'), 300, RT('रोज़ Shorts', 'daily Shorts'))}
          ${slider('rpm', RT('RPM में सुधार', 'RPM improvement'), 60, RT('8+ मिनट, mid-roll, कमाऊ टॉपिक', '8+ min, mid-rolls, money topics'))}
        </div>
        <div class="rv-wi-res">
          <div><small>${RT('अभी हर महीने (≈)', 'Now per month (≈)')}</small><b>${revMoney(nowM)}</b></div>
          <div class="rv-wi-arrow">→</div>
          <div class="rv-wi-new"><small>${RT('बदलाव के बाद (≈)', 'After the change (≈)')}</small><b>${revMoney(newM)}</b><span>${revDelta(nowM ? (newM - nowM) / nowM * 100 : null)} · ${revMoney(newM - nowM, { sign: true })}/${RT('महीना', 'month')}</span></div>
        </div>
      </div>
      <div class="rv-chart rv-chart-sm"><canvas id="revWiChart"></canvas></div>
      ${revInfo('पिछले 90 दिन के आपके असली व्यू और हर किस्म के RPM से गणना। स्लाइडर हिलाकर देखें कि किस बदलाव से सबसे ज़्यादा फ़र्क पड़ता है।', 'Calculated from your real views and per-type RPM of the last 90 days. Move the sliders to see which change matters most.')}
    </div>`;
}

// ----- टॉपिक / Topics -----
function revTopicsTab(data, rows, u) {
  const topics = revTopics(rows, data);
  const avg = revSumDays((data.days || []).slice(-365)).rpm;
  const verdict = (t) => t.rpm >= avg * 1.2 && t.v >= 3000 ? ['rv-b-green', RT('🔥 और बनाएँ', '🔥 Make more')] : t.rpm < avg * 0.75 ? ['rv-b-red', RT('कम कमाई', 'Low pay')] : ['rv-b-gray', RT('ठीक', 'OK')];
  return `
    <div class="bento-card rv-card">
      <div class="rv-card-h"><h3>🎯 ${RT('किस टॉपिक में कितना पैसा', 'Money by topic')}</h3>
        <div class="rv-row"><button type="button" class="rv-btn rv-btn-xs" id="revAiTopicsBtn">✨ ${data.aiTopics ? RT('AI से फिर समूह बनाएँ', 'Regroup with AI') : RT('AI से टॉपिक समूह बनाएँ', 'Group topics with AI')}</button>${data.aiTopics ? `<button type="button" class="rv-btn rv-btn-xs rv-btn-soft" id="revAiTopicsClear">${RT('शब्दों वाला देखें', 'Use word groups')}</button>` : ''}</div></div>
      <p class="rv-small">${data.aiTopics ? RT('AI ने आपके वीडियो के टाइटल पढ़कर समूह बनाए।', 'AI grouped your videos by their titles.') : RT('आपके टाइटल में बार-बार आने वाले शब्दों से (कम से कम 3 वीडियो)। बेहतर समूह के लिए AI बटन दबाएँ।', 'From words that repeat in your titles (3+ videos). Press the AI button for better groups.')}</p>
      ${topics.length ? `<div class="rv-chart rv-chart-lg"><canvas id="revTopicChart"></canvas></div>` : ''}
    </div>
    <div class="bento-card rv-card">
      <div class="rv-table rv-table-topic">
        <div class="rv-tr rv-th"><div>${RT('टॉपिक', 'Topic')}</div><div>RPM</div><div>${RT('कुल कमाई', 'Earnings')}</div><div>${RT('प्रति वीडियो', 'Per video')}</div><div>${RT('फ़ैसला', 'Verdict')}</div></div>
        ${topics.map(t => { const [c, l] = verdict(t); return `<div class="rv-tr"><div><b>${revEsc(t.name)}</b><div class="rv-small">${t.n} ${RT('वीडियो', 'videos')} · ${revShortNum(t.v)} ${RT('व्यू', 'views')}${t.best ? ' · ' + RT('सबसे अच्छा: ', 'best: ') + revEsc(t.best.title.slice(0, 50)) : ''}</div></div><div><b>${revMoney(t.rpm)}</b></div><div>${revMoney(t.r)}</div><div>${revMoney(t.perVid)}</div><div><span class="rv-badge ${c}">${l}</span></div></div>`; }).join('') || `<div class="rv-hint-center">${RT('अभी टॉपिक बनाने लायक वीडियो नहीं', 'Not enough videos for topics yet')}</div>`}
      </div>
      ${revInfo(`चैनल का औसत RPM ${revMoney(avg)} है। जिन टॉपिक का RPM इससे 20% ऊपर है और व्यू भी अच्छे हैं, उन पर अगले वीडियो बनाएँ।`, `Your average RPM is ${revMoney(avg)}. Topics 20% above it with good views are where your next videos should go.`)}
    </div>`;
}

// ----- अब क्या करें / What to do -----
function revActionsTab(data, rows, u) {
  const acts = revActions(data, rows);
  const withGain = acts.filter(a => a.gain > 0);
  const totalGain = withGain.reduce((s, a) => s + a.gain, 0);
  const done = state.revUi.doneActs || {};
  return `
    <div class="rv-hero bento-card rv-hero-act">
      <div class="rv-hero-l">
        <div class="rv-hero-k">${RT('इन कदमों से हर महीने संभावित बढ़त', 'Possible monthly gain from these steps')}</div>
        <div class="rv-hero-v">${totalGain ? '≈ ' + revMoney(totalGain, { sign: true }) : '—'}</div>
        <div class="rv-hero-s"><em>${RT('अनुमान — आपके अपने डेटा से', 'estimate — from your own data')}</em></div>
      </div>
      <div class="rv-hero-r">${withGain.length ? '<canvas id="revActChart"></canvas>' : ''}</div>
    </div>
    <div class="rv-acts">
      ${acts.map((a, i) => `
        <div class="bento-card rv-act ${done[a.id] ? 'rv-act-done' : ''}">
          <div class="rv-act-n">${i + 1}</div>
          <div class="rv-act-b">
            <div class="rv-act-h"><span>${a.icon}</span><b>${revEsc(a.title)}</b>${a.gain > 0 ? `<em>≈ ${revMoney(a.gain, { sign: true })}/${RT('महीना', 'mo')}</em>` : ''}</div>
            <p>${a.why}</p>
            <ol class="rv-steps">${a.steps.map(s => `<li>${s}</li>`).join('')}</ol>
            ${a.list ? `<div class="rv-small">${a.list.slice(0, 5).map(t => '• ' + revEsc(t.slice(0, 70))).join('<br>')}</div>` : ''}
            <div class="rv-row">
              ${a.go ? `<button type="button" class="rv-btn rv-btn-xs" data-rev-go="${a.go}">${RT('शुरू करें →', 'Start →')}</button>` : ''}
              <button type="button" class="rv-btn rv-btn-xs rv-btn-soft" data-rev-done="${a.id}">${done[a.id] ? '✓ ' + RT('हो गया', 'Done') : RT('हो गया पर निशान', 'Mark done')}</button>
            </div>
          </div>
        </div>`).join('')}
    </div>
    ${revInfo('ऊपर वाले कदम सबसे ज़्यादा असर वाले हैं। बिना ₹ वाले कदम ज़रूरी हैं पर उनकी कमाई इस रिपोर्ट में नहीं गिनी जा सकती।', 'Steps at the top have the most effect. Steps without ₹ still matter, but their income cannot be counted in this report.')}`;
}

// ----- नीश / Niches -----
function revNicheTab(data, rows, u) {
  const ideas = revNicheIdeas();
  const ai = data.aiNiches;
  const tierTxt = (t) => [RT('मध्यम', 'Medium'), RT('अच्छा', 'Good'), RT('ऊँचा', 'High')][Math.max(0, Math.min(2, t - 1))];
  return `
    <div class="rv-estimate">🧭 ${RT('ये सुझाव हैं — पक्का नहीं कि हर नीश में इतनी कमाई होगी। पहले 3-4 वीडियो बनाकर ऊपर के "टॉपिक" टैब में RPM देखें।', 'These are suggestions, not promises. Make 3-4 videos first and check their RPM in the Topics tab.')}</div>
    <div class="rv-niches">
      ${ideas.map(x => `
        <div class="bento-card rv-niche">
          <div class="rv-niche-h"><b>${x.n}</b><span class="rv-tier rv-tier-${x.tier}">${RT('विज्ञापन दर', 'Ad rate')}: ${tierTxt(x.tier)}</span></div>
          <p>${x.why}</p>
          <div class="rv-small">🎞 ${x.fmt}</div>
        </div>`).join('')}
    </div>
    <div class="bento-card rv-card">
      <div class="rv-card-h"><h3>✨ ${RT('आपके डेटा से AI के सुझाव', 'AI suggestions from your data')}</h3><button type="button" class="rv-btn rv-btn-xs" id="revAiNicheBtn">${ai ? RT('फिर से', 'Again') : RT('सुझाव लें', 'Get ideas')}</button></div>
      ${ai?.length ? `<div class="rv-niches">${ai.map(x => `<div class="rv-niche rv-niche-ai"><div class="rv-niche-h"><b>${revEsc(x.name)}</b>${x.tier ? `<span class="rv-tier rv-tier-${Math.max(1, Math.min(3, x.tier))}">${tierTxt(x.tier)}</span>` : ''}</div><p>${revEsc(x.why || '')}</p>${x.first ? `<div class="rv-small">▶ ${RT('पहला वीडियो', 'First video')}: ${revEsc(x.first)}</div>` : ''}</div>`).join('')}</div>` : `<p class="rv-small">${RT('AI आपके सबसे कमाऊ टॉपिक देखकर आपके विषय के पास वाले नीश सुझाएगा।', 'AI looks at your best-paying topics and suggests niches close to your subject.')}</p>`}
    </div>`;
}

// ---------- Command Home snapshot (cache only, never calls YouTube) ----------
function revenueSnapshotCardHtml() {
  try {
    const chId = state.selectedChannel;
    const d = chId ? revCacheGet(chId) : null;
    if (!d || !(d.days || []).length) {
      return `<button type="button" data-quick-go="revenue" class="quick-go-btn bento-card rv-snap rv-snap-empty"><span>💰</span><div><b>${RT('कमाई का पूरा हिसाब', 'Full earnings ledger')}</b><small>${RT('RPM, हर वीडियो की कमाई, अनुमान और कमाई बढ़ाने के कदम', 'RPM, per-video earnings, forecasts and steps to earn more')}</small></div><em>${RT('खोलें →', 'Open →')}</em></button>`;
    }
    const P = revPeriod(d, 28);
    const total = (d.days || []).reduce((s, x) => s + x.r, 0);
    if (!total) return '';
    return `<button type="button" data-quick-go="revenue" class="quick-go-btn bento-card rv-snap">
      <span>💰</span>
      <div class="rv-snap-k"><small>${RT('कमाई, 28 दिन', 'Earnings, 28 days')}</small><b>${revMoney(P.cur.r)}</b>${revDelta(P.prevOk ? P.dRev : null)}</div>
      <div class="rv-snap-k"><small>RPM</small><b>${revMoney(P.cur.rpm)}</b>${revDelta(P.prevOk ? P.dRpm : null)}</div>
      <div class="rv-snap-k rv-snap-hide"><small>${RT('रोज़ औसत', 'Per day')}</small><b>${revMoney(P.cur.perDay)}</b></div>
      <em>${RT('पूरा हिसाब →', 'Details →')}</em>
    </button>`;
  } catch (e) { return ''; }
}

// ============================================================================
// CHARTS + EVENTS
// ============================================================================
function revColors() {
  const cs = getComputedStyle(document.body);
  const ink = (cs.getPropertyValue('--text-ink') || '#18181B').trim(), muted = (cs.getPropertyValue('--text-muted') || '#64625D').trim(), grid = (cs.getPropertyValue('--border-warm') || '#E7E5DF').trim();
  return { ink, muted, grid, red: '#E63946', green: '#10B981', amber: '#F59E0B', blue: '#3B82F6', violet: '#8B5CF6', gray: '#A8A29E' };
}
function revChart(id, cfg) {
  const el = document.getElementById(id);
  if (!el || !window.Chart) return null;
  const C = revColors();
  cfg.options = cfg.options || {};
  cfg.options.responsive = true; cfg.options.maintainAspectRatio = false;
  cfg.options.plugins = { legend: { display: false, labels: { color: C.muted, boxWidth: 10, font: { size: 11 } } }, tooltip: { backgroundColor: '#18181B', padding: 10, cornerRadius: 10, titleFont: { size: 12 }, bodyFont: { size: 12 } }, ...(cfg.options.plugins || {}) };
  Object.values(cfg.options.scales || {}).forEach(s => { s.grid = { color: C.grid, drawBorder: false, ...(s.grid || {}) }; s.ticks = { color: C.muted, font: { size: 10 }, ...(s.ticks || {}) }; s.border = { display: false }; });
  try { const ch = new Chart(el, cfg); try { activeCharts.push(ch); } catch (e) {} return ch; } catch (e) { return null; }
}
const revMoneyTick = (v) => revMoney(v, { short: true });
function revDrawCharts() {
  const u = revUi(), chId = revChannelId(), data = chId ? revCacheGet(chId) : null;
  if (!data || !(data.days || []).length) return;
  if (!window.Chart) { window.ssiroLoadChart(revDrawCharts); return; }
  const C = revColors(), rows = revVideos(data);
  const lbl = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const moneyTip = { callbacks: { label: (c) => `${c.dataset.label}: ${c.dataset.yAxisID === 'y2' ? revMoney(c.raw) : (c.dataset.isViews ? revNum(c.raw) : revMoney(c.raw))}` } };
  if (u.tab === 'overview') {
    const P = revPeriod(data, u.period);
    let pts = P.days;
    if (u.period === 365) { // weekly bars for a year
      const w = []; for (let i = 0; i < pts.length; i += 7) { const s = pts.slice(i, i + 7); w.push({ d: s[0].d, r: s.reduce((a, x) => a + x.r, 0), v: s.reduce((a, x) => a + x.v, 0) }); }
      pts = w;
    }
    revChart('revDailyChart', { type: 'bar', data: { labels: pts.map(p => lbl(p.d)), datasets: [
      { label: RT('कमाई', 'Earnings'), data: pts.map(p => +p.r.toFixed(2)), backgroundColor: C.red + 'CC', borderRadius: 4, yAxisID: 'y', order: 2 },
      { label: 'RPM', type: 'line', data: pts.map(p => p.v ? +(p.r / p.v * 1000).toFixed(2) : null), borderColor: C.ink, backgroundColor: C.ink, borderWidth: 1.8, pointRadius: 0, tension: 0.35, yAxisID: 'y2', order: 1 }
    ] }, options: { interaction: { mode: 'index', intersect: false }, plugins: { legend: { display: true }, tooltip: moneyTip }, scales: { x: { grid: { display: false }, ticks: { maxTicksLimit: 8 } }, y: { ticks: { callback: revMoneyTick } }, y2: { position: 'right', grid: { display: false }, ticks: { callback: revMoneyTick } } } } });
    const spark = P.days.slice(-Math.min(60, P.days.length));
    revChart('revSpark', { type: 'line', data: { labels: spark.map(p => lbl(p.d)), datasets: [{ label: RT('कमाई', 'Earnings'), data: spark.map(p => +p.r.toFixed(2)), borderColor: C.red, backgroundColor: C.red + '22', fill: true, tension: 0.4, pointRadius: 0, borderWidth: 2 }] }, options: { plugins: { tooltip: moneyTip }, scales: { x: { display: false }, y: { display: false } } } });
    const mon = revMonthly(data).slice(-13);
    revChart('revMonthChart', { type: 'bar', data: { labels: mon.map(m => new Date(m.k + '-01T00:00:00Z').toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })), datasets: [{ label: RT('कमाई', 'Earnings'), data: mon.map(m => +m.r.toFixed(2)), backgroundColor: mon.map(m => m.full ? C.red + 'CC' : C.red + '55'), borderRadius: 6 }] }, options: { plugins: { tooltip: moneyTip }, scales: { x: { grid: { display: false } }, y: { ticks: { callback: revMoneyTick } } } } });
    const wd = revWeekday(data), names = RT('रवि सोम मंगल बुध गुरु शुक्र शनि', 'Sun Mon Tue Wed Thu Fri Sat').split(' '), mx = Math.max(...wd);
    revChart('revWeekChart', { type: 'bar', data: { labels: names, datasets: [{ label: RT('रोज़ औसत', 'Avg per day'), data: wd.map(x => +x.toFixed(2)), backgroundColor: wd.map(x => x === mx ? C.green : C.gray + '99'), borderRadius: 6 }] }, options: { plugins: { tooltip: moneyTip }, scales: { x: { grid: { display: false } }, y: { ticks: { callback: revMoneyTick } } } } });
  }
  if (u.tab === 'videos') {
    const top = [...rows].sort((a, b) => b.r - a.r).slice(0, 10);
    revChart('revTopChart', { type: 'bar', data: { labels: top.map(x => x.title.length > 38 ? x.title.slice(0, 36) + '…' : x.title), datasets: [{ label: RT('कमाई', 'Earnings'), data: top.map(x => +x.r.toFixed(2)), backgroundColor: top.map(x => ({ live: C.red, long: C.ink, shorts: C.amber }[x.kind] || C.gray) + 'D0'), borderRadius: 6 }] }, options: { indexAxis: 'y', plugins: { tooltip: moneyTip }, scales: { x: { ticks: { callback: revMoneyTick } }, y: { grid: { display: false }, ticks: { font: { size: 11 } } } } } });
  }
  if (u.tab === 'types') {
    const s = revTypeSplit(data, u.period, rows), ks = ['live', 'long', 'shorts'];
    revChart('revTypeChart', { type: 'bar', data: { labels: ks.map(revKindName), datasets: [
      { label: RT('व्यू का हिस्सा %', 'Share of views %'), data: ks.map(k => +s[k].vShare.toFixed(1)), backgroundColor: C.gray + 'AA', borderRadius: 6 },
      { label: RT('कमाई का हिस्सा %', 'Share of earnings %'), data: ks.map(k => +s[k].rShare.toFixed(1)), backgroundColor: C.red + 'D0', borderRadius: 6 }
    ] }, options: { plugins: { legend: { display: true } }, scales: { x: { grid: { display: false } }, y: { max: 100, ticks: { callback: (v) => v + '%' } } } } });
  }
  if (u.tab === 'forecast') {
    const proj = revProjection(data);
    if (proj) {
      const hist = revMonthly(data).filter(m => m.full).slice(-6);
      const labels = [...hist.map(m => m.k), ...proj.months.map(m => m.k)].map(k => new Date(k + '-01T00:00:00Z').toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }));
      const nH = hist.length;
      revChart('revProjChart', { type: 'bar', data: { labels, datasets: [
        { label: RT('असली', 'Actual'), data: [...hist.map(m => +m.r.toFixed(2)), ...proj.months.map(() => null)], backgroundColor: C.ink + 'CC', borderRadius: 6 },
        { label: RT('अनुमान दायरा', 'Estimate range'), data: [...hist.map(() => null), ...proj.months.map(m => [+m.low.toFixed(2), +m.high.toFixed(2)])], backgroundColor: C.red + '40', borderColor: C.red, borderWidth: 1, borderRadius: 6, borderSkipped: false },
        { label: RT('सबसे संभावित', 'Most likely'), type: 'line', data: [...hist.map((m, i) => i === nH - 1 ? +m.r.toFixed(2) : null), ...proj.months.map(m => +m.mid.toFixed(2))], borderColor: C.red, borderDash: [5, 4], pointRadius: 3, pointBackgroundColor: C.red, spanGaps: true }
      ] }, options: { plugins: { legend: { display: true }, tooltip: { callbacks: { label: (c) => Array.isArray(c.raw) ? `${c.dataset.label}: ${revMoney(c.raw[0])} – ${revMoney(c.raw[1])}` : `${c.dataset.label}: ${revMoney(c.raw)}` } } }, scales: { x: { stacked: false, grid: { display: false } }, y: { ticks: { callback: revMoneyTick } } } } });
    }
    const s90 = revTypeSplit(data, 90, rows), wi = u.whatIf, ks = ['live', 'long', 'shorts'];
    const now = ks.map(k => s90[k].v / 90 * 30 / 1000 * s90[k].rpm);
    const nxt = ks.map(k => s90[k].v / 90 * 30 * (1 + wi[k] / 100) / 1000 * s90[k].rpm * (1 + wi.rpm / 100));
    revChart('revWiChart', { type: 'bar', data: { labels: ks.map(revKindName), datasets: [
      { label: RT('अभी', 'Now'), data: now.map(x => +x.toFixed(2)), backgroundColor: C.gray + 'AA', borderRadius: 6 },
      { label: RT('बदलाव के बाद', 'After change'), data: nxt.map(x => +x.toFixed(2)), backgroundColor: C.green + 'D0', borderRadius: 6 }
    ] }, options: { indexAxis: 'y', plugins: { legend: { display: true }, tooltip: moneyTip }, scales: { x: { ticks: { callback: revMoneyTick } }, y: { grid: { display: false } } } } });
  }
  if (u.tab === 'topics') {
    const t = revTopics(rows, data).slice(0, 12), avg = revSumDays((data.days || []).slice(-365)).rpm;
    revChart('revTopicChart', { type: 'bar', data: { labels: t.map(x => x.name), datasets: [{ label: 'RPM', data: t.map(x => +x.rpm.toFixed(2)), backgroundColor: t.map(x => x.rpm >= avg * 1.2 ? C.green + 'D0' : x.rpm < avg * 0.75 ? C.red + '99' : C.gray + 'AA'), borderRadius: 6 }] }, options: { indexAxis: 'y', plugins: { tooltip: moneyTip }, scales: { x: { ticks: { callback: revMoneyTick } }, y: { grid: { display: false } } } } });
  }
  if (u.tab === 'actions') {
    const acts = revActions(data, rows).filter(a => a.gain > 0);
    revChart('revActChart', { type: 'bar', data: { labels: acts.map(a => a.icon + ' ' + (a.title.length > 28 ? a.title.slice(0, 26) + '…' : a.title)), datasets: [{ label: RT('महीने की बढ़त (अनुमान)', 'Monthly gain (estimate)'), data: acts.map(a => +a.gain.toFixed(2)), backgroundColor: C.green + 'D0', borderRadius: 6 }] }, options: { indexAxis: 'y', plugins: { tooltip: moneyTip }, scales: { x: { ticks: { callback: revMoneyTick } }, y: { grid: { display: false }, ticks: { font: { size: 11 } } } } } });
  }
}

async function revAiTopics(btn) {
  const chId = revChannelId(), data = revCacheGet(chId);
  if (!data) return;
  const rows = revVideos(data).filter(x => x.v > 0).slice(0, 150);
  const res = await runMasterAI({
    taskType: 'analysis', json: true, maxTokens: 2600, progressLabel: { hi: 'टॉपिक समूह बना रहा है', en: 'Grouping topics' },
    systemPrompt: 'Group YouTube videos of an Indian history / archaeology / religion-debate channel into 6-14 clear topic groups by subject (not by format). Use short Hindi group names (2-4 words, Devanagari; English proper nouns allowed). Every id must appear in exactly one group. Return JSON only: {"groups":[{"name":"...","ids":["..."]}]}',
    userPrompt: rows.map(x => `${x.id}\t${x.title}`).join('\n'),
    demoFallbackFn: () => ''
  });
  if (!aiOk(res)) { showToast(RT('AI अभी उपलब्ध नहीं', 'AI unavailable'), 'error'); return; }
  let j = null;
  try { j = (v => typeof v === 'string' ? JSON.parse(v) : v)(typeof repairJsonText === 'function' ? repairJsonText(res.text) : res.text.replace(/^[^{]*/, '').replace(/[^}]*$/, '')); } catch (e) {}
  const ids = new Set(rows.map(x => x.id));
  const groups = (j?.groups || []).map(g => ({ name: String(g.name || '').slice(0, 40), ids: (g.ids || []).filter(id => ids.has(id)) })).filter(g => g.name && g.ids.length);
  if (!groups.length) { showToast(RT('AI का जवाब अधूरा — फिर दबाएँ', 'Incomplete AI reply — try again'), 'error'); return; }
  if (data.demo) { data.aiTopics = { at: Date.now(), groups }; }
  else { data.aiTopics = { at: Date.now(), groups }; revCacheSet(chId, data.cur, data); }
  showToast(RT(`${groups.length} टॉपिक समूह बने`, `${groups.length} topic groups ready`));
  renderAll();
}
async function revAiNiches() {
  const chId = revChannelId(), data = revCacheGet(chId);
  if (!data) return;
  const rows = revVideos(data), topics = revTopics(rows, data).slice(0, 8);
  const kr = revKindRpm(rows);
  const res = await runMasterAI({
    taskType: 'analysis', json: true, maxTokens: 1600, progressLabel: { hi: 'नीश के सुझाव', en: 'Niche ideas' },
    systemPrompt: 'You advise a Hindi YouTube creator (Indian history, archaeology, inscriptions, religion debates, daily lives; also sells his own ebooks). Suggest 5 niches or sub-niches NEXT to his subject that can pay better per view, based on his own best-paying topics. Be honest: no guaranteed numbers. Write in simple Hindi (Devanagari). Return JSON only: {"niches":[{"name":"...","why":"one sentence why it fits him and why advertisers pay","tier":1-3,"first":"a concrete first video title"}]}',
    userPrompt: `Best paying topics (name, RPM, videos): ${topics.map(t => `${t.name} ${t.rpm.toFixed(1)} ${t.n}`).join('; ')}\nRPM by type: live ${kr.live.toFixed(1)}, long ${kr.long.toFixed(1)}, shorts ${kr.shorts.toFixed(1)} (${data.cur})\nTop videos: ${rows.slice(0, 10).map(x => x.title).join(' | ')}`,
    demoFallbackFn: () => ''
  });
  if (!aiOk(res)) { showToast(RT('AI अभी उपलब्ध नहीं', 'AI unavailable'), 'error'); return; }
  let j = null;
  try { j = (v => typeof v === 'string' ? JSON.parse(v) : v)(typeof repairJsonText === 'function' ? repairJsonText(res.text) : res.text.replace(/^[^{]*/, '').replace(/[^}]*$/, '')); } catch (e) {}
  const list = (j?.niches || []).slice(0, 6).map(x => ({ name: String(x.name || '').slice(0, 60), why: String(x.why || '').slice(0, 240), tier: Math.round(revN(x.tier)) || 0, first: String(x.first || '').slice(0, 100) })).filter(x => x.name);
  if (!list.length) { showToast(RT('AI का जवाब अधूरा — फिर दबाएँ', 'Incomplete AI reply — try again'), 'error'); return; }
  data.aiNiches = list;
  if (!data.demo) revCacheSet(chId, data.cur, data);
  renderAll();
}

function bindRevenueView(root = document) {
  const u = revUi();
  const on = (sel, ev, fn) => root.querySelectorAll(sel).forEach(el => el.addEventListener(ev, fn));
  on('[data-rev-ch]', 'click', (e) => { u.chId = e.currentTarget.getAttribute('data-rev-ch'); renderAll(); });
  on('[data-rev-cur]', 'click', (e) => { state.revenueCurrency = e.currentTarget.getAttribute('data-rev-cur'); try { saveState(); } catch (er) {} const id = revChannelId(); if (id && id !== REV_DEMO_ID) REV_RUN.tried[id] = false; window.__revDemo = null; renderAll(); });
  on('[data-rev-tab]', 'click', (e) => { u.tab = e.currentTarget.getAttribute('data-rev-tab'); renderAll(); });
  on('[data-rev-period]', 'click', (e) => { u.period = Number(e.currentTarget.getAttribute('data-rev-period')); renderAll(); });
  on('[data-rev-vsort]', 'click', (e) => { u.vSort = e.currentTarget.getAttribute('data-rev-vsort'); renderAll(); });
  on('[data-rev-vtype]', 'click', (e) => { u.vType = e.currentTarget.getAttribute('data-rev-vtype'); u.vShow = 25; renderAll(); });
  on('[data-rev-more]', 'click', () => { u.vShow += 25; renderAll(); });
  on('[data-rev-done]', 'click', (e) => { const id = e.currentTarget.getAttribute('data-rev-done'); u.doneActs = u.doneActs || {}; u.doneActs[id] = !u.doneActs[id]; renderAll(); });
  on('[data-rev-wireset]', 'click', () => { u.whatIf = { long: 0, live: 0, shorts: 0, rpm: 0 }; renderAll(); });
  on('[data-rev-go]', 'click', (e) => {
    const vid = e.currentTarget.getAttribute('data-rev-vid');
    if (vid && (state.videos || []).some(v => v.id === vid)) state.selectedVideoId = vid;
    state.activeTab = e.currentTarget.getAttribute('data-rev-go'); renderAll();
  });
  on('[data-rev-grant]', 'click', (e) => {
    const mode = e.currentTarget.getAttribute('data-rev-grant');
    if (typeof triggerGoogleOAuthConnect !== 'function') return;
    const id = revChannelId(); if (id) REV_RUN.tried[id] = false;
    triggerGoogleOAuthConnect(mode === 'add' ? { addChannel: true, keepCurrentTab: true, autoSync: true } : { fastReconnect: false, autoSync: false, keepCurrentTab: true });
  });
  root.querySelector('#revConnectBtn')?.addEventListener('click', () => { try { openChannelConnectModal(); } catch (er) {} });
  root.querySelector('#revRefreshBtn')?.addEventListener('click', () => revFetchChannel(revChannelId(), { force: true }));
  root.querySelector('#revRetryBtn')?.addEventListener('click', () => revFetchChannel(revChannelId(), { force: true }));
  const q = root.querySelector('#revVQuery');
  if (q) { let t; q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { u.vQuery = q.value; u.vShow = 25; renderAll(); const n = document.getElementById('revVQuery'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 350); }); }
  root.querySelector('#revFcVid')?.addEventListener('change', (e) => { u.fcVid = e.target.value; renderAll(); });
  const fv = root.querySelector('#revFcViews');
  if (fv) {
    fv.addEventListener('input', () => { const t = document.getElementById('revFcViewsTxt'); if (t) t.textContent = `${revShortNum(fv.value)} ${RT('व्यू', 'views')}`; });
    fv.addEventListener('change', () => { u.fcViews = Number(fv.value); renderAll(); });
  }
  on('[data-rev-wi]', 'input', (e) => { const b = e.target.parentElement.querySelector('b'); if (b) b.textContent = `+${e.target.value}%`; });
  on('[data-rev-wi]', 'change', (e) => { u.whatIf[e.target.getAttribute('data-rev-wi')] = Number(e.target.value); renderAll(); });
  root.querySelector('#revAiTopicsBtn')?.addEventListener('click', (e) => withButtonLoading(e.currentTarget, '…', () => revAiTopics(e.currentTarget)));
  root.querySelector('#revAiTopicsClear')?.addEventListener('click', () => { const id = revChannelId(), d = revCacheGet(id); if (d) { d.aiTopics = null; if (!d.demo) revCacheSet(id, d.cur, d); } renderAll(); });
  root.querySelector('#revAiNicheBtn')?.addEventListener('click', (e) => withButtonLoading(e.currentTarget, '…', () => revAiNiches()));
  revDrawCharts();
}
