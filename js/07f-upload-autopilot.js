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
  if (!c.shortsPerDay) c.shortsPerDay = 1;
  return c;
}
const uapChannel = (chId) => (state.savedChannels || []).find(x => x.id === chId) || null;
const uapPtDay = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' }); // YouTube quota day
function uapQuota() {
  const r = uapRoot(), day = uapPtDay();
  if (!r.quota || r.quota.day !== day) r.quota = { day, used: 0 };
  return r.quota;
}
function uapSpend(n) { uapQuota().used += n; }
const uapCanSpend = (n, auto) => uapQuota().used + n <= (auto ? 7000 : 9600); // auto leaves room for the rest of the app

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

async function uapApi(chId, method, path, { params = null, body = null, raw = null, contentType = '', cost = 1, upload = false, auto = false, text = false } = {}) {
  const tok = await uapToken(chId);
  if (!tok) throw Object.assign(new Error('इस चैनल पर लॉगिन नहीं है — Connect → Add another channel'), { code: 'nologin' });
  if (!uapCanSpend(cost, auto)) throw Object.assign(new Error('आज का YouTube API कोटा लगभग खत्म — दोपहर 1:30 IST के बाद'), { code: 'quota' });
  const url = `https://www.googleapis.com/${upload ? 'upload/' : ''}youtube/v3/${path}${params ? '?' + new URLSearchParams(params) : ''}`;
  const headers = { Authorization: `Bearer ${tok}` };
  let payload;
  if (raw) { payload = raw; headers['Content-Type'] = contentType || raw.type || 'application/octet-stream'; }
  else if (body) { payload = JSON.stringify(body); headers['Content-Type'] = 'application/json'; }
  const r = await fetchWithTimeout(url, { method, headers, body: payload }, upload ? 90000 : 30000);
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
      thumbUrl: v.snippet?.thumbnails?.medium?.url || v.snippet?.thumbnails?.default?.url || ''
    });
    it.kind = uapKind(it);
    if (it.publishAt && new Date(it.publishAt).getTime() > Date.now()) it.st.scheduled = 'done';
  });
  // drop items that disappeared (deleted) and old finished ones
  Object.values(c.items).forEach(it => {
    if (!seen.has(it.id) && !it.done && Date.now() - (it.addedAt || 0) > 2 * 86400000) delete c.items[it.id];
    if (it.done && Date.now() - (it.publishedNow || it.addedAt || 0) > 7 * 86400000) { delete c.items[it.id]; uapImgDel(it.id); }
  });
  const keys = Object.keys(c.items);
  if (keys.length > UAP_MAX_ITEMS) keys.sort((a, b) => (c.items[a].addedAt || 0) - (c.items[b].addedAt || 0)).slice(0, keys.length - UAP_MAX_ITEMS).forEach(k => delete c.items[k]);
  c.lastScanAt = Date.now();
}

// ---------- 2. transcript ----------
async function uapTranscript(chId, it, { auto = false } = {}) {
  let txt = '';
  try {
    const list = await uapApi(chId, 'GET', 'captions', { params: { part: 'snippet', videoId: it.id }, cost: UAP_COST.captionsList, auto });
    const tracks = list.items || [];
    const pick = tracks.find(t => t.snippet?.language?.startsWith('hi') && t.snippet?.trackKind !== 'asr') || tracks.find(t => t.snippet?.language?.startsWith('hi')) || tracks[0];
    if (pick) {
      const srt = await uapApi(chId, 'GET', `captions/${pick.id}`, { params: { tfmt: 'srt' }, cost: UAP_COST.captionsDownload, auto, text: true });
      txt = uapSrtToText(srt);
    }
  } catch (e) { if (e.code === 'quota' || e.code === 'nologin') throw e; }
  if (txt.length < 150 && it.privacy === 'unlisted' && typeof fetchLinkTranscriptViaPc === 'function' && state.pcEngine?.pin) {
    try { txt = await fetchLinkTranscriptViaPc(`https://www.youtube.com/watch?v=${it.id}`); } catch (e) {}
  }
  if (txt.length < 150 && it.privacy === 'unlisted' && typeof window.SSIRO_geminiVideoJson === 'function') {
    try {
      const w = await window.SSIRO_geminiVideoJson(`https://www.youtube.com/watch?v=${it.id}`, 'Watch this video and return STRICT JSON: {"summaryHindi":"8-10 Hindi sentences: topic, who speaks, every claim and counter-claim with who made it, evidence shown","quotes":["3-5 short exact spoken lines with [mm:ss]"]}. Only what is really in the video.');
      if (w?.summaryHindi) txt = `${w.summaryHindi}\n${(w.quotes || []).join('\n')}`;
    } catch (e) {}
  }
  return txt.length >= 150 ? txt : '';
}

// ---------- 3. title / description / tags / hashtags ----------
function uapStyleTitles(chId) {
  const ch = uapChannel(chId);
  return (ch?.videos || []).filter(v => v.title && Number(v.views) > 0).sort((a, b) => (Number(b.views) || 0) - (Number(a.views) || 0)).slice(0, 8).map(v => `- ${v.title}`).join('\n');
}
function uapFooter(chId) {
  const c = uapCh(chId);
  if (typeof c.footer === 'string') return c.footer;
  const isMain = (state.savedChannels || [])[0]?.id === chId;
  let f = '';
  if (isMain && typeof getChannelLinkBlocks === 'function') { try { f = getChannelLinkBlocks().text || ''; } catch (e) {} }
  if (!f) { // other channels: the link block of their own latest video
    const ch = uapChannel(chId);
    const last = (ch?.videos || []).filter(v => v.description && /https?:\/\//.test(v.description)).sort((a, b) => String(b.publishedAt || '').localeCompare(String(a.publishedAt || '')))[0];
    if (last) {
      const ls = last.description.split('\n');
      const i = ls.findIndex(l => /https?:\/\//.test(l));
      let start = i;
      while (start > 0 && ls[start - 1].trim() && !/https?:\/\//.test(ls[start - 1]) && ls[start - 1].length < 60) start--;
      f = ls.slice(Math.max(0, start)).filter(l => !/^(\s*#[^\s#]+)+\s*$/.test(l)).join('\n').trim().slice(0, 1500);
    }
  }
  c.footer = f;
  return f;
}
function uapParseJson(t) {
  try { return JSON.parse(String(t).replace(/```(?:json)?/gi, '').trim()); } catch (e) {}
  return typeof repairJsonText === 'function' ? repairJsonText(t) : null;
}
async function uapWriteSeo(chId, it) {
  const ch = uapChannel(chId);
  const short = it.kind === 'short';
  const sys = `You write YouTube metadata for the Hindi YouTube channel "${ch?.title || ''}" (Indian history, archaeology, inscriptions, live debates).
VOICE: a sharp human YouTuber talking to his audience — NOT a professor, NOT a press release. Simple spoken Hindi in Devanagari, with the English words people really search (e.g. Debate, Buddhism, Ashoka, Ramayana, Proof). Punchy, a little spicy, curiosity-driven, click-worthy — but every word must be TRUE to the transcript. No fake promises, no invented facts, no "100% सच", no ALL CAPS, no "shocking" unless something really is. Title: at most one emoji, usually none.
DEBATES: if people argue (host vs caller/guest), make the clash visible: who claimed what, who countered. Use names only if spoken in the video. Match the channel's own debate style, e.g. "<Topic> Debate | <Hindi hook>".
${short ? 'This is a YouTube SHORT: title 35-60 characters, one hook line, description 2-4 lines, include #shorts.' : 'This is a long video: title 45-70 characters with the main search keyword in the first 40 characters.'}
DESCRIPTION: first 2 lines = the hook that shows above "more" (main keyword inside). Then 3-6 short lines: the topic, the claim, the counter-claim / evidence, what the viewer will learn. ${short ? '' : 'Then "⏱️ Chapters:" with 4-8 lines "mm:ss Title" taken from real [timestamps] in the transcript, first one 00:00 (skip chapters if there are no timestamps).'} Do NOT add social links or subscribe blocks (added later). No < or > characters.
Return STRICT JSON only:
{"kind":"debate|lecture|explainer|short|clip|other","topic":"one line","claim":"main claim and who made it","counter":"counter-claim and who made it, or empty","titles":["best title","alternative","alternative"],"description":"...","tags":["12-18 search phrases, Hindi and English, 2-4 words each, no #"],"hashtags":["3-5 hashtags"],"thumb_text":"2-4 punchy Hindi words for the thumbnail","thumb_scene":"English: what the thumbnail image should show — concrete subjects, objects, places, the clash","pinned_comment":"one Hindi question to start discussion"}`;
  const usr = `Channel's best titles (their style):\n${uapStyleTitles(chId) || '-'}\n\nCurrent title: ${it.title || '-'}\nCurrent description: ${String(it.description || '').slice(0, 600) || '-'}\nLength: ${secToTs(it.durationSec || 0)}\n\nTRANSCRIPT:\n${uapFitTranscript(it.transcript || '', short ? 8000 : 30000)}`;
  const res = await runMasterAI({ taskType: 'seo', json: true, maxTokens: 3000, temperature: 0.75, systemPrompt: sys, userPrompt: usr });
  if (!aiOk(res)) throw new Error('AI उपलब्ध नहीं — 24/7 Kit में AI key जोड़ें');
  const p = uapParseJson(res.text);
  if (!p || !Array.isArray(p.titles) || !p.titles[0] || !p.description) throw new Error('AI का जवाब अधूरा — फिर से चलाएँ');
  const titles = p.titles.map(t => uapNoAngle(String(t).replace(/\*+/g, '').replace(/^["'“”]+|["'“”]+$/g, '').replace(/\s+/g, ' ').trim()).slice(0, 100)).filter(t => t.length >= 12);
  if (!titles.length) throw new Error('AI ने टाइटल नहीं दिया — फिर से चलाएँ');
  // second AI: checks honesty + pull of the titles (different provider when available)
  let best = 0, why = '';
  try {
    const rv = await runMasterAI({
      taskType: 'reasoning', json: true, maxTokens: 500, temperature: 0.2,
      systemPrompt: 'You review YouTube titles for a Hindi history channel. Pick the one a real viewer would click most WITHOUT it being false or misleading versus the facts. If the best one overclaims, fix it lightly. Return STRICT JSON: {"best":0,"fixed":"title (same language/style, max 70 chars, or empty if no fix needed)","why":"Hindi, max 12 words"}',
      userPrompt: `Facts: ${p.topic || ''} | Claim: ${p.claim || ''} | Counter: ${p.counter || ''}\nTitles:\n${titles.map((t, i) => `${i}. ${t}`).join('\n')}`
    });
    const q = aiOk(rv) ? uapParseJson(rv.text) : null;
    if (q && Number.isInteger(q.best) && titles[q.best]) best = q.best;
    if (q?.fixed && String(q.fixed).trim().length >= 12) titles[best] = uapNoAngle(String(q.fixed).trim()).slice(0, 100);
    why = String(q?.why || '').slice(0, 80);
  } catch (e) {}
  const ordered = [titles[best], ...titles.filter((_, i) => i !== best)];
  let hashtags = (p.hashtags || []).map(h => `#${String(h).replace(/^#+/, '').replace(/\s+/g, '')}`).filter(h => h.length > 2);
  if (short && !hashtags.some(h => /^#shorts$/i.test(h))) hashtags.unshift('#Shorts');
  hashtags = [...new Set(hashtags)].slice(0, 5);
  const tags = typeof trimTagsForYouTube === 'function' ? trimTagsForYouTube((p.tags || []).map(t => uapNoAngle(String(t).replace(/^#/, '').trim())).filter(Boolean), 450, 18) : (p.tags || []).slice(0, 15);
  it.draft = {
    title: ordered[0], alts: ordered.slice(1, 3), why,
    body: uapNoAngle(String(p.description).replace(/\*{2,}/g, '').replace(/\r\n/g, '\n').trim()).slice(0, 4000),
    tags, hashtags, kind: p.kind || '', topic: String(p.topic || '').slice(0, 200), claim: String(p.claim || '').slice(0, 300), counter: String(p.counter || '').slice(0, 300),
    thumbText: String(p.thumb_text || '').slice(0, 40), thumbScene: String(p.thumb_scene || '').slice(0, 600), comment: String(p.pinned_comment || '').slice(0, 300),
    by: res.providerUsed || '', at: Date.now()
  };
  it.st.seo = 'done';
}
function uapFullDescription(chId, it) {
  const d = it.draft || {};
  const footer = uapFooter(chId);
  return uapNoAngle([d.body, footer, (d.hashtags || []).join(' ')].filter(x => String(x || '').trim()).join('\n\n')).slice(0, 4900);
}

// ---------- 4. thumbnail ----------
function uapThumbPrompt(chId, it) {
  const d = it.draft || {};
  const ch = uapChannel(chId);
  let typo = '';
  try { typo = typeof brandTypographyLine === 'function' ? brandTypographyLine() : ''; } catch (e) {}
  return `Create a YouTube thumbnail, 16:9, 1280x720, for the Hindi history channel "${ch?.title || ''}".
Topic: ${d.topic || it.title}.
Scene: ${d.thumbScene || 'one strong central subject related to the topic, dramatic light'}.
Headline text (render exactly, large, bold, Hindi Devanagari): "${d.thumbText || ''}"${typo ? ` — font: ${typo}` : ''}.
${d.kind === 'debate' ? 'Show the clash: two sides facing each other (left vs right), a clear "VS" feel, without real faces unless given.\n' : ''}Rules: one clear focal point, high contrast, readable on a phone at small size, max 4 words of text, no extra text, no watermark, no logos, soft glow behind text instead of thick black outline.`;
}
async function uapGenImage(prompt) {
  const gemKey = state.providers.find(p => p.id === 'gemini' && p.apiKey)?.apiKey || '';
  const orKey = state.providers.find(p => p.id === 'openrouter' && p.apiKey)?.apiKey || '';
  const noQuotaRe = /limit:\s*0\b|billing|insufficient|credits|not available in your|requires a paid/i;
  if (gemKey && !window.__ssiroImgApiNoQuota) {
    for (const m of ['gemini-3.1-flash-image', 'gemini-2.5-flash-image']) {
      try {
        const r = await fetchWithTimeout(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${encodeURIComponent(gemKey)}`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'] } })
        }, 90000);
        const d = await r.json().catch(() => ({}));
        const im = (d?.candidates?.[0]?.content?.parts || []).find(pt => pt.inlineData?.data);
        if (!im && noQuotaRe.test(JSON.stringify(d?.error || ''))) { window.__ssiroImgApiNoQuota = true; break; }
        if (im) return `data:${im.inlineData.mimeType || 'image/png'};base64,${im.inlineData.data}`;
      } catch (e) {}
    }
  }
  if (orKey && !window.__ssiroImgApiNoQuota) {
    try {
      const r = await fetchWithTimeout('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${orKey}`, 'HTTP-Referer': location.origin },
        body: JSON.stringify({ model: 'google/gemini-2.5-flash-image-preview', modalities: ['image', 'text'], messages: [{ role: 'user', content: prompt }] })
      }, 90000);
      const d = await r.json().catch(() => ({}));
      const u = d?.choices?.[0]?.message?.images?.[0]?.image_url?.url || '';
      if (u) return u;
      if (r.status === 402 || noQuotaRe.test(JSON.stringify(d?.error || ''))) window.__ssiroImgApiNoQuota = true;
    } catch (e) {}
  }
  if (typeof generateWithLocalGpu === 'function') { try { const u = await generateWithLocalGpu(prompt, '16:9'); if (u) return u; } catch (e) {} }
  return '';
}
async function uapMakeThumb(chId, it) {
  if (it.kind === 'short') { it.st.thumb = 'na'; return; }
  if (UAP_IMG[it.id]) { if (it.st.thumb !== 'set') it.st.thumb = 'ready'; return; }
  const img = await uapGenImage(uapThumbPrompt(chId, it));
  if (img) { await uapImgPut(it.id, img); it.hasImg = true; it.st.thumb = 'ready'; }
  else it.st.thumb = 'pending';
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
  const taken = new Set();
  items.forEach(it => {
    if (it.publishAt && new Date(it.publishAt).getTime() > now) { // already scheduled: keep his time
      it.slot = it.publishAt;
      const hit = days.flatMap(d => d.slots).find(s => !s.item && Math.abs(s.at - new Date(it.publishAt).getTime()) < 3 * 3600000 && s.kind === it.kind);
      if (hit) { hit.item = it.id; taken.add(hit); }
      return;
    }
    const s = days.flatMap(d => d.slots).find(x => x.kind === it.kind && !x.item);
    if (s) { s.item = it.id; it.slot = new Date(s.at).toISOString(); }
    else {
      const later = new Date(days[6] ? uapIstDate(days[6].y, days[6].m, days[6].d, tm[it.kind].time).getTime() + 86400000 : now + 7 * 86400000);
      it.slot = later.toISOString();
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
async function uapApplyMeta(chId, it, { auto = false } = {}) {
  const c = uapCh(chId);
  const d = it.draft;
  if (!d?.title) throw new Error('पहले टाइटल बनने दें');
  const v = await uapLiveVideo(chId, it.id, auto);
  if (v.status?.privacyStatus === 'public' && auto) throw new Error('पब्लिक वीडियो — अपने-आप नहीं बदलेंगे');
  const before = { title: v.snippet.title, description: v.snippet.description || '', tags: v.snippet.tags || [], categoryId: v.snippet.categoryId, defaultLanguage: v.snippet.defaultLanguage || '', defaultAudioLanguage: v.snippet.defaultAudioLanguage || '' };
  const snip = { title: uapNoAngle(d.title).slice(0, 100), description: uapFullDescription(chId, it), tags: d.tags || [], categoryId: v.snippet.categoryId || '27' };
  snip.defaultLanguage = v.snippet.defaultLanguage || 'hi';
  snip.defaultAudioLanguage = v.snippet.defaultAudioLanguage || 'hi';
  const res = await uapApi(chId, 'PUT', 'videos', { params: { part: 'snippet' }, body: { id: it.id, snippet: snip }, cost: UAP_COST.update, auto });
  it.title = res?.snippet?.title || snip.title; it.description = snip.description; it.tags = snip.tags;
  it.st.applied = 'done';
  uapLog(c, { kind: 'meta', videoId: it.id, title: snip.title, auto, before });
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
function uapStatusBody(v, privacyStatus, publishAt) {
  const s = v.status || {};
  const b = { privacyStatus, embeddable: s.embeddable !== false, license: s.license || 'youtube', publicStatsViewable: s.publicStatsViewable !== false, selfDeclaredMadeForKids: Boolean(s.madeForKids) };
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
  if (e.kind === 'meta' && e.before) {
    const snip = { ...e.before }; if (!snip.defaultLanguage) delete snip.defaultLanguage; if (!snip.defaultAudioLanguage) delete snip.defaultAudioLanguage;
    await uapApi(chId, 'PUT', 'videos', { params: { part: 'snippet' }, body: { id: e.videoId, snippet: snip }, cost: UAP_COST.update });
    const it = c.items[e.videoId]; if (it) { it.title = snip.title; it.description = snip.description; it.st.applied = ''; }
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
  if (!it.draft && !it.transcript && (manual || !it.trAt || Date.now() - it.trAt > 30 * 60000)) {
    it.trAt = Date.now(); it.tries = (it.tries || 0) + 1;
    it.st.transcript = 'run';
    const t = await uapTranscript(chId, it, { auto });
    if (t) { it.transcript = t.slice(0, 40000); it.st.transcript = 'done'; }
    else it.st.transcript = 'wait';
  }
  if (!it.draft) {
    const ageH = (Date.now() - new Date(it.uploadedAt || it.addedAt).getTime()) / 3600000;
    const enoughInfo = it.transcript || (!uapPlaceholderTitle(it.title) && (manual || ageH > 6 || it.tries >= 6));
    if (!enoughInfo) return;
    if (!it.transcript) it.transcript = `(No transcript yet.) Title: ${it.title}\nDescription: ${it.description}`;
    it.st.seo = 'run';
    await uapWriteSeo(chId, it);
    it.transcript = it.transcript.slice(0, 6000); // keep storage small once the text is written
  }
  if (it.kind !== 'short' && !UAP_IMG[it.id] && it.st.thumb !== 'set' && (manual || !it.thumbTriedAt || Date.now() - it.thumbTriedAt > 6 * 3600000)) await uapMakeThumb(chId, it);
  if (it.kind === 'short') it.st.thumb = 'na';
  if (!auto) return;
  // Fully automatic: only on his own placeholder titles / empty descriptions; his own metadata stays.
  const own = !uapPlaceholderTitle(it.title) && String(it.description || '').trim().length > 40;
  if (!it.st.applied && !own) await uapApplyMeta(chId, it, { auto: true });
  if (it.st.thumb === 'ready' && c.verified !== false) { try { await uapSetThumb(chId, it, { auto: true }); } catch (e) { it.err = e.message; } }
  const thumbOk = it.kind === 'short' || it.st.thumb === 'set';
  if (!it.st.scheduled && (it.st.applied || own) && thumbOk && it.slot) await uapSchedule(chId, it, it.slot, { auto: true });
}
async function uapRun(chId, { manual = false } = {}) {
  if (UAP_UI.busy[chId]) return;
  if (!uapHasLogin(chId)) { uapMsg(chId, 'इस चैनल पर लॉगिन नहीं है'); return; }
  UAP_UI.busy[chId] = true; uapMsg(chId, 'वीडियो ढूँढ रहा है…');
  const c = uapCh(chId);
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
      try { it.err = ''; await uapProcessItem(chId, it, { manual }); } catch (e) {
        it.err = e.message;
        if (it.st.seo === 'run') it.st.seo = '';
        if (e.code === 'quota' || e.code === 'nologin') break;
      }
      uapPlan(chId);
      saveState();
    }
    uapPlan(chId);
    UAP_UI.msg[chId] = '';
  } catch (e) {
    UAP_UI.msg[chId] = `⚠ ${e.message}`;
  } finally {
    UAP_UI.busy[chId] = false;
    saveState();
    uapRerender();
  }
}
async function uapTick() {
  if (!window.__tabReady || !VAULT_READY || !navigator.onLine) return;
  for (const ch of (state.savedChannels || [])) {
    const c = uapRoot().channels[ch.id];
    if (c && c.paused) continue;
    if (!uapHasLogin(ch.id)) continue;
    try { await uapRun(ch.id); } catch (e) {}
  }
}
if (!window.__uapTimer) {
  window.__uapTimer = setInterval(uapTick, 10 * 60000);
  setTimeout(() => { uapImgLoadAll().then(() => { if (state.activeTab === 'uploads') uapRerender(); }); uapTick(); }, 25000);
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
  const thumbLabel = it.st.thumb === 'set' ? 'थंबनेल लगा' : it.st.thumb === 'ready' ? 'थंबनेल तैयार' : it.st.thumb === 'pending' ? 'थंबनेल बाकी' : it.st.thumb === 'na' ? 'Short' : 'थंबनेल';
  const sched = it.publishAt && new Date(it.publishAt).getTime() > Date.now();
  const left = [];
  if (!d) left.push(it.st.transcript === 'wait' ? 'YouTube के कैप्शन का इंतज़ार (हर 30 मिनट में फिर देखेगा)' : 'टाइटल बनना बाकी');
  if (it.kind !== 'short' && !['set'].includes(it.st.thumb)) left.push(it.st.thumb === 'ready' ? 'थंबनेल YouTube पर लगाना बाकी' : 'थंबनेल बनाना बाकी');
  if (d && !it.st.applied) left.push('टाइटल/डिस्क्रिप्शन YouTube पर लगाना बाकी');
  if (!sched) left.push('शेड्यूल बाकी');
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
      <button data-uap-act="ignore" data-id="${escapeHtml(it.id)}" title="इस वीडियो को छोड़ें" class="text-muted hover:text-crimson text-xs self-start">✕</button>
    </div>
    <div class="flex flex-wrap gap-1">
      ${uapStepChip('ट्रांसक्रिप्ट', it.st.transcript)}${uapStepChip('टाइटल/टैग', it.st.seo)}${uapStepChip(thumbLabel, it.st.thumb)}${uapStepChip('YouTube पर', it.st.applied)}${uapStepChip(sched ? 'शेड्यूल ' + uapIst(it.publishAt) : 'शेड्यूल', sched ? 'done' : '')}
    </div>
    ${left.length ? `<div class="text-[11px] font-semibold ${left.some(x => x.includes('थंबनेल बनाना')) ? 'text-crimson' : 'text-amber-800'}">बाकी: ${left.map(escapeHtml).join(' · ')}</div>` : '<div class="text-[11px] font-bold text-emerald-700">✓ सब तैयार</div>'}
    ${it.err ? `<div class="text-[11px] text-crimson">⚠ ${escapeHtml(it.err)}</div>` : ''}
    ${d ? `
    <div class="space-y-2">
      <input data-uap-field="title" data-id="${escapeHtml(it.id)}" value="${escapeHtml(d.title)}" maxlength="100" class="w-full px-3 py-2 rounded-xl border border-warmborder text-xs font-semibold bg-white" />
      ${(d.alts || []).length ? `<div class="flex flex-wrap gap-1">${d.alts.map((a, i) => `<button data-uap-act="alt" data-id="${escapeHtml(it.id)}" data-i="${i}" class="px-2 py-1 rounded-lg text-[10px] font-semibold bg-stone-100 text-ink text-left">↺ ${escapeHtml(a)}</button>`).join('')}</div>` : ''}
      ${d.why ? `<div class="text-[10px] text-muted">दूसरे AI की राय: ${escapeHtml(d.why)}</div>` : ''}
      ${d.claim ? `<div class="text-[10px] text-muted">दावा: ${escapeHtml(d.claim)}${d.counter ? ` · जवाब: ${escapeHtml(d.counter)}` : ''}</div>` : ''}
      <details class="text-[11px]"><summary class="cursor-pointer font-bold text-ink">डिस्क्रिप्शन, टैग, हैशटैग</summary>
        <div class="mt-2 space-y-1.5">
          <textarea data-uap-field="body" data-id="${escapeHtml(it.id)}" rows="7" class="w-full px-3 py-2 rounded-xl border border-warmborder text-[11px] bg-white">${escapeHtml(d.body)}</textarea>
          <input data-uap-field="tags" data-id="${escapeHtml(it.id)}" value="${escapeHtml((d.tags || []).join(', '))}" class="w-full px-3 py-2 rounded-xl border border-warmborder text-[11px] bg-white" />
          <input data-uap-field="hashtags" data-id="${escapeHtml(it.id)}" value="${escapeHtml((d.hashtags || []).join(' '))}" class="w-full px-3 py-2 rounded-xl border border-warmborder text-[11px] bg-white" />
          <div class="text-[10px] text-muted">चैनल के लिंक (फ़ुटर) और हैशटैग नीचे अपने-आप जुड़ेंगे। ${d.by ? `AI: ${escapeHtml(d.by)}` : ''}</div>
        </div>
      </details>
      ${it.kind !== 'short' ? `
      <div class="p-2.5 rounded-xl bg-[#F7F6F2] border border-warmborder space-y-1.5">
        <div class="text-[11px] font-bold text-ink">🖼 थंबनेल ${d.thumbText ? `· "${escapeHtml(d.thumbText)}"` : ''}</div>
        <div class="flex flex-wrap gap-1.5">
          <button data-uap-act="gen-thumb" data-id="${escapeHtml(it.id)}" class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-ink text-white">${img ? '↻ नया बनाओ' : '✨ बनाओ'}</button>
          <button data-uap-act="copy-prompt" data-id="${escapeHtml(it.id)}" class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-white border border-warmborder">📋 प्रॉम्प्ट कॉपी</button>
          <button data-uap-act="open-lab" data-id="${escapeHtml(it.id)}" class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-white border border-warmborder">Thumbnail Lab में खोलो</button>
          ${[0, 1, 2].filter(i => sanitizeImageUrl(state.thumbLab?.slots?.[i])).map(i => `<button data-uap-act="use-slot" data-id="${escapeHtml(it.id)}" data-i="${i}" class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-white border border-warmborder">Lab ${'ABC'[i]} लो</button>`).join('')}
          <label class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-white border border-warmborder cursor-pointer">⬆ अपनी इमेज<input type="file" accept="image/*" data-uap-file="${escapeHtml(it.id)}" class="hidden"></label>
        </div>
        ${it.st.thumb === 'pending' ? '<div class="text-[10px] text-crimson font-semibold">प्रॉम्प्ट तैयार, इमेज बाकी: फ़्री API key से इमेज नहीं बनती। "Thumbnail Lab में खोलो" → हरा ChatGPT बटन (फ़्री) → बनी इमेज Lab स्लॉट में आएगी → यहाँ "Lab A/B/C लो"। या प्रॉम्प्ट कॉपी करके "अपनी इमेज" लगाएँ।</div>' : ''}
      </div>` : ''}
      <div class="text-[11px] text-ink"><b>सुझाया समय:</b> ${it.slot ? escapeHtml(uapIst(it.slot)) : '—'}${it.slotReason ? `<div class="text-[10px] text-muted">${escapeHtml(it.slotReason)}</div>` : ''}</div>
      <div class="flex flex-wrap gap-1.5">
        <button data-uap-act="review" data-id="${escapeHtml(it.id)}" class="px-3 py-1.5 rounded-xl text-[11px] font-bold bg-crimson text-white">YouTube पर लगाओ…</button>
        <input type="datetime-local" data-uap-field="when" data-id="${escapeHtml(it.id)}" value="${it.slot ? uapLocalInput(it.slot) : ''}" class="px-2 py-1 rounded-lg border border-warmborder text-[10px] bg-white" />
        ${sched ? `<button data-uap-act="unschedule" data-id="${escapeHtml(it.id)}" class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-white border border-warmborder">शेड्यूल हटाओ</button>` : ''}
        <button data-uap-act="publish" data-id="${escapeHtml(it.id)}" class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-white border border-warmborder">अभी पब्लिक</button>
        <button data-uap-act="redo" data-id="${escapeHtml(it.id)}" class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-white border border-warmborder">↻ टाइटल फिर से</button>
      </div>
    </div>` : `<button data-uap-act="process" data-id="${escapeHtml(it.id)}" class="px-3 py-1.5 rounded-xl text-[11px] font-bold bg-ink text-white">अभी पढ़कर टाइटल बनाओ</button>`}
  </div>`;
}
function uapLocalInput(iso) { const p = uapIstParts(new Date(iso)); return `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}T${String(p.h).padStart(2, '0')}:${String(p.min).padStart(2, '0')}`; }
function uapFromLocalInput(v) { const m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/); return m ? uapIstDate(+m[1], +m[2], +m[3], `${m[4]}:${m[5]}`).toISOString() : ''; }

function renderUploadAutopilotView() {
  const chans = state.savedChannels || [];
  if (!chans.length) return `${moduleHeader('uploads')}<div class="bento-card p-5 text-center text-xs text-muted space-y-2"><div>पहले YouTube चैनल जोड़ें।</div><button data-uap-act="connect" class="px-4 py-2 rounded-full text-xs font-bold bg-crimson text-white">Connect YouTube</button></div>`;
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
  const wdName = ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'];
  const titleOf = (id) => { const it = c.items[id]; return it ? (it.draft?.title || it.title) : ''; };
  return `<div id="uapRoot" class="space-y-3">
    ${moduleHeader('uploads')}
    <div class="flex flex-wrap gap-1.5">${chans.map(x => `<button data-uap-act="ch" data-ch="${escapeHtml(x.id)}" class="px-3 py-1.5 rounded-xl text-[11px] font-bold ${x.id === chId ? 'bg-ink text-white' : 'bg-white border border-warmborder text-ink'}">${escapeHtml(x.title)}${Object.values(uapCh(x.id).items).filter(it => !it.done && !it.ignored).length ? ` · ${Object.values(uapCh(x.id).items).filter(it => !it.done && !it.ignored).length}` : ''}</button>`).join('')}
      ${state.oauth.clientId && chans.length < MAX_CONNECTED_CHANNELS ? '<button data-uap-act="add-ch" class="px-3 py-1.5 rounded-xl text-[11px] font-bold bg-white border border-dashed border-ink text-ink">＋ चैनल जोड़ें</button>' : ''}
    </div>

    <div class="bento-card p-4 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="min-w-0">
          <div class="text-sm font-bold text-ink truncate">${escapeHtml(ch?.title || '')}</div>
          <div class="text-[11px] ${login ? 'text-emerald-700' : 'text-crimson'} font-semibold">${login ? '● लॉगिन है' : '● लॉगिन नहीं — "चैनल जोड़ें" से इस चैनल को Google पर चुनें'}${c.lastScanAt ? ` · आख़िरी जाँच ${new Date(c.lastScanAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}` : ''}</div>
        </div>
        <button data-uap-act="run" class="px-4 py-2 rounded-full text-xs font-bold bg-crimson text-white ${UAP_UI.busy[chId] ? 'opacity-60 pointer-events-none' : ''}">${UAP_UI.busy[chId] ? '⏳ चल रहा है' : '↻ अभी जाँचो'}</button>
      </div>
      ${UAP_UI.msg[chId] ? `<div class="text-[11px] font-semibold ${UAP_UI.msg[chId].startsWith('⚠') ? 'text-crimson' : 'text-amber-800 animate-pulse'}">${escapeHtml(UAP_UI.msg[chId])}</div>` : ''}
      <div class="grid grid-cols-2 gap-1.5">
        <button data-uap-act="mode" data-mode="ask" class="py-2 rounded-xl text-[11px] font-bold ${c.mode !== 'auto' ? 'bg-ink text-white' : 'bg-white border border-warmborder text-ink'}">✋ पहले मुझसे पूछो</button>
        <button data-uap-act="mode" data-mode="auto" class="py-2 rounded-xl text-[11px] font-bold ${c.mode === 'auto' ? 'bg-emerald-600 text-white' : 'bg-white border border-warmborder text-ink'}">⚡ पूरी तरह ऑटोमैटिक</button>
      </div>
      <div class="text-[10px] text-muted">${c.mode === 'auto' ? 'ऑटोमैटिक: तैयार होते ही टाइटल/डिस्क्रिप्शन/टैग लगेंगे (सिर्फ़ तब जब टाइटल तारीख़/फ़ाइल-नाम जैसा हो या डिस्क्रिप्शन खाली हो), थंबनेल लगेगा और सुझाए समय पर शेड्यूल होगा। पब्लिक वीडियो कभी नहीं छुए जाएँगे।' : 'हर बदलाव YouTube पर जाने से पहले आपको दिखेगा। AI पढ़ना, टाइटल और थंबनेल बनाना अपने-आप होता रहेगा।'}</div>
      ${c.verified === false ? '<div class="text-[11px] font-semibold text-crimson">⚠ यह चैनल फ़ोन-वेरिफ़ाइड नहीं है, YouTube कस्टम थंबनेल नहीं लगाने देगा: youtube.com/verify पर एक बार वेरिफ़ाई करें।</div>' : ''}
      <div>
        <div class="flex justify-between text-[10px] text-muted"><span>आज का YouTube API कोटा (इस सेक्शन का)</span><span>${q.used.toLocaleString()} / ${UAP_QUOTA_DAY.toLocaleString()}</span></div>
        <div class="h-1.5 rounded-full bg-stone-100 overflow-hidden"><div class="h-full ${q.used > 7000 ? 'bg-crimson' : 'bg-emerald-600'}" style="width:${Math.min(100, q.used / UAP_QUOTA_DAY * 100)}%"></div></div>
        <div class="text-[10px] text-muted mt-0.5">टाइटल लगाना/शेड्यूल/थंबनेल ≈ 50 यूनिट, कैप्शन पढ़ना ≈ 250। कोटा रोज़ दोपहर 1:30 IST पर नया होता है। ऑटो मोड 7,000 पर रुक जाता है।</div>
      </div>
    </div>

    <div class="bento-card p-3.5 ${items.length ? '' : 'text-center'}">
      ${items.length ? `<div class="text-xs font-bold text-ink">${items.length} वीडियो प्रोसेस में: ${ready} तैयार · ${sched} शेड्यूल${thumbLeft ? ` · <span class="text-crimson animate-pulse">${thumbLeft} थंबनेल बाकी</span>` : ''}${waiting ? ` · ${waiting} पढ़ना बाकी` : ''}</div>` : `<div class="text-xs font-semibold text-muted">अभी कोई वीडियो प्रोसेस में नहीं है। अनलिस्टेड या प्राइवेट वीडियो अपलोड करें, यह खुद पकड़ लेगा (हर 10 मिनट में जाँच)।</div>`}
    </div>

    <div class="space-y-2.5">${items.map(it => uapItemCard(chId, it)).join('')}</div>

    <div class="bento-card p-4 space-y-2.5">
      <h2 class="text-sm font-bold text-ink">🗓 अगले 7 दिन का टाइम-टेबल</h2>
      <div class="text-[10px] text-muted">${escapeHtml(plan.tm.long.reason)}<br>${escapeHtml(plan.tm.short.reason)}</div>
      <div class="space-y-1">${plan.days.map(dd => `
        <div class="p-2 rounded-xl bg-[#F7F6F2] border border-warmborder text-[11px]">
          <div class="font-bold text-ink">${wdName[dd.wd]} ${dd.d}/${dd.m} <span class="text-muted font-semibold">· 🔴 लाइव ${uapHmLabel(c.liveTime)}</span></div>
          ${dd.slots.length ? dd.slots.map(s => `<div class="flex gap-1.5"><span class="shrink-0 font-semibold text-ink">${new Date(s.at).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' })} ${s.kind === 'long' ? '🎬 वीडियो' : '📱 Short'}</span><span class="truncate ${s.item ? 'text-ink' : 'text-muted'}">${s.item ? escapeHtml(titleOf(s.item)) : 'खाली — कोई वीडियो तैयार नहीं'}</span></div>`).join('') : '<div class="text-muted">सिर्फ़ लाइव</div>'}
        </div>`).join('')}</div>
      <div class="flex flex-wrap items-center gap-2 text-[11px]">
        <label class="flex items-center gap-1">लाइव <input type="time" data-uap-set="liveTime" value="${escapeHtml(c.liveTime)}" class="px-1.5 py-0.5 rounded-md border border-warmborder bg-white text-[11px]"></label>
        <label class="flex items-center gap-1">हफ़्ते में वीडियो <input type="number" min="1" max="7" data-uap-set="longPerWeek" value="${c.longPerWeek}" class="w-12 px-1.5 py-0.5 rounded-md border border-warmborder bg-white text-[11px]"></label>
        <label class="flex items-center gap-1">रोज़ Shorts <input type="number" min="0" max="3" data-uap-set="shortsPerDay" value="${c.shortsPerDay}" class="w-12 px-1.5 py-0.5 rounded-md border border-warmborder bg-white text-[11px]"></label>
      </div>
    </div>

    <details class="bento-card p-4 text-[11px]" ${UAP_UI.openSettings ? 'open' : ''}>
      <summary class="cursor-pointer text-sm font-bold text-ink" data-uap-act="tog-settings">⚙ डिस्क्रिप्शन फ़ुटर (इस चैनल के लिंक)</summary>
      <textarea data-uap-set="footer" rows="6" class="mt-2 w-full px-3 py-2 rounded-xl border border-warmborder text-[11px] bg-white">${escapeHtml(uapFooter(chId))}</textarea>
      <div class="text-[10px] text-muted">हर डिस्क्रिप्शन के नीचे यही जुड़ेगा। ${chans[0]?.id === chId ? 'Channel Kit से लिया गया।' : 'इस चैनल की आख़िरी वीडियो से लिया गया — जाँच लें।'}</div>
      <label class="flex items-center gap-2 mt-2"><input type="checkbox" data-uap-set="paused" ${c.paused ? 'checked' : ''}> इस चैनल पर अपने-आप जाँच बंद रखें</label>
    </details>

    <details class="bento-card p-4" ${UAP_UI.openLog ? 'open' : ''}>
      <summary class="cursor-pointer text-sm font-bold text-ink" data-uap-act="tog-log">📜 बदलावों का रिकॉर्ड (${c.log.length})</summary>
      <div class="mt-2 space-y-1">${c.log.length ? c.log.slice(0, 40).map((e, i) => `
        <div class="flex items-center gap-2 text-[11px] p-1.5 rounded-lg ${e.undone ? 'opacity-50' : ''}">
          <span class="shrink-0 text-muted">${new Date(e.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</span>
          <span class="shrink-0 font-bold ${e.auto ? 'text-emerald-700' : 'text-ink'}">${({ meta: 'टाइटल/टैग', thumb: 'थंबनेल', schedule: 'शेड्यूल', publish: 'पब्लिक', undo: 'वापस' })[e.kind] || e.kind}${e.auto ? ' (ऑटो)' : ''}</span>
          <span class="flex-1 min-w-0 truncate">${escapeHtml(e.title || e.videoId)}${e.at && e.kind === 'schedule' && e.at ? '' : ''}</span>
          ${!e.undone && ((e.kind === 'meta' && e.before) || e.kind === 'schedule') ? `<button data-uap-act="undo" data-i="${i}" class="shrink-0 px-2 py-0.5 rounded-md bg-white border border-warmborder font-bold">↶ Undo</button>` : ''}
        </div>`).join('') : '<div class="text-[11px] text-muted">अभी कोई बदलाव नहीं</div>'}</div>
    </details>
  </div>`;
}

function uapReviewModal(chId, it) {
  const c = uapCh(chId), d = it.draft;
  const img = UAP_IMG[it.id];
  const sched = it.publishAt && new Date(it.publishAt).getTime() > Date.now();
  const when = it._when || it.slot || '';
  openModal('YouTube पर ये बदलाव जाएँगे', `
    <div class="space-y-2.5 text-[11px] text-ink">
      <div class="p-2.5 rounded-xl bg-[#F7F6F2] border border-warmborder space-y-1">
        <div class="text-muted line-through">${escapeHtml(it.title)}</div>
        <div class="font-bold">→ ${escapeHtml(d.title)}</div>
      </div>
      <div class="p-2.5 rounded-xl bg-[#F7F6F2] border border-warmborder whitespace-pre-wrap max-h-40 overflow-y-auto">${escapeHtml(uapFullDescription(chId, it).slice(0, 1200))}</div>
      <div>${(d.tags || []).length} टैग · ${escapeHtml((d.hashtags || []).join(' '))}</div>
      <label class="flex items-center gap-2"><input type="checkbox" id="uapRvMeta" ${it.st.applied ? '' : 'checked'}> टाइटल, डिस्क्रिप्शन, टैग लगाओ</label>
      ${it.kind !== 'short' ? `<label class="flex items-center gap-2 ${img ? '' : 'opacity-50'}"><input type="checkbox" id="uapRvThumb" ${img && it.st.thumb !== 'set' ? 'checked' : ''} ${img ? '' : 'disabled'}> थंबनेल लगाओ ${img ? `<img src="${img}" class="w-16 h-9 rounded object-cover">` : '(अभी इमेज नहीं)'}</label>` : ''}
      <label class="flex items-center gap-2"><input type="checkbox" id="uapRvSched" ${sched ? '' : 'checked'}> ${when ? `${escapeHtml(uapIst(when))} पर शेड्यूल करो (वीडियो प्राइवेट होकर उस समय अपने-आप पब्लिक होगी)` : 'शेड्यूल (समय चुनें)'}</label>
      ${it.privacy === 'public' ? '<div class="text-crimson font-bold">यह वीडियो पब्लिक है।</div>' : ''}
      <div class="flex gap-2 pt-1">
        <button id="uapRvGo" class="flex-1 py-2 rounded-xl text-xs font-bold bg-crimson text-white">✓ लगाओ</button>
        <button onclick="closeModal()" class="px-4 py-2 rounded-xl text-xs font-bold bg-white border border-warmborder">रुको</button>
      </div>
      <div class="text-[10px] text-muted">टाइटल/डिस्क्रिप्शन और शेड्यूल को बाद में "बदलावों का रिकॉर्ड" से वापस कर सकते हैं।</div>
    </div>`);
  const go = document.getElementById('uapRvGo');
  go?.addEventListener('click', () => withButtonLoading(go, 'लगा रहा है…', async () => {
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
  const itemOf = (id) => uapCh(UAP_UI.ch).items[id];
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
    else if (act === 'tog-log') { UAP_UI.openLog = !UAP_UI.openLog; }
    else if (act === 'tog-settings') { UAP_UI.openSettings = !UAP_UI.openSettings; }
    else if (act === 'mode') {
      const m = b.getAttribute('data-mode'), c = uapCh(chId);
      if (m === 'auto' && c.mode !== 'auto' && !confirm('पूरी तरह ऑटोमैटिक चालू करें?\n\nतैयार वीडियो पर टाइटल/डिस्क्रिप्शन/टैग और थंबनेल अपने-आप लगेंगे और सुझाए समय पर शेड्यूल होंगे। पब्लिक वीडियो कभी नहीं बदलेंगे। हर बदलाव रिकॉर्ड में दिखेगा।')) return;
      c.mode = m; saveState(); renderAll(); showToast(m === 'auto' ? '⚡ ऑटोमैटिक चालू' : '✋ अब हर बदलाव से पहले पूछेगा', 'info');
      if (m === 'auto') uapRun(chId);
    }
    else if (!it) return;
    else if (act === 'ignore') { if (confirm('यह वीडियो ऑटो-पायलट से हटाएँ? (YouTube पर कुछ नहीं बदलेगा)')) { it.ignored = true; saveState(); renderAll(); } }
    else if (act === 'alt') { const i = +b.getAttribute('data-i'); const a = it.draft.alts[i]; it.draft.alts[i] = it.draft.title; it.draft.title = a; it.st.applied = ''; saveState(); renderAll(); }
    else if (act === 'process') busy('पढ़ रहा है…', () => uapProcessItem(chId, it, { manual: true }));
    else if (act === 'redo') busy('लिख रहा है…', async () => { const tr = it.transcript; it.draft = null; it.st.seo = ''; it.st.applied = ''; it.transcript = tr; await uapProcessItem(chId, it, { manual: true }); });
    else if (act === 'gen-thumb') busy('बना रहा है…', async () => { await uapImgDel(it.id); it.st.thumb = ''; it.thumbTriedAt = 0; await uapMakeThumb(chId, it); if (it.st.thumb === 'pending') showToast('इमेज API से नहीं बना — प्रॉम्प्ट कॉपी करें', 'info'); });
    else if (act === 'copy-prompt') copyText(uapThumbPrompt(chId, it), 'थंबनेल प्रॉम्प्ट कॉपी हुआ');
    else if (act === 'use-slot') { const src = sanitizeImageUrl(state.thumbLab?.slots?.[+b.getAttribute('data-i')]); if (src) { uapImgPut(it.id, src).then(() => { it.hasImg = true; it.st.thumb = 'ready'; saveState(); renderAll(); }); } }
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
    const b = e.target.closest?.('[data-uap-act="undo"]'); if (!b) return;
    if (!confirm('यह बदलाव वापस करें? (YouTube पर पुराना लौटेगा)')) return;
    const chId = UAP_UI.ch;
    uapUndo(chId, +b.getAttribute('data-i')).then(() => { saveState(); renderAll(); showToast('↶ वापस कर दिया'); }).catch(err => showToast(err.message, 'error'));
  });
  document.addEventListener('change', (e) => {
    const f = e.target.closest?.('[data-uap-field]');
    if (f) {
      const it = itemOf(f.getAttribute('data-id')); if (!it?.draft) return;
      const k = f.getAttribute('data-uap-field'), v = f.value;
      if (k === 'title') it.draft.title = uapNoAngle(v).trim().slice(0, 100);
      else if (k === 'body') it.draft.body = uapNoAngle(v).slice(0, 4000);
      else if (k === 'tags') it.draft.tags = v.split(',').map(x => uapNoAngle(x).trim()).filter(Boolean).slice(0, 30);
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
      else if (k === 'footer') c.footer = uapNoAngle(s.value).slice(0, 2000);
      else if (k === 'paused') c.paused = s.checked;
      saveState(); renderAll(); return;
    }
    const fi = e.target.closest?.('[data-uap-file]');
    if (fi && fi.files?.[0]) {
      const it = itemOf(fi.getAttribute('data-uap-file')); if (!it) return;
      const rd = new FileReader();
      rd.onload = async () => { await uapImgPut(it.id, String(rd.result)); it.hasImg = true; it.st.thumb = 'ready'; saveState(); renderAll(); showToast('इमेज जुड़ गई — "YouTube पर लगाओ" दबाएँ'); };
      rd.readAsDataURL(fi.files[0]);
    }
  });
}
