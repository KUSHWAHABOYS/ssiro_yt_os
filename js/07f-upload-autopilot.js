// ===== Upload Autopilot =====
// Per connected channel: finds unlisted / private uploads, reads the transcript, writes title + description + tags +
// hashtags in a human Hindi voice, makes the thumbnail (or a ready prompt), works out the best publish time from the
// channel's own history, and schedules. "Ask me first" (default) shows every YouTube change before it goes;
// "Fully automatic" does it alone. Public videos are never changed automatically. Every change is logged; metadata can be undone.
const UAP_QUOTA_DAY = 10000;
const UAP_COST = { list: 1, captionsList: 50, captionsDownload: 200, update: 50, thumb: 50 };
const UAP_UI = { ch: '', busy: {}, msg: {}, openLog: false, openSettings: false };
const UAP_IMG = {};
const UAP_MAX_ITEMS = 40;

function uapRoot() {
  if (!state.uploadPilot || typeof state.uploadPilot !== 'object') state.uploadPilot = {};
  const r = state.uploadPilot;
  if (!r.channels || typeof r.channels !== 'object') r.channels = {};
  return r;
}
function uapCh(chId) {
  const r = uapRoot();
  const c = r.channels[chId] = r.channels[chId] || {};
  if (!c.mode) c.mode = 'ask';
  if (!c.items || typeof c.items !== 'object') c.items = {};
  if (!Array.isArray(c.log)) c.log = [];
  if (!c.liveTime) c.liveTime = '20:45';
  if (!c.longPerWeek) c.longPerWeek = 3;
  if (c.shortsPerDay == null) c.shortsPerDay = 1;
  if (c.fixPerDay == null) c.fixPerDay = 3; // 2-3 well-checked videos a day
  if (!c.recheck || typeof c.recheck !== 'object') c.recheck = {}; // videoId -> {at}: taken out of Impact Fix, checked again first
  if (!c.titleLock || typeof c.titleLock !== 'object') c.titleLock = {}; // videoId -> until (ms): title stays, description/tags/hashtags may improve
  if (c.fixAuto == null) c.fixAuto = false; // daily fix goes live by itself only in Fully automatic mode (title/description/tags only, never the thumbnail)
  if (!c.fixStats || typeof c.fixStats !== 'object') c.fixStats = {}; // IST day -> {fixed, ok, noTr, err}
  if (!c.fixItems || typeof c.fixItems !== 'object') c.fixItems = {};
  if (!c.checked || typeof c.checked !== 'object') c.checked = {}; // videoId -> last deep check (any result)
  if (!c.fixedMarks || typeof c.fixedMarks !== 'object') c.fixedMarks = {}; // videoId -> {at, parts, n}: fixed, left alone until it drops again
  if (!c.memory || typeof c.memory !== 'object') c.memory = { areas: {}, analyzed: 0 };
  if (!c.memory.areas || typeof c.memory.areas !== 'object') c.memory.areas = {};
  return c;
}
const uapChannel = (chId) => (state.savedChannels || []).find(x => x.id === chId) || null;
const uapPtDay = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' }); // YouTube quota day
function uapQuota() {
  const r = uapRoot(), day = uapPtDay();
  if (!r.quota || r.quota.day !== day) r.quota = { day, used: 0 };
  return r.quota;
}
function uapSpend(n) { if (!window.SSIRO_Quota) uapQuota().used += n; } // the shared quota manager counts every real call itself
let UAP_LANE = ''; // 'upload' while new uploads are processed, else daily fix / scans run as 'background'
let UAP_BG = 0; // v231: >0 while a 24x7 (not owner-started) run is working: its YouTube calls count as background quota, also in "Ask me first" mode
const uapLaneOf = (auto, lane) => lane || ((auto || (UAP_BG > 0 && !(window.__ssiroUserWork > 0))) ? (UAP_LANE || 'background') : 'manual');
const uapCanSpend = (n, auto, lane) => window.SSIRO_Quota ? SSIRO_Quota.canSpend(n, uapLaneOf(auto, lane)) : uapQuota().used + n <= (auto ? 7000 : 9600); // auto leaves room for live and your own clicks

// ---------- Google token per channel (never mixes two channels) ----------
async function uapToken(chId) {
  if (chId === state.selectedChannel) {
    try { await ensureFreshToken(); } catch (e) {}
    return state.oauth.accessToken || '';
  }
  const ch = uapChannel(chId);
  if (!ch) return '';
  if (ch.accessToken && Date.now() < (ch.tokenExpiresAt || 0) - 120000) return ch.accessToken;
  const o = state.oauth;
  if (!ch.refreshToken || !o.clientId || !o.clientSecret) return '';
  try {
    const r = await __origFetch('https://oauth2.googleapis.com/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: o.clientId, client_secret: o.clientSecret, refresh_token: ch.refreshToken, grant_type: 'refresh_token' })
    });
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.access_token) {
      ch.accessToken = j.access_token;
      ch.tokenExpiresAt = Date.now() + Math.max(300, Number(j.expires_in) || 3500) * 1000;
      if (j.refresh_token) ch.refreshToken = j.refresh_token;
      saveState();
      return ch.accessToken;
    }
    if (j.error === 'invalid_grant') { ch.refreshToken = ''; saveState(); }
  } catch (e) {}
  return '';
}
const uapHasLogin = (chId) => { const ch = uapChannel(chId); return Boolean(ch && (ch.refreshToken || (ch.accessToken && Date.now() < (ch.tokenExpiresAt || 0)) || (chId === state.selectedChannel && state.oauth.accessToken))); };

async function uapApi(chId, method, path, { params = null, body = null, raw = null, contentType = '', cost = 1, upload = false, auto = false, text = false, lane = '' } = {}) {
  const tok = await uapToken(chId);
  if (!tok) throw Object.assign(new Error('इस चैनल पर लॉगिन नहीं है — Connect → Add another channel'), { code: 'nologin' });
  if (!uapCanSpend(cost, auto, lane)) throw Object.assign(new Error(window.SSIRO_Quota ? `आज का बैकग्राउंड YouTube कोटा पूरा — लाइव और आपके काम के लिए बचा रखा है (${SSIRO_Quota.resetText()} पर रीसेट)` : 'आज का YouTube API कोटा लगभग खत्म — दोपहर 1:30 IST के बाद'), { code: 'quota' });
  const url = `https://www.googleapis.com/${upload ? 'upload/' : ''}youtube/v3/${path}${params ? '?' + new URLSearchParams(params) : ''}`;
  const headers = { Authorization: `Bearer ${tok}` };
  let payload;
  if (raw) { payload = raw; headers['Content-Type'] = contentType || raw.type || 'application/octet-stream'; }
  else if (body) { payload = JSON.stringify(body); headers['Content-Type'] = 'application/json'; }
  const r = await fetchWithTimeout(url, { method, headers, body: payload, ssiroLane: uapLaneOf(auto, lane) }, upload ? 90000 : 30000);
  uapSpend(cost);
  if (!r.ok) {
    const t = await r.text().catch(() => '');
    let msg = '', reason = '';
    try { const e = JSON.parse(t).error; msg = e?.message || ''; reason = e?.errors?.[0]?.reason || ''; } catch (e) {}
    throw Object.assign(new Error(`${msg || 'YouTube ' + r.status}`.replace(/<[^>]+>/g, '').slice(0, 200)), { status: r.status, reason });
  }
  return text ? r.text() : r.json().catch(() => ({}));
}

// ---------- images (kept out of localStorage: IndexedDB only) ----------
function uapImgDb() {
  return new Promise((res, rej) => {
    const q = indexedDB.open('ssiro_uap', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('img');
    q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error);
  });
}
async function uapImgPut(id, dataUrl) {
  UAP_IMG[id] = dataUrl;
  try { const db = await uapImgDb(); db.transaction('img', 'readwrite').objectStore('img').put(dataUrl, id); } catch (e) {}
}
async function uapImgDel(id) {
  delete UAP_IMG[id];
  try { const db = await uapImgDb(); db.transaction('img', 'readwrite').objectStore('img').delete(id); } catch (e) {}
}
async function uapImgLoadAll() {
  try {
    const db = await uapImgDb();
    await new Promise((res) => {
      const q = db.transaction('img', 'readonly').objectStore('img').openCursor();
      q.onsuccess = () => { const c = q.result; if (c) { UAP_IMG[c.key] = c.value; c.continue(); } else res(); };
      q.onerror = () => res();
    });
  } catch (e) {}
}

// ---------- helpers ----------
const uapNoAngle = (s) => String(s || '').replace(/[<>]/g, '');
function uapPlaceholderTitle(t) {
  const s = String(t || '').trim();
  return !s || s.length < 14 || /^\d{1,2}\s+[a-z]+\s+\d{4}$/i.test(s) || /\.(mp4|mov|mkv|avi|webm)$/i.test(s)
    || /^(vid|img|video|mov|pxl|whatsapp video|screen recording)[\s_-]?\d/i.test(s) || /^\d{4}[-_.]\d{2}[-_.]\d{2}/.test(s) || /^(untitled|new video|my video)/i.test(s);
}
function uapKind(it) { return it.durationSec > 0 && (it.durationSec <= 60 || (it.durationSec <= 180 && /#shorts?\b/i.test(`${it.title} ${it.description}`))) ? 'short' : 'long'; }
function uapSrtToText(srt) {
  const lines = []; let bucket = null;
  for (const blk of String(srt || '').split(/\r?\n\r?\n/)) {
    const m = blk.match(/(\d{2}):(\d{2}):(\d{2})[,.]\d+\s*-->/);
    if (!m) continue;
    const sec = (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]);
    const txt = blk.split(/\r?\n/).slice(2).join(' ').replace(/<[^>]+>/g, '').trim();
    if (!txt) continue;
    if (!bucket || sec - bucket.sec >= 20) { bucket = { sec, txt }; lines.push(bucket); } else bucket.txt += ' ' + txt;
  }
  return lines.map(l => `[${secToTs(l.sec)}] ${l.txt}`).join('\n');
}
function uapFitTranscript(t, max = 30000) {
  const s = String(t || '');
  if (s.length <= max) return s;
  const lines = s.split('\n'), step = Math.ceil(s.length / max);
  return lines.filter((_, i) => i % step === 0).join('\n').slice(0, max);
}
const uapIst = (iso, opts = {}) => iso ? new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', ...opts }) : '';
function uapIstParts(d) {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hour12: false }).formatToParts(d);
  const g = (t) => p.find(x => x.type === t)?.value || '';
  return { y: +g('year'), m: +g('month'), d: +g('day'), h: +g('hour') % 24, min: +g('minute'), wd: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(g('weekday')) };
}
// IST wall-clock date + "HH:MM" -> Date (IST is fixed UTC+5:30)
function uapIstDate(y, m, d, hhmm) {
  const [hh, mm] = String(hhmm || '00:00').split(':').map(Number);
  return new Date(Date.UTC(y, m - 1, d, (hh || 0) - 5, (mm || 0) - 30));
}
const uapHm = (h) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
const uapHmLabel = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); const h12 = h % 12 || 12; return `${h12}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'}`; };
function uapLog(c, entry) {
  c.log.unshift({ at: Date.now(), ...entry });
  c.log = c.log.slice(0, 60);
  c.log.forEach((e, i) => { if (i >= 25 && e.before) delete e.before; }); // undo kept for the latest 25 changes
}
function uapMsg(chId, txt) { UAP_UI.msg[chId] = txt; if (state.activeTab === 'uploads') uapRerender(); }
let __uapRenderT = null;
function uapRerender() {
  clearTimeout(__uapRenderT);
  __uapRenderT = setTimeout(() => {
    if (state.activeTab !== 'uploads') return;
    const ae = document.activeElement;
    if (ae && ae.closest?.('#uapRoot') && /INPUT|TEXTAREA|SELECT/.test(ae.tagName)) return; // never wipe what he is typing
    renderAll();
  }, 120);
}

// ---------- 1. find unlisted / private uploads ----------
async function uapScan(chId) {
  const c = uapCh(chId);
  const ci = await uapApi(chId, 'GET', 'channels', { params: { part: 'contentDetails,status', id: chId }, cost: UAP_COST.list });
  const chItem = ci.items?.[0];
  if (!chItem) throw new Error('Channel not reachable with this login');
  const lus = chItem.status?.longUploadsStatus;
  c.verified = lus === 'allowed' ? true : (lus ? false : null);
  const uploads = chItem.contentDetails?.relatedPlaylists?.uploads;
  const pl = await uapApi(chId, 'GET', 'playlistItems', { params: { part: 'contentDetails', maxResults: '50', playlistId: uploads }, cost: UAP_COST.list });
  const ids = (pl.items || []).map(x => x.contentDetails?.videoId).filter(Boolean);
  if (!ids.length) { c.lastScanAt = Date.now(); return; }
  const vr = await uapApi(chId, 'GET', 'videos', { params: { part: 'snippet,status,contentDetails,liveStreamingDetails', id: ids.join(',') }, cost: UAP_COST.list });
  const seen = new Set();
  const monthAgo = Date.now() - 30 * 86400000;
  (vr.items || []).forEach(v => {
    const priv = v.status?.privacyStatus, lbc = v.snippet?.liveBroadcastContent;
    const it0 = c.items[v.id];
    if (priv === 'public') {
      if (it0 && !it0.done) { it0.done = true; it0.publishedNow = Date.now(); it0.privacy = 'public'; }
      return;
    }
    if (lbc === 'live' || lbc === 'upcoming') return;
    if (v.liveStreamingDetails && !it0) return; // past live streams he kept unlisted on purpose
    const upAt = new Date(v.snippet?.publishedAt || 0).getTime();
    if (!it0 && upAt < monthAgo) return; // only recent uploads
    seen.add(v.id);
    const it = c.items[v.id] = it0 || { id: v.id, addedAt: Date.now(), st: {}, tries: 0 };
    Object.assign(it, {
      title: v.snippet?.title || '', description: v.snippet?.description || '', tags: v.snippet?.tags || [],
      categoryId: v.snippet?.categoryId || '27', defaultLanguage: v.snippet?.defaultLanguage || '', defaultAudioLanguage: v.snippet?.defaultAudioLanguage || '',
      privacy: priv, publishAt: v.status?.publishAt || '', uploadStatus: v.status?.uploadStatus || '',
      uploadedAt: v.snippet?.publishedAt || '', durationSec: parseIsoDurSec(v.contentDetails?.duration),
      thumbUrl: v.snippet?.thumbnails?.medium?.url || v.snippet?.thumbnails?.default?.url || '',
      thumbHi: v.snippet?.thumbnails?.maxres?.url || v.snippet?.thumbnails?.standard?.url || v.snippet?.thumbnails?.high?.url || ''
    });
    it.kind = uapKind(it);
    if (it.publishAt && new Date(it.publishAt).getTime() > Date.now()) it.st.scheduled = 'done';
    else if (!it.publishAt && it.st.scheduled === 'done') it.st.scheduled = ''; // unscheduled in Studio
  });
  // drop items that disappeared (deleted) and old finished ones
  Object.values(c.items).forEach(it => {
    if (!seen.has(it.id) && !it.done && Date.now() - (it.addedAt || 0) > 2 * 86400000) { delete c.items[it.id]; uapImgDel(it.id); }
    if (it.done && Date.now() - (it.publishedNow || it.addedAt || 0) > 7 * 86400000) { delete c.items[it.id]; uapImgDel(it.id); }
  });
  const keys = Object.keys(c.items);
  if (keys.length > UAP_MAX_ITEMS) keys.sort((a, b) => (c.items[a].addedAt || 0) - (c.items[b].addedAt || 0)).slice(0, keys.length - UAP_MAX_ITEMS).forEach(k => { delete c.items[k]; uapImgDel(k); });
  c.lastScanAt = Date.now();
}

// ---------- 2. transcript ----------
async function uapTranscript(chId, it, { auto = false } = {}) {
  let txt = '';
  // v253: a background job first lets Gemini read the public video from its link: that costs no YouTube quota.
  // It is only used inside its free daily hours; long live streams go through YouTube's captions (250 units).
  if (auto && it.privacy !== 'private' && window.SSIRO_VideoTime?.fits(it.durationSec)) {
    try {
      const w = await SSIRO_VideoTime.read(it.id, it.durationSec);
      if (w) return w;
    } catch (e) {}
  }
  if (!uapCanSpend(250, auto)) throw Object.assign(new Error('आज का YouTube कोटा कैप्शन पढ़ने के लिए कम है'), { code: 'quota' });
  try {
    const list = await uapApi(chId, 'GET', 'captions', { params: { part: 'snippet', videoId: it.id }, cost: UAP_COST.captionsList, auto });
    const tracks = list.items || [];
    const pick = tracks.find(t => t.snippet?.language?.startsWith('hi') && t.snippet?.trackKind !== 'asr') || tracks.find(t => t.snippet?.language?.startsWith('hi')) || tracks[0];
    if (pick) {
      const srt = await uapApi(chId, 'GET', `captions/${pick.id}`, { params: { tfmt: 'srt' }, cost: UAP_COST.captionsDownload, auto, text: true });
      txt = uapSrtToText(srt);
    }
  } catch (e) { if (e.code === 'quota' || e.code === 'nologin') throw e; }
  // v254: background work uses only official ways (captions API, Gemini). The PC Engine way runs only when he presses a button himself.
  if (!auto && txt.length < 150 && it.privacy !== 'private' && typeof fetchLinkTranscriptViaPc === 'function' && state.pcEngine?.pin) {
    try { txt = await fetchLinkTranscriptViaPc(`https://www.youtube.com/watch?v=${it.id}`); } catch (e) {}
  }
  if (txt.length < 150 && it.privacy !== 'private' && typeof window.SSIRO_geminiVideoJson === 'function') {
    try {
      const w = await window.SSIRO_geminiVideoJson(`https://www.youtube.com/watch?v=${it.id}`, 'Watch this video and return STRICT JSON: {"summaryHindi":"8-10 Hindi sentences: topic, who speaks, every claim and counter-claim with who made it, evidence shown","quotes":["3-5 short exact spoken lines with [mm:ss]"]}. Only what is really in the video.');
      if (w?.summaryHindi) txt = `${w.summaryHindi}\n${(w.quotes || []).join('\n')}`;
    } catch (e) {}
  }
  return txt.length >= 150 ? txt : '';
}

// Gemini's own reading of public YouTube videos (official Gemini API feature): minutes used per day on this device
window.SSIRO_VideoTime = (() => {
  const LS = 'ssiro_gem_video_v1', DAY_MIN = 420, MAX_MIN = 40; // free tier: 8 hours a day; 1 hour stays for Live Clipper and Thumbnail Lab
  const day = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });
  const get = () => { let o = null; try { o = JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) {} return o && o.day === day() ? o : { day: day(), min: 0, stop: 0, fails: 0 }; };
  const put = (o) => { try { localStorage.setItem(LS, JSON.stringify(o)); } catch (e) {} };
  const key = () => { try { return Boolean(state.providers.find(p => p.id === 'gemini')?.apiKey); } catch (e) { return false; } };
  const left = () => { const o = get(); return !key() || Date.now() < (o.stop || 0) ? 0 : Math.max(0, DAY_MIN - o.min); };
  const fits = (sec, room = left()) => sec > 0 && sec / 60 <= MAX_MIN && room >= sec / 60 && typeof window.SSIRO_geminiVideoJson === 'function';
  async function read(id, sec) {
    const o = get();
    try {
      const w = await window.SSIRO_geminiVideoJson(`https://www.youtube.com/watch?v=${id}`, 'Listen to the whole video and write down what is said. Return STRICT JSON: {"lines":[{"t":"mm:ss","say":"what is said from this moment, close to the spoken words, in the language spoken (Hindi in Devanagari)"}]}. One line for about every 20-30 seconds, at most 90 lines, times in order from 00:00. Names, places, dates, texts and numbers exactly as spoken. Only what is really said: nothing invented, no opinion, no summary.');
      const n = get(); n.min += Math.ceil(sec / 60); n.fails = 0; put(n);
      const ts = (t) => { const p = String(t || '').split(':').map(Number); return p.length >= 2 && p.length <= 3 && p.every(Number.isFinite) ? p.reduce((a, b) => a * 60 + b, 0) : -1; };
      let last = -1;
      const rows = (Array.isArray(w?.lines) ? w.lines : []).map(x => ({ s: ts(x?.t), say: String(x?.say || '').replace(/\s+/g, ' ').trim() }))
        .filter(x => { if (!x.say || x.s < 0 || x.s > sec + 5 || x.s <= last) return false; last = x.s; return true; });
      const txt = rows.map(x => `[${secToTs(x.s)}] ${x.say}`).join('\n');
      return txt.length >= 150 ? txt : '';
    } catch (e) {
      // its free limit is reached or the service is busy: captions take over, Gemini is asked again later
      o.fails = (o.fails || 0) + 1; o.stop = Date.now() + (o.fails >= 3 ? 6 : 1) * 3600000; if (!e.videoBlocked) put(o);
      throw e;
    }
  }
  const use = (min) => { const o = get(); o.min += min; put(o); }; // minutes watched by Auto Credits count on the same free hours
  return { left, fits, read, use, used: () => get().min };
})();

// ---------- 3. title / description / tags / hashtags ----------
function uapStyleTitles(chId) {
  const ch = uapChannel(chId);
  return (ch?.videos || []).filter(v => v.title && Number(v.views) > 0).sort((a, b) => (Number(b.views) || 0) - (Number(a.views) || 0)).slice(0, 8).map(v => `- ${v.title}`).join('\n');
}
function uapFooter(chId) {
  try { return typeof getChannelLinkBlocks === 'function' ? (getChannelLinkBlocks(chId).text || '') : ''; } catch (e) { return ''; }
}
function uapParseJson(t) {
  uapParseJson.cut = false;
  try { return JSON.parse(String(t).replace(/```(?:json)?/gi, '').trim()); } catch (e) {}
  const v = typeof repairJsonText === 'function' ? repairJsonText(t) : null;
  uapParseJson.cut = Boolean(v && repairJsonText.lastCut); // closed by hand: the last value may be half-written
  return v;
}
async function uapWriteSeo(chId, it, { fix = false } = {}) {
  const ch = uapChannel(chId);
  const short = it.kind === 'short';
  const seen = it.thumbRead || (it.thumbCheck?.designed && it.thumbCheck.text ? { text: it.thumbCheck.text, shows: '' } : null); // his own thumbnail, if there is one
  const sys = `You write YouTube metadata for the Hindi YouTube channel "${ch?.title || ''}" (Indian history, archaeology, inscriptions, live debates).
CHANNEL SEPARATION: write only as "${ch?.title || ''}". Never mention, name or link any other YouTube channel, website or social page (this channel's own links are added later).
${window.SSIRO_DescKeep ? SSIRO_DescKeep.HUMAN + '\n' : ''}VOICE: a sharp human YouTuber talking to his audience — NOT a professor, NOT a press release. Simple spoken Hindi in Devanagari, with the English words people really search (e.g. Debate, Buddhism, Ashoka, Ramayana, Proof). Punchy, a little spicy, curiosity-driven, click-worthy — but every word must be TRUE to the transcript. No fake promises, no invented facts, no "100% सच", no ALL CAPS, no "shocking" unless something really is. Title: at most one emoji, usually none.
DEBATES: if people argue (host vs caller/guest), make the clash visible: who claimed what, who countered. Use names only if spoken in the video. Match the channel's own debate style, e.g. "<Topic> Debate | <Hindi hook>".
${short ? 'This is a YouTube SHORT: one hook line, description 2-4 lines, include #shorts.' : 'This is a long video.'} ${seoRuleText(short ? 'short' : 'long')}
Follow YouTube's own metadata guidance and its spam / deceptive-practices policy:
TITLE: main search keyword in the first ${SEO_RULES.kwWithin} characters, max 100 characters, describes what really happens in the video, no hashtags in the title, no misleading claim.
DESCRIPTION (each thing in its own place): first 2 lines (~150 characters) = the hook with the main keyword — this shows above "more" and in search. Then 3-6 short lines: topic, claim, counter-claim / evidence, what the viewer learns; use the main keyword and 2-3 related phrases naturally, no keyword stuffing, no list of tags inside the description. ${short ? '' : 'Then "⏱️ Chapters:" with 4-8 lines "mm:ss Title" from real [timestamps] in the transcript: first one 00:00, at least 3, each at least 10 seconds apart, in order (skip chapters if there are no timestamps).'} If the current description names sources, books, inscriptions or credits, keep them under "📚 Sources:". Do NOT add social links, subscribe blocks or hashtags (added later). No < or > characters.
TAGS: first tag = the exact main keyword; then spelling variants (English letters only: English + Hinglish, see LANGUAGE), topic names, people/places/texts/inscriptions really discussed. Keep them varied: no single word may appear in more than 3 tags (repeating the main word in every tag is tag stuffing and gets blocked). All must be relevant to this video. Never other channels' or creators' names, never unrelated trending words (YouTube spam policy).
SEARCH TEST: silently decide the 3 exact phrases a viewer would type to find this video; the title and the first 2 description lines must contain those words naturally.
TITLE + THUMBNAIL are one unit: ${seen ? `the thumbnail is FINAL and already says "${seen.text || '(no text)'}"${seen.shows ? ` (shows: ${seen.shows})` : ''}. The title must add what it does not say, not repeat its words (the main keyword may repeat).` : 'thumb_text must say what the title does NOT say (the twist, the clash, the question), never the same words.'}
HASHTAGS: exactly 3, relevant, most important first (YouTube shows the first 3 above the title).
${typeof THUMB_HEADLINE_RULE === 'string' ? THUMB_HEADLINE_RULE + '\n' : ''}${typeof SEO_COMPLETE_RULES === 'string' ? SEO_COMPLETE_RULES : ''}
Return STRICT JSON only:
{"kind":"debate|lecture|explainer|short|clip|other","topic":"one line","claim":"main claim and who made it","counter":"counter-claim and who made it, or empty",${SEO_TITLES_JSON},"description":"...","tags":["${(short ? SEO_RULES.shortTags : SEO_RULES.tags).min}-${(short ? SEO_RULES.shortTags : SEO_RULES.tags).max} search phrases in English letters, 1-4 words each, no #"],"hashtags":["3 hashtags in English letters"],"thumb_text":"2-5 plain Hindi words for the thumbnail: names the real subject and adds what the title does not say","thumb_scene":"English: what the thumbnail image should show — concrete subjects, objects, places, the clash","pinned_comment":"one Hindi question to start discussion"}`;
  const usr = `Channel's best titles (their style):\n${uapStyleTitles(chId) || '-'}\n\nCurrent title: ${it.title || '-'}\nCurrent description: ${String(it.description || '').slice(0, fix ? 2500 : 600) || '-'}${fix ? `\nCurrent tags: ${(it.tags || []).join(', ') || '-'}\nThis is an already PUBLIC video: check the current title, description and tags against the TRANSCRIPT below. Keep its real topic and any sources. Keep the current tags that fit what the video says and people search; replace the rest. If the current title promises something the video does not cover or misses its main topic, it must change.` : ''}\nLength: ${secToTs(it.durationSec || 0)}\n\nTRANSCRIPT:\n${uapFitTranscript(it.transcript || '', short ? 8000 : 30000)}`;
  const sysAll = fix ? `${sys}
THIS VIDEO UNDER-PERFORMS. Also add to the same JSON:
"diagnosis":{"why":"Hindi, max 20 words: the most likely reason it gets few views, judged from the transcript and its packaging","creator":[{"area":"hook|length|topic|title|thumbnail|audio|pacing|structure|cta|visuals|other","note":"Hindi, max 14 words: what the creator did in this video that holds it back"}]}
"creator" has 0-3 items, only problems you can really see in the transcript/packaging. Be specific and kind, no generic advice.` : sys;
  // A reply cut off by the token limit is asked again (fresh, more room) instead of being used half-written
  let res = null, p = null;
  for (let k = 0; k < 2; k++) {
    res = await runMasterAI({ taskType: 'seo', json: true, maxTokens: k ? 8000 : 6000, temperature: 0.75, systemPrompt: sysAll, userPrompt: usr, fresh: k > 0 });
    if (!aiOk(res)) throw new Error('AI उपलब्ध नहीं — 24/7 Kit में AI key जोड़ें');
    p = uapParseJson(res.text);
    if (p && Array.isArray(p.titles) && p.titles[0] && p.description && !res.cut && !uapParseJson.cut) break;
    p = k ? p : null;
  }
  if (!p || !Array.isArray(p.titles) || !p.titles[0] || !p.description) throw new Error('AI का जवाब अधूरा — फिर से चलाएँ');
  if (res.cut || uapParseJson.cut) throw Object.assign(new Error('AI का जवाब बीच में कटा — अधूरा title/description नहीं लगाया'), { code: 'incomplete' });
  const cur0 = String(it.title || '').trim();
  const firstSet = typeof seoTitleSetFrom === 'function' ? seoTitleSetFrom(p, { kind: it.kind, clean: uapNoAngle }) : null; // v241: Hindi / Hinglish / Hindi+EN
  const titles = firstSet ? firstSet.variants.map(x => x.title) : p.titles.map(t => seoTrimTitle(uapNoAngle(String(typeof t === 'string' ? t : (t?.title || '')).replace(/\*+/g, '').replace(/^["'“”]+|["'“”]+$/g, '').replace(/\s+/g, ' ').trim()))).filter(t => seoTitleComplete(t, it.kind));
  if (!titles.length) throw new Error('AI ने टाइटल नहीं दिया — फिर से चलाएँ');
  // second AI: checks honesty + pull of the titles (different provider when available)
  let best = firstSet ? firstSet.best : 0, why = firstSet?.why || '', keepTitle = false;
  try {
    const rv = await runMasterAI({
      taskType: 'reasoning', json: true, maxTokens: 800, temperature: 0.2,
      systemPrompt: `You are the strictest reader of a Hindi history channel and review its titles. Read each one aloud. Pick the one a real viewer would click most WITHOUT it being false or misleading versus the facts. If the best one overclaims, is stiff, has a grammar mistake or sounds like a row of keywords, rewrite it.\n${TITLE_VOICE}\n Return STRICT JSON: {"best":0,"fixed":"","thumb":"","why":""}. "thumb" = when the thumbnail text repeats the words of the best title, is a stock line or bad Hindi, a new 2-5 word plain Hindi thumbnail text that names the subject and says what the title does not, using only the facts, no hype words; else "". "best" = index of the best title. "fixed" = the corrected best title written out in full (same language and style, max 70 characters), or "" when no fix is needed. "why" = reason in Hindi, max 12 words.`,
      userPrompt: `Facts: ${p.topic || ''} | Claim: ${p.claim || ''} | Counter: ${p.counter || ''}\nTitles:\n${titles.map((t, i) => `${i}. ${t}`).join('\n')}\nThumbnail text: ${seen ? `${seen.text || '-'} (FINAL, cannot change: prefer the title that does not repeat it, leave "thumb" empty)` : p.thumb_text || '-'}${fix && cur0 ? `\nCURRENT live title (pick "best": -1 only if it is already as good AND true to the facts above — changing a title too often hurts): ${cur0}` : ''}`
    });
    const q = aiOk(rv) && !rv.cut ? uapParseJson(rv.text) : null;
    const qCut = uapParseJson.cut;
    if (fix && q && q.best === -1 && seoTitleComplete(cur0, it.kind)) keepTitle = true; // a cut-off live title is never kept
    if (q && Number.isInteger(q.best) && titles[q.best]) best = q.best;
    // a weak model can echo the instruction text back as the title: never use that
    const looksLikeInstr = (t) => /same language|max\s*\d+\s*char|empty if no fix|^\s*title\s*\(|^\s*corrected best title/i.test(t);
    const fixedT = q?.fixed && !qCut ? seoTrimTitle(uapNoAngle(String(q.fixed).trim())) : '';
    if (seoTitleComplete(fixedT, it.kind) && !looksLikeInstr(fixedT)) titles[best] = fixedT;
    if (!seen && q?.thumb && String(q.thumb).trim().length <= 40 && !looksLikeInstr(String(q.thumb)) && (titleThumbRepeats(titles[best], p.thumb_text) || titleLineProblem(p.thumb_text))) p.thumb_text = uapNoAngle(String(q.thumb).trim());
    why = String(q?.why || why || '').slice(0, 80);
  } catch (e) {}
  // the thumbnail text follows the same rule as the Thumbnail Lab: short, no hype, about this video
  if (!seen && typeof thumbHeadlineCheck === 'function') {
    const mat = [it.title, it.description, p.topic, p.claim, p.counter, String(it.transcript || '').slice(0, 6000)].filter(Boolean).join('\n');
    const tt = uapNoAngle(String(p.thumb_text || '').replace(/\*+/g, '').trim());
    if (titleLineProblem(tt, { material: mat })) p.thumb_text = ''; // v267: no line is better than a stock line; the Thumbnail Lab writes its own
  }
  const ordered = keepTitle ? [seoTrimTitle(cur0), ...titles] : [titles[best], ...titles.filter((_, i) => i !== best)];
  let hashtags = (p.hashtags || []).map(h => `#${String(h).replace(/^#+/, '').replace(/\s+/g, '')}`).filter(h => h.length > 2);
  if (short && !hashtags.some(h => /^#shorts$/i.test(h))) hashtags.unshift('#Shorts');
  hashtags = [...new Set(hashtags.map(h => h.toLowerCase()))].map(l => hashtags.find(h => h.toLowerCase() === l)).slice(0, 3); // YouTube shows 3; more than 15 = all ignored
  const seenT = new Set();
  const rawTags = (p.tags || []).map(t => uapNoAngle(String(t).replace(/^#/, '').replace(/[,"]/g, ' ').replace(/\s+/g, ' ').trim())).filter(t => t && t.length <= 60 && !seenT.has(t.toLowerCase()) && seenT.add(t.toLowerCase()));
  const tags = typeof trimTagsForYouTube === 'function' ? trimTagsForYouTube(rawTags.filter(t => !NO_MYTH_RE.test(t)), SEO_RULES.tagChars, (short ? SEO_RULES.shortTags : SEO_RULES.tags).max) : rawTags.slice(0, 15); // YouTube limit 500 chars incl. quotes
  // the 3 variants stay as they are (Hindi, Hinglish, Hindi+EN) so he can switch with one tap; ★ = AI pick
  const variants = titles.map(t => ({ style: typeof seoTitleStyleOf === 'function' ? seoTitleStyleOf(t) : '', title: t }));
  it.draft = {
    title: ordered[0], alts: ordered.slice(1, 3), why, variants, best: keepTitle ? -1 : best,
    body: uapCleanChapters(seoTrimDesc(uapNoAngle(String(p.description).replace(/\*{2,}/g, '').replace(/\r\n/g, '\n').replace(/(^|\n)(\s*#[^\s#]+)+\s*(?=\n|$)/g, '$1').trim()), 4000), it.durationSec),
    keepTitle,
    tags, hashtags, kind: p.kind || '', topic: String(p.topic || '').slice(0, 200), claim: String(p.claim || '').slice(0, 300), counter: String(p.counter || '').slice(0, 300),
    thumbText: String(p.thumb_text || '').slice(0, 40), thumbScene: String(p.thumb_scene || '').slice(0, 600), comment: String(p.pinned_comment || '').slice(0, 300),
    by: res.providerUsed || '', at: Date.now()
  };
  if (fix && p.diagnosis && typeof p.diagnosis === 'object') {
    it.diagnosis = {
      why: String(p.diagnosis.why || '').slice(0, 200),
      creator: (Array.isArray(p.diagnosis.creator) ? p.diagnosis.creator : []).slice(0, 3).map(x => ({ area: String(x?.area || 'other').toLowerCase().slice(0, 20), note: String(x?.note || '').slice(0, 140) })).filter(x => x.note)
    };
  }
  it.st.seo = 'done';
  // v252: his own tags stay, the new ones fill the free places
  if ((it.tags || []).length && (fix || !uapTouchedByUs(chId, it.id))) {
    it.draft.tags = uapKeepTags(it.tags, it.draft.tags);
  }
  // v252: the description already has text → his words, sources and licence stay, only the missing parts of the AI text are added
  if (window.SSIRO_DescKeep && String(it.description || '').trim() && (fix || !uapTouchedByUs(chId, it.id))) SSIRO_DescKeep.apply(it, SSIRO_DescKeep.fromAi(it.draft.body));
}
// He attached the final thumbnail: read it once and write the title to go with it (the old title stays one tap away)
async function uapPairTitle(chId, it, src) {
  const seen = await readThumbForSeo(src);
  if (!seen) return false;
  it.thumbRead = seen;
  const d = it.draft;
  if (!d?.title) return false; // title not written yet: uapWriteSeo will use thumbRead
  const was = d.title;
  const res = await runMasterAI({
    taskType: 'seo', json: true, maxTokens: 700, temperature: 0.6,
    systemPrompt: `You write YouTube titles for the Hindi channel "${uapChannel(chId)?.title || ''}". The thumbnail is final; title and thumbnail make ONE promise together. The title adds what the thumbnail does not say and does not repeat its words (the main search keyword may repeat). 45-70 characters, main keyword in the first 40, every word true to the facts, no ALL CAPS, no hashtags.
${typeof SEO_LANG_RULES === 'string' ? SEO_LANG_RULES : ''}
Return STRICT JSON: {${typeof SEO_TITLES_JSON === 'string' ? SEO_TITLES_JSON : '"title":""'}}. If the current title already pairs well, keep it as the variant of its own style.`,
    userPrompt: `Thumbnail text: ${seen.text || '-'}\nThumbnail shows: ${seen.shows || '-'}\nCurrent title: ${was}\nTopic: ${d.topic || '-'} | Claim: ${d.claim || '-'} | Answer: ${d.counter || '-'}\nMain keywords: ${(d.tags || []).slice(0, 5).join(', ')}`
  });
  const pj = aiOk(res) && !res.cut ? uapParseJson(res.text) : null;
  const set = pj && !uapParseJson.cut && typeof seoTitleSetFrom === 'function' ? seoTitleSetFrom(pj, { kind: it.kind, clean: uapNoAngle }) : null;
  const t = set ? seoTitleSetBest(set) : (pj ? seoTrimTitle(uapNoAngle(String(pj.title || '').replace(/\*+/g, '').replace(/\s+/g, ' ').trim())) : '');
  if (!seoTitleComplete(t, it.kind) || uapParseJson.cut || d.title !== was || /same language|max\s*\d+\s*char|pairs well/i.test(t)) return false;
  if (set) { d.variants = set.variants; d.best = set.best; if (set.why) d.why = set.why; }
  if (t === was) return false; // the title already pairs well: only the 3 variants are refreshed
  d.title = t; d.alts = [was, ...(d.alts || [])].slice(0, 3); it.st.applied = '';
  return true;
}
async function uapThumbAttached(chId, it, src) {
  await uapImgPut(it.id, src);
  it.hasImg = true; it.st.thumb = 'ready'; it.thumbRead = null;
  saveState(); renderAll();
  let changed = false;
  try { changed = await uapPairTitle(chId, it, src); } catch (e) {}
  saveState(); uapRerender();
  return changed;
}
// YouTube shows chapters only if: first 00:00, at least 3, each >= 10 s, ascending. Otherwise drop the block.
function uapCleanChapters(body, dur = 0) {
  return String(body || '').split('\n').some(l => CHAPTER_LINE_RE.test(l)) ? cleanSeoChapters(body, { dur }) : body;
}
function uapFullDescription(chId, it) {
  const d = it.draft || {};
  if (d.keep && window.SSIRO_DescKeep) {
    return uapNoAngle(SSIRO_DescKeep.build({
      old: d.edited ? d.body : it.description, add: d.edited ? {} : d.keep.add, hashtags: d.hashtags || [], kind: it.kind, chId,
      related: it.kind === 'short' ? [] : uapRelatedVideos(chId, it), promo: it.promo, bytes: Boolean(d.bytes), dur: it.durationSec
    }));
  }
  const tagsLine = (d.hashtags || []).slice(0, 3).join(' ');
  const raw = [d.body, tagsLine].filter(x => String(x || '').trim()).join('\n\n');
  let out = '';
  try { out = typeof mergeChannelKitIntoDescription === 'function' ? mergeChannelKitIntoDescription(raw, it.description || '', chId, { promo: it.promo }) : ''; } catch (e) { out = ''; }
  if (!out) out = [d.body, uapFooter(chId), tagsLine].filter(x => String(x || '').trim()).join('\n\n');
  out = uapStripRelated(out);
  try { out = uapInsertBeforeTail(out, uapRelatedBlock(chId, it)); } catch (e) {}
  return seoTrimDesc(uapNoAngle(out), 4900);
}

// ---------- 4. thumbnail ----------
// Same skeleton, layouts and memory as Thumbnail Lab (no face: photos are added in Thumbnail Lab)
// v231: the old thumbnail prompt template and the in-app image generator were removed: thumbnails come from the
// Thumbnail Lab (its prompt goes to ChatGPT/Gemini), one prompt builder for the whole app.
// Looks at the thumbnail already on YouTube: his own designed one -> final (or a short list of flaws); a raw video frame -> we make one.
async function uapCheckThumb(it) {
  const url = it.thumbHi || it.thumbUrl;
  if (!url || typeof resolveThumbForVision !== 'function') return null;
  const img = await resolveThumbForVision(url, 'Current thumbnail');
  if (!img.pixelReadable) return null;
  const res = await runMasterAI({
    taskType: 'vision', json: true, maxTokens: 400, temperature: 0.1, quiet: true, images: [img],
    systemPrompt: 'Return STRICT JSON only. Judge only what is visible.',
    userPrompt: `This is the current thumbnail of a Hindi YouTube video titled "${it.draft?.title || it.title}".
1) "designed": true if a person made it as a thumbnail (added headline text, graphics, cut-outs, arrows, frames, composed layout). false if it is just a plain frame grabbed from the video (no added text/graphics).
2) If designed, judge it like YouTube's mobile feed: text readable at small size, one clear focal point, contrast/colour separation, face or subject clarity, clutter, matches the title.
${typeof THUMB_CHECKLIST_PROMPT === 'string' ? THUMB_CHECKLIST_PROMPT : ''}
Return {"designed":true|false,"text":"headline words exactly as written, empty if none","score":0-100,"checks":{...},"verdict":"good"|"weak","issues":["max 3 short Hindi points, empty if good"]}. Score >= ${typeof THUMB_GOOD_SCORE === 'number' ? THUMB_GOOD_SCORE : 75} = good.`
  });
  if (!aiOk(res)) return { unchecked: true };
  const q = uapParseJson(res.text);
  if (!q || typeof q.designed !== 'boolean') return { unchecked: true };
  const jd = typeof thumbJudge === 'function' ? thumbJudge(q.score, q.checks) : { score: Math.max(0, Math.min(100, Number(q.score) || 0)), checks: null, good: Number(q.score) >= 75 };
  return { designed: q.designed, text: String(q.text || '').trim().slice(0, 120), score: jd.score, checks: jd.checks, verdict: q.verdict === 'weak' || !jd.good ? 'weak' : 'good', issues: (q.issues || []).map(x => String(x).slice(0, 90)).slice(0, 3), at: Date.now(), by: res.providerUsed || '' };
}
async function uapMakeThumb(chId, it, { manual = false } = {}) {
  if (it.kind === 'short') { it.st.thumb = 'na'; return; }
  if (UAP_IMG[it.id]) { if (it.st.thumb !== 'set') it.st.thumb = 'ready'; return; }
  if (!it.thumbCheck || it.thumbCheck.unchecked && Date.now() - (it.thumbCheck.at || 0) > 6 * 3600000) {
    it.thumbCheck = (await uapCheckThumb(it)) || { unchecked: true, at: Date.now() };
    if (!it.thumbCheck.at) it.thumbCheck.at = Date.now();
  }
  if (it.thumbCheck.designed) { it.st.thumb = 'set'; it.ownThumb = true; return; } // his own thumbnail stays; flaws are only listed
  if (it.privacy === 'public') { it.st.thumb = it.thumbCheck.unchecked ? '' : 'pending'; return; } // daily fix: never replace a public thumbnail
  // v231: the app never makes thumbnail images itself (his rule: the app writes the prompt, ChatGPT/Gemini make the picture).
  // A plain frame waits for a thumbnail from the Thumbnail Lab ("Open in Thumbnail Lab" → "Use Lab A/B/C").
  it.st.thumb = 'pending';
  it.thumbTriedAt = Date.now();
}

// ---------- 5. best time + weekly timetable ----------
function uapTiming(chId) {
  const ch = uapChannel(chId), c = uapCh(chId);
  const vids = normalizeCachedVideos(ch?.videos || [], ch?.typeVerified || 0);
  const now = Date.now();
  const [lh, lm] = String(c.liveTime || '20:45').split(':').map(Number);
  const liveH = (lh || 0) + (lm || 0) / 60;
  const out = {};
  [['long', v => v.type === 'Video' || v.type === 'Long Video', 18, 'लंबी वीडियो'], ['short', v => v.type === 'Short', 13, 'Shorts']].forEach(([k, fit, defH, label]) => {
    const rows = vids.filter(v => fit(v) && v.publishedAt && Number(v.views) >= 0).map(v => {
      const t = new Date(v.publishedAt).getTime(), age = (now - t) / 86400000;
      if (!(age >= 3 && age <= 365)) return null;
      const p = uapIstParts(new Date(t));
      return { h: p.h + p.min / 60, wd: p.wd, vpd: (Number(v.views) || 0) / Math.sqrt(age) };
    }).filter(Boolean);
    const med = rows.length ? rows.map(r => r.vpd).sort((a, b) => a - b)[Math.floor(rows.length / 2)] || 1 : 1;
    const bins = {};
    rows.forEach(r => { const b = Math.floor(r.h / 2) * 2; (bins[b] = bins[b] || []).push(r.vpd / Math.max(1, med)); });
    let bestB = null, bestScore = 0, bestN = 0;
    Object.entries(bins).forEach(([b, arr]) => {
      const bh = +b;
      if (arr.length < 3 || bh < 7 || bh >= 23) return; // not at night
      if (Math.abs(bh + 1 - liveH) < 1.5) return; // keep away from his daily live
      const s = arr.slice().sort((x, y) => x - y)[Math.floor(arr.length / 2)]; // median: one viral video can't decide
      if (s > bestScore) { bestScore = s; bestB = bh; bestN = arr.length; }
    });
    const days = {};
    rows.forEach(r => { (days[r.wd] = days[r.wd] || []).push(r.vpd / Math.max(1, med)); });
    const dayRank = Object.entries(days).filter(([, a]) => a.length >= 2).map(([d, a]) => [+d, a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)]]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
    if (bestB === null) {
      let h = defH; if (Math.abs(h - liveH) < 1.5) h = liveH - 3;
      out[k] = { time: uapHm(h), dayRank, n: rows.length, estimated: true, reason: `${label}: चैनल का डेटा अभी कम है (${rows.length} वीडियो), इसलिए ${uapHmLabel(uapHm(h))} का आम समय — लाइव से दूर। (अनुमान)` };
    } else {
      out[k] = { time: uapHm(bestB), dayRank, n: rows.length, estimated: true, reason: `${label}: पिछले ${bestN} में ${uapHmLabel(uapHm(bestB))}–${uapHmLabel(uapHm(bestB + 2))} के बीच डाली गई वीडियो को चैनल के आम वीडियो से ${bestScore.toFixed(1)}x व्यू मिले। (पिछले प्रदर्शन से अनुमान, YouTube "दर्शक कब ऑनलाइन" API नहीं देता)` };
    }
  });
  return out;
}
// This week's plan: 7 day cards, each with Live / Video / Short chips; empty slots look empty
function uapWeekPlanHtml(chId, c, plan, titleOf) {
  const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const tLabel = (at) => new Date(at).toLocaleTimeString('en-US', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' }).replace(':00', '');
  const rng = (hhmm) => { try { const h = Number(String(hhmm).split(':')[0]); return `${uapHmLabel(hhmm).replace(/ (AM|PM)$/, '')}–${uapHmLabel(uapHm((h + 2) % 24))}`; } catch (e) { return ''; } };
  const best = [plan.tm?.long?.time && `Videos ${rng(plan.tm.long.time)}`, plan.tm?.short?.time && `Shorts ${rng(plan.tm.short.time)}`].filter(Boolean).join(' · ');
  const chip = (kind, time, title) => {
    const ico = kind === 'live' ? '🔴' : kind === 'long' ? '🎬' : '📱';
    const name = kind === 'live' ? 'Live' : kind === 'long' ? 'Video' : 'Short';
    const empty = kind !== 'live' && !title;
    return `<div class="wk-chip wk-${kind}${empty ? ' wk-empty' : ''}" title="${escapeHtml(title || (empty ? 'Empty slot' : name))}">
      <span class="wk-ico">${ico}</span><span class="wk-time">${escapeHtml(time)}</span>
      <span class="wk-what">${empty ? '+ Empty' : kind === 'live' ? 'Live' : escapeHtml(title)}</span></div>`;
  };
  let filled = 0, open = 0;
  const days = plan.days.map((dd, i) => {
    const all = [...dd.slots, { kind: 'live', at: dd.live }].sort((x, y) => x.at - y.at);
    const slots = all.map(s0 => {
      if (s0.kind === 'live') return chip('live', uapHmLabel(c.liveTime).replace(':00', ''), '');
      if (s0.item) filled++; else open++;
      return chip(s0.kind, tLabel(s0.at), s0.item ? (titleOf(s0.item) || 'Ready') : '');
    });
    return `<div class="wk-day${i === 0 ? ' wk-today' : ''}"><div class="wk-head"><b>${i === 0 ? 'Today' : WD[dd.wd]}</b><span>${dd.d} ${MO[(dd.m || 1) - 1]}</span></div>${slots.join('')}</div>`;
  }).join('');
  return `<div class="bento-card p-3.5 sm:p-4 space-y-3">
      <div class="wk-top">
        <div class="min-w-0"><h2 class="text-sm font-bold text-ink">📅 This Week's Plan</h2><div class="text-[11px] text-muted">When to go Live and post Videos &amp; Shorts</div></div>
        <span class="wk-count">${filled} ready · ${open} empty</span>
      </div>
      ${best ? `<div class="wk-best">⏱ Best time: ${escapeHtml(best)}</div>` : ''}
      <div class="wk-grid">${days}</div>
      <div class="wk-set">
        <label><span>🔴 Live</span><input type="time" data-uap-set="liveTime" value="${escapeHtml(c.liveTime)}"></label>
        <label><span>🎬 Videos/wk</span><input type="number" min="1" max="7" inputmode="numeric" data-uap-set="longPerWeek" value="${c.longPerWeek}"></label>
        <label><span>📱 Shorts/day</span><input type="number" min="0" max="3" inputmode="numeric" data-uap-set="shortsPerDay" value="${c.shortsPerDay}"></label>
      </div>
      ${helpToggle('uap_week', '<ul class="fa-bullets"><li>हर दिन का प्लान: कब लाइव, कब वीडियो, कब Short</li><li>"+ Empty" = उस समय के लिए अभी कोई वीडियो तैयार नहीं</li><li>Unlisted/Private वीडियो अपलोड करें, वह खाली जगह में अपने-आप लग जाएगी</li><li>Best time आपके पुराने वीडियो के व्यू से निकाला गया अनुमान है</li></ul>', 'How does this work?')}
    </div>`;
}
// Next 7 days of slots; queued videos fill the earliest matching slot (oldest upload first).
function uapPlan(chId) {
  const c = uapCh(chId), tm = uapTiming(chId);
  const longDays = (tm.long.dayRank.length >= 3 ? tm.long.dayRank : [2, 4, 6, 0, 1, 3, 5]).slice(0, Math.max(1, Math.min(7, c.longPerWeek)));
  const now = Date.now(), minAt = now + 30 * 60000;
  const days = [];
  for (let i = 0; i < 7; i++) {
    const p = uapIstParts(new Date(now + i * 86400000));
    const slots = [];
    if (longDays.includes(p.wd)) slots.push({ kind: 'long', at: uapIstDate(p.y, p.m, p.d, tm.long.time).getTime() });
    for (let s = 0; s < c.shortsPerDay; s++) {
      const [h, m] = tm.short.time.split(':').map(Number);
      slots.push({ kind: 'short', at: uapIstDate(p.y, p.m, p.d, uapHm(((h + s * 4) % 24) + (m || 0) / 60)).getTime() });
    }
    days.push({ y: p.y, m: p.m, d: p.d, wd: p.wd, live: uapIstDate(p.y, p.m, p.d, c.liveTime).getTime(), slots: slots.filter(s => s.at > minAt) });
  }
  const items = Object.values(c.items).filter(it => !it.done && !it.ignored).sort((a, b) => String(a.uploadedAt).localeCompare(String(b.uploadedAt)));
  // v231: first the videos already scheduled keep (and book) their time, then the rest take free slots.
  // A free slot is never within 3 hours of another scheduled video of the same kind, or right on top of the live.
  const all = days.flatMap(d => d.slots);
  const lives = days.map(d => d.live);
  const busy = { long: [], short: [] };
  const GAP = 3 * 3600000;
  items.forEach(it => {
    const at = it.publishAt ? new Date(it.publishAt).getTime() : 0;
    if (!(at > now)) return;
    it.slot = it.publishAt;
    (busy[it.kind] || (busy[it.kind] = [])).push(at);
    const hit = all.find(s => !s.item && Math.abs(s.at - at) < GAP && s.kind === it.kind);
    if (hit) hit.item = it.id;
  });
  const free = (s, kind) => !s.item && s.kind === kind && !(busy[kind] || []).some(t => Math.abs(t - s.at) < GAP)
    && !lives.some(l => s.at > l - 3600000 && s.at < l + 2 * 3600000);
  items.forEach(it => {
    const at = it.publishAt ? new Date(it.publishAt).getTime() : 0;
    if (at > now) return;
    const s = all.find(x => free(x, it.kind));
    if (s) { s.item = it.id; it.slot = new Date(s.at).toISOString(); (busy[it.kind] || (busy[it.kind] = [])).push(s.at); }
    else {
      let t = days[6] ? uapIstDate(days[6].y, days[6].m, days[6].d, tm[it.kind].time).getTime() + 86400000 : now + 7 * 86400000;
      while ((busy[it.kind] || []).some(b => Math.abs(b - t) < GAP)) t += 86400000; // past the week: one per day, never the same minute
      (busy[it.kind] || (busy[it.kind] = [])).push(t);
      it.slot = new Date(t).toISOString();
    }
    it.slotReason = tm[it.kind].reason;
  });
  return { days, tm };
}

// ---------- 6. writes to YouTube (each one re-checks the live state first) ----------
async function uapLiveVideo(chId, id, auto) {
  const r = await uapApi(chId, 'GET', 'videos', { params: { part: 'snippet,status', id }, cost: UAP_COST.list, auto });
  const v = r.items?.[0];
  if (!v) throw new Error('वीडियो YouTube पर नहीं मिला');
  return v;
}
// v252: his own tags are never dropped or reordered; new ones only fill the room that is left (no word more than 3 times through new tags)
function uapKeepTags(own, add) {
  const out = (own || []).map(t => String(t).trim()).filter(Boolean), low = (t) => t.toLowerCase();
  const seen = new Set(out.map(low)), wc = new Map(), wordsOf = (t) => [...new Set(low(t).split(/[^\p{L}\p{M}\p{N}]+/u).filter(w => w.length >= 3))];
  const cost = (t) => t.length + (/\s/.test(t) ? 2 : 0) + 1;
  let total = out.reduce((a, t) => a + cost(t), 0);
  out.forEach(t => wordsOf(t).forEach(w => wc.set(w, (wc.get(w) || 0) + 1)));
  trimTagsForYouTube(add || [], SEO_RULES.tagChars, 18).forEach(t => {
    if (NO_MYTH_RE.test(t) || seen.has(low(t)) || out.length >= 18 || total + cost(t) > SEO_RULES.tagChars || wordsOf(t).some(w => (wc.get(w) || 0) >= 3)) return;
    out.push(t); seen.add(low(t)); total += cost(t); wordsOf(t).forEach(w => wc.set(w, (wc.get(w) || 0) + 1));
  });
  return out;
}
async function uapApplyMeta(chId, it, { auto = false, allowPublic = false } = {}) {
  const c = uapCh(chId);
  const d = it.draft;
  if (!d?.title) throw new Error('पहले टाइटल बनने दें');
  if (/same language|max\s*\d+\s*char|empty if no fix|^\s*title\s*\(/i.test(d.title)) throw new Error('टाइटल ग़लत बना (AI ने निर्देश लिख दिया) — फिर से बनाएँ');
  if (typeof metaLockTake === 'function' && !metaLockTake(it.id, 'Upload Autopilot')) throw new Error('यह वीडियो अभी दूसरा टूल बदल रहा है — थोड़ी देर बाद');
  try { return await uapApplyMetaInner(chId, it, { auto, allowPublic }); } finally { if (typeof metaLockFree === 'function') metaLockFree(it.id); }
}
async function uapApplyMetaInner(chId, it, { auto = false, allowPublic = false } = {}) {
  const c = uapCh(chId);
  const d = it.draft;
  const v = await uapLiveVideo(chId, it.id, auto);
  if (v.status?.privacyStatus === 'public' && auto && !(allowPublic && it.isFix)) throw new Error('पब्लिक वीडियो — अपने-आप नहीं बदलेंगे');
  const before = { title: v.snippet.title, description: v.snippet.description || '', tags: v.snippet.tags || [], categoryId: v.snippet.categoryId, defaultLanguage: v.snippet.defaultLanguage || '', defaultAudioLanguage: v.snippet.defaultAudioLanguage || '' };
  // v252: his live text is the base; a draft made before this rule is turned into "add only what is missing"
  const hadText = Boolean(before.description.trim()), keepIt = hadText && !d.edited && window.SSIRO_DescKeep && (it.isFix || !uapTouchedByUs(chId, it.id));
  if (keepIt) { it.description = before.description; if (!d.keep) SSIRO_DescKeep.apply(it, SSIRO_DescKeep.fromAi(d.body)); }
  const snip = { title: seoTrimTitle(uapNoAngle(d.title)), description: uapFullDescription(chId, it), tags: before.tags.length && !d.tagsEdited && (it.isFix || !uapTouchedByUs(chId, it.id)) ? uapKeepTags(before.tags, d.tags) : trimTagsForYouTube(d.tags || [], SEO_RULES.tagChars, 18), categoryId: v.snippet.categoryId || '27' };
  if (keepIt) {
    const gone = SSIRO_DescKeep.lost(before.description, snip.description, chId);
    if (gone.length) { if (it.isFix) it.fixState = 'review'; throw Object.assign(new Error(`आपकी लिखी लाइन छूट रही थी, इसलिए नहीं लगाया: ${gone[0].slice(0, 60)}`), { code: 'incomplete' }); }
  }
  // one completeness rule for every push: a half title, a cut description, too few tags or no 3 hashtags never go live
  const prevOwn = uapTouchedByUs(chId, it.id) ? '' : before.description;
  it._prevOwn = prevOwn;
  const full = seoCompleteness({ title: snip.title, description: snip.description, tags: snip.tags, kind: it.kind, prev: prevOwn });
  it.incomplete = full.ok ? null : full.missing;
  if (!full.ok) { if (it.isFix) it.fixState = 'review'; throw Object.assign(new Error(`अधूरा — YouTube पर नहीं लगाया: ${full.missing.join(' · ')}`), { code: 'incomplete' }); }
  if (typeof metaPolicyCheck === 'function') {
    const ch = uapChannel(chId);
    const pc = metaPolicyCheck({ title: snip.title, description: snip.description, tags: snip.tags, oldTitle: before.title, oldDesc: before.description, transcript: it.transcript || it.trSnippet || '', otherTitles: (ch?.videos || []).filter(x => x.id !== it.id).map(x => x.title), chId });
    if (keepIt) { // what was already in his own text is not the new text's fault
      const was = new Set(metaPolicyCheck({ title: before.title, description: before.description, tags: before.tags, oldTitle: before.title, oldDesc: before.description, chId }).issues);
      pc.issues = pc.issues.filter(x => !was.has(x)); pc.ok = !pc.issues.length;
    }
    it.policy = pc.issues;
    if (!pc.ok) { if (it.isFix) it.fixState = 'review'; throw Object.assign(new Error(`YouTube पॉलिसी जाँच में रुका: ${pc.issues.join(' · ')}`), { code: 'policy' }); }
  }
  snip.defaultLanguage = v.snippet.defaultLanguage || 'hi';
  snip.defaultAudioLanguage = v.snippet.defaultAudioLanguage || 'hi';
  let res;
  const send = () => uapApi(chId, 'PUT', 'videos', { params: { part: 'snippet' }, body: { id: it.id, snippet: snip }, cost: UAP_COST.update, auto });
  try { res = await send(); } catch (e) {
    // YouTube counts the limit in bytes (a Hindi letter = 3): added parts are shortened once, his text is not
    if (!(e.status === 400 && d.keep && !d.bytes && /description/i.test(`${e.reason} ${e.message}`))) throw e;
    d.bytes = true; snip.description = uapFullDescription(chId, it);
    if (keepIt && SSIRO_DescKeep.lost(before.description, snip.description, chId).length) throw e;
    res = await send();
  }
  it.title = res?.snippet?.title || snip.title; it.description = snip.description; it.tags = snip.tags;
  it.st.applied = 'done';
  uapLog(c, { kind: 'meta', videoId: it.id, title: snip.title, auto, before, fix: Boolean(it.isFix) });
  if (it.isFix) uapAfterFix(chId, it, before);
  delete it._prevOwn;
  addLog('Upload Autopilot', `${auto ? 'Auto' : 'Applied'}: title/description/tags → ${snip.title.slice(0, 60)}`, 'emerald');
}
async function uapSetThumb(chId, it, { auto = false } = {}) {
  const c = uapCh(chId);
  const img = UAP_IMG[it.id];
  if (!img) throw new Error('थंबनेल इमेज नहीं है');
  if (c.verified === false) throw new Error('चैनल फ़ोन-वेरिफ़ाइड नहीं — YouTube कस्टम थंबनेल नहीं लेने देगा');
  const v = await uapLiveVideo(chId, it.id, auto);
  if (v.status?.privacyStatus === 'public' && auto) throw new Error('पब्लिक वीडियो — अपने-आप नहीं बदलेंगे');
  const blob = await ytThumbBlob(img);
  try {
    await uapApi(chId, 'POST', 'thumbnails/set', { params: { videoId: it.id, uploadType: 'media' }, raw: blob, contentType: blob.type || 'image/jpeg', cost: UAP_COST.thumb, upload: true, auto });
  } catch (e) {
    if (e.status === 403) { c.verified = false; throw new Error('YouTube ने थंबनेल रोका: चैनल वेरिफ़ाई करें (youtube.com/verify)'); }
    throw e;
  }
  it.st.thumb = 'set';
  uapLog(c, { kind: 'thumb', videoId: it.id, title: it.title, auto });
}
function uapAfterFix(chId, it, before) {
  it.fixState = 'done'; it.fixedAt = Date.now();
  const cc = uapCh(chId), today = uapIstDay();
  cc.fixedMarks[it.id] = { at: Date.now(), parts: (it.draft?.weak || []).slice(0, 8), n: (cc.fixedMarks[it.id]?.n || 0) + 1 };
  if (!cc.fixDay || cc.fixDay.day !== today) cc.fixDay = { day: today, n: 0 };
  cc.fixDay.n++;
  const lists = [chId === state.selectedChannel ? state.videos : null, uapChannel(chId)?.videos].filter(Array.isArray);
  lists.forEach(list => {
    const v = list.find(x => x.id === it.id); if (!v) return;
    const snap = { title: before.title, views: v.views, ctr: v.ctr, avgRetention: v.avgRetention, healthScore: v.healthScore };
    v.title = it.title; v.description = it.description; v.tags = [...(it.tags || [])];
    v.optimizedTitle = v.title; v.optimizedDescription = v.description; v.optimizedTags = [...v.tags];
    if (typeof recordVideoFixInHistory === 'function' && !(list !== state.videos && lists[0]?.some(x => x.id === it.id))) {
      try { const rec = recordVideoFixInHistory(v, 'SEO', snap, { liveVerified: true, seoFixed: true, trOk: Boolean(it.trSnippet), thumbFixed: it.thumbCheck?.verdict === 'good', prevDescription: it._prevOwn || '' }); if (rec) { v.applied = true; v.status = 'healthy'; } v.lastEditedAt = new Date().toISOString(); } catch (e) {}
    }
  });
}
function uapStatusBody(v, privacyStatus, publishAt) {
  const s = v.status || {};
  const b = { privacyStatus, embeddable: s.embeddable !== false, license: s.license || 'youtube', publicStatsViewable: s.publicStatsViewable !== false, selfDeclaredMadeForKids: Boolean(s.selfDeclaredMadeForKids ?? s.madeForKids) };
  if (typeof s.containsSyntheticMedia === 'boolean') b.containsSyntheticMedia = s.containsSyntheticMedia; // keep the AI-content disclosure
  if (publishAt) b.publishAt = publishAt;
  return b;
}
async function uapSchedule(chId, it, atIso, { auto = false } = {}) {
  const c = uapCh(chId);
  const at = new Date(atIso).getTime();
  if (!(at > Date.now() + 10 * 60000)) throw new Error('समय कम से कम 10 मिनट आगे का हो');
  const v = await uapLiveVideo(chId, it.id, auto);
  if (v.status?.privacyStatus === 'public') throw new Error('वीडियो पहले से पब्लिक है');
  const prev = v.status.privacyStatus;
  // YouTube schedules only private videos: private + publishAt
  await uapApi(chId, 'PUT', 'videos', { params: { part: 'status' }, body: { id: it.id, status: uapStatusBody(v, 'private', new Date(at).toISOString()) }, cost: UAP_COST.update, auto });
  it.publishAt = new Date(at).toISOString(); it.privacy = 'private'; it.st.scheduled = 'done';
  uapLog(c, { kind: 'schedule', videoId: it.id, title: it.title, auto, at: it.publishAt, prevPrivacy: prev });
}
async function uapPublishNow(chId, it) {
  const c = uapCh(chId);
  const v = await uapLiveVideo(chId, it.id, false);
  const prev = v.status.privacyStatus;
  await uapApi(chId, 'PUT', 'videos', { params: { part: 'status' }, body: { id: it.id, status: uapStatusBody(v, 'public') }, cost: UAP_COST.update });
  it.privacy = 'public'; it.done = true; it.publishedNow = Date.now(); it.publishAt = '';
  uapLog(c, { kind: 'publish', videoId: it.id, title: it.title, prevPrivacy: prev });
}
async function uapUndo(chId, idx) {
  const c = uapCh(chId);
  const e = c.log[idx];
  if (!e) return;
  if ((e.kind === 'meta' || e.kind === 'part') && e.before) { // 'part' = Tags only / Related only
    const snip = { ...e.before }; if (!snip.defaultLanguage) delete snip.defaultLanguage; if (!snip.defaultAudioLanguage) delete snip.defaultAudioLanguage;
    await uapApi(chId, 'PUT', 'videos', { params: { part: 'snippet' }, body: { id: e.videoId, snippet: snip }, cost: UAP_COST.update });
    const it = c.items[e.videoId] || c.fixItems[e.videoId]; if (it) { it.title = snip.title; it.description = snip.description; it.tags = snip.tags || []; if (e.kind === 'meta') { it.st.applied = ''; if (it.isFix) it.fixState = 'undone'; } }
    [state.videos, uapChannel(chId)?.videos].filter(Array.isArray).forEach(list => { const v = list.find(x => x.id === e.videoId); if (v) { v.title = snip.title; v.description = snip.description; v.tags = [...(snip.tags || [])]; v.optimizedTitle = v.title; v.optimizedDescription = v.description; v.optimizedTags = [...v.tags]; } });
  } else if (e.kind === 'schedule') {
    const v = await uapLiveVideo(chId, e.videoId, false);
    if (v.status?.privacyStatus === 'public') throw new Error('वीडियो पब्लिक हो चुका है');
    await uapApi(chId, 'PUT', 'videos', { params: { part: 'status' }, body: { id: e.videoId, status: uapStatusBody(v, e.prevPrivacy === 'private' ? 'private' : 'unlisted') }, cost: UAP_COST.update });
    const it = c.items[e.videoId]; if (it) { it.publishAt = ''; it.privacy = e.prevPrivacy || 'unlisted'; it.st.scheduled = ''; }
  } else return;
  e.undone = Date.now(); delete e.before;
  uapLog(c, { kind: 'undo', videoId: e.videoId, title: e.title });
}

// ---------- 7. the runner ----------
async function uapProcessItem(chId, it, { manual = false } = {}) {
  const c = uapCh(chId), auto = c.mode === 'auto' && !manual;
  if (it.done || it.ignored) return;
  if (it.uploadStatus && !/processed|uploaded/.test(it.uploadStatus)) { it.st.transcript = 'wait'; return; }
  // transcript: YouTube's own captions show up some time after upload; retry every 30 min, then fall back to title + description
  // v231: a video with no captions is asked again after 30 min, 2 h, 6 h, then once a day, and after 6 tries it waits for a
  // pasted transcript (each try costs 50+ quota units; it used to retry every 30 min for ever)
  const trGap = [30, 120, 360, 1440, 1440, 1440][Math.min(5, it.tries || 0)] * 60000;
  if (!it.draft && !it.transcript && (manual || !it.trAt || ((it.tries || 0) < 6 && Date.now() - it.trAt > trGap))) {
    it.trAt = Date.now(); it.tries = (it.tries || 0) + 1;
    it.st.transcript = 'run';
    const t = await uapTranscript(chId, it, { auto });
    if (t) { it.transcript = t.slice(0, 40000); it.st.transcript = 'done'; }
    else it.st.transcript = 'wait';
  }
  if (!it.draft) {
    const ageH = (Date.now() - new Date(it.uploadedAt || it.addedAt).getTime()) / 3600000;
    // SEO only after reading the video: without a transcript nothing is written, it keeps trying every 30 min
    if (!it.transcript) { if (manual || ageH > 6 || it.tries >= 6) it.st.transcript = 'need'; return; }
    it.st.seo = 'run';
    await uapWriteSeo(chId, it);
    it.transcript = it.transcript.slice(0, 6000); // keep storage small once the text is written
  }
  if (it.kind !== 'short' && !UAP_IMG[it.id] && it.st.thumb !== 'set' && (manual || c.mode === 'auto' && (!it.thumbTriedAt || Date.now() - it.thumbTriedAt > 6 * 3600000))) await uapMakeThumb(chId, it, { manual }); // background: only in Fully automatic
  if (it.kind === 'short') it.st.thumb = 'na';
  if (!auto) return;
  // Fully automatic: only on his own placeholder titles / empty descriptions; his own metadata stays.
  const own = !uapPlaceholderTitle(it.title) && String(it.description || '').trim().length > 40;
  if (!uapKitOk(chId)) { it.err = 'ऑटो रुका: पहले नीचे "डिस्क्रिप्शन के लिंक" जाँचकर सेव करें'; return; }
  if (!it.st.applied) { if (own && it.draft?.title) { it.draft.title = it.title; it.draft.keepTitle = true; } await uapApplyMeta(chId, it, { auto: true }); }
  if (it.st.thumb === 'ready' && c.verified !== false) { try { await uapSetThumb(chId, it, { auto: true }); } catch (e) { it.err = e.message; } }
  // v231: a long video is scheduled as soon as its title/description are on (it used to wait for a thumbnail forever).
  // If no designed thumbnail is on it 3 hours before going public, the publish time moves one day later (up to 3 times).
  if (!it.st.scheduled && (it.st.applied || own) && it.slot) await uapSchedule(chId, it, it.slot, { auto: true });
  if (it.kind !== 'short' && it.st.scheduled && it.st.thumb !== 'set' && it.publishAt) {
    const left = new Date(it.publishAt).getTime() - Date.now();
    if (left > 15 * 60000 && left < 3 * 3600000) {
      try { const tc = await uapCheckThumb(it); if (tc && tc.designed) { it.thumbCheck = tc; it.ownThumb = true; it.st.thumb = 'set'; } } catch (e) {}
      if (it.st.thumb !== 'set' && (it.thumbDelays || 0) < 3) {
        await uapSchedule(chId, it, new Date(new Date(it.publishAt).getTime() + 86400000).toISOString(), { auto: true });
        it.thumbDelays = (it.thumbDelays || 0) + 1;
        it.err = 'थंबनेल नहीं लगा था — पब्लिश का समय 1 दिन आगे किया (Thumbnail Lab से थंबनेल लगाएँ)';
      }
    }
  }
}
// ---------- 7b. daily fix of under-performing public videos (Home "Videos Needing Fix") ----------
const uapIstDay = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
function uapAllVideos(chId) {
  const ch = uapChannel(chId);
  const list = chId === state.selectedChannel && state.videos?.length ? state.videos : (ch?.videos || []);
  return list.filter(v => v && v.id && !/^(vid_|studio_|custom)/.test(String(v.id)));
}
const UAP_RECHECK_DAYS = 90;
// Every old video of the channel (1,000 or 10,000): weakest first, then never deep-checked, then the oldest check.
// Growing and brand-new videos are watched through their health but never edited.
function uapFixCandidates(chId) {
  const c = uapCh(chId);
  const list = uapAllVideos(chId);
  const weak = new Set((typeof getAutoFixQueueVideos === 'function' ? getAutoFixQueueVideos(list) : []).map(v => v.id));
  const recent = new Set(c.log.filter(e => e.kind === 'meta' && Date.now() - e.at < 45 * 86400000).map(e => e.videoId)); // no title churn
  const vpd = (v) => (Number(v.views) || 0) / Math.max(1, (Date.now() - new Date(v.publishedAt || Date.now()).getTime()) / 86400000);
  const ok = c.okMarks || {}, chk = c.checked || {};
  const rank = (v) => weak.has(v.id) ? ({ dead: 0, slowing: 1 }[v.health?.code] ?? 2) : (chk[v.id] ? 4 : 3);
  const fm = c.fixedMarks || {};
  const droppedAgain = (v) => fm[v.id] && Date.now() - fm[v.id].at > 45 * 86400000 && (v.health?.code === 'dead' || v.health?.code === 'slowing');
  // fixed before the transcript rule (v208), also inside the 14-day tracking: one more check against the transcript
  const tr2 = c.trRecheck || {};
  const preRule = (v) => !tr2[v.id] && v.health?.code !== 'new' && Boolean(fm[v.id] || state.fixHistory?.[v.id]?.seoFixed) && !state.fixHistory?.[v.id]?.trOk;
  const noTr = c.noTrAt || {};
  const triedToday = (v) => noTr[v.id] && Date.now() - noTr[v.id] < 86400000;
  // first: videos taken out of Impact Fix or found incomplete (cut title/description, few tags, no 3 hashtags)
  const inc = state.seoIncomplete || {}, rc = c.recheck || {};
  const liveBad = (v) => !seoCompleteness({ title: v.title, description: v.description, tags: v.tags || [], kind: v.type === 'Short' ? 'short' : 'long', prev: uapTouchedByUs(chId, v.id) ? '' : v.description }).ok;
  // v231: a fixed video that dropped after its 14-day window gets its old title back first (no 45-day wait)
  const restoreNow = list.filter(v => !c.items[v.id] && !c.fixItems[v.id] && !triedToday(v) && Boolean(uapRestoreTitle(v)));
  const restoreIds = new Set(restoreNow.map(v => v.id));
  const first = [...restoreNow, ...list.filter(v => !restoreIds.has(v.id) && (rc[v.id] || inc[v.id]) && !c.items[v.id] && !c.fixItems[v.id] && !triedToday(v))
    .sort((a, b) => (liveBad(b) - liveBad(a)) || (rank(a) - rank(b)))];
  const firstIds = new Set(first.map(v => v.id));
  const pre = list.filter(v => !firstIds.has(v.id) && !c.items[v.id] && !c.fixItems[v.id] && !triedToday(v) && preRule(v));
  const preIds = new Set([...pre.map(v => v.id), ...firstIds]);
  return [...first, ...pre.sort((a, b) => (rank(a) - rank(b)) || (vpd(a) - vpd(b))), ...list.filter(v => !preIds.has(v.id) && !c.items[v.id] && !c.fixItems[v.id] && !recent.has(v.id) && !triedToday(v)
      && (!fm[v.id] || droppedAgain(v))
      && !(ok[v.id] && Date.now() - ok[v.id] < 60 * 86400000 && (tr2[v.id] || !weak.has(v.id)))
      && !(chk[v.id] && Date.now() - chk[v.id] < UAP_RECHECK_DAYS * 86400000 && !droppedAgain(v) && (tr2[v.id] || !weak.has(v.id)))
      && v.health?.code !== 'growing' && v.health?.code !== 'new'
      && !(typeof getVideoFixLock === 'function' && getVideoFixLock(v).locked))
    .sort((a, b) => (rank(a) - rank(b)) || ((chk[a.id] || 0) - (chk[b.id] || 0)) || (vpd(a) - vpd(b)))];
}
// Watch summary for the whole channel
function uapWatchStats(chId) {
  const c = uapCh(chId), list = uapAllVideos(chId), chk = c.checked || {};
  const by = { growing: 0, stable: 0, slowing: 0, dead: 0, new: 0 };
  let checked = 0;
  for (const v of list) {
    const k = v.health?.code; if (k && by[k] != null) by[k]++;
    if (chk[v.id] && Date.now() - chk[v.id] < UAP_RECHECK_DAYS * 86400000) checked++;
  }
  return { total: list.length, checked, by, left: uapFixCandidates(chId).length, fixed: Object.keys(c.fixedMarks || {}).length };
}
// ---------- creator memory: recurring weak points found while checking videos ----------
const UAP_AREAS = { hook: 'Hook / Opening', length: 'Video Length', topic: 'Topic Focus', title: 'Title', thumbnail: 'Thumbnail', audio: 'Audio', pacing: 'Pacing', structure: 'Structure', cta: 'Call to Action', visuals: 'Visuals', other: 'Other' };
function uapRemember(chId, it) {
  const m = uapCh(chId).memory;
  let any = false;
  const add = (area, note) => {
    const k = UAP_AREAS[area] ? area : 'other';
    const a = m.areas[k] = m.areas[k] || { n: 0, notes: [], videos: [] };
    if (a.videos.includes(it.id)) return;
    any = true;
    a.n++; a.last = Date.now();
    a.videos = [it.id, ...a.videos].slice(0, 30);
    const t = String(note || '').replace(/\s+/g, ' ').trim().slice(0, 140);
    if (t) a.notes = [{ t, v: it.id, title: String(it.title || '').slice(0, 70), at: Date.now() }, ...a.notes.filter(x => x.v !== it.id)].slice(0, 5);
  };
  (it.diagnosis?.creator || []).slice(0, 3).forEach(x => add(String(x.area || '').toLowerCase().trim(), x.note));
  const tc = it.thumbCheck;
  if (it.kind !== 'short' && tc && !tc.unchecked && (tc.verdict === 'weak' || tc.designed === false)) add('thumbnail', tc.designed === false ? 'थंबनेल वीडियो का सादा फ़्रेम है, डिज़ाइन नहीं' : (tc.issues || [])[0]);
  if (it.diagnosis) m.analyzed = (m.analyzed || 0) + 1;
  if (any || it.diagnosis) m.updatedAt = Date.now();
}
// Top weak points as plain lines, for the UI, the Full Audit prompt and anyone who asks
function uapCreatorWeakList(chId, n = 5) {
  const m = uapCh(chId).memory;
  return Object.entries(m.areas || {}).filter(([, a]) => a && a.n).sort((a, b) => b[1].n - a[1].n).slice(0, n)
    .map(([k, a]) => ({ key: k, label: UAP_AREAS[k] || k, n: a.n, note: a.notes?.[0]?.t || '', notes: a.notes || [] }));
}
function uapCreatorWeakText(chId, n = 5) {
  return uapCreatorWeakList(chId, n).map(x => `${x.label} (${x.n} videos)${x.note ? `: ${x.note}` : ''}`).join('\n');
}
window.uapCreatorWeakText = uapCreatorWeakText;
// ---------- related videos: 3-5 videos of the SAME channel on the same topic ----------
const UAP_REL_HEAD = '🎬 Related Videos:';
function uapRelatedVideos(chId, it, max = 5) { // v244: the one shared picker (also used by the "Related only" button)
  // v252: pick from the whole channel when Channel Worker has read it (the open list may hold only part of it)
  const all = uapAllVideos(chId), whole = window.SSIRO_Worker?.pool ? SSIRO_Worker.pool(chId) : [];
  return seoRelatedPick({ id: it.id, title: it.title, tags: it.tags || [], topic: it.draft?.topic || '', kind: it.kind }, whole.length > all.length ? whole : all, { max });
}
function uapRelatedBlock(chId, it) {
  const r = uapRelatedVideos(chId, it);
  return r.length >= 3 ? `${UAP_REL_HEAD}\n${r.map(x => `▶ ${uapNoAngle(x.title)}: https://youtu.be/${x.id}`).join('\n')}` : '';
}
function uapStripRelated(desc) {
  const out = []; let skip = false;
  String(desc || '').split('\n').forEach(l => {
    if (MP_REL_HEAD_RE.test(l)) { skip = true; return; } // v244: any related header (🎬 Related Videos, 🎥 Watch More Videos…), so one section, never two
    if (skip) { if (l.trim() && mpIdsIn(l).length) return; skip = false; if (!l.trim()) return; } // only the link lines under it go
    out.push(l);
  });
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
// Puts the related block after the main text and chapters, before sources / channel links / disclaimer / hashtags
function uapInsertBeforeTail(desc, block) {
  if (!block) return desc;
  const lines = String(desc || '').split('\n');
  const tail = /^\s*(📚|📌|📣|📺|🌐|🤝|⚖️|Disclaimer|Copyright Disclaimer|अस्वीकरण|#[^\s#]+(\s+#[^\s#]+)*\s*$)/i;
  let i = lines.findIndex((l, k) => k > 0 && tail.test(l));
  if (i < 0) i = lines.length;
  return [...lines.slice(0, i), ...(lines[i - 1]?.trim() ? [''] : []), block, '', ...lines.slice(i)].join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
const uapHasRelated = (d) => (String(d || '').match(/(youtu\.be\/|youtube\.com\/watch\?v=)[\w-]{11}/g) || []).length >= 3 || String(d || '').split('\n').some(l => MP_REL_HEAD_RE.test(l));
const uapHashLine = (d) => { const ls = String(d || '').trim().split('\n'); const last = (ls[ls.length - 1] || '').trim(); return /^(#[^\s#]+\s*){1,}$/.test(last) ? last.split(/\s+/).slice(0, 3) : []; };
const uapChapCount = (d) => (String(d || '').match(/(^|\n)\s*\d{1,2}:\d{2}(:\d{2})?\s+\S/g) || []).length;

// What is really weak or missing? Each part is judged alone; good parts and well-performing videos are left alone.
function uapFixGaps(chId, it, v = {}) {
  const aud = typeof auditSeoMetadata === 'function' ? auditSeoMetadata(it.title, it.description, it.tags, it.kind) : { titleScore: 0, descPassed: false, descScore: 0, descMissing: [], tagsScore: 0, tagCount: 0 };
  const code = v.health?.code || '';
  const weakPerf = code === 'dead' || code === 'slowing';
  const plan = { title: false, tags: false, desc: 'keep', parts: [], local: [] };
  // title: a near-perfect title, or a video that still performs, keeps its title
  const live = seoCompleteness({ title: it.title, description: it.description, tags: it.tags || [], kind: it.kind, prev: uapTouchedByUs(chId, it.id) ? '' : it.description });
  const has = (re) => live.missing.some(m => re.test(m));
  plan.title = aud.titleScore < 60 || (aud.titleScore < 80 && weakPerf) || has(/टाइटल/);
  plan.tags = aud.tagsScore < 70 || (it.tags || []).length < 6 || has(/टैग/);
  const d = String(it.description || '').trim();
  if (d.length < 150 || aud.descScore < 35 || has(/डिस्क्रिप्शन/)) plan.desc = 'full';
  else {
    const miss = aud.descMissing || [];
    // vidIQ/TubeBuddy keyword placement: on a weak video the main keyword must be in the first 200 characters
    const kwMissDesc = (aud.checks || []).some(c => c.id === 'kw_desc' && !c.ok) && (aud.checks || []).some(c => c.id === 'kw_title' && c.ok);
    if (miss.includes('Hook') || (weakPerf && kwMissDesc)) plan.parts.push('hook');
    if (miss.includes('Detail')) plan.parts.push('detail');
    if (it.kind !== 'short' && (it.durationSec || 0) >= 180 && uapChapCount(d) < 3) plan.parts.push('chapters');
    if (miss.includes('#Tags') || uapHashLine(d).length < 3) plan.local.push('hashtags');
    if (miss.includes('Disclaimer')) plan.local.push('disclaimer');
    if (!uapHasRelated(d)) plan.local.push('related');
    if (uapKitOk(chId) && typeof mergeChannelKitIntoDescription === 'function') {
      const n = (x) => String(x || '').replace(/\s+/g, ' ').trim();
      try { if (n(mergeChannelKitIntoDescription(d, d, chId)) !== n(d)) plan.local.push('links'); } catch (e) {}
    }
    if (plan.parts.length || plan.local.length) plan.desc = 'patch';
  }
  // a weak video whose tags miss its own title keyword: rewrite the tags (triple keyword)
  if (weakPerf && (aud.checks || []).some(c => c.id === 'kw_triple' && !c.ok) && (aud.checks || []).some(c => c.id === 'kw_title' && c.ok) && (aud.checks || []).some(c => c.id === 'kw_desc' && c.ok)) plan.tags = true;
  if (it.refix && weakPerf) plan.audit = true; // fixed before and still weak: audit why
  const label = { hook: 'Hook', detail: 'Detail', chapters: 'Timestamps', hashtags: 'Hashtags', disclaimer: 'Disclaimer', related: 'Related videos', links: 'Links' };
  const gaps = [...(plan.title ? ['Title'] : []), ...(plan.desc === 'full' ? ['Description'] : [...plan.parts, ...plan.local].map(x => label[x])), ...(plan.tags ? ['Tags'] : [])];
  return { aud, gaps, plan, needAi: plan.title || plan.tags || plan.desc === 'full' || plan.parts.length > 0 || Boolean(plan.audit) };
}
// Small AI call: only the missing description parts (hook / detail / chapters). Saves tokens.
async function uapPatchParts(chId, it, parts, { diagnose = false } = {}) {
  const ch = uapChannel(chId);
  const kw = typeof seoTargetKeyword === 'function' ? seoTargetKeyword(it.title, it.tags || []) : '';
  const want = {
    hook: `"hook":"2 lines (~150 chars) in simple spoken Hindi with the main search keyword${kw ? ` (${kw.replace(/"/g, '')})` : ''} written in English letters inside the first 200 characters, true to the transcript"`,
    detail: '"detail":"3-5 short Hindi lines: topic, claim, counter-claim or evidence, what the viewer learns; searchable names and keywords in English letters"',
    chapters: '"chapters":"4-8 lines mm:ss Title from real [timestamps] in the transcript; first 00:00, each at least 10 s apart; empty if no timestamps"'
  };
  const fields = parts.filter(x => want[x]).map(x => want[x]);
  if (diagnose) fields.push('"diagnosis":{"why":"Hindi, max 20 words: likely reason it gets few views","creator":[{"area":"hook|length|topic|title|thumbnail|audio|pacing|structure|cta|visuals|other","note":"Hindi, max 14 words"}]}');
  if (!fields.length) return {};
  const res = await runMasterAI({
    taskType: 'seo', json: true, maxTokens: 1600, temperature: 0.5,
    systemPrompt: `You add ONLY the missing parts to the YouTube description of the Hindi channel "${ch?.title || ''}". His current text stays above or below yours: read it first, continue in the same tone, do not repeat or contradict anything it says, no links, no sources of your own. ${SSIRO_DescKeep.HUMAN} ${SSIRO_IDENTITY} Never mention other channels. No < or > characters. Every word true to the transcript. Return STRICT JSON only: {${fields.join(',')}}`,
    userPrompt: `Title: ${it.title}\nCurrent description (keep it, we only add parts):\n${String(it.description || '').slice(0, 1500)}\nLength: ${secToTs(it.durationSec || 0)}\n\nTRANSCRIPT:\n${uapFitTranscript(it.transcript || '', 12000)}`
  });
  if (!aiOk(res)) throw new Error('AI उपलब्ध नहीं — 24/7 Kit में AI key जोड़ें');
  const out = uapParseJson(res.text);
  if (!out || res.cut || uapParseJson.cut) throw Object.assign(new Error('AI का जवाब बीच में कटा — कुछ नहीं लगाया'), { code: 'incomplete' });
  return out;
}
function uapAutoHashtags(it) {
  const have = uapHashLine(it.description);
  if (have.length >= 3) return have;
  const fromTags = (it.tags || []).map(t => `#${String(t).replace(/[^\wऀ-ॿ]/g, '')}`).filter(h => h.length > 3 && h.length <= 30);
  const out = [...new Set([...have, ...fromTags].map(h => h.toLowerCase()))].map(l => [...have, ...fromTags].find(h => h.toLowerCase() === l)).slice(0, 3);
  if (it.kind === 'short' && !out.some(h => /^#shorts$/i.test(h))) out.splice(2, 1, '#Shorts');
  return out;
}
// Did Upload Autopilot / a fix change this video before? Then its live text may hold an old cut-off line,
// so that text is judged like new text (not trusted as his own writing).
function uapTouchedByUs(chId, id) {
  const c = uapCh(chId);
  return Boolean(c.fixedMarks?.[id] || c.recheck?.[id] || state.fixHistory?.[id]?.seoFixed || c.log.some(e => e.kind === 'meta' && e.videoId === id));
}
// Title stays as it is for videos in Impact Fix (14 days after a change) and for videos taken out of it in v217,
// unless the live title itself is cut off.
function uapTitleLocked(chId, v) {
  const c = uapCh(chId), id = v?.id;
  if (!id) return false;
  if ((c.titleLock?.[id] || 0) > Date.now()) return true;
  const rec = state.fixHistory?.[id];
  if (rec && rec.liveVerified && !rec.reset217 && typeof getVideoFixStatus === 'function' && getVideoFixStatus(v, rec).inCooldown) return true;
  return c.log.some(e => e.kind === 'meta' && e.videoId === id && !e.undone && Date.now() - e.at < FIX_COOLDOWN_DAYS * 86400000);
}
// Impact Fix found the last change made things worse: the title from before that change goes back
function uapRestoreTitle(v) {
  const rec = state.fixHistory?.[v?.id];
  if (!rec || !rec.liveVerified || rec.reset217 || rec.archived || typeof getVideoFixLock !== 'function') return '';
  const old = String(rec.videoTitle || '').trim();
  return getVideoFixLock(v).restore && old && old !== String(v.title || '').trim() ? old : '';
}
async function uapFixOne(chId, v, { auto = false } = {}) {
  const c = uapCh(chId);
  const durSec = Number(v.durationSec) || String(v.duration || '').split(':').map(Number).reduce((a, b) => a * 60 + (b || 0), 0);
  const it = c.fixItems[v.id] = {
    id: v.id, isFix: true, addedAt: Date.now(), st: {}, privacy: 'public',
    title: v.title || '', description: v.description || '', tags: v.tags || [], categoryId: v.categoryId || '27',
    kind: v.type === 'Short' ? 'short' : 'long', durationSec: durSec, views: Number(v.views) || 0,
    reasons: (v.health?.reasons || v.issues || []).slice(0, 3).map(x => String(x).slice(0, 120)),
    refix: Boolean(c.fixedMarks[v.id]),
    thumbUrl: v.thumbUrl || `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`, thumbHi: `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`
  };
  it.fixState = 'run';
  c.checked[v.id] = Date.now();
  const PG = window.SSIRO_Progress;
  const job = PG ? PG.begin({ hi: `वीडियो फ़िक्स: ${String(it.title).slice(0, 34)}`, en: `Fixing video: ${String(it.title).slice(0, 34)}` }) : null;
  try {
    // 1. audit first: each part judged alone; a video fine on every angle is left alone
    job?.step({ hi: 'AI जाँच रहा है कि वीडियो में कहाँ कमी है', en: 'AI is checking where the video is weak' }, 0, 20);
    const { aud, gaps, plan, needAi } = uapFixGaps(chId, it, v);
    if (it.kind !== 'short') {
      job?.step({ hi: 'AI थंबनेल देख रहा है', en: 'AI is looking at the thumbnail' }, 20, 35);
      try { it.thumbCheck = await uapCheckThumb(it); it.st.thumb = it.thumbCheck?.designed ? 'set' : (it.thumbCheck && !it.thumbCheck.unchecked ? 'pending' : ''); } catch (e) {}
    } else it.st.thumb = 'na';
    const thumbOk = it.kind === 'short' || !it.thumbCheck || it.thumbCheck.unchecked || it.thumbCheck.verdict === 'good';
    // 2. read the video first (always): no transcript, nothing is written
    job?.step({ hi: 'AI वीडियो की बातें (ट्रांसक्रिप्ट) पढ़ रहा है', en: 'AI is reading the transcript' }, 35, 50);
    let trA = '';
    if (!uapCanSpend(52, auto)) throw Object.assign(new Error('आज का YouTube कोटा कम है — कोटा रीसेट के बाद फिर'), { code: 'quota' }); // the captions check is inside uapTranscript
    try { trA = await uapTranscript(chId, it, { auto }); } catch (e) { if (e.code === 'nologin' || e.code === 'quota') throw e; }
    if (!trA) throw Object.assign(new Error('Transcript needed — no captions found, nothing written'), { code: 'notr' });
    it.trSnippet = String(trA).slice(0, 8000);
    it.transcript = trA;
    if (!c.trRecheck) c.trRecheck = {};
    c.trRecheck[it.id] = Date.now();
    // the description must talk about what the video says
    const trKw = typeof seoTranscriptKeywords === 'function' ? seoTranscriptKeywords(trA, 10) : [];
    const hookLow = String(it.description || '').slice(0, 320).toLowerCase();
    if (plan.desc !== 'full' && trKw.length >= 4 && trKw.filter(k => hookLow.includes(k)).length < 2) { plan.desc = 'full'; if (!gaps.includes('Description')) gaps.push('Description'); }
    // v231: the title must also be about what the video says (no top transcript word in it = off the video)
    const titleLow = String(it.title || '').toLowerCase();
    if (!plan.title && trKw.length >= 4 && !trKw.some(k => titleLow.includes(k))) { plan.title = true; if (!gaps.includes('Title')) gaps.push('Title'); }
    // the full rewrite (6-8k tokens + a review call) runs only when the title, the tags or the whole description need it,
    // or the video was fixed before and is still weak; a few missing description parts go through the small parts-only call
    const restoreDue = Boolean(uapRestoreTitle(v));
    const fullAi = plan.title || plan.tags || plan.desc === 'full' || Boolean(plan.audit) || restoreDue;
    job?.step({ hi: 'AI ट्रांसक्रिप्ट से टाइटल, डिस्क्रिप्शन और टैग जाँच रहा है', en: 'AI is checking title, description and tags against the transcript' }, 50, 85);
    if (fullAi) {
      await uapWriteSeo(chId, it, { fix: true });
      if (it.draft) {
        // title: a new one only if the rules call it weak or the AI judged the current one off the video
        const lockT = uapTitleLocked(chId, v) && seoTitleComplete(it.title, it.kind);
        const oldT = !lockT ? uapRestoreTitle(v) : '';
        if (oldT && seoTitleComplete(oldT, it.kind)) { it.draft.title = seoTrimTitle(oldT); it.draft.keepTitle = false; it.titleRestored = true; if (!gaps.includes('Title')) gaps.push('Title'); }
        else if (lockT || (!plan.title && it.draft.keepTitle && seoTitleComplete(it.title, it.kind))) { it.draft.title = seoTrimTitle(it.title); it.draft.keepTitle = true; it.titleLocked = lockT; }
        else if (String(it.draft.title || '').trim() !== String(it.title || '').trim() && !gaps.includes('Title')) gaps.push('Title');
        // tags: the AI kept the current tags that fit the transcript and replaced the rest; never left empty
        if (!it.draft.tags?.length) it.draft.tags = [...(it.tags || [])];
        else if (it.draft.tags.join(',').toLowerCase() !== (it.tags || []).join(',').toLowerCase() && !gaps.includes('Tags')) gaps.push('Tags');
        if (it.draft.keep && plan.desc !== 'full') SSIRO_DescKeep.apply(it, it.draft.keep.add, { only: plan.parts });
      }
    } else {
      let add = {};
      if (plan.parts.length) add = await uapPatchParts(chId, it, plan.parts, { diagnose: v.health?.code === 'dead' || v.health?.code === 'slowing' });
      if (add.diagnosis && typeof add.diagnosis === 'object') it.diagnosis = { why: String(add.diagnosis.why || '').slice(0, 200), creator: (Array.isArray(add.diagnosis.creator) ? add.diagnosis.creator : []).slice(0, 3).map(x => ({ area: String(x?.area || 'other').toLowerCase().slice(0, 20), note: String(x?.note || '').slice(0, 140) })).filter(x => x.note) };
      it.draft = { title: it.title.slice(0, 100), keepTitle: true, alts: [], tags: [...(it.tags || [])], hashtags: uapAutoHashtags(it), body: '', by: needAi ? 'AI (parts only)' : 'No AI', at: Date.now() };
      SSIRO_DescKeep.apply(it, add, { only: plan.parts });
      it.__noAdd = plan.parts.filter(x => !add[x]).map(x => ({ hook: 'Hook', detail: 'Detail', chapters: 'Timestamps' }[x]));
      it.st.seo = 'done';
    }
    it.transcript = '';
    uapRemember(chId, it);
    if (it.draft) {
      it.draft.weak = gaps.filter(g => !(it.__noAdd || []).includes(g));
      delete it.__noAdd;
      // nothing would really change: don't spend quota on an empty update
      const n = (x) => String(x || '').replace(/\s+/g, ' ').trim();
      let newDesc = '';
      try { newDesc = uapFullDescription(chId, it); } catch (e) {}
      if (n(it.draft.title) === n(it.title) && n((it.draft.tags || []).join(',')) === n((it.tags || []).join(',')) && n(newDesc) === n(it.description)) {
        const liveChk = seoCompleteness({ title: it.title, description: it.description, tags: it.tags || [], kind: it.kind, prev: uapTouchedByUs(chId, it.id) ? '' : it.description });
        if (!liveChk.ok) throw Object.assign(new Error(`अधूरा रह गया: ${liveChk.missing.join(' · ')} — अगली बार फिर`), { code: 'incomplete' });
        it.fixState = 'ok'; it.fixedAt = Date.now();
        if (!c.okMarks) c.okMarks = {};
        c.okMarks[it.id] = Date.now();
        job?.done({ hi: 'कुछ बदलने लायक नहीं मिला', en: 'Nothing worth changing' });
        return 'ok';
      }
    }
    // the finished draft must pass the same completeness rule before it is offered or goes live
    if (it.draft) {
      let full = '';
      try { full = uapFullDescription(chId, it); } catch (e) {}
      const chk = seoCompleteness({ title: it.draft.title, description: full, tags: it.draft.tags || [], kind: it.kind, prev: uapTouchedByUs(chId, it.id) ? '' : it.description });
      it.incomplete = chk.ok ? null : chk.missing;
      if (!chk.ok) throw Object.assign(new Error(`अधूरा बना, नहीं लगाया: ${chk.missing.join(' · ')} — कल फिर`), { code: 'incomplete' });
    }
    it.fixState = 'review';
    if (auto) {
      job?.step({ hi: 'AI YouTube पॉलिसी जाँच रहा है, फिर YouTube पर लगा रहा है', en: 'AI is running the policy check, then updating YouTube' }, 85, 98);
      await uapApplyMeta(chId, it, { auto: true, allowPublic: true });
      job?.done({ hi: 'YouTube पर अपडेट हुआ', en: 'Updated on YouTube' });
      return 'fixed';
    }
    job?.done({ hi: 'तैयार — आपकी हाँ का इंतज़ार', en: 'Ready — waiting for your OK' });
    return 'draft';
  } catch (e) {
    if (e.code !== 'policy') delete c.checked[v.id]; // AI/quota/login trouble: try this video again, not in 90 days
    if (e.code === 'notr' || e.code === 'incomplete') { delete c.checked[v.id]; if (!c.noTrAt) c.noTrAt = {}; c.noTrAt[v.id] = Date.now(); } // look again tomorrow
    job?.fail(String(e.message || e).slice(0, 90)); throw e;
  }
}
// The day's plan: fixes spread over 10 AM–9:30 PM IST in slots 1–3 hours apart, 1–2 videos per slot,
// so the channel never sees a burst of edits.
function uapFixPlan(chId) {
  const c = uapCh(chId), day = uapIstDay(), total = Math.max(0, Math.min(3, Number(c.fixPerDay) || 0));
  if (c.fixPlan && c.fixPlan.day === day && c.fixPlan.total === total) return c.fixPlan;
  const p = uapIstParts(new Date());
  const winStart = uapIstDate(p.y, p.m, p.d, '10:00').getTime(), winEnd = uapIstDate(p.y, p.m, p.d, '21:30').getTime();
  const kept = c.fixPlan?.day === day ? c.fixPlan.slots.filter(x => x.done) : [];
  let left = Math.max(0, total - kept.reduce((a, x) => a + (x.got || 0), 0));
  const rnd = (a, b) => a + Math.random() * (b - a);
  let t = Math.max(Date.now(), winStart) + rnd(8, 40) * 60000;
  const slots = [...kept];
  while (left > 0 && t < winEnd) {
    const n = Math.min(left, left > 5 || Math.random() >= 0.55 ? 2 : 1);
    slots.push({ at: Math.round(t), n, done: false });
    left -= n;
    t += rnd(60, 180) * 60000;
  }
  c.fixPlan = { day, total, slots };
  return c.fixPlan;
}
// v217, once: every video leaves Impact Fix (kept under Archived, nothing deleted) and is checked again by Daily Fix.
// Videos changed in the last 14 days keep their title; description, tags and hashtags are completed.
function uapImpactReset217() {
  if (state.impactReset217 || !state.fixHistory) return 0;
  const now = Date.now(), day = 86400000;
  const recs = Object.values(state.fixHistory).filter(r => r && r.videoId && r.liveVerified === true && !r.reset217);
  recs.forEach(r => { r.archived = true; r.reset217 = now; });
  Object.keys(uapRoot().channels).forEach(chId => {
    const c = uapCh(chId);
    const mine = new Set(uapAllVideos(chId).map(v => v.id));
    const lastMeta = {};
    c.log.forEach(e => { if (e.kind === 'meta' && !e.undone && now - e.at < 45 * day) lastMeta[e.videoId] = Math.max(lastMeta[e.videoId] || 0, e.at); });
    const ids = new Set([...recs.filter(r => mine.has(r.videoId) || r.channelId === chId).map(r => r.videoId), ...Object.keys(c.fixedMarks || {}), ...Object.keys(lastMeta)]);
    ids.forEach(id => {
      const rec = state.fixHistory[id];
      const changedAt = Math.max(lastMeta[id] || 0, rec?.fixedAt ? new Date(rec.fixedAt).getTime() : 0, c.fixedMarks?.[id]?.at || 0);
      c.recheck[id] = { at: now };
      if (changedAt && now - changedAt < FIX_COOLDOWN_DAYS * day) c.titleLock[id] = changedAt + FIX_COOLDOWN_DAYS * day;
      delete c.fixedMarks[id]; delete c.checked[id]; if (c.okMarks) delete c.okMarks[id];
      if (c.fixItems[id] && !['review', 'approved', 'run'].includes(c.fixItems[id].fixState)) delete c.fixItems[id];
    });
    c.fixPerDay = Math.min(3, Number(c.fixPerDay) || 3) || 3;
    c.fixPlan = null;
  });
  state.impactReset217 = now;
  try { saveState(); } catch (e) {}
  addLog('Upload Autopilot', `Impact Fix खाली: ${recs.length} वीडियो दोबारा जाँच में (title 14 दिन वाले नहीं बदलेंगे)`, 'amber');
  return recs.length;
}
setTimeout(() => { try { uapImpactReset217(); } catch (e) {} }, 6000);
async function uapFixStep(chId, { manual = false } = {}) {
  try { uapImpactReset217(); } catch (e) {}
  const c = uapCh(chId);
  if (!c.fixPerDay) return 0;
  const day = uapIstDay();
  if (!c.fixDay || c.fixDay.day !== day) c.fixDay = { day, n: 0 };
  Object.values(c.fixItems).forEach(it => { if (!['review', 'approved'].includes(it.fixState) && Date.now() - (it.fixedAt || it.addedAt || 0) > 3 * 86400000) delete c.fixItems[it.id]; });
  if (c.okMarks) Object.keys(c.okMarks).forEach(k => { if (Date.now() - c.okMarks[k] > 60 * 86400000) delete c.okMarks[k]; });
  Object.keys(c.checked).forEach(k => { if (Date.now() - c.checked[k] > 2 * UAP_RECHECK_DAYS * 86400000) delete c.checked[k]; });
  const auto = c.mode === 'auto' && c.fixAuto === true && !manual;
  if (!manual) c.fixLastRun = Date.now();
  if (!c.fixStats[day]) c.fixStats[day] = { fixed: 0, ok: 0, noTr: 0, err: 0 };
  Object.keys(c.fixStats).sort().slice(0, -14).forEach(k => delete c.fixStats[k]);
  const stat = c.fixStats[day];
  // drafts made before v208 were not checked against the transcript: drop them, they are redone with the transcript
  if (!c.trRule208) {
    c.trRule208 = Date.now();
    Object.values(c.fixItems).forEach(it => { if (it.fixState === 'review' && !it.trSnippet) { delete c.fixItems[it.id]; delete c.checked[it.id]; } });
  }
  const writesLeft = () => c.fixPerDay - (c.fixDay.n || 0);
  let slot = null, budget = 5;
  if (!manual) {
    slot = uapFixPlan(chId).slots.find(x => !x.done && x.at <= Date.now());
    if (!slot) return 0;
    budget = slot.n;
  }
  let done = 0, audited = 0, okN = 0;
  // 1. videos he approved go on YouTube in the slots, not all at once
  if (slot) {
    for (const it of Object.values(c.fixItems).filter(x => x.fixState === 'approved')) {
      if (done >= budget || writesLeft() <= 0) break;
      uapMsg(chId, `लगा रहा है: ${String(it.draft?.title || it.title).slice(0, 40)}…`);
      try { await uapApplyMeta(chId, it); done++; } catch (e) { it.err = e.message; it.fixState = 'review'; if (e.code === 'quota' || e.code === 'nologin') break; }
      saveState();
    }
  }
  // 2. new candidates: audit, skip the ones already fine, fix only real gaps
  // v251: while Channel Worker is still completing this channel's empty descriptions/tags, Daily Fix waits (one line of edits per channel)
  const workerFirst = !manual && Boolean(window.SSIRO_Worker?.holdsFix(chId));
  for (const v of workerFirst ? [] : uapFixCandidates(chId)) {
    if (done >= budget || audited >= 8 || (auto && writesLeft() <= 0)) break;
    audited++;
    uapMsg(chId, `जाँच: ${String(v.title || '').slice(0, 40)}…`);
    try { const r = await uapFixOne(chId, v, { auto }); if (c.recheck) delete c.recheck[v.id]; if (state.seoIncomplete && r !== 'draft') delete state.seoIncomplete[v.id]; if (r === 'ok' || r === 'thumb') { okN++; stat.ok++; continue; } if (r === 'fixed') stat.fixed++; done++; } catch (e) {
      const it = c.fixItems[v.id]; if (it) { it.err = e.message; if (it.fixState === 'run' || e.code === 'incomplete') it.fixState = it.draft && e.code !== 'incomplete' ? 'review' : 'failed'; }
      if (e.code === 'notr') { stat.noTr++; continue; } // no captions yet: try the next video, this one is checked again later
      stat.err++;
      if (e.code === 'quota' || e.code === 'nologin') break;
      done++;
    }
    saveState();
  }
  if (slot) { slot.done = true; slot.doneAt = Date.now(); slot.got = done; slot.ok = okN; }
  saveState();
  const fixedToday = c.log.filter(e => e.fix && !e.undone && new Date(e.at).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) === day).length;
  if (done && auto) showToast(`🛠 आज ${fixedToday} वीडियो फ़िक्स हुए — Upload Autopilot में अपडेट देखें`, 'info');
  return done;
}
async function uapRun(chId, { manual = false } = {}) {
  if (UAP_UI.busy[chId]) return;
  if (!uapHasLogin(chId)) { uapMsg(chId, 'इस चैनल पर लॉगिन नहीं है'); return; }
  UAP_UI.busy[chId] = true; uapMsg(chId, 'वीडियो ढूँढ रहा है…');
  if (!manual) UAP_BG++;
  const c = uapCh(chId);
  try { if (typeof refreshChannelKitLinks === 'function') { const added = refreshChannelKitLinks(chId); if (added.length) showToast(`🆕 चैनल पर नया लिंक मिला, फ़ुटर में जुड़ा: ${added[0].slice(0, 60)}`, 'info'); } } catch (e) {}
  try {
    if (manual || !c.lastScanAt || Date.now() - c.lastScanAt > 15 * 60000) await uapScan(chId);
    uapPlan(chId);
    const todo = Object.values(c.items).filter(it => !it.done && !it.ignored).sort((a, b) => String(a.uploadedAt).localeCompare(String(b.uploadedAt)));
    let n = 0;
    for (const it of todo) {
      if (n >= (manual ? 6 : 3)) break; // spread AI and quota over runs
      const needs = !it.draft || (it.kind !== 'short' && !['ready', 'set'].includes(it.st.thumb)) || (c.mode === 'auto' && !it.st.scheduled);
      if (!needs) continue;
      n++;
      uapMsg(chId, `${n}/${Math.min(todo.length, manual ? 6 : 3)}: ${String(it.draft?.title || it.title).slice(0, 40)}…`);
      try { it.err = ''; UAP_LANE = 'upload'; await uapProcessItem(chId, it, { manual }); } catch (e) {
        it.err = e.message;
        if (it.st.seo === 'run') it.st.seo = '';
        if (e.code === 'quota' || e.code === 'nologin') break;
      } finally { UAP_LANE = ''; }
      uapPlan(chId);
      saveState();
    }
    uapPlan(chId);
    if (!manual || UAP_UI.fixNow) { UAP_UI.fixNow = false; await uapFixStep(chId, { manual }); }
    UAP_UI.msg[chId] = '';
  } catch (e) {
    UAP_UI.msg[chId] = `⚠ ${e.message}`;
  } finally {
    if (!manual) UAP_BG = Math.max(0, UAP_BG - 1);
    UAP_UI.busy[chId] = false;
    saveState();
    uapRerender();
  }
}
async function uapTickInner() {
  for (const ch of (state.savedChannels || [])) {
    const c = uapRoot().channels[ch.id];
    if (c && c.paused) continue;
    if (!uapHasLogin(ch.id)) continue;
    try { await uapRun(ch.id); } catch (e) {}
  }
}
async function uapTick() {
  if (!window.__tabReady || !VAULT_READY || !navigator.onLine) return;
  // Only one open tab/window of the app runs the background pass, so two tabs never edit the same video twice or spend quota twice
  if (navigator.locks?.request) {
    try { await navigator.locks.request('ssiro-upload-autopilot', { ifAvailable: true }, async (lock) => { if (lock) await uapTickInner(); }); } catch (e) {}
    return;
  }
  await uapTickInner();
}
if (!window.__uapTimer) {
  window.__uapTimer = true;
  setTimeout(() => { uapImgLoadAll().then(() => { if (state.activeTab === 'uploads') uapRerender(); }); }, 25000);
  if (window.SSIRO_24x7) {
    // Runs inside the app's 24x7 runner: one window only, paced, resumes after restart, shows next run
    SSIRO_24x7.register('uploads', {
      label: { hi: 'अपलोड ऑटोपायलट (सभी वीडियो: नए + पुराने)', en: 'Upload Autopilot (all videos: new + old)' },
      everyMin: 10, firstDelayMin: 0.5, ai: true,
      when: () => (state.savedChannels || []).some(ch => !(uapRoot().channels[ch.id] || {}).paused && uapHasLogin(ch.id)) || 'कोई चैनल लॉगिन नहीं / सब रुके हैं',
      run: async () => {
        await uapTick();
        const day = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
        let fixed = 0, waiting = 0;
        for (const ch of (state.savedChannels || [])) {
          const c = uapRoot().channels[ch.id]; if (!c) continue;
          fixed += (c.log || []).filter(e => e.fix && !e.undone && new Date(e.at).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) === day).length;
          waiting += Object.values(c.fixItems || {}).filter(it => it && it.fixState === 'review').length;
        }
        const err = Object.values(UAP_UI.msg || {}).find(m => /^⚠/.test(m || ''));
        if (err) return { ok: false, msg: err.replace(/^⚠\s*/, '') };
        return `आज ${fixed} फ़िक्स${waiting ? ` · ${waiting} आपकी हाँ का इंतज़ार` : ''}`;
      }
    });
  } else {
    window.__uapTimer = setInterval(uapTick, 10 * 60000);
    setTimeout(uapTick, 25000);
  }
}

// ---------- 8. view ----------
function uapStepChip(label, s) {
  const map = { done: ['bg-emerald-50 text-emerald-700 border-emerald-200', '✓'], set: ['bg-emerald-50 text-emerald-700 border-emerald-200', '✓'], ready: ['bg-sky-50 text-sky-700 border-sky-200', '●'], run: ['bg-amber-50 text-amber-800 border-amber-200 animate-pulse', '⏳'], wait: ['bg-amber-50 text-amber-800 border-amber-200', '⏳'], pending: ['bg-red-50 text-crimson border-red-200 animate-pulse', '!'], na: ['bg-stone-100 text-muted border-warmborder', '–'] };
  const [cls, ic] = map[s] || ['bg-stone-100 text-muted border-warmborder', '○'];
  return `<span class="px-2 py-0.5 rounded-full border text-[10px] font-bold ${cls}">${ic} ${label}</span>`;
}
function uapItemCard(chId, it) {
  const c = uapCh(chId), d = it.draft;
  const img = UAP_IMG[it.id];
  const tc = it.thumbCheck;
  const thumbLabel = it.ownThumb && tc?.verdict === 'good' ? 'Your thumbnail ✓' : it.ownThumb ? 'Your thumbnail (weak)' : it.st.thumb === 'set' ? 'Thumbnail set' : it.st.thumb === 'ready' ? 'Thumbnail ready' : it.st.thumb === 'pending' ? 'Thumbnail pending' : it.st.thumb === 'na' ? 'Short' : 'Thumbnail';
  const sched = it.publishAt && new Date(it.publishAt).getTime() > Date.now();
  const left = [];
  if (!d) left.push(it.st.transcript === 'need' ? 'Transcript needed — no captions yet, SEO not written (rechecks every 30 min)' : it.st.transcript === 'wait' ? 'Waiting for YouTube captions (rechecks every 30 min)' : 'Title not written yet');
  if (it.kind !== 'short' && !['set'].includes(it.st.thumb)) left.push(it.st.thumb === 'ready' ? 'Thumbnail not on YouTube yet' : 'Thumbnail: make it in Thumbnail Lab');
  if (d && !it.st.applied) left.push('Title/description not on YouTube yet');
  if (!sched) left.push('Not scheduled');
  return `
  <div class="bento-card p-3.5 space-y-2.5" data-uap-item="${escapeHtml(it.id)}">
    <div class="flex gap-3">
      ${img ? `<img src="${img}" class="w-28 h-16 rounded-lg object-cover shrink-0 border border-warmborder" alt="">` : it.thumbUrl ? `<img src="${escapeHtml(it.thumbUrl)}" class="w-28 h-16 rounded-lg object-cover shrink-0 border border-warmborder opacity-80" alt="">` : '<div class="w-28 h-16 rounded-lg bg-stone-100 shrink-0"></div>'}
      <div class="min-w-0 flex-1 space-y-1">
        <div class="text-[12px] font-bold text-ink leading-snug">${escapeHtml(d?.title || it.title || it.id)}</div>
        <div class="flex flex-wrap gap-1">
          <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-ink text-white">${it.privacy === 'unlisted' ? 'Unlisted' : 'Private'}</span>
          <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-stone-100 text-ink">${it.kind === 'short' ? 'Short' : 'Video'} · ${secToTs(it.durationSec || 0)}</span>
          ${d?.kind === 'debate' ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-50 text-crimson">Debate</span>' : ''}
        </div>
      </div>
      <button data-uap-act="ignore" data-id="${escapeHtml(it.id)}" title="Skip this video" class="text-muted hover:text-crimson text-xs self-start">✕</button>
    </div>
    <div class="flex flex-wrap gap-1">
      ${uapStepChip('Transcript', it.st.transcript)}${uapStepChip('Title/Tags', it.st.seo)}${uapStepChip(thumbLabel, it.st.thumb)}${uapStepChip('On YouTube', it.st.applied)}${uapStepChip(sched ? 'Scheduled ' + uapIst(it.publishAt) : 'Schedule', sched ? 'done' : '')}
    </div>
    ${left.length ? `<div class="text-[11px] font-semibold ${left.some(x => x.includes('Thumbnail Lab')) ? 'text-crimson' : 'text-amber-800'}">Pending: ${left.map(escapeHtml).join(' · ')}</div>` : '<div class="text-[11px] font-bold text-emerald-700">✓ All ready</div>'}
    ${it.err ? `<div class="text-[11px] text-crimson">⚠ ${escapeHtml(it.err)}</div>` : ''}
    ${uapThumbNote(it)}
    ${!d && it.st.transcript === 'need' ? `<textarea data-uap-field="transcript" data-id="${escapeHtml(it.id)}" rows="3" placeholder="Paste transcript (no captions found)" class="w-full px-3 py-2 rounded-xl border border-warmborder text-[11px] bg-white"></textarea>` : ''}
    ${d ? `
    <div class="space-y-2">
      <input id="uapT_${escapeHtml(it.id)}" data-uap-field="title" data-id="${escapeHtml(it.id)}" value="${escapeHtml(d.title)}" maxlength="100" class="w-full px-3 py-2 rounded-xl border border-warmborder text-xs font-semibold bg-white" />
      ${uapTitlePicker(it, 'uapT_')}
      ${!(d.variants?.length > 1) && (d.alts || []).length ? `<div class="flex flex-wrap gap-1">${d.alts.map((a, i) => `<button data-uap-act="alt" data-id="${escapeHtml(it.id)}" data-i="${i}" class="px-2 py-1 rounded-lg text-[10px] font-semibold bg-stone-100 text-ink text-left">↺ ${escapeHtml(a)}</button>`).join('')}</div>` : ''}
      ${d.why && !(d.variants?.length > 1) ? `<div class="text-[10px] text-muted">Second AI: ${escapeHtml(d.why)}</div>` : ''}
      ${d.claim ? `<div class="text-[10px] text-muted">Claim: ${escapeHtml(d.claim)}${d.counter ? ` · Answer: ${escapeHtml(d.counter)}` : ''}</div>` : ''}
      <details class="text-[11px]"><summary class="cursor-pointer font-bold text-ink">Description, tags, hashtags</summary>
        <div class="mt-2 space-y-1.5">
          <textarea data-uap-field="body" data-id="${escapeHtml(it.id)}" rows="7" class="w-full px-3 py-2 rounded-xl border border-warmborder text-[11px] bg-white">${escapeHtml(d.body)}</textarea>
          <input data-uap-field="tags" data-id="${escapeHtml(it.id)}" value="${escapeHtml((d.tags || []).join(', '))}" class="w-full px-3 py-2 rounded-xl border border-warmborder text-[11px] bg-white" />
          <input data-uap-field="hashtags" data-id="${escapeHtml(it.id)}" value="${escapeHtml((d.hashtags || []).join(' '))}" class="w-full px-3 py-2 rounded-xl border border-warmborder text-[11px] bg-white" />
          ${typeof channelKitFor === "function" && channelKitFor(chId)?.promoText ? `<label class="flex items-center gap-1.5 text-[10px]"><input type="checkbox" data-uap-field="promo" data-id="${escapeHtml(it.id)}" ${(it.promo ?? channelKitFor(chId).promoOn) ? 'checked' : ''}> Add promotion to this video</label>` : ''}
          <div class="text-[10px] text-muted">Channel links and hashtags are added at the end automatically. ${d.by ? `AI: ${escapeHtml(d.by)}` : ''}</div>
        </div>
      </details>
      ${it.kind !== 'short' && !it.ownThumb ? `
      <div class="p-2.5 rounded-xl bg-[#F7F6F2] border border-warmborder space-y-1.5">
        <div class="text-[11px] font-bold text-ink">🖼 Thumbnail ${d.thumbText ? `· "${escapeHtml(d.thumbText)}"` : ''}</div>
        <div class="flex flex-wrap gap-1.5">
          <button data-uap-act="open-lab" data-id="${escapeHtml(it.id)}" class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-ink text-white">Thumbnail Lab</button>
          ${[0, 1, 2].filter(i => sanitizeImageUrl(state.thumbLab?.slots?.[i])).map(i => `<button data-uap-act="use-slot" data-id="${escapeHtml(it.id)}" data-i="${i}" class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-white border border-warmborder">Use Lab ${'ABC'[i]}</button>`).join('')}
          <label class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-white border border-warmborder cursor-pointer">⬆ My image<input type="file" accept="image/*" data-uap-file="${escapeHtml(it.id)}" class="hidden"></label>
        </div>
        ${it.st.thumb === 'pending' ? `<div class="text-[10px] text-crimson font-semibold">Prompt ready, image pending</div>${helpToggle('uap_img', '<ul class="fa-bullets"><li><b>Open in Thumbnail Lab</b> → हरा ChatGPT बटन (फ़्री)</li><li>बनी इमेज Lab में आएगी → यहाँ <b>Use Lab A/B/C</b></li><li>या <b>Copy prompt</b> → इमेज बनाकर <b>My image</b></li><li>फ़्री API key से इमेज नहीं बनती</li></ul>', 'How to make the image?')}` : ''}
      </div>` : ''}
      <div class="text-[11px] text-ink"><b>Best time:</b> ${it.slot ? escapeHtml(uapIst(it.slot)) : '—'}${it.slotReason ? `<div class="text-[10px] text-muted">${escapeHtml(it.slotReason)}</div>` : ''}</div>
      <div class="flex flex-wrap gap-1.5">
        <button data-uap-act="review" data-id="${escapeHtml(it.id)}" class="px-3 py-1.5 rounded-xl text-[11px] font-bold bg-crimson text-white">Apply to YouTube…</button>
        <input type="datetime-local" data-uap-field="when" data-id="${escapeHtml(it.id)}" value="${it.slot ? uapLocalInput(it.slot) : ''}" class="px-2 py-1 rounded-lg border border-warmborder text-[10px] bg-white" />
        ${sched ? `<button data-uap-act="unschedule" data-id="${escapeHtml(it.id)}" class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-white border border-warmborder">Unschedule</button>` : ''}
        <button data-uap-act="publish" data-id="${escapeHtml(it.id)}" class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-white border border-warmborder">Publish now</button>
        <button data-uap-act="redo" data-id="${escapeHtml(it.id)}" class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-white border border-warmborder">↻ Rewrite title</button>
      </div>
    </div>` : `<button data-uap-act="process" data-id="${escapeHtml(it.id)}" class="px-3 py-1.5 rounded-xl text-[11px] font-bold bg-ink text-white">Read & write title</button>`}
  </div>`;
}
const uapKitOk = (chId) => Boolean(state.channelKits?.[chId]?.confirmed);
function uapThumbNote(it) {
  const tc = it.thumbCheck;
  if (!tc || it.kind === 'short') return '';
  if (tc.unchecked) return `<div class="text-[10px] text-muted">Thumbnail not checked (needs Gemini/OpenRouter key, or video is private) <button data-uap-act="rethumb" data-id="${escapeHtml(it.id)}" class="underline font-bold">Check again</button></div>`;
  if (!tc.designed) return it.isFix ? '<div class="text-[10px] text-crimson font-semibold">Thumbnail is a plain video frame — make a new one (Thumbnail Lab)</div>' : '';
  return `<div class="text-[11px] ${tc.verdict === 'good' ? 'text-emerald-700' : 'text-amber-800'} font-semibold">🖼 ${tc.verdict === 'good' ? `Your thumbnail is good (${tc.score}/100)` : `Your thumbnail ${tc.score}/100 · weak: ${tc.issues.map(escapeHtml).join(' · ') || '—'}`} <button data-uap-act="rethumb" data-id="${escapeHtml(it.id)}" class="underline text-muted font-normal">Check again</button></div>`;
}
// v241: the 3 title variants (Hindi, Hinglish, Hindi+EN) with the AI pick, one tap fills the title box
function uapTitlePicker(it, pre) {
  const d = it.draft || {};
  if (typeof seoTitlePickerHtml !== 'function' || !(d.variants?.length > 1)) return '';
  const sel = `#${typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(pre + it.id) : pre + it.id}`;
  return seoTitlePickerHtml({ variants: d.variants, best: Number.isInteger(d.best) ? d.best : -1, why: d.keepTitle ? 'अभी वाला टाइटल ही सबसे ठीक — बदला नहीं' : (d.why || '') }, d.title, sel);
}
function uapFixCard(chId, it) {
  const d = it.draft || {};
  const changed = d.title && d.title !== it.title && it.fixState === 'review';
  return `<div class="p-3 rounded-xl border border-warmborder bg-white space-y-1.5" data-uap-item="${escapeHtml(it.id)}">
    <div class="flex gap-2.5">
      <img src="${escapeHtml(it.thumbUrl)}" class="w-24 h-14 rounded-lg object-cover shrink-0 border border-warmborder" alt="">
      <div class="min-w-0 flex-1 text-[11px] space-y-0.5">
        ${changed ? `<div class="text-muted line-through truncate">${escapeHtml(it.title)}</div>` : ''}
        <div class="font-bold text-ink leading-snug">${escapeHtml(it.fixState === 'review' ? (d.title || it.title) : it.title)}</div>
        <div class="text-muted">${fmtViewsUap(it.views)} views · ${escapeHtml((it.reasons || [])[0] || '')}</div>
        ${it.diagnosis?.why ? `<div class="text-amber-800">Why weak: ${escapeHtml(it.diagnosis.why)}</div>` : ''}
        ${d.weak ? `<div class="text-muted">Fixing only: ${d.weak.length ? escapeHtml(d.weak.join(', ')) : 'links/hashtags'}${d.keepTitle ? ' · title kept' : ''}${it.refix ? ' · fixed before, re-checked' : ''}</div>` : ''}
      </div>
    </div>
    ${it.err ? `<div class="text-[10px] text-crimson">⚠ ${escapeHtml(it.err)}</div>` : ''}
    ${uapThumbNote(it)}
    ${it.fixState === 'review' && d.title ? `
    <input id="uapFT_${escapeHtml(it.id)}" data-uap-field="title" data-id="${escapeHtml(it.id)}" value="${escapeHtml(d.title)}" maxlength="100" class="w-full px-2.5 py-1.5 rounded-lg border border-warmborder text-[11px] font-semibold bg-white" />
    ${uapTitlePicker(it, 'uapFT_')}
    <details class="text-[11px]"><summary class="cursor-pointer font-bold text-ink">Description, tags, hashtags</summary>
      <textarea data-uap-field="body" data-id="${escapeHtml(it.id)}" rows="6" class="mt-1.5 w-full px-2.5 py-1.5 rounded-lg border border-warmborder text-[11px] bg-white">${escapeHtml(d.body || '')}</textarea>
      <input data-uap-field="tags" data-id="${escapeHtml(it.id)}" value="${escapeHtml((d.tags || []).join(', '))}" class="w-full px-2.5 py-1.5 rounded-lg border border-warmborder text-[11px] bg-white" />
      <input data-uap-field="hashtags" data-id="${escapeHtml(it.id)}" value="${escapeHtml((d.hashtags || []).join(' '))}" class="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-warmborder text-[11px] bg-white" />
    </details>
    <div class="flex gap-1.5">
      <button data-uap-act="fix-apply" data-id="${escapeHtml(it.id)}" class="px-3 py-1 rounded-lg text-[10px] font-bold bg-crimson text-white">Apply to YouTube</button>
      <button data-uap-act="fix-skip" data-id="${escapeHtml(it.id)}" class="px-3 py-1 rounded-lg text-[10px] font-bold bg-white border border-warmborder">Skip</button>
    </div>` : it.fixState === 'done' ? '<div class="text-[10px] font-bold text-emerald-700">✓ Updated on YouTube (Undo in History)</div>'
      : it.fixState === 'approved' ? '<div class="text-[10px] font-bold text-ink">🕒 Queued — goes in the next slot</div>'
      : it.fixState === 'ok' ? '<div class="text-[10px] font-bold text-emerald-700">✓ Already good — no change</div>'
      : it.fixState === 'run' ? '<div class="text-[10px] text-amber-800 animate-pulse">⏳ AI is fixing…</div>' : ''}
    ${it.policy?.length && it.fixState === 'review' ? `<div class="text-[10px] text-crimson">⛔ Policy check: ${it.policy.map(escapeHtml).join(' · ')}</div>` : ''}
    ${it.fixState !== 'run' && typeof metaPartsRowHtml === 'function' ? metaPartsRowHtml(it.id, { ch: chId, help: false }) : ''}
  </div>`;
}
const fmtViewsUap = (n) => { n = Number(n) || 0; return n >= 100000 ? (n / 100000).toFixed(1) + 'L' : n >= 1000 ? (n / 1000).toFixed(1) + 'K' : String(n); };
function uapFixSection(chId) {
  const c = uapCh(chId), day = uapIstDay();
  const isToday = (t) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) === day;
  const fixedToday = c.log.map((e, i) => ({ e, i })).filter(x => x.e.fix && x.e.kind === 'meta' && !x.e.undone && isToday(x.e.at));
  const review = Object.values(c.fixItems).filter(it => it.fixState === 'review');
  const running = Object.values(c.fixItems).filter(it => it.fixState === 'run');
  const approved = Object.values(c.fixItems).filter(it => it.fixState === 'approved');
  const okToday = Object.values(c.fixItems).filter(it => it.fixState === 'ok' && isToday(it.fixedAt || 0));
  const cands = uapFixCandidates(chId).length;
  const plan = c.fixPerDay ? uapFixPlan(chId) : null;
  const hm = (t) => new Date(t).toLocaleTimeString('hi-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' });
  const slotsHtml = plan?.slots?.length ? `<div class="flex flex-wrap gap-1.5">${plan.slots.map(x => `<span class="px-2 py-0.5 rounded-full text-[10px] border ${x.done ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : x.at <= Date.now() ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-white border-warmborder text-muted'}">${hm(x.at)} · ${x.done ? `${x.got || 0} fixed${x.ok ? `, ${x.ok} already good` : ''}` : `${x.n} videos`}</span>`).join('')}</div>` : (c.fixPerDay ? '<div class="text-[10px] text-muted">Slots done for today — next from 10 AM tomorrow</div>' : '');
  return `<div class="bento-card p-4 space-y-2.5">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-sm font-bold text-ink">🛠 Daily Fix (all videos)</h2>
      <button data-uap-act="fix-now" class="px-3 py-1.5 rounded-full text-[11px] font-bold bg-ink text-white ${UAP_UI.busy[chId] ? 'opacity-60 pointer-events-none' : ''}">Check now</button>
    </div>
    <div class="text-xs font-bold ${fixedToday.length ? 'text-emerald-700' : 'text-ink'}">${fixedToday.length ? `✅ ${fixedToday.length} fixed today` : 'No video fixed today'}${review.length ? ` · <span class="text-crimson">${review.length} waiting for you</span>` : ''}${running.length ? ` · ${running.length} running` : ''}</div>
    <div class="text-[10px] text-muted">${c.fixPerDay || 0}/day · ${c.mode === 'auto' && c.fixAuto === true ? 'Auto apply' : 'Asks first'} · ${cands} in queue${Object.keys(c.recheck || {}).length ? ` · ${Object.keys(c.recheck).length} re-check` : ''} · Last run ${c.fixLastRun ? hm(c.fixLastRun) + (isToday(c.fixLastRun) ? '' : ' (' + new Date(c.fixLastRun).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short' }) + ')') : '—'}</div>
    ${!c.fixPerDay ? '<div class="text-[11px] font-bold text-crimson">⚠ Daily Fix is off (0/day)</div>' : ''}
    ${window.SSIRO_Worker?.holdsFix(chId) ? '<div class="text-[11px] font-bold text-amber-800">Waiting: Channel Worker is completing this channel first</div>' : ''}
    ${uapFixLogHtml(c)}
    ${uapWatchStrip(chId)}
    ${helpToggle('uap_fix', '<ul class="fa-bullets"><li>रोज़ 2-3 वीडियो, अच्छी तरह जाँचकर</li><li>Title, description, tags और 3 hashtags पूरे हों तभी YouTube पर लगते हैं, तभी Impact Fix में जाते हैं</li><li>AI का जवाब कटा तो दोबारा लिखवाता है, आधा कभी नहीं लगाता</li><li>Impact Fix वाले (14 दिन) वीडियो का title नहीं बदलता, बाकी सुधरता है</li><li>14 दिन बाद watch time से फ़ैसला: घटा तो पुराना title वापस, बढ़ा तो 90 दिन नहीं छेड़ते</li><li>चैनल के सभी वीडियो पर नज़र, चाहे 1000 हों या 10,000</li><li>सबसे कमज़ोर वीडियो पहले, फिर बाकी सब बारी-बारी</li><li>ट्रांसक्रिप्ट पढ़कर बताता है कि वीडियो क्यों नहीं चल रहा</li><li>पहले पूरा ट्रांसक्रिप्ट, फिर टाइटल, डिस्क्रिप्शन, टैग</li><li>ट्रांसक्रिप्ट नहीं मिला तो कुछ नहीं लिखता, अगले दिन फिर</li><li>थंबनेल नहीं छेड़ता</li><li>Auto apply चालू: रोज़ 3 तक वीडियो सीधे YouTube पर</li><li>पुराने फिक्स (14 दिन वाले भी) एक बार ट्रांसक्रिप्ट से दोबारा जाँचे जाते हैं</li><li>ऐप खुला रहना ज़रूरी, PC पर खुला रखना सबसे अच्छा</li><li>हर डिस्क्रिप्शन में चैनल के 3-5 Related Videos</li><li>सोशल लिंक तभी, जब इस चैनल के लिए सेव हों</li><li>ठीक हुआ वीडियो दोबारा तभी, जब फिर कमज़ोर हो</li><li>Growing और नए वीडियो को छेड़ा नहीं जाता</li><li>हर बदलाव से पहले YouTube पॉलिसी जाँच</li><li>एक वीडियो 45 दिन में एक बार, बदलाव 1-3 घंटे के फ़ासले पर</li></ul>', 'How does it work?')}
    <div class="text-[10px] font-bold text-ink">Today's plan</div>
    ${slotsHtml}
    ${okToday.length ? `<div class="text-[10px] text-emerald-700">✓ ${okToday.length} checked today, already good — not touched</div>` : ''}
    ${approved.length ? `<div class="text-[10px] text-ink">🕒 ${approved.length} approved, in queue</div>` : ''}
    ${review.length > 1 ? `<button data-uap-act="fix-apply-all" class="px-3 py-1.5 rounded-xl text-[11px] font-bold bg-crimson text-white">Apply all ${review.length} to YouTube</button>` : ''}
    <div class="space-y-2">${[...running, ...review, ...approved, ...Object.values(c.fixItems).filter(it => it.fixState === 'done' && isToday(it.fixedAt || 0))].map(it => uapFixCard(chId, it)).join('')}</div>
    <div class="flex flex-wrap items-center gap-x-4 gap-y-1.5">
      <label class="flex items-center gap-1.5 text-[11px]">Videos per day <input type="number" min="0" max="3" data-uap-set="fixPerDay" value="${c.fixPerDay || 0}" class="w-12 px-1.5 py-0.5 rounded-md border border-warmborder bg-white text-[11px]"> <span class="text-muted">(0 = off)</span></label>
      <label class="flex items-center gap-1.5 text-[11px]"><input type="checkbox" data-uap-set="fixAuto" ${c.fixAuto === true ? 'checked' : ''}> Auto apply</label>
    </div>
  </div>`;
}
// last 7 days of the daily fix, one short line per day
function uapFixLogHtml(c) {
  const days = Object.keys(c.fixStats || {}).sort().reverse().slice(0, 7);
  if (!days.length) return '';
  const lbl = (d) => new Date(d + 'T12:00:00+05:30').toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short' });
  const row = (d) => { const x = c.fixStats[d] || {}; const p = [];
    p.push(`<b class="${x.fixed ? 'text-emerald-700' : 'text-ink'}">${x.fixed || 0} fixed</b>`);
    if (x.ok) p.push(`${x.ok} already good`); if (x.noTr) p.push(`${x.noTr} no transcript`); if (x.err) p.push(`<span class="text-crimson">${x.err} error</span>`);
    return `<div class="flex gap-2 text-[10px]"><span class="w-12 shrink-0 text-muted">${lbl(d)}</span><span class="min-w-0">${p.join(' · ')}</span></div>`; };
  return `<details class="fa-box"><summary class="text-[11px] font-bold text-ink cursor-pointer">📒 Daily log</summary><div class="mt-1.5 space-y-0.5">${days.map(row).join('')}</div></details>`;
}
function uapWatchStrip(chId) {
  const w = uapWatchStats(chId);
  if (!w.total) return '';
  const pct = Math.round(w.checked * 100 / Math.max(1, w.total - w.by.growing - w.by.new));
  return `<div class="fa-box space-y-1.5">
    <div class="flex flex-wrap items-center justify-between gap-1 text-[11px]"><span class="font-bold text-ink">👁 Channel Watch · ${w.total} videos</span><span class="text-muted">Checked ${w.checked} · Fixed ${w.fixed} · ${w.left} left</span></div>
    <div class="h-1.5 rounded-full bg-black/10 overflow-hidden"><div class="h-full bg-emerald-500" style="width:${Math.min(100, pct)}%"></div></div>
    <div class="flex flex-wrap gap-1 text-[10px]">
      <span class="fa-tag">Growing ${w.by.growing}</span><span class="fa-tag">Stable ${w.by.stable}</span><span class="fa-tag">Slowing ${w.by.slowing}</span><span class="fa-tag">Dead ${w.by.dead}</span><span class="fa-tag">New ${w.by.new}</span>
    </div>
  </div>`;
}
function uapMemorySection(chId) {
  const list = uapCreatorWeakList(chId, 6), m = uapCh(chId).memory;
  const max = Math.max(1, ...list.map(x => x.n));
  return `<div class="bento-card p-4 space-y-2.5">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-sm font-bold text-ink">🧠 Creator Memory</h2>
      <span class="text-[10px] text-muted">${m.analyzed || 0} videos analysed${m.updatedAt ? ` · ${new Date(m.updatedAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short' })}` : ''}</span>
    </div>
    ${list.length ? `<div class="space-y-2">${list.map(x => `<details class="uap-mem">
      <summary class="cursor-pointer text-[11px]"><div class="flex items-center justify-between gap-2"><span class="font-bold text-ink">${escapeHtml(x.label)}</span><span class="text-muted">${x.n} videos</span></div>
        <div class="mt-1 h-1.5 rounded-full bg-black/10 overflow-hidden"><div class="h-full bg-amber-500" style="width:${Math.round(x.n * 100 / max)}%"></div></div></summary>
      <ul class="fa-bullets mt-1.5">${x.notes.map(n => `<li>${escapeHtml(n.t)}${n.title ? ` <span class="text-muted">(${escapeHtml(n.title)})</span>` : ''}</li>`).join('')}</ul>
    </details>`).join('')}</div>` : '<div class="text-[11px] text-muted">अभी कुछ नहीं। Daily Fix वीडियो जाँचेगा तो आपकी बार-बार होने वाली कमियाँ यहाँ जुड़ेंगी।</div>'}
    ${helpToggle('uap_mem', '<ul class="fa-bullets"><li>हर कमज़ोर वीडियो की जाँच में मिली कमी यहाँ जमा होती है</li><li>जो कमी सबसे ज़्यादा वीडियो में, वो सबसे ऊपर</li><li>Channel Full Audit का Growth Plan भी इसे पढ़ता है</li></ul>', 'What is this?')}
  </div>`;
}
// Videos on any connected channel whose title/description looks broken: AI instruction text, a placeholder,
// or another channel's links. Shown for his review; nothing is changed on YouTube from here by itself.
function uapSuspectVideos() {
  const out = [];
  (state.savedChannels || []).forEach(ch => {
    const list = ch.id === state.selectedChannel && state.videos?.length ? state.videos : (ch.videos || []);
    const c = uapRoot().channels[ch.id];
    const oc = typeof otherChannelLinkKeys === 'function' ? otherChannelLinkKeys(ch.id) : { has: () => false };
    list.forEach(v => {
      if (!v || !v.id || /^(vid_|studio_|custom)/.test(String(v.id))) return;
      const issues = typeof metaEchoIssues === 'function' ? metaEchoIssues(v.title, v.description) : [];
      const bad = (String(v.description || '').match(/https?:\/\/[^\s)>\]]+/gi) || []).filter(u => oc.has(u));
      if (bad.length) issues.push(`दूसरे चैनल के ${bad.length} लिंक`);
      if (!issues.length) return;
      const logI = c ? c.log.map((e, i) => ({ e, i })).filter(x => x.e.kind === 'meta' && x.e.videoId === v.id && !x.e.undone && x.e.before).pop() : null;
      out.push({ ch, v, issues, byApp: Boolean(logI || state.fixHistory?.[v.id]), logI: logI ? logI.i : -1 });
    });
  });
  return out.sort((a, b) => (b.byApp - a.byApp));
}
function uapReviewSection() {
  const list = uapSuspectVideos();
  if (!list.length) return '';
  return `<div class="bento-card p-4 space-y-2.5 border-2 border-red-200">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-sm font-bold text-crimson">⚠ Needs Review · ${list.length}</h2>
      <span class="text-[10px] text-muted">Both channels</span>
    </div>
    ${helpToggle('uap_review', '<ul class="fa-bullets"><li>इन वीडियो के टाइटल या डिस्क्रिप्शन में गड़बड़ दिखी</li><li>AI का निर्देश, खाली टाइटल, या दूसरे चैनल के लिंक</li><li>अब ऐसा कुछ YouTube पर नहीं जाएगा, ऐप पहले ही रोक देगा</li><li>Undo से ऐप का बदलाव वापस होता है, या Studio में खुद ठीक करें</li></ul>', 'What is this?')}
    <div class="space-y-2">${list.slice(0, 30).map(x => `<div class="p-3 rounded-xl border border-warmborder bg-white space-y-1 text-[11px]">
      <div class="flex flex-wrap items-center gap-1.5"><span class="fa-tag">${escapeHtml(x.ch.title)}</span>${x.byApp ? '<span class="fa-tag" style="border-color:rgba(220,38,38,.35)">Changed by app</span>' : ''}</div>
      <div class="font-bold text-ink break-words">${escapeHtml(x.v.title || '(no title)')}</div>
      <div class="text-crimson">${x.issues.map(escapeHtml).join(' · ')}</div>
      <div class="flex flex-wrap gap-1.5 pt-0.5">
        <a href="https://studio.youtube.com/video/${encodeURIComponent(x.v.id)}/edit" target="_blank" rel="noopener" class="px-3 py-1 rounded-lg text-[10px] font-bold bg-ink text-white">Open in Studio</a>
        ${x.logI >= 0 ? `<button data-uap-act="undo-ch" data-ch="${escapeHtml(x.ch.id)}" data-i="${x.logI}" class="px-3 py-1 rounded-lg text-[10px] font-bold bg-white border border-warmborder">↶ Undo app change</button>` : ''}
      </div>
    </div>`).join('')}</div>
  </div>`;
}
function uapLocalInput(iso) { const p = uapIstParts(new Date(iso)); return `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}T${String(p.h).padStart(2, '0')}:${String(p.min).padStart(2, '0')}`; }
function uapFromLocalInput(v) { const m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/); return m ? uapIstDate(+m[1], +m[2], +m[3], `${m[4]}:${m[5]}`).toISOString() : ''; }

function renderUploadAutopilotView() {
  const chans = state.savedChannels || [];
  if (!chans.length) return `${moduleHeader('uploads')}<div class="bento-card p-5 text-center text-xs text-muted space-y-2"><div>Connect a YouTube channel first.</div><button data-uap-act="connect" class="px-4 py-2 rounded-full text-xs font-bold bg-crimson text-white">Connect YouTube</button></div>`;
  if (!UAP_UI.ch || !chans.some(x => x.id === UAP_UI.ch)) UAP_UI.ch = state.selectedChannel && chans.some(x => x.id === state.selectedChannel) ? state.selectedChannel : chans[0].id;
  const chId = UAP_UI.ch, ch = uapChannel(chId), c = uapCh(chId);
  const plan = uapPlan(chId);
  const items = Object.values(c.items).filter(it => !it.done && !it.ignored).sort((a, b) => String(a.slot || a.uploadedAt).localeCompare(String(b.slot || b.uploadedAt)));
  const q = uapQuota();
  const login = uapHasLogin(chId);
  const ready = items.filter(it => it.draft && (it.kind === 'short' || it.st.thumb === 'set' || it.st.thumb === 'ready')).length;
  const thumbLeft = items.filter(it => it.draft && it.kind !== 'short' && !['set', 'ready'].includes(it.st.thumb)).length;
  const waiting = items.filter(it => !it.draft).length;
  const sched = items.filter(it => it.publishAt && new Date(it.publishAt).getTime() > Date.now()).length;
  const wdName = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const titleOf = (id) => { const it = c.items[id]; return it ? (it.draft?.title || it.title) : ''; };
  return `<div id="uapRoot" class="space-y-3">
    ${moduleHeader('uploads')}
    ${uapReviewSection()}
    <div class="flex flex-wrap gap-1.5">${chans.map(x => `<button data-uap-act="ch" data-ch="${escapeHtml(x.id)}" class="px-3 py-1.5 rounded-xl text-[11px] font-bold ${x.id === chId ? 'bg-ink text-white' : 'bg-white border border-warmborder text-ink'}">${escapeHtml(x.title)}${Object.values(uapCh(x.id).items).filter(it => !it.done && !it.ignored).length ? ` · ${Object.values(uapCh(x.id).items).filter(it => !it.done && !it.ignored).length}` : ''}</button>`).join('')}
      ${state.oauth.clientId && chans.length < MAX_CONNECTED_CHANNELS ? '<button data-uap-act="add-ch" class="px-3 py-1.5 rounded-xl text-[11px] font-bold bg-white border border-dashed border-ink text-ink">＋ Add channel</button>' : ''}
    </div>

    <div class="bento-card p-4 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="min-w-0">
          <div class="text-sm font-bold text-ink truncate">${escapeHtml(ch?.title || '')}</div>
          <div class="text-[11px] ${login ? 'text-emerald-700' : 'text-crimson'} font-semibold">${login ? '● Signed in' : '● Not signed in — tap "Add channel" and pick this channel'}${c.lastScanAt ? ` · Last check ${new Date(c.lastScanAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}` : ''}</div>
        </div>
        <button data-uap-act="run" class="px-4 py-2 rounded-full text-xs font-bold bg-crimson text-white ${UAP_UI.busy[chId] ? 'opacity-60 pointer-events-none' : ''}">${UAP_UI.busy[chId] ? '⏳ Running' : '↻ Check now'}</button>
      </div>
      ${UAP_UI.msg[chId] ? `<div class="text-[11px] font-semibold ${UAP_UI.msg[chId].startsWith('⚠') ? 'text-crimson' : 'text-amber-800 animate-pulse'}">${escapeHtml(UAP_UI.msg[chId])}</div>` : ''}
      <div class="grid grid-cols-2 gap-1.5">
        <button data-uap-act="mode" data-mode="ask" class="py-2 rounded-xl text-[11px] font-bold ${c.mode !== 'auto' ? 'bg-ink text-white' : 'bg-white border border-warmborder text-ink'}">✋ Ask me first</button>
        <button data-uap-act="mode" data-mode="auto" class="py-2 rounded-xl text-[11px] font-bold ${c.mode === 'auto' ? 'bg-emerald-600 text-white' : 'bg-white border border-warmborder text-ink'}">⚡ Fully automatic</button>
      </div>
      <div class="text-[10px] text-muted">${c.mode === 'auto' ? 'New uploads: applied and scheduled by itself · public videos only with Daily Fix Auto apply' : 'You see every change first'}</div>
      ${helpToggle('uap_mode', c.mode === 'auto' ? '<ul class="fa-bullets"><li>टाइटल तभी बदलता है जब वह तारीख़/फ़ाइल-नाम जैसा हो</li><li>या डिस्क्रिप्शन खाली हो</li><li>थंबनेल लगेगा और सही समय पर शेड्यूल होगा</li></ul>' : '<ul class="fa-bullets"><li>AI वीडियो पढ़कर टाइटल और थंबनेल अपने-आप बनाता है</li><li>YouTube पर लगाने से पहले आपसे पूछेगा</li></ul>', 'What does this mode do?')}
      ${c.verified === false ? '<div class="text-[11px] font-semibold text-crimson">⚠ Channel not phone-verified — custom thumbnails blocked. Verify once at youtube.com/verify</div>' : ''}
      ${window.SSIRO_Quota ? `${SSIRO_Quota.meterHtml()}${helpToggle('uap_quota', '<ul class="fa-bullets"><li>YouTube रोज़ सीमित यूनिट देता है</li><li>टाइटल/शेड्यूल/थंबनेल ≈ 50 यूनिट, कैप्शन पढ़ना ≈ 250</li><li>Daily Fix काली लकीर पर रुक जाता है, ताकि लाइव के लिए कोटा बचे</li></ul>', 'What is quota?')}` : `<div>
        <div class="flex justify-between text-[10px] text-muted"><span>Today's YouTube API quota (this tab)</span><span>${q.used.toLocaleString()} / ${UAP_QUOTA_DAY.toLocaleString()}</span></div>
        <div class="h-1.5 rounded-full bg-stone-100 overflow-hidden"><div class="h-full ${q.used > 7000 ? 'bg-crimson' : 'bg-emerald-600'}" style="width:${Math.min(100, q.used / UAP_QUOTA_DAY * 100)}%"></div></div>
        <div class="text-[10px] text-muted mt-0.5">Resets daily at 1:30 PM IST · auto mode stops at 7,000</div>
      </div>`}
    </div>

    <div class="bento-card p-3.5 ${items.length ? '' : 'text-center'}">
      ${items.length ? `<div class="text-xs font-bold text-ink">${items.length} in progress: ${ready} ready · ${sched} scheduled${thumbLeft ? ` · <span class="text-crimson animate-pulse">${thumbLeft} thumbnails pending</span>` : ''}${waiting ? ` · ${waiting} to read` : ''}</div>` : `<div class="text-xs font-semibold text-muted">No video in progress. Upload as Unlisted or Private — it picks it up by itself.</div>`}
      <div class="text-[10px] text-muted">${c.lastScanAt ? `Last check ${Math.max(0, Math.round((Date.now() - c.lastScanAt) / 60000))} min ago` : 'Not checked yet'} · checks every 10 min while the app is open</div>
    </div>

    <div class="space-y-2.5">${items.map(it => uapItemCard(chId, it)).join('')}</div>

    ${uapWeekPlanHtml(chId, c, plan, titleOf)}

    ${uapFixSection(chId)}
    ${uapMemorySection(chId)}

    <details class="bento-card p-4 text-[11px]" ${UAP_UI.openSettings || !uapKitOk(chId) ? 'open' : ''}>
      <summary class="cursor-pointer text-sm font-bold text-ink" data-uap-act="tog-settings">⚙ Description Links (this channel)${uapKitOk(chId) ? '' : ' <span class="text-crimson animate-pulse">· check needed</span>'}</summary>
      <div class="mt-2">${typeof channelKitEditorHtml === 'function' ? channelKitEditorHtml(chId) : ''}</div>
      <label class="flex items-center gap-2 mt-2"><input type="checkbox" data-uap-set="paused" ${c.paused ? 'checked' : ''}> Pause auto-check on this channel</label>
    </details>

    <details class="bento-card p-4" ${UAP_UI.openLog ? 'open' : ''}>
      <summary class="cursor-pointer text-sm font-bold text-ink" data-uap-act="tog-log">📜 Change History (${c.log.length})</summary>
      <div class="mt-2 space-y-1">${c.log.length ? c.log.slice(0, 40).map((e, i) => `
        <div class="flex items-center gap-2 text-[11px] p-1.5 rounded-lg ${e.undone ? 'opacity-50' : ''}">
          <span class="shrink-0 text-muted">${new Date(e.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</span>
          <span class="shrink-0 font-bold ${e.auto ? 'text-emerald-700' : 'text-ink'}">${({ meta: e.fix ? 'Fix' : 'Title/Tags', part: e.part === 'tags' ? 'Tags only' : 'Related only', thumb: 'Thumbnail', schedule: 'Schedule', publish: 'Public', undo: 'Undo' })[e.kind] || e.kind}${e.auto ? ' (auto)' : ''}</span>
          <span class="flex-1 min-w-0 truncate">${escapeHtml(e.title || e.videoId)}${e.at && e.kind === 'schedule' && e.at ? '' : ''}</span>
          ${!e.undone && (((e.kind === 'meta' || e.kind === 'part') && e.before) || e.kind === 'schedule') ? `<button data-uap-act="undo" data-i="${i}" class="shrink-0 px-2 py-0.5 rounded-md bg-white border border-warmborder font-bold">↶ Undo</button>` : ''}
        </div>`).join('') : '<div class="text-[11px] text-muted">No changes yet</div>'}</div>
    </details>
  </div>`;
}

function uapReviewModal(chId, it) {
  const c = uapCh(chId), d = it.draft;
  const img = UAP_IMG[it.id];
  const sched = it.publishAt && new Date(it.publishAt).getTime() > Date.now();
  const when = it._when || it.slot || '';
  openModal('Apply to YouTube', `
    <div class="space-y-2.5 text-[11px] text-ink">
      <div class="p-2.5 rounded-xl bg-[#F7F6F2] border border-warmborder space-y-1">
        <div class="text-muted line-through">${escapeHtml(it.title)}</div>
        <div class="font-bold">→ ${escapeHtml(d.title)}</div>
      </div>
      <div class="p-2.5 rounded-xl bg-[#F7F6F2] border border-warmborder whitespace-pre-wrap max-h-40 overflow-y-auto">${escapeHtml(uapFullDescription(chId, it).slice(0, 1200))}</div>
      <div>${(d.tags || []).length} tags · ${escapeHtml((d.hashtags || []).join(' '))}</div>
      <label class="flex items-center gap-2"><input type="checkbox" id="uapRvMeta" ${it.st.applied ? '' : 'checked'}> Title, description, tags</label>
      ${it.kind !== 'short' ? `<label class="flex items-center gap-2 ${img ? '' : 'opacity-50'}"><input type="checkbox" id="uapRvThumb" ${img && it.st.thumb !== 'set' ? 'checked' : ''} ${img ? '' : 'disabled'}> Thumbnail ${img ? `<img src="${img}" class="w-16 h-9 rounded object-cover">` : '(no image yet)'}</label>` : ''}
      <label class="flex items-center gap-2"><input type="checkbox" id="uapRvSched" ${sched ? '' : 'checked'}> ${when ? `Schedule for ${escapeHtml(uapIst(when))} (goes public by itself then)` : 'Schedule (pick a time)'}</label>
      ${it.privacy === 'public' ? '<div class="text-crimson font-bold">This video is public.</div>' : ''}
      <div class="flex gap-2 pt-1">
        <button id="uapRvGo" class="flex-1 py-2 rounded-xl text-xs font-bold bg-crimson text-white">✓ Apply</button>
        <button onclick="closeModal()" class="px-4 py-2 rounded-xl text-xs font-bold bg-white border border-warmborder">Cancel</button>
      </div>
      <div class="text-[10px] text-muted">Title/description and schedule can be undone later in Change History.</div>
    </div>`);
  const go = document.getElementById('uapRvGo');
  go?.addEventListener('click', () => withButtonLoading(go, 'Applying…', async () => {
    const doMeta = document.getElementById('uapRvMeta')?.checked, doThumb = document.getElementById('uapRvThumb')?.checked, doSched = document.getElementById('uapRvSched')?.checked;
    const done = [];
    try {
      if (doMeta) { await uapApplyMeta(chId, it); done.push('टाइटल/टैग'); }
      if (doThumb) { try { await uapSetThumb(chId, it); done.push('थंबनेल'); } catch (e) { showToast(e.message, 'error'); } }
      if (doSched && when) { await uapSchedule(chId, it, when); done.push('शेड्यूल'); }
      it.err = '';
    } catch (e) { it.err = e.message; showToast(e.message, 'error'); }
    saveState(); closeModal(); renderAll();
    if (done.length) showToast(`✅ ${done.join(', ')} लग गया`);
  }));
}

if (!window.__uapBound) {
  window.__uapBound = true;
  const itemOf = (id) => uapCh(UAP_UI.ch).items[id] || uapCh(UAP_UI.ch).fixItems[id];
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-uap-act]'); if (!b || !document.getElementById('uapRoot') && !['connect'].includes(b.getAttribute('data-uap-act'))) return;
    const act = b.getAttribute('data-uap-act'), id = b.getAttribute('data-id'), chId = UAP_UI.ch;
    const it = id ? itemOf(id) : null;
    const busy = async (label, fn) => {
      if (b.disabled) return; b.disabled = true; const old = b.textContent; b.textContent = label;
      try { await fn(); } catch (err) { if (it) it.err = err.message; showToast(err.message, 'error'); }
      finally { b.disabled = false; b.textContent = old; saveState(); renderAll(); }
    };
    if (act === 'connect') openChannelConnectModal();
    else if (act === 'add-ch') triggerGoogleOAuthConnect({ addChannel: true, keepCurrentTab: true });
    else if (act === 'ch') { UAP_UI.ch = b.getAttribute('data-ch'); renderAll(); }
    else if (act === 'run') uapRun(chId, { manual: true });
    else if (act === 'fix-now') { UAP_UI.fixNow = true; uapRun(chId, { manual: true }); } // drafts only; writes still go in the day's slots
    else if (act === 'fix-apply-all') {
      const rv = Object.values(uapCh(chId).fixItems).filter(x => x.fixState === 'review' && x.draft?.title);
      if (!rv.length || !confirm(`${rv.length} पब्लिक वीडियो का टाइटल, डिस्क्रिप्शन और टैग YouTube पर बदलें?\n\nये एक साथ नहीं, दिन भर के स्लॉट में 1-2 करके लगेंगे (रोज़ की सीमा तक)। हर एक रिकॉर्ड से Undo हो सकता है।`)) return;
      rv.forEach(x => { x.fixState = 'approved'; x.err = ''; }); saveState(); renderAll();
      showToast(`✅ ${rv.length} वीडियो कतार में — दिन भर के स्लॉट में लगेंगे`, 'info');
    }
    else if (act === 'tog-log') { UAP_UI.openLog = !UAP_UI.openLog; }
    else if (act === 'tog-settings') { UAP_UI.openSettings = !UAP_UI.openSettings; }
    else if (act === 'mode') {
      const m = b.getAttribute('data-mode'), c = uapCh(chId);
      if (m === 'auto' && c.mode !== 'auto' && !confirm('पूरी तरह ऑटोमैटिक चालू करें?\n\nनए Unlisted/Private वीडियो पर टाइटल/डिस्क्रिप्शन/टैग अपने-आप लगेंगे और सुझाए समय पर शेड्यूल होंगे। थंबनेल Thumbnail Lab से लगेगा; पब्लिश से 3 घंटे पहले तक थंबनेल न हो तो समय 1 दिन आगे होगा।\nपुराने पब्लिक वीडियो सिर्फ़ तब बदलेंगे जब Daily Fix में Auto apply चालू हो। हर बदलाव रिकॉर्ड में दिखेगा और Undo हो सकता है।')) return;
      c.mode = m; saveState(); renderAll(); showToast(m === 'auto' ? '⚡ ऑटोमैटिक चालू' : '✋ अब हर बदलाव से पहले पूछेगा', 'info');
      if (m === 'auto') uapRun(chId);
    }
    else if (!it) return;
    else if (act === 'fix-apply') { if (confirm(`"${(it.draft?.title || it.title).slice(0, 80)}"\n\nयह पब्लिक वीडियो है। नया टाइटल, डिस्क्रिप्शन और टैग YouTube पर लगाएँ? (रिकॉर्ड से Undo हो सकता है)`)) busy('लगा रहा है…', async () => { await uapApplyMeta(chId, it); showToast('✅ फ़िक्स लग गया'); }); }
    else if (act === 'fix-skip') { it.fixState = 'skipped'; it.fixedAt = Date.now(); saveState(); renderAll(); }
    else if (act === 'rethumb') busy('जाँच रहा है…', async () => { it.thumbCheck = (await uapCheckThumb(it)) || { unchecked: true, at: Date.now() }; if (it.thumbCheck.designed) { it.ownThumb = true; it.st.thumb = 'set'; } else if (!it.isFix && it.ownThumb) { it.ownThumb = false; it.st.thumb = ''; } });
    else if (act === 'ignore') { if (confirm('यह वीडियो ऑटो-पायलट से हटाएँ? (YouTube पर कुछ नहीं बदलेगा)')) { it.ignored = true; saveState(); renderAll(); } }
    else if (act === 'alt') { const i = +b.getAttribute('data-i'); const a = it.draft.alts[i]; it.draft.alts[i] = it.draft.title; it.draft.title = a; it.st.applied = ''; saveState(); renderAll(); }
    else if (act === 'process') busy('पढ़ रहा है…', () => uapProcessItem(chId, it, { manual: true }));
    else if (act === 'redo') busy('लिख रहा है…', async () => { const tr = it.transcript; it.draft = null; it.st.seo = ''; it.st.applied = ''; it.transcript = tr; await uapProcessItem(chId, it, { manual: true }); });
    else if (act === 'use-slot') { const src = sanitizeImageUrl(state.thumbLab?.slots?.[+b.getAttribute('data-i')]); if (src) uapThumbAttached(chId, it, src).then(ch => { if (ch) showToast('टाइटल थंबनेल के हिसाब से बना — पुराना नीचे रखा है', 'info'); }); }
    else if (act === 'open-lab') {
      if (chId !== state.selectedChannel) switchToSavedChannel(chId);
      const tl = state.thumbLab;
      if (state.videos.some(v => v.id === it.id)) { tl.inputMode = 'video'; state.selectedVideoId = it.id; }
      else { tl.inputMode = 'title'; }
      tl.manualTitle = it.draft?.title || it.title;
      state.activeTab = 'thumbnail'; saveState(); renderAll();
      showToast('Thumbnail Lab में बनाकर वापस आएँ — "Lab A/B/C लो" बटन दिखेगा', 'info');
    }
    else if (act === 'review') { if (!it.draft) return; const w = document.querySelector(`[data-uap-field="when"][data-id="${CSS.escape(it.id)}"]`)?.value; it._when = w ? uapFromLocalInput(w) : it.slot; uapReviewModal(chId, it); }
    else if (act === 'unschedule') { const i = uapCh(chId).log.findIndex(x => x.kind === 'schedule' && x.videoId === it.id && !x.undone); busy('हटा रहा है…', async () => { if (i >= 0) await uapUndo(chId, i); else throw new Error('यह शेड्यूल YouTube Studio से हटाएँ'); }); }
    else if (act === 'publish') { if (confirm(`"${(it.draft?.title || it.title).slice(0, 80)}" अभी सबके लिए पब्लिक करें?`)) busy('पब्लिक कर रहा है…', () => uapPublishNow(chId, it)); }
  });
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-uap-act="undo"],[data-uap-act="undo-ch"]'); if (!b) return;
    if (!confirm('यह बदलाव वापस करें? (YouTube पर पुराना लौटेगा)')) return;
    const chId = b.getAttribute('data-ch') || UAP_UI.ch;
    uapUndo(chId, +b.getAttribute('data-i')).then(() => { saveState(); renderAll(); showToast('↶ वापस कर दिया'); }).catch(err => showToast(err.message, 'error'));
  });
  document.addEventListener('change', (e) => {
    const f = e.target.closest?.('[data-uap-field]');
    if (f) {
      const it0 = itemOf(f.getAttribute('data-id'));
      if (it0 && f.getAttribute('data-uap-field') === 'transcript') { // pasted transcript (video with no captions): SEO is written from it next
        const t = String(f.value || '').trim();
        if (t.length >= 150) { it0.transcript = t.slice(0, 40000); it0.st.transcript = 'done'; it0.err = ''; saveState(); showToast('ट्रांसक्रिप्ट मिल गई — अब टाइटल/डिस्क्रिप्शन बनेंगे', 'info'); uapRun(UAP_UI.ch, { manual: true }); }
        else showToast('ट्रांसक्रिप्ट कम से कम 150 अक्षर की हो', 'error');
        return;
      }
      const it = it0; if (!it?.draft) return;
      const k = f.getAttribute('data-uap-field'), v = f.value;
      if (k === 'promo') { it.promo = Boolean(f.checked); it.st.applied = ''; saveState(); return; }
      if (k === 'title') it.draft.title = uapNoAngle(v).trim().slice(0, 100);
      else if (k === 'body') { it.draft.body = uapNoAngle(v).slice(0, 4900); it.draft.edited = true; }
      else if (k === 'tags') it.draft.tagsEdited = true, it.draft.tags = v.split(',').map(x => uapNoAngle(x).trim()).filter(Boolean).slice(0, 30);
      else if (k === 'hashtags') it.draft.hashtags = v.split(/\s+/).map(x => x.trim()).filter(x => x.length > 1).map(x => '#' + x.replace(/^#+/, '')).slice(0, 5);
      else if (k === 'when') { it._when = uapFromLocalInput(v); return; }
      if (k !== 'when') it.st.applied = '';
      saveState(); return;
    }
    const s = e.target.closest?.('[data-uap-set]');
    if (s) {
      const c = uapCh(UAP_UI.ch), k = s.getAttribute('data-uap-set');
      if (k === 'liveTime' && /^\d{2}:\d{2}$/.test(s.value)) c.liveTime = s.value;
      else if (k === 'longPerWeek') c.longPerWeek = Math.max(1, Math.min(7, parseInt(s.value) || 3));
      else if (k === 'shortsPerDay') c.shortsPerDay = Math.max(0, Math.min(3, parseInt(s.value) || 0));
      else if (k === 'fixPerDay') c.fixPerDay = Math.max(0, Math.min(3, parseInt(s.value) || 0));
      else if (k === 'fixAuto') c.fixAuto = s.checked;
      else if (k === 'paused') c.paused = s.checked;
      saveState(); renderAll(); return;
    }
    const fi = e.target.closest?.('[data-uap-file]');
    if (fi && fi.files?.[0]) {
      const it = itemOf(fi.getAttribute('data-uap-file')); if (!it) return;
      const rd = new FileReader();
      const chAt = UAP_UI.ch;
      rd.onload = async () => { const ch = await uapThumbAttached(chAt, it, String(rd.result)); showToast(ch ? 'थंबनेल फ़ाइनल — टाइटल उसके हिसाब से बना, पुराना नीचे रखा है' : 'थंबनेल फ़ाइनल — "Apply to YouTube" दबाएँ'); };
      rd.readAsDataURL(fi.files[0]);
    }
  });
}
