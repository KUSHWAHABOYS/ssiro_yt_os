// ===== Comment Monitor =====
// Live comment feed per channel (both connected channels), kept in IndexedDB from the day you start using it.
// • New comments arrive by themselves: every 60 s while this section is open, every 10 min in the background.
// • Each comment shows its video (thumbnail + title); filter by video.
// • Tabs: needs reply · held by AI for you · auto replies (with undo) · answered (green tick) · heart only · all.
// • Full conversation (them → you → them …) opens on every card.
// • Off / Safe / Full auto replies with hold rules, an hourly + daily cap and natural pacing between posts.
// Cost: commentThreads.list = 1 quota unit per call, so live polling stays cheap.
const CMX = { db: null, stores: {}, loading: {}, polling: {}, lastPollAt: {}, err: {}, cycling: false, queue: [], nextPostAt: 0, seenNew: new Set(),
  ui: { tab: 'pending', video: '', q: '', show: 30, newWaiting: 0 } };
const CMX_MAX = 3000;              // threads kept per channel
const CMX_FG_MS = 60 * 1000;       // section open
const CMX_BG_MS = 10 * 60 * 1000;  // background, each channel
const CMX_FU_MS = 15 * 60 * 1000;  // re-check older conversations for new replies

// ---------- storage (IndexedDB, one record per channel) ----------
function cmxDb() {
  if (!CMX.db) CMX.db = new Promise((res, rej) => {
    const q = indexedDB.open('ssiro_comments', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('ch');
    q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error);
  });
  return CMX.db;
}
function cmxNorm(rec) {
  const s = rec && typeof rec === 'object' ? rec : {};
  if (!s.threads || typeof s.threads !== 'object') s.threads = {};
  if (!s.videos || typeof s.videos !== 'object') s.videos = {};
  if (!s.startedAt) s.startedAt = Date.now();
  return s;
}
async function cmxLoad(chId) {
  if (CMX.stores[chId]) return CMX.stores[chId];
  if (!CMX.loading[chId]) CMX.loading[chId] = (async () => {
    let rec = null;
    try {
      const db = await cmxDb();
      rec = await new Promise(r => { const q = db.transaction('ch', 'readonly').objectStore('ch').get(chId); q.onsuccess = () => r(q.result || null); q.onerror = () => r(null); });
    } catch (e) {}
    CMX.stores[chId] = cmxNorm(rec);
    return CMX.stores[chId];
  })();
  return CMX.loading[chId];
}
const cmxSaveT = {};
function cmxSave(chId) {
  if (!chId) return;
  clearTimeout(cmxSaveT[chId]);
  cmxSaveT[chId] = setTimeout(async () => {
    const s = CMX.stores[chId]; if (!s) return;
    const ids = Object.keys(s.threads);
    if (ids.length > CMX_MAX) ids.sort((a, b) => String(s.threads[a].lastAt || '').localeCompare(String(s.threads[b].lastAt || ''))).slice(0, ids.length - CMX_MAX).forEach(id => delete s.threads[id]);
    try { const db = await cmxDb(); db.transaction('ch', 'readwrite').objectStore('ch').put(s, chId); } catch (e) {}
  }, 700);
}

// ---------- channels ----------
const cmxActiveCh = () => (state.selectedChannel && String(state.selectedChannel).startsWith('UC')) ? state.selectedChannel : '';
function cmxChannels() {
  const ids = new Set();
  (state.savedChannels || []).forEach(c => { if (c && String(c.id || '').startsWith('UC')) ids.add(c.id); });
  const a = cmxActiveCh(); if (a) ids.add(a);
  return [...ids];
}
const cmxHasLogin = (chId) => (typeof uapHasLogin === 'function') ? uapHasLogin(chId) : (chId === cmxActiveCh() && Boolean(state.oauth.accessToken));
const cmxChTitle = (chId) => ((state.savedChannels || []).find(c => c.id === chId)?.title) || (chId === cmxActiveCh() ? state.oauth.channelTitle : '') || 'Channel';

async function cmxApi(chId, method, path, params = null, body = null, cost = 1, opts = {}) {
  // the owner's own taps (reply, undo, check now) go on the manual quota lane, not the background one
  if (typeof uapApi === 'function') return uapApi(chId, method, path, { params, body, cost, auto: !opts.manual, lane: opts.manual ? 'manual' : 'background' });
  if (chId !== cmxActiveCh() || !state.oauth.accessToken) throw new Error('इस चैनल पर लॉगिन नहीं है');
  const r = await fetchWithTimeout(`https://www.googleapis.com/youtube/v3/${path}${params ? '?' + new URLSearchParams(params) : ''}`,
    { method, headers: { Authorization: `Bearer ${state.oauth.accessToken}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined }, 25000);
  if (!r.ok) throw new Error(`YouTube ${r.status}`);
  return r.json().catch(() => ({}));
}

// ---------- merge YouTube data into the store ----------
function cmxRow(sn, id, chId) {
  return { id: id || '', who: chId && String(sn.authorChannelId?.value || '') === chId ? 'me' : 'viewer', author: sn.authorDisplayName || '', authorId: sn.authorChannelId?.value || '',
    text: stripHtmlPlain(sn.textOriginal || sn.textDisplay || '').slice(0, 1500), at: sn.publishedAt || '' };
}
function cmxMerge(s, chId, it, fullReplies = null) {
  const top = it.snippet.topLevelComment, sn = top.snippet || {};
  const old = s.threads[it.id];
  const fresh = (fullReplies || it.replies?.comments || []).map(r => cmxRow(r.snippet || {}, r.id, chId));
  let rows = fresh;
  if (old && !fullReplies) { // the list call returns only a few replies: keep the ones we already know
    const known = new Map((old.thread || []).slice(1).map(m => [m.id || `${m.at}|${m.text.slice(0, 24)}`, m]));
    fresh.forEach(m => known.set(m.id, m));
    rows = [...known.values()];
  }
  rows.sort((a, b) => String(a.at).localeCompare(String(b.at)));
  const thread = [cmxRow(sn, top.id, chId), ...rows];
  const total = Number(it.snippet.totalReplyCount || 0);
  const lastAt = thread[thread.length - 1].at || sn.publishedAt || '';
  const t = old || { id: it.id, firstSeenAt: Date.now() };
  const changed = !old || old.lastAt !== lastAt || Number(old.totalReplyCount || 0) !== total || (old.thread || []).length !== thread.length;
  Object.assign(t, {
    id: it.id, topLevelId: top.id, chId, videoId: it.snippet.videoId || sn.videoId || '',
    author: sn.authorDisplayName || 'Viewer', authorId: sn.authorChannelId?.value || '', avatar: sanitizeImageUrl(sn.authorProfileImageUrl || ''),
    text: thread[0].text, likeCount: Number(sn.likeCount || 0), publishedAt: sn.publishedAt || '', totalReplyCount: total, thread, lastAt,
    canReply: it.snippet.canReply !== false
  });
  // "new" = a comment that came in after you started, or a viewer who wrote again
  if (changed && s.lastPollAt && thread[thread.length - 1].who === 'viewer') t.newAt = Date.now();
  if (changed) cmxAnalyze(t);
  s.threads[it.id] = t;
  return { t, isNewThread: !old, changed };
}
function cmxAnalyze(t) {
  const th = t.thread || [];
  const last = th[th.length - 1] || { who: 'viewer', text: t.text };
  const lastViewer = [...th].reverse().find(m => m.who === 'viewer') || th[0] || { author: t.author, authorId: t.authorId, text: t.text };
  t.replyTo = { name: lastViewer.author || t.author, id: lastViewer.authorId || t.authorId, text: lastViewer.text };
  const meIdx = th.map(m => m.who).lastIndexOf('me');
  th.filter(m => m.who === 'me').forEach(m => cbAddSample(m.text)); // learn your voice from your real replies
  if (last.who === 'me') {
    Object.assign(t, { status: 'answered', threadStatus: 'answered', replied: true, lastCreatorReply: last.text, needsReply: false, triage: 'answered', hold: '', draftReply: '' });
    return t;
  }
  t.replied = false;
  if (meIdx >= 0) { t.status = t.threadStatus = 'followup'; t.followupText = last.text; t.lastCreatorReply = th[meIdx].text; }
  else { t.status = t.threadStatus = 'fresh'; t.followupText = ''; t.lastCreatorReply = ''; }
  const tri = triageCommentPriority({ text: t.replyTo.text, likeCount: t.likeCount, threadStatus: t.threadStatus, replied: false });
  Object.assign(t, { category: tri.cat, needsReply: tri.needsReply, triage: tri.triage, triageReason: tri.reason, draftReply: '', kind: '', confidence: '', hold: '', simple: false, asksBot: false });
  if (LIVE_ABUSE.test(t.replyTo.text)) { t.category = 'abuse'; t.needsReply = true; t.triage = 'must_reply'; }
  const p = cbPerson(t.replyTo.id, t.replyTo.name);
  if (p.closed) {
    if (LIVE_ABUSE.test(t.replyTo.text)) { t.needsReply = false; t.triage = 'closed'; t.triageReason = 'बातचीत बंद (बार-बार गाली)'; }
    else { p.closed = false; p.strikes = Math.min(p.strikes, 1); }
  }
  return t;
}
async function cmxFullReplies(s, chId, it) {
  const d = await cmxApi(chId, 'GET', 'comments', { part: 'snippet', parentId: it.snippet.topLevelComment.id, maxResults: 100, textFormat: 'plainText' });
  if (Array.isArray(d.items)) cmxMerge(s, chId, it, d.items);
}
// Older conversations don't move up in the feed when someone replies, so re-check them in batches of 50 (1 unit per batch)
async function cmxCheckFollowups(s, chId, seen) {
  if (Date.now() - (s.fuAt || 0) < CMX_FU_MS) return;
  s.fuAt = Date.now();
  const cutoff = Date.now() - 30 * 86400000;
  const ids = Object.values(s.threads).filter(t => !seen.has(t.id) && (t.thread || []).some(m => m.who === 'me') && new Date(t.lastAt || 0).getTime() > cutoff)
    .sort((a, b) => String(b.lastAt).localeCompare(String(a.lastAt))).slice(0, 50).map(t => t.id);
  if (!ids.length) return;
  const d = await cmxApi(chId, 'GET', 'commentThreads', { part: 'snippet,replies', id: ids.join(','), maxResults: 50, textFormat: 'plainText' });
  let deep = 0;
  for (const it of d.items || []) {
    if (!it?.snippet?.topLevelComment) continue;
    const old = s.threads[it.id];
    if (old && Number(old.totalReplyCount || 0) === Number(it.snippet.totalReplyCount || 0)) continue;
    const r = cmxMerge(s, chId, it);
    if (r.t.totalReplyCount > r.t.thread.length - 1 && deep < 10) { deep++; await cmxFullReplies(s, chId, it).catch(() => {}); }
  }
}
async function cmxFillTitles(s, chId) {
  const known = new Set((chId === cmxActiveCh() ? state.videos || [] : []).map(v => v.id));
  const ch = (state.savedChannels || []).find(c => c.id === chId);
  (ch?.videos || []).forEach(v => { if (v?.id && v.title) { known.add(v.id); s.videos[v.id] = s.videos[v.id] || { title: v.title }; } });
  (chId === cmxActiveCh() ? state.videos || [] : []).forEach(v => { if (v?.id && v.title) s.videos[v.id] = { title: v.title }; });
  const missing = [...new Set(Object.values(s.threads).map(t => t.videoId).filter(id => id && !s.videos[id] && !known.has(id)))].slice(0, 50);
  if (!missing.length) return;
  try {
    const d = await cmxApi(chId, 'GET', 'videos', { part: 'snippet', id: missing.join(','), maxResults: 50 });
    (d.items || []).forEach(v => { s.videos[v.id] = { title: v.snippet?.title || '' }; });
    missing.forEach(id => { if (!s.videos[id]) s.videos[id] = { title: '' }; });
  } catch (e) {}
}
const cmxVidTitle = (s, id) => (s?.videos?.[id]?.title) || (state.videos || []).find(v => v.id === id)?.title || '';

// ---------- one poll of one channel ----------
async function cmxPoll(chId, { manual = false } = {}) {
  if (!chId || !cmxHasLogin(chId)) return 0;
  if (CMX.polling[chId]) return CMX.polling[chId];
  CMX.polling[chId] = (async () => {
    CMX.lastPollAt[chId] = Date.now();
    const s = await cmxLoad(chId);
    const first = !s.lastPollAt;
    const seen = new Set(), newOnes = [];
    let pageToken = '', pages = 0, deep = 0;
    try {
      do {
        const params = { part: 'snippet,replies', allThreadsRelatedToChannelId: chId, maxResults: 50, order: 'time', textFormat: 'plainText' };
        if (pageToken) params.pageToken = pageToken;
        const d = await cmxApi(chId, 'GET', 'commentThreads', params, null, 1, { manual });
        pages++;
        let added = 0;
        const items = (d.items || []).filter(it => it?.snippet?.topLevelComment);
        for (const it of items) {
          seen.add(it.id);
          const r = cmxMerge(s, chId, it);
          if (r.isNewThread) { added++; if (!first) newOnes.push(r.t); }
          if (r.changed && deep < 15 && r.t.totalReplyCount > r.t.thread.length - 1) { deep++; await cmxFullReplies(s, chId, it).catch(() => {}); }
        }
        pageToken = d.nextPageToken || '';
        if (!first && added < items.length) break; // reached comments we already have
      } while (pageToken && pages < (first ? 3 : 4));
      await cmxCheckFollowups(s, chId, seen).catch(() => {});
      await cmxFillTitles(s, chId);
      s.lastPollAt = Date.now(); CMX.err[chId] = '';
    } catch (e) {
      CMX.err[chId] = String(e.message || e).slice(0, 140);
    }
    cmxSave(chId);
    if (chId === cmxActiveCh()) state.comments = cmxList(chId);
    if (newOnes.length) cmxAnnounce(chId, newOnes);
    if (state.activeTab === 'comments' && chId === cmxActiveCh()) cmxRefresh();
    return newOnes.length;
  })().finally(() => { delete CMX.polling[chId]; });
  return CMX.polling[chId];
}
function cmxAnnounce(chId, list) {
  const viewers = list.filter(t => t.thread[t.thread.length - 1]?.who === 'viewer');
  if (!viewers.length) return;
  if (state.activeTab === 'comments' && chId === cmxActiveCh()) CMX.ui.newWaiting += viewers.length;
  try {
    if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
      const t = viewers[0];
      new Notification(`💬 ${viewers.length} नए कमेंट · ${cmxChTitle(chId)}`, { body: `${t.author}: ${String(t.text).slice(0, 120)}`, tag: `cmx-${chId}` });
    }
  } catch (e) {}
}

// ---------- lists & counts ----------
function cmxList(chId) {
  const s = CMX.stores[chId]; if (!s) return [];
  return Object.values(s.threads).sort((a, b) => String(b.lastAt || '').localeCompare(String(a.lastAt || '')));
}
const cmxIsAuto = (t) => Boolean(t.autoReplied);
const CMX_TABS = [
  { id: 'pending', label: 'जवाब चाहिए', test: t => !t.replied && t.needsReply !== false && t.triage !== 'closed' && t.category !== 'spam' },
  { id: 'held', label: '⏸ AI ने रोका', test: t => !t.replied && Boolean(t.hold) && t.needsReply !== false },
  { id: 'auto', label: '⚡ ऑटो जवाब', test: t => Boolean(t.autoReplied) },
  { id: 'answered', label: '✅ जवाब दिए', test: t => t.replied },
  { id: 'low', label: '❤️ सिर्फ़ दिल', test: t => !t.replied && (t.needsReply === false || t.category === 'spam' || t.triage === 'closed') },
  { id: 'all', label: 'सब', test: () => true }
];

// ---------- hold rules for auto replies ----------
const CMX_AI_Q = /(\bAI\b|\bA\.I\.?|ए\.?आई|\bbots?\b|बॉट|रोबोट|robot|chat\s*gpt|चैट\s*जीपीटी|gemini|जेमिनी|auto\s*-?\s*reply|ऑटो\s*रिप्लाई|automat|ऑटोमैटिक|ऑटोमेटिक|मशीन\s*(से|का)|कंप्यूटर\s*(से|का)\s*(लिख|जवाब)|खुद\s*(लिख|जवाब\s*दे)\s*रहे|(आप|तुम)\s*इंसान|insaan\s*ho|real\s*(person|human))/i;
const CMX_LINK = /(https?:\/\/|www\.|bit\.ly|t\.me\/|wa\.me|\b[a-z0-9-]+\.(com|in|org|net|io|me)\b)/i;
const CMX_MONEY = /(₹|\brs\.?\s?\d|rupee|रुपय|रुपए|रूपए|पैसे|पैसा|\bpaise?\b|payment|पेमेंट|donat|डोनेशन|\bupi\b|paytm|gpay|phonepe|\bfees?\b|फीस|sponsor|स्पॉन्सर|\bloan\b|लोन|कीमत|\bprice\b|खरीद|\bbuy\b)/i;
const CMX_LEGAL = /(court|कोर्ट|अदालत|\bcase\s*kar|केस\s*कर|\bfir\b|एफ\.?आई\.?आर|पुलिस|police|legal|कानूनी|नोटिस|notice|copyright|कॉपीराइट|strike|स्ट्राइक|report\s*kar|रिपोर्ट\s*कर|मानहानि|defamation|धमकी|threat|जेल|jail)/i;
const CMX_PERSONAL = /(phone|फ़ोन|फोन|मोबाइल\s*नंबर|number\s*(do|de|dijiye|bhejo)|नंबर\s*(दो|दें|दीजिए|भेजो)|whatsapp|व्हाट्सऐप|व्हाट्सएप|e-?mail|ईमेल|address|पता\s*(दो|बताओ|बताइए)|मिलना\s*(है|चाहता)|contact|संपर्क|instagram|telegram|personal|पर्सनल)/i;
const CMX_SENSITIVE = /(जाति|जातिवाद|caste|दलित|सवर्ण|आरक्षण|reservation|राजनीति|politic|बीजेपी|\bbjp\b|congress|कांग्रेस|मोदी|\bmodi\b|दंगा|riot|धर्म\s*परिवर्तन|conversion|आत्महत्या|suicide|मर\s*जाऊं|बीमारी|इलाज|दवा)/i;
const cmxWords = (s) => new Set((String(s || '').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || []).filter(w => w.length > 1));
function cmxTooSimilar(reply) {
  const a = cmxWords(reply); if (a.size < 4) return false;
  return (cb().sent || []).slice(0, 60).some(prev => {
    const b = cmxWords(prev); let inter = 0; a.forEach(w => { if (b.has(w)) inter++; });
    return inter / (a.size + b.size - inter) > 0.55;
  });
}
function cmxHoldReason(t, mode) {
  const txt = String(t.replyTo?.text || t.text || ''), reply = String(t.draftReply || '');
  if (!reply) return 'AI ने जवाब नहीं बनाया';
  if (CMX_AI_Q.test(txt) || t.asksBot) return 'पूछ रहे हैं कि जवाब AI/ऑटो है: यह जवाब आप खुद दें';
  if (t.category === 'abuse' || t.kind === 'abuse' || LIVE_ABUSE.test(txt)) return 'गाली या अपमान: आप देखें';
  if (CMX_LINK.test(txt) || CMX_LINK.test(reply)) return 'लिंक वाली बात: आप देखें';
  const normR = reply.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
  if (normR.length > 12 && (cb().recentReplies || []).some(r => r.t === normR && Date.now() - r.at < 3 * 86400000)) return 'यही जवाब हाल में दिया जा चुका (दोहराव स्पैम लगता है): आप देखें';
  if (CMX_LEGAL.test(txt)) return 'कानूनी, रिपोर्ट या धमकी की बात';
  if (CMX_PERSONAL.test(txt)) return 'निजी जानकारी या संपर्क की बात';
  if (CMX_MONEY.test(txt) || CMX_MONEY.test(reply)) return 'पैसे की बात';
  if (CMX_SENSITIVE.test(txt)) return 'संवेदनशील विषय';
  if (t.confidence !== 'high' && t.kind !== 'praise') return 'AI को पूरा भरोसा नहीं: तथ्य जाँचें';
  if (mode === 'safe') {
    if (t.kind === 'debate') return 'बहस या आपत्ति: Safe मोड में आप देखें';
    if (!['praise', 'question', 'feedback'].includes(t.kind)) return 'Safe मोड में आप देखें';
    if (t.kind === 'question' && !t.simple) return 'गहरा सवाल: आप देखें';
    if ((t.thread || []).length > 4) return 'लंबी बातचीत: आप देखें';
  } else {
    if (!['praise', 'question', 'feedback', 'debate'].includes(t.kind)) return 'आप देखें';
    if ((t.thread || []).length > 8) return 'बहुत लंबी बहस: आप देखें';
  }
  if (cmxTooSimilar(reply)) return 'पिछले किसी जवाब जैसा: दोहराव से बचने के लिए रोका';
  if (reply.length > 600) return 'जवाब बहुत लंबा';
  return '';
}

// ---------- pacing: hourly cap + random 45–150 s gap between auto posts ----------
const cmxRand = (a, b) => Math.round(a + Math.random() * (b - a));
function cmxPostsLastHour() { const b = cb(); b.postTimes = (b.postTimes || []).filter(x => Date.now() - x < 3600000); return b.postTimes.length; }
function cmxCanPostNow() { const b = cbToday(); return b.auto !== 'off' && b.dayCount < b.dailyCap && cmxPostsLastHour() < (b.hourCap || 6); }
async function cmxQueueTick() {
  if (CMX.posting || !CMX.queue.length || Date.now() < CMX.nextPostAt || !navigator.onLine) return;
  const b = cb();
  if (b.auto === 'off') { CMX.queue = []; return; }
  if (!cmxCanPostNow()) return;
  CMX.posting = true;
  let tried = false;
  try {
    const job = CMX.queue.shift();
    const s = await cmxLoad(job.chId), t = s.threads[job.id];
    if (!t || t.replied || !t.draftReply || t.draftReply !== job.text) return; // changed since it was queued
    t.hold = cmxHoldReason(t, b.auto); if (t.hold) { cmxSave(job.chId); return; }
    tried = true;
    const res = await cbPostReply(t, t.draftReply, { auto: true });
    if (res) {
      t.autoReplied = { at: Date.now(), replyId: typeof res === 'string' ? res : '', text: t.lastCreatorReply };
      b.postTimes = [...(b.postTimes || []), Date.now()].slice(-60);
      b.recentReplies = [...(b.recentReplies || []).filter(r => Date.now() - r.at < 3 * 86400000), { t: String(job.text || '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim(), at: Date.now() }].slice(-200);
      saveState(); cmxSave(job.chId);
      if (job.chId === cmxActiveCh() && state.activeTab === 'comments') cmxRefresh();
    } else if (t.replied) { cmxSave(job.chId); } // already answered on YouTube (other device / Studio)
    else { t.hold = 'पोस्ट नहीं हो पाया: आप देखें'; cmxSave(job.chId); }
  } finally {
    CMX.posting = false;
    if (tried) CMX.nextPostAt = Date.now() + cmxRand(45, 150) * 1000;
  }
}

// ---------- one auto cycle: fetch → draft → hold or queue ----------
async function cmxAutoCycle({ manual = false } = {}) {
  if (CMX.cycling) { if (manual) showToast('पहले से चल रहा है', 'info'); return; }
  const b = cbToday();
  const chans = cmxChannels().filter(cmxHasLogin);
  if (!chans.length) { if (manual) { showToast('पहले YouTube कनेक्ट करें', 'error'); try { openChannelConnectModal(); } catch (e) {} } return; }
  CMX.cycling = true; b.lastRunAt = Date.now();
  const job = (manual && window.SSIRO_Progress) ? SSIRO_Progress.begin('कमेंट: नए कमेंट और जवाब') : null;
  let drafted = 0, held = 0, queued = 0;
  try {
    for (let ci = 0; ci < chans.length; ci++) {
      const chId = chans[ci], span = 100 / chans.length, base = ci * span;
      job?.step(`${cmxChTitle(chId)}: नए कमेंट ला रहा है`, base, base + span * 0.25);
      await cmxPoll(chId, { manual });
      const s = await cmxLoad(chId);
      const todo = Object.values(s.threads)
        .filter(t => !t.replied && t.needsReply !== false && !t.draftReply && !t.asksBot && t.triage !== 'closed' && t.category !== 'spam' && t.canReply !== false)
        .sort((a, c) => String(c.lastAt).localeCompare(String(a.lastAt))).slice(0, 16);
      todo.forEach(t => { t.videoTitle = cmxVidTitle(s, t.videoId) || 'Channel video'; });
      if (todo.length) {
        job?.step(`${todo.length} जवाब आपके अंदाज़ में लिख रहा है`, base + span * 0.25, base + span * 0.9);
        await generateSmartRepliesForComments(todo, { quiet: !manual });
        drafted += todo.filter(t => t.draftReply).length;
      }
      if (b.auto !== 'off') {
        for (const t of Object.values(s.threads)) {
          if (t.replied || !t.draftReply || t.needsReply === false) continue;
          t.hold = cmxHoldReason(t, b.auto);
          if (t.hold) held++;
          else if (!CMX.queue.some(q => q.id === t.id)) { CMX.queue.push({ chId, id: t.id, text: t.draftReply }); queued++; }
        }
      }
      cmxSave(chId);
      if (chId === cmxActiveCh()) state.comments = cmxList(chId);
    }
    cbLearn().catch(() => {});
    if (CMX.nextPostAt < Date.now()) CMX.nextPostAt = Date.now() + cmxRand(20, 60) * 1000;
    if (queued || held) waNotify(`💬 SSIRO कमेंट\n${queued} जवाब कतार में (धीरे-धीरे पोस्ट होंगे) · ${held} आपकी जाँच के लिए रुके`);
    const msg = b.auto === 'off' ? `${drafted} ड्राफ़्ट तैयार · Off मोड: कुछ पोस्ट नहीं होगा` : `${drafted} ड्राफ़्ट · ${queued} कतार में · ${held} आपके लिए रुके`;
    job?.done(msg);
    if (manual) showToast(msg);
  } catch (e) {
    job?.fail(String(e.message || e).slice(0, 80));
    if (manual) showToast(`कमेंट: ${e.message}`, 'error');
  } finally {
    CMX.cycling = false; saveState();
    if (state.activeTab === 'comments') cmxRefresh();
  }
}

// ---------- undo an auto (or manual) reply: deletes it on YouTube ----------
async function cmxUndo(chId, threadId) {
  const s = await cmxLoad(chId), t = s.threads[threadId];
  // without a saved id, only the own reply with the same text as the auto reply (never a manual one)
  const replyId = t?.autoReplied?.replyId || [...(t?.thread || [])].reverse().find(m => m.who === 'me' && m.id && t.autoReplied?.text && String(m.text || '').trim() === String(t.autoReplied.text).trim())?.id;
  if (!t || !replyId) { showToast('इस जवाब की ID नहीं मिली: YouTube Studio में हटाएँ', 'error'); return; }
  await cmxApi(chId, 'DELETE', 'comments', { id: replyId }, null, 50, { manual: true });
  const text = t.autoReplied?.text || t.lastCreatorReply || '';
  t.thread = (t.thread || []).filter(m => m.id !== replyId);
  t.totalReplyCount = Math.max(0, Number(t.totalReplyCount || 0) - 1);
  t.lastAt = t.thread[t.thread.length - 1]?.at || t.lastAt;
  delete t.autoReplied;
  cmxAnalyze(t);
  t.draftReply = text; t.hold = 'आपने जवाब वापस लिया';
  if (state.repliedComments) delete state.repliedComments[t.topLevelId || t.id];
  const a = (cb().activity || []).find(x => x.replyId === replyId); if (a) a.undone = Date.now();
  saveState(); cmxSave(chId);
  showToast('जवाब YouTube से हटा दिया');
  cmxRefresh();
}

// ---------- background timer ----------
setInterval(() => {
  try {
    if (!navigator.onLine || typeof state === 'undefined' || !state.oauth) return;
    const now = Date.now(), open = state.activeTab === 'comments' && !document.hidden;
    for (const chId of cmxChannels()) {
      if (!cmxHasLogin(chId)) continue;
      const fg = open && chId === cmxActiveCh();
      // background polls slow down when nothing new comes (10 → 20 → 30 → 40 min) and pause when the shared quota is kept for live/manual work
      const quiet = (CMX.quiet || {})[chId] || 0;
      const gap = fg ? CMX_FG_MS : CMX_BG_MS * (1 + quiet);
      // background polls run only in the one window that runs the 24x7 jobs (and not while they are paused)
      if (!fg && window.SSIRO_24x7 && !SSIRO_24x7.bgAllowed()) continue;
      if (!fg && window.SSIRO_Quota && !SSIRO_Quota.canSpend(5, 'background')) continue;
      if (now - (CMX.lastPollAt[chId] || 0) >= gap) cmxPoll(chId).then(n => {
        CMX.quiet = CMX.quiet || {}; CMX.quiet[chId] = n ? 0 : Math.min(3, quiet + 1);
        if (!fg && window.SSIRO_24x7) { const nm = ((state.savedChannels || []).find(c => c.id === chId) || {}).title || ''; SSIRO_24x7.note('comments', `${nm ? nm + ': ' : ''}${n ? n + ' नए कमेंट' : 'कोई नया कमेंट नहीं'}`); }
      }).catch((e) => { if (!fg && window.SSIRO_24x7) SSIRO_24x7.note('comments', String(e && e.message || e).slice(0, 100), false); });
    }
    const b = cb();
    if (b.auto !== 'off' && now - (b.lastRunAt || 0) >= Math.max(10, b.everyMin) * 60000 && (!window.SSIRO_24x7 || SSIRO_24x7.bgAllowed())) { if (window.SSIRO_24x7) SSIRO_24x7.wrapBg(cmxAutoCycle).catch(() => {}); else cmxAutoCycle(); }
    // queued auto replies are posted by the one window (and device) that runs the 24x7 jobs only
    if (!window.SSIRO_24x7 || SSIRO_24x7.bgAllowed()) cmxQueueTick();
    cmxTickLabel();
  } catch (e) {}
}, 15000);

// ---------- view ----------
function cmxAgo(t) {
  const ms = Date.now() - (typeof t === 'number' ? t : new Date(t || 0).getTime());
  if (!isFinite(ms) || ms < 0) return '';
  const m = Math.round(ms / 60000);
  if (m < 1) return 'अभी';
  if (m < 60) return `${m} मिनट पहले`;
  if (m < 1440) return `${Math.round(m / 60)} घंटे पहले`;
  if (m < 43200) return `${Math.round(m / 1440)} दिन पहले`;
  return new Date(t).toLocaleDateString('hi-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
function cmxLiveLabel(chId) {
  if (!chId) return 'चैनल कनेक्ट करें';
  if (!cmxHasLogin(chId)) return 'इस चैनल पर लॉगिन नहीं है';
  if (CMX.polling[chId]) return 'नए कमेंट देख रहा है…';
  if (CMX.err[chId]) return `रुकावट: ${CMX.err[chId]}`;
  const last = CMX.stores[chId]?.lastPollAt;
  if (!last) return 'पहली बार कमेंट ला रहा है…';
  const sec = Math.round((Date.now() - last) / 1000);
  return `लाइव · ${sec < 5 ? 'अभी' : sec < 60 ? sec + ' सेकंड पहले' : Math.round(sec / 60) + ' मिनट पहले'} जाँचा · हर 60 सेकंड`;
}
function cmxTickLabel() {
  const el = document.getElementById('cmxLiveTxt'); if (el) el.textContent = cmxLiveLabel(cmxActiveCh());
  const q = document.getElementById('cmxQueueTxt'); if (q) q.textContent = cmxQueueLabel();
}
function cmxQueueLabel() {
  const b = cb();
  if (b.auto === 'off') return '';
  const n = CMX.queue.length, wait = Math.max(0, Math.round((CMX.nextPostAt - Date.now()) / 1000));
  const capHit = b.dayCount >= b.dailyCap ? ' · आज की सीमा पूरी' : cmxPostsLastHour() >= (b.hourCap || 6) ? ' · इस घंटे की सीमा पूरी' : '';
  return n ? `कतार: ${n} जवाब · अगला ${wait < 5 ? 'अभी' : wait < 60 ? wait + ' सेकंड में' : Math.round(wait / 60) + ' मिनट में'}${capHit}` : `कतार खाली${capHit}`;
}

function renderCommentsView() {
  const chId = cmxActiveCh();
  if (chId && !CMX.stores[chId]) cmxLoad(chId).then(() => { state.comments = cmxList(chId); if (state.activeTab === 'comments') cmxRefresh(); });
  const chans = cmxChannels();
  return `
    <div id="cmxRoot" class="space-y-4">
      ${moduleHeader('comments', `
        <div class="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <span class="cmx-live"><span class="cmx-dot ${chId && cmxHasLogin(chId) && !CMX.err[chId] ? '' : 'off'}"></span><span id="cmxLiveTxt">${escapeHtml(cmxLiveLabel(chId))}</span></span>
          <button type="button" data-cmx-act="poll" class="px-3 py-1.5 rounded-xl text-[11px] font-bold bg-crimson text-white hover:bg-red-600">↻ अभी जाँचें</button>
        </div>`)}
      ${chans.length > 1 ? `<div class="flex flex-wrap items-center gap-1.5">${chans.map(id => {
        const n = cmxList(id).filter(CMX_TABS[0].test).length;
        return `<button type="button" data-cmx-ch="${escapeHtml(id)}" class="cmx-chip ${id === chId ? 'on' : ''}">${escapeHtml(cmxChTitle(id))}${n ? ` <b>${n}</b>` : ''}</button>`;
      }).join('')}</div>` : ''}
      ${renderCommentBrainCard()}
      <div id="cmxBody">${cmxBodyHtml()}</div>
    </div>`;
}

function cmxBodyHtml() {
  const chId = cmxActiveCh();
  if (!chId) return `<div class="bento-card p-6 text-center space-y-2"><div class="text-sm font-bold text-ink">पहले YouTube चैनल कनेक्ट करें</div><button type="button" data-cmx-act="connect" class="px-3 py-1.5 rounded-xl text-[11px] font-bold bg-ink text-white">Connect</button></div>`;
  const s = CMX.stores[chId];
  if (!s) return `<div class="bento-card p-6 text-center text-xs text-muted">कमेंट लोड हो रहे हैं…</div>`;
  const all = cmxList(chId), ui = CMX.ui;
  const tab = CMX_TABS.find(x => x.id === ui.tab) || CMX_TABS[0];
  const counts = Object.fromEntries(CMX_TABS.map(x => [x.id, all.filter(x.test).length]));
  const vids = {}; all.forEach(t => { if (t.videoId) vids[t.videoId] = (vids[t.videoId] || 0) + 1; });
  const vidOpts = Object.entries(vids).sort((a, b) => b[1] - a[1]).slice(0, 150);
  const q = String(ui.q || '').toLowerCase().trim();
  let list = all.filter(tab.test);
  if (ui.video) list = list.filter(t => t.videoId === ui.video);
  if (q) list = list.filter(t => `${t.author} ${(t.thread || []).map(m => m.text).join(' ')}`.toLowerCase().includes(q));
  const shown = list.slice(0, ui.show);
  if (!all.length) {
    return `<div class="bento-card p-6 text-center space-y-1.5">
      <div class="text-sm font-bold text-ink">${s.lastPollAt ? 'अभी कोई कमेंट नहीं' : 'पहली बार कमेंट ला रहा है…'}</div>
      <p class="text-xs text-muted">${cmxHasLogin(chId) ? 'नए कमेंट अपने-आप यहाँ आते रहेंगे।' : 'इस चैनल पर लॉगिन करें: Connect → Add another channel'}</p></div>`;
  }
  return `
    ${ui.newWaiting ? `<button type="button" data-cmx-act="shownew" class="cmx-newbar">⬆ ${ui.newWaiting} नए कमेंट आए: दिखाएँ</button>` : ''}
    <div class="bento-card px-3 py-2.5 space-y-2">
      <div class="flex flex-wrap items-center gap-1">
        ${CMX_TABS.map(x => `<button type="button" data-cmx-tab="${x.id}" class="cmx-tab ${x.id === tab.id ? 'on' : ''}">${x.label} (${counts[x.id]})</button>`).join('')}
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <select id="cmxVideoSel" class="px-2 py-1.5 rounded-lg border border-warmborder text-[11px] bg-white max-w-full" style="max-width:340px">
          <option value="">सभी वीडियो (${all.length})</option>
          ${vidOpts.map(([id, n]) => `<option value="${escapeHtml(id)}" ${ui.video === id ? 'selected' : ''}>${escapeHtml((cmxVidTitle(s, id) || id).slice(0, 70))} (${n})</option>`).join('')}
        </select>
        <input id="cmxSearchIn" value="${escapeHtml(ui.q || '')}" placeholder="नाम या शब्द खोजें" class="px-2.5 py-1.5 rounded-lg border border-warmborder text-[11px] bg-white" style="width:170px" />
        ${tab.id === 'pending' && list.some(t => !t.draftReply) ? `<button type="button" data-cmx-act="draftall" class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emeraldpro text-white">✨ सबके ड्राफ़्ट (${Math.min(16, list.filter(t => !t.draftReply).length)})</button>` : ''}
        ${ui.video ? `<button type="button" data-cmx-act="clearvideo" class="text-[11px] font-bold text-crimson">✕ वीडियो फ़िल्टर हटाएँ</button>` : ''}
      </div>
      <div class="text-[11px] text-muted">${{ pending: 'जिन कमेंट का जवाब बाक़ी है, सबसे नए ऊपर।', held: 'इनका ड्राफ़्ट तैयार है, पर AI ने ख़ुद पोस्ट नहीं किया: वजह कार्ड पर लिखी है। आप पढ़कर पोस्ट करें या बदलें।', auto: 'AI ने जो जवाब ख़ुद पोस्ट किए। गलत लगे तो "वापस लें" दबाएँ: जवाब YouTube से हट जाएगा।', answered: 'जिनका आख़िरी जवाब आपकी तरफ़ से है (हरा टिक)।', low: 'छोटी तारीफ़, स्पैम या बंद बातचीत: दिल देना काफ़ी है।', all: 'चैनल के सारे कमेंट।' }[tab.id]}</div>
    </div>
    ${!shown.length ? `<div class="bento-card p-6 text-center text-xs text-muted">${tab.id === 'pending' ? '🎉 सबका जवाब हो गया' : 'इस सूची में अभी कुछ नहीं'}</div>` : `
      <div id="cmxList" class="space-y-3">${shown.map(t => cmxCardHtml(t, s)).join('')}</div>
      ${list.length > shown.length ? `<button type="button" data-cmx-act="more" class="w-full py-2 rounded-xl text-[11px] font-bold bg-white border border-warmborder text-ink">और दिखाएँ (${list.length - shown.length})</button>` : ''}`}`;
}

function cmxBubbles(th) {
  return th.map(m => `<div class="cmx-bub ${m.who === 'me' ? 'me' : ''}"><div class="cmx-bub-h">${m.who === 'me' ? 'आप' : escapeHtml(m.author || 'Viewer')}${m.at ? ` · ${escapeHtml(cmxAgo(m.at))}` : ''}</div>${escapeHtml(m.text)}</div>`).join('');
}
function cmxCardHtml(t, s) {
  const id = escapeHtml(t.id), th = t.thread || [];
  const title = cmxVidTitle(s, t.videoId);
  const thumb = /^[\w-]{11}$/.test(t.videoId || '') ? `https://i.ytimg.com/vi/${t.videoId}/mqdefault.jpg` : '';
  const fresh = t.newAt && Date.now() - t.newAt < 10 * 60000;
  const animate = fresh && !CMX.seenNew.has(t.id + t.lastAt);
  if (animate) CMX.seenNew.add(t.id + t.lastAt);
  const catCls = t.category === 'question' ? 'bg-emerald-50 text-emerald-700' : (t.category === 'criticism' || t.category === 'abuse' || t.category === 'spam') ? 'bg-red-50 text-crimson' : t.category === 'praise' ? 'bg-blue-50 text-blue-700' : 'bg-amber-50 text-amber-800';
  const catLabel = { question: 'सवाल', criticism: 'आपत्ति', abuse: 'गाली', spam: 'स्पैम', praise: 'तारीफ़', feedback: 'राय', low_signal: 'छोटी तारीफ़' }[t.category] || '';
  const p = t.category === 'abuse' ? cb().people[t.replyTo?.id || t.authorId] : null;
  const status = t.replied
    ? `<span class="cmx-tick">✓ जवाब दिया${cmxIsAuto(t) ? ' (ऑटो)' : ''}</span>`
    : t.status === 'followup' ? `<span class="cmx-badge amber">💬 फिर लिखा</span>` : '';
  // conversation: short threads show fully, long ones fold the middle
  const convo = th.length <= 3 ? cmxBubbles(th)
    : `${cmxBubbles(th.slice(0, 1))}<details class="cmx-more"><summary>पूरी बातचीत खोलें (${th.length} मैसेज)</summary>${cmxBubbles(th.slice(1, -2))}</details>${cmxBubbles(th.slice(-2))}`;
  let action = '';
  const autoLine = cmxIsAuto(t) ? `<div class="flex flex-wrap items-center gap-2"><span class="text-[11px] text-muted">⚡ AI ने ${escapeHtml(cmxAgo(t.autoReplied.at))} पोस्ट किया</span><button type="button" data-cmx-undo="${id}" class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white border border-warmborder text-crimson">↩ वापस लें (YouTube से हटाएँ)</button></div>` : '';
  if (t.replied) {
    action = autoLine;
  } else if (t.canReply === false) {
    action = `<div class="text-[11px] text-muted">इस कमेंट पर जवाब बंद है।</div>`;
  } else if (t.category === 'spam' || t.triage === 'closed') {
    action = `<div class="text-[11px] text-muted">${escapeHtml(t.triage === 'closed' ? 'बातचीत बंद (बार-बार गाली)' : 'स्पैम: छोड़ दिया')}</div>`;
  } else {
    action = `
      ${t.hold ? `<div class="cmx-hold">⏸ AI ने ख़ुद पोस्ट नहीं किया: ${escapeHtml(t.hold)}</div>` : ''}
      ${t.needsReply === false && !t.draftReply ? `<div class="flex flex-wrap items-center justify-between gap-2"><span class="text-[11px] text-muted">${escapeHtml(t.triageReason || 'दिल देना काफ़ी है')}</span><button type="button" data-cmx-draft="${id}" class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white border border-warmborder text-ink">फिर भी जवाब लिखें</button></div>` : `
      <textarea data-cmx-input="${id}" rows="2" placeholder="आपका जवाब…" class="w-full px-3 py-2 rounded-xl bg-white border border-warmborder text-xs">${escapeHtml(t.draftReply || '')}</textarea>
      <div class="flex flex-wrap items-center gap-1.5">
        <button type="button" data-cmx-post="${id}" class="px-3.5 py-1.5 rounded-full text-[11px] font-bold bg-crimson text-white">जवाब पोस्ट करें</button>
        <button type="button" data-cmx-draft="${id}" class="px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-stone-100 text-ink">✨ ${t.draftReply ? 'दोबारा लिखें' : 'AI ड्राफ़्ट'}</button>
        ${t.draftReply && t.confidence === 'low' ? `<span class="cmx-badge amber">तथ्य जाँचें</span>` : ''}
        ${(t.category === 'question' || t.category === 'criticism') ? `<button type="button" data-cmx-idea="${id}" class="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-emerald-50 text-emerald-700">+ वीडियो आइडिया</button>` : ''}
      </div>`}`;
  }
  if (!t.replied && autoLine) action = autoLine + action;
  return `
    <div class="bento-card p-3 sm:p-3.5 space-y-2 ${animate ? 'cmx-in' : ''} ${t.replied ? 'cmx-done' : ''}" data-cmx-card="${id}">
      <div class="flex items-start gap-2.5">
        <button type="button" data-cmx-video="${escapeHtml(t.videoId || '')}" class="cmx-thumb" title="इस वीडियो के सारे कमेंट">${thumb ? `<img src="${escapeHtml(thumb)}" alt="" loading="lazy" />` : '▶'}</button>
        <div class="min-w-0 flex-1">
          <div class="text-[11px] font-semibold text-ink line-clamp-2">${escapeHtml(title || 'वीडियो')}</div>
          <div class="flex flex-wrap items-center gap-1.5 mt-1">
            <span class="text-xs font-bold text-ink">${escapeHtml(t.author)}</span>
            ${catLabel && !t.replied ? `<span class="cmx-badge ${catCls}">${catLabel}</span>` : ''}
            ${p ? `<span class="cmx-badge bg-red-50 text-crimson">⚠ ${p.closed ? 'बंद' : `चेतावनी ${p.strikes || 0}/3`}</span>` : ''}
            ${fresh ? `<span class="cmx-badge new">नया</span>` : ''}
            ${status}
            <span class="text-[10px] text-muted">${escapeHtml(cmxAgo(t.lastAt))}</span>
          </div>
        </div>
      </div>
      <div class="cmx-convo">${convo}</div>
      ${action}
    </div>`;
}

// keeps typed drafts safe: if you are typing in a reply box, new comments wait behind a "show" button
function cmxRefresh(force = false) {
  const body = document.getElementById('cmxBody'); if (!body) return;
  const a = document.activeElement;
  if (!force && a && body.contains(a) && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && a.id !== 'cmxSearchIn'))) {
    const bar = body.querySelector('.cmx-newbar');
    if (CMX.ui.newWaiting && !bar) body.insertAdjacentHTML('afterbegin', `<button type="button" data-cmx-act="shownew" class="cmx-newbar">⬆ ${CMX.ui.newWaiting} नए कमेंट आए: दिखाएँ</button>`);
    else if (bar) bar.textContent = `⬆ ${CMX.ui.newWaiting} नए कमेंट आए: दिखाएँ`;
    return;
  }
  // remember drafts typed but not posted
  body.querySelectorAll('[data-cmx-input]').forEach(el => { const t = CMX.stores[cmxActiveCh()]?.threads[el.getAttribute('data-cmx-input')]; if (t && el.value !== (t.draftReply || '')) t.draftReply = el.value; });
  const searchFocused = a && a.id === 'cmxSearchIn', caret = searchFocused ? a.selectionStart : 0;
  const y = window.scrollY;
  CMX.ui.newWaiting = 0;
  body.innerHTML = cmxBodyHtml();
  window.scrollTo(0, y);
  if (searchFocused) { const el = document.getElementById('cmxSearchIn'); if (el) { el.focus(); try { el.setSelectionRange(caret, caret); } catch (e) {} } }
  cmxTickLabel();
}

function bindCommentsViewEvents() {
  const root = document.getElementById('cmxRoot'); if (!root) return;
  bindCommentBrainEvents();
  const chId = cmxActiveCh();
  if (chId && Date.now() - (CMX.lastPollAt[chId] || 0) > 20000) cmxPoll(chId).catch(() => {});
  const find = (id) => CMX.stores[cmxActiveCh()]?.threads[id];
  root.addEventListener('change', (e) => {
    if (e.target.id === 'cmxVideoSel') { CMX.ui.video = e.target.value; CMX.ui.show = 30; cmxRefresh(true); }
  });
  let qT = null;
  root.addEventListener('input', (e) => {
    if (e.target.id === 'cmxSearchIn') { clearTimeout(qT); qT = setTimeout(() => { CMX.ui.q = e.target.value; CMX.ui.show = 30; cmxRefresh(true); }, 300); }
  });
  root.addEventListener('click', async (e) => {
    const el = e.target.closest('[data-cmx-act],[data-cmx-tab],[data-cmx-ch],[data-cmx-video],[data-cmx-post],[data-cmx-draft],[data-cmx-undo],[data-cmx-idea]');
    if (!el || !root.contains(el)) return;
    const act = el.getAttribute('data-cmx-act');
    if (act === 'poll') return withButtonLoading(el, 'जाँच रहा है…', async () => { const n = await cmxPoll(cmxActiveCh(), { manual: true }); showToast(n ? `${n} नए कमेंट` : 'कोई नया कमेंट नहीं'); });
    if (act === 'connect') { try { openChannelConnectModal(); } catch (x) {} return; }
    if (act === 'more') { CMX.ui.show += 30; cmxRefresh(true); return; }
    if (act === 'shownew') { CMX.ui.tab = 'pending'; CMX.ui.video = ''; CMX.ui.q = ''; document.activeElement?.blur?.(); cmxRefresh(true); window.scrollTo({ top: document.getElementById('cmxBody')?.offsetTop - 80 || 0, behavior: 'smooth' }); return; }
    if (act === 'clearvideo') { CMX.ui.video = ''; cmxRefresh(true); return; }
    if (act === 'draftall') return withButtonLoading(el, 'लिख रहा है…', async () => {
      const s = CMX.stores[cmxActiveCh()];
      const list = cmxList(cmxActiveCh()).filter(CMX_TABS[0].test).filter(t => !t.draftReply && (!CMX.ui.video || t.videoId === CMX.ui.video)).slice(0, 16);
      list.forEach(t => { t.videoTitle = cmxVidTitle(s, t.videoId) || 'Channel video'; });
      await generateSmartRepliesForComments(list);
      cmxSave(cmxActiveCh()); showToast(`${list.filter(t => t.draftReply).length} ड्राफ़्ट तैयार`); cmxRefresh(true);
    });
    if (el.hasAttribute('data-cmx-tab')) { CMX.ui.tab = el.getAttribute('data-cmx-tab'); CMX.ui.show = 30; cmxRefresh(true); return; }
    if (el.hasAttribute('data-cmx-ch')) { const id = el.getAttribute('data-cmx-ch'); if (id !== cmxActiveCh() && switchToSavedChannel(id, { showSwitchToast: true })) { CMX.ui.video = ''; renderAll(); } return; }
    if (el.hasAttribute('data-cmx-video')) { const v = el.getAttribute('data-cmx-video'); if (v) { CMX.ui.video = CMX.ui.video === v ? '' : v; CMX.ui.show = 30; cmxRefresh(true); } return; }
    const ch = cmxActiveCh();
    if (el.hasAttribute('data-cmx-post')) {
      const t = find(el.getAttribute('data-cmx-post')); const inp = root.querySelector(`[data-cmx-input="${CSS.escape(t?.id || '')}"]`);
      if (!t || !inp) return;
      const txt = inp.value.trim();
      if (!txt) { showToast('पहले जवाब लिखें', 'error'); return; }
      return withButtonLoading(el, 'पोस्ट हो रहा है…', async () => {
        const res = await cbPostReply(t, txt);
        if (res) { delete t.autoReplied; t.hold = ''; cmxSave(ch); showToast(`${t.replyTo?.name || t.author} को जवाब पोस्ट हुआ`); waNotifyChange(`✋ आपने ${t.replyTo?.name || t.author} को जवाब दिया\n↳ ${txt.slice(0, 160)}`); inp.blur(); cmxRefresh(true); }
        else showToast('पोस्ट नहीं हुआ: कनेक्शन या लॉगिन देखें', 'error');
      });
    }
    if (el.hasAttribute('data-cmx-draft')) {
      const t = find(el.getAttribute('data-cmx-draft')); if (!t) return;
      return withButtonLoading(el, 'लिख रहा है…', async () => {
        t.needsReply = true; t.draftReply = ''; t.hold = ''; t.videoTitle = cmxVidTitle(CMX.stores[ch], t.videoId) || 'Channel video';
        await generateSmartRepliesForComments([t], { includeLowSignal: true });
        if (!t.draftReply) showToast('AI अभी जवाब नहीं लिख पाया', 'info');
        cmxSave(ch); document.activeElement?.blur?.(); cmxRefresh(true);
      });
    }
    if (el.hasAttribute('data-cmx-undo')) {
      const t = find(el.getAttribute('data-cmx-undo')); if (!t) return;
      if (!confirm('यह जवाब YouTube से हटा दें?')) return;
      return withButtonLoading(el, 'हटा रहा है…', async () => { try { await cmxUndo(ch, t.id); } catch (x) { showToast(`नहीं हटा: ${x.message}`, 'error'); } });
    }
    if (el.hasAttribute('data-cmx-idea')) {
      const t = find(el.getAttribute('data-cmx-idea')); if (!t) return;
      state.scriptTopic = String(t.replyTo?.text || t.text).trim().slice(0, 200);
      if (typeof ibList === 'function' && state.scriptTopic && !ibList().some(x => x.title === state.scriptTopic)) ibList().unshift({ id: plId(), title: state.scriptTopic, src: 'comment' });
      state.activeTab = 'script'; saveState(); renderAll(); showToast('कमेंट से वीडियो आइडिया बना');
    }
  });
}

// Shown in the app's 24x7 card (the timer above does the polling; one window only)
if (window.SSIRO_24x7) SSIRO_24x7.register('comments', { label: { hi: 'कमेंट मॉनिटर (दोनों चैनल)', en: 'Comment Monitor (both channels)' }, everyMin: 10, external: true });
