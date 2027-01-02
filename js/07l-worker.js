// ============================================================================
// SSIRO YT OS — CHANNEL WORKER (v252)
// Finishes the whole channel by itself, a little every day, for as long as the app is running:
//   1. Reads EVERY public video of the channel once a day (no 1,000 limit) and lists the ones whose
//      description or tags are empty, too short, or miss a part of the channel's format
//      (keyword opening, timestamps, related videos, disclaimer, hashtags).
//   2. Completes them one by one from the video's own transcript. What he wrote stays word for word
//      (02j-desc-keep.js). No transcript = no new text, only the parts that need none.
//      His title stays. Every write passes the same completeness and YouTube-policy checks as Daily Fix.
//   3. Prepares the playlist plan. He approves it once; Playlist Manager then works it off daily.
//   4. Counts only what YouTube confirmed, says how many days are left, and speaks a briefing when he
//      is back at the PC. Nothing to do = it sleeps, nothing to tell = it stays silent.
// Limits: YouTube publishes no "edits per day" number. The real ceiling is the API quota (10,000 units a
// day, 50 per edit, 250 to read captions). Videos up to 40 min are read by Gemini from their link, without that quota. The day's target is the smaller of his choice and what the quota allows.
// Off until he presses Start on a channel. Old text of every changed video is kept for Undo.
// ============================================================================
(function () {
  'use strict';
  if (window.SSIRO_Worker) return;
  const LS = 'ssiro_worker_v1';
  const WRITE = 52, CAPS = 250;     // units: read + write one video · YouTube captions, only when Gemini cannot read the video
  const INV_MS = 24 * 3600000;      // fresh list of the channel once a day
  const PLAN_MS = 11 * 3600000;     // an unapproved playlist plan is renewed before it gets too old to apply
  const SPEEDS = [5, 10, 15, 30, 50];
  const AWAY_MS = 20 * 60000;       // away this long = "he is back" when he returns
  const BRIEF_GAP = 30 * 60000;
  const REGULAR_MS = 2 * 3600000;   // while he works at the PC: a short update every 2 hours, only if something was done

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf = (n) => Math.round(Number(n) || 0).toLocaleString('en-IN');
  const istDay = (t = Date.now()) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const hm = (t) => new Date(t).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' });
  const toast = (m, t) => { try { showToast(m, t || 'info'); } catch (e) {} };
  const isExe = () => /Electron\//.test(navigator.userAgent);

  // ---------- small device store: counts, events, briefing time ----------
  function load() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) {}
    s = s && typeof s === 'object' ? s : {};
    s.events = Array.isArray(s.events) ? s.events : [];   // only things YouTube confirmed
    s.voice = ['regular', 'back', 'each', 'off'].includes(s.voice) ? s.voice : 'regular';
    if (!s.v252) { s.v252 = 1; if (s.voice === 'back') s.voice = 'regular'; }
    s.lastWrite = Number(s.lastWrite) || 0;
    s.briefAt = Number(s.briefAt) || 0;
    s.needsSaid = s.needsSaid || {};
    s.note = s.note || {};
    return s;
  }
  let S = load();
  function save() { try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) {} }

  // ---------- big store: one list per channel + the old text of every changed video ----------
  let dbP = null;
  const db = () => dbP || (dbP = new Promise((res, rej) => {
    const q = indexedDB.open('ssiro_worker', 1);
    q.onupgradeneeded = () => { q.result.createObjectStore('inv'); q.result.createObjectStore('old'); };
    q.onsuccess = () => res(q.result); q.onerror = () => { dbP = null; rej(q.error); };
  }));
  const tx = async (store, mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction(store, mode); const r = fn(t.objectStore(store)); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }); };
  const INV = {};                   // chId -> { at, total, v: { id: rec } }
  async function inv(chId) {
    if (INV[chId]) return INV[chId];
    let x = null; try { x = await tx('inv', 'readonly', s => s.get(chId)); } catch (e) {}
    INV[chId] = x && x.v && x.fmt === 2 ? x : { at: 0, total: 0, v: x?.v || {}, fmt: 2 };
    return INV[chId];
  }
  const putInv = (chId) => tx('inv', 'readwrite', s => s.put(INV[chId], chId)).catch(() => {});

  // ---------- settings per channel (saved with Upload Autopilot, so they travel with sync) ----------
  const chans = () => (state.savedChannels || []);
  const title = (chId) => chans().find(c => c.id === chId)?.title || 'Channel';
  function cfg(chId) {
    const c = uapCh(chId);
    if (!c.worker || typeof c.worker !== 'object') c.worker = { on: false, perDay: 30 };
    if (!SPEEDS.includes(Number(c.worker.perDay)) || (!c.worker.set && c.worker.perDay === 15)) c.worker.perDay = 30; // 15 was the old default
    return c.worker;
  }
  const isOn = (chId) => { const c = state.uploadPilot?.channels?.[chId]; return Boolean(c && c.worker && c.worker.on && !c.paused); };
  const active = () => chans().map(c => c.id).filter(isOn);
  const login = (chId) => { try { return uapHasLogin(chId); } catch (e) { return false; } };
  // a login with a refresh token renews itself; without one Google ends it after about an hour
  const loginLasts = (chId) => { const ch = chans().find(c => c.id === chId); return Boolean((ch?.refreshToken || (chId === state.selectedChannel && state.oauth?.refreshToken)) && state.oauth?.clientId && state.oauth?.clientSecret); };

  // ---------- what is missing on one video ----------
  function gapsOf({ title: t, description, tags, kind, dur = 0 }) {
    const chk = seoCompleteness({ title: t, description, tags, kind, prev: description });
    const has = (re) => chk.missing.some(m => re.test(m));
    return { desc: has(/डिस्क्रिप्शन बहुत छोटा/), tags: has(/टैग कम/), parts: SSIRO_DescKeep.gaps({ title: t, description, tags, kind, dur }) };
  }
  // most urgent first: empty description, short description, no tags, few tags; then the most watched video
  const rank = (r) => (r.g.desc ? (r.dl < 40 ? 0 : 1) : r.tn === 0 ? 2 : r.g.tags ? 3 : 4);
  const lacks = (g) => Boolean(g.desc || g.tags || (g.parts || []).length);
  // fin = completed once: a part YouTube or the captions could not give (e.g. no timestamps) is not tried for ever
  const isOpen = (r) => r.pub && !r.done && !r.no && (r.fin ? r.g.desc && r.g.tags : lacks(r.g)); // no = he undid it: his choice stays
  const isDue = (r) => isOpen(r) && !(r.hold > Date.now());
  const openList = (chId) => Object.values(INV[chId]?.v || {}).filter(isOpen);
  const dueList = (chId) => Object.values(INV[chId]?.v || {}).filter(isDue).sort((a, b) => rank(a) - rank(b) || (b.vw - a.vw));

  // ---------- 1. the whole channel, once a day (about 80 units for 1,300 videos) ----------
  async function pageIds(chId, playlistId) {
    const out = []; let tok = '';
    do {
      const r = await uapApi(chId, 'GET', 'playlistItems', { params: { part: 'contentDetails', maxResults: '50', playlistId, ...(tok ? { pageToken: tok } : {}) }, cost: 1, auto: true });
      (r.items || []).forEach(x => x.contentDetails?.videoId && out.push(x.contentDetails.videoId));
      tok = r.nextPageToken || '';
    } while (tok && out.length < 20000);
    return [...new Set(out)];
  }
  async function takeStock(chId) {
    const old = await inv(chId);
    const sfx = chId.slice(2);
    const ids = await pageIds(chId, 'UU' + sfx);
    if (!ids.length) throw new Error('चैनल के वीडियो नहीं मिले');
    let shorts = null;
    try { shorts = new Set(await pageIds(chId, 'UUSH' + sfx)); } catch (e) { if (e.code) throw e; if (e.status === 404) shorts = new Set(); }
    const v = {};
    for (let i = 0; i < ids.length; i += 50) {
      const r = await uapApi(chId, 'GET', 'videos', { params: { part: 'snippet,contentDetails,status,statistics,liveStreamingDetails', id: ids.slice(i, i + 50).join(',') }, cost: 1, auto: true });
      (r.items || []).forEach(x => {
        const sn = x.snippet || {}, dur = parseIsoDurSec(x.contentDetails?.duration);
        const kind = (shorts ? shorts.has(x.id) : (dur > 0 && dur <= 60)) ? 'short' : 'long';
        const p = old.v[x.id] || {};
        const g = gapsOf({ title: sn.title || '', description: sn.description || '', tags: sn.tags || [], kind, dur });
        const lbc = sn.liveBroadcastContent;
        v[x.id] = {
          id: x.id, t: String(sn.title || '').slice(0, 100), kind, live: Boolean(x.liveStreamingDetails?.actualStartTime), dur,
          pub: x.status?.privacyStatus === 'public' && lbc !== 'live' && lbc !== 'upcoming',
          vw: Number(x.statistics?.viewCount) || 0, dl: String(sn.description || '').trim().length, tn: (sn.tags || []).length, g,
          no: p.no || 0, fin: p.fin || 0, hold: p.hold || 0, tries: p.tries || 0, why: p.why || '', noTr: p.noTr || 0
        };
      });
    }
    // a batch that did not come back must not look like deleted videos
    if (Object.keys(v).length < ids.length * 0.9) throw new Error('YouTube से पूरी लिस्ट नहीं आई');
    INV[chId] = { fmt: 2, at: Date.now(), total: Object.values(v).filter(r => r.pub).length, v };
    await putInv(chId);
    paint();
    return openList(chId).length;
  }

  // ---------- limits ----------
  const needsText = (r) => r.g.desc || r.g.tags || (r.g.parts || []).some(p => ['hook', 'detail', 'chapters'].includes(p));
  const VT = () => window.SSIRO_VideoTime;
  const costOf = (r, room) => WRITE + (needsText(r) && !(VT() && VT().fits(r.dur, room)) ? CAPS : 0);
  // time between two videos: the day's number fits into about 5 hours of PC time
  const gapMs = () => Math.min(20, Math.max(5, Math.round(300 / Math.max(1, ...active().map(id => cfg(id).perDay))))) * 60000;
  const plCfg = () => { let c = {}; try { c = JSON.parse(localStorage.getItem('ssiro_plm_cfg') || '{}') || {}; } catch (e) {} return Number(c.budget) || 2500; };
  function playlistState(chId) {
    const P = window.SSIRO_PLM; if (!P) return { s: 'none' };
    const b = P.brain(chId), m = P.MEM[chId];
    const left = m?.queue ? m.queue.ops.filter(o => !o.st).length : 0;
    if (left && !m.queue.paused) return { s: 'run', left };
    if (left) return { s: 'paused', left };
    if (b.goal && !b.goal.done) return { s: 'run', left: 0 };
    if (b.goal && b.goal.done) return { s: 'done' };
    if (m?.plan && Date.now() - m.plan.at < 12 * 3600000 && m.plan.tv === b.tv) return { s: 'approve', n: (m.plan.cards || []).filter(x => x.on && x.act !== 'keep').length };
    return { s: 'plan' };
  }
  function dayUnits() { // units a day all background work may use (his own clicks stay reserved)
    const Q = window.SSIRO_Quota; if (!Q) return 5300;
    return Math.max(0, Q.capFor('background'));
  }
  // how many of the next videos fit into one day's units (and Gemini's free video hours)
  function quotaCap(playlistsBusy, chIds) {
    let units = dayUnits() - (playlistsBusy ? plCfg() : 300), room = VT() ? VT().left() + VT().used() : 0, n = 0;
    const max = SPEEDS[SPEEDS.length - 1], list = chIds.flatMap(id => dueList(id).slice(0, 60));
    for (let i = 0; i < max; i++) {
      const r = list.length ? list[i % list.length] : null, c = r ? costOf(r, room) : WRITE + CAPS;
      if (units < c) break;
      units -= c; n++; if (r && c === WRITE && needsText(r)) room -= r.dur / 60;
    }
    return n;
  }
  function target(chIds = active()) {
    const want = Math.max(0, ...chIds.map(ramp)), full = Math.max(0, ...chIds.map(id => cfg(id).perDay));
    const busy = chIds.some(id => playlistState(id).s === 'run');
    return { n: Math.min(want, quotaCap(busy, chIds)), later: Math.min(full, quotaCap(false, chIds)), want, busy };
  }
  const doneToday = (k = 'seo', chId = '') => S.events.filter(e => e.k === k && (!chId || e.ch === chId) && istDay(e.at) === istDay()).reduce((a, e) => a + (e.n || 1), 0);
  // honest estimate: slower while playlists share the quota, then full speed
  function daysLeft() {
    const ids = active(); if (!ids.length) return null;
    const left = ids.reduce((a, id) => a + openList(id).length, 0);
    const T = target(ids);
    const plOps = ids.reduce((a, id) => a + (playlistState(id).left || 0), 0);
    const plDays = Math.ceil(plOps * 50 / plCfg());
    if (!left) return { left, seo: 0, pl: plDays, plOps, total: plDays };
    if (!T.later) return { left, seo: null, pl: plDays, plOps, total: null };
    const inPl = plDays * T.n;
    const seo = inPl >= left ? Math.ceil(left / Math.max(1, T.n)) : plDays + Math.ceil((left - inPl) / T.later);
    return { left, seo, pl: plDays, plOps, total: Math.max(seo, plDays) };
  }

  // ---------- 2. one video ----------
  const grams = (s) => { const w = String(s || '').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || []; const o = new Set(); for (let i = 0; i + 2 < w.length; i++) o.add(w[i] + ' ' + w[i + 1] + ' ' + w[i + 2]); return o; };
  // YouTube's spam policy names mass-produced, near-identical text: a description too close to a recent one is not used
  function tooAlike(body) {
    const a = grams(String(body || '').slice(0, 900)); if (a.size < 12) return false;
    return (S.recent || []).some(t => { const b = grams(t); let n = 0; a.forEach(x => { if (b.has(x)) n++; }); return n / Math.min(a.size, b.size || 1) > 0.45; });
  }
  function hold(rec, days, why) { rec.hold = Date.now() + days * 86400000; rec.why = String(why || '').slice(0, 120); rec.tries = (rec.tries || 0) + 1; }
  async function fillOne(chId, rec) {
    const live = await uapLiveVideo(chId, rec.id, true);
    const sn = live.snippet || {};
    if (live.status?.privacyStatus !== 'public') { rec.pub = false; return { skip: true }; }
    const g = gapsOf({ title: sn.title || '', description: sn.description || '', tags: sn.tags || [], kind: rec.kind, dur: rec.dur });
    if (!lacks(g)) { rec.g = g; rec.done = Date.now(); return { skip: true }; } // he (or Daily Fix) did it meanwhile
    const it = {
      id: rec.id, isFix: true, addedAt: Date.now(), st: {}, privacy: 'public', kind: rec.kind, durationSec: rec.dur, views: rec.vw,
      title: sn.title || '', description: sn.description || '', tags: sn.tags || [], categoryId: sn.categoryId || '27',
      thumbUrl: `https://i.ytimg.com/vi/${rec.id}/mqdefault.jpg`, thumbHi: `https://i.ytimg.com/vi/${rec.id}/hqdefault.jpg`, reasons: []
    };
    const PG = window.SSIRO_Progress;
    const job = PG ? PG.begin({ hi: `वीडियो पूरा कर रहा है: ${it.title.slice(0, 34)}`, en: `Completing video: ${it.title.slice(0, 34)}` }) : null;
    try {
      const ownText = String(sn.description || '').trim();
      const text = g.desc || g.tags || g.parts.some(p => ['hook', 'detail', 'chapters'].includes(p)); // needs the transcript and AI
      let tr = '';
      if (text) {
        job?.step({ hi: 'ट्रांसक्रिप्ट पढ़ रहा है', en: 'Reading the transcript' }, 5, 35);
        tr = await uapTranscript(chId, it, { auto: true });
        // no captions: a description that is already there still gets its related videos, disclaimer and hashtags
        if (!tr && (g.desc || g.tags || !g.parts.some(p => ['related', 'hashtags', 'disclaimer'].includes(p)))) throw Object.assign(new Error('ट्रांसक्रिप्ट नहीं मिली'), { code: 'notr' });
      }
      if (tr) { it.transcript = tr; it.trSnippet = String(tr).slice(0, 8000); }
      for (let k = 0; ; k++) {
        if (tr) job?.step({ hi: 'वीडियो की बातों से लिख रहा है', en: 'Writing from what the video says' }, 35, 80);
        if (tr && (g.desc || g.tags || !ownText)) {
          await uapWriteSeo(chId, it, { fix: true }); // what he wrote (text, sources, licence, tags) is kept inside this call
          if (seoTitleComplete(sn.title || '', rec.kind)) { it.draft.title = sn.title; it.draft.keepTitle = true; } // his title stays
          
        } else {
          const want = tr ? g.parts.filter(p => ['hook', 'detail', 'chapters'].includes(p)) : [];
          const add = want.length ? await uapPatchParts(chId, it, want) : {};
          it.draft = { title: sn.title, keepTitle: true, alts: [], tags: [...(sn.tags || [])], hashtags: uapAutoHashtags(it), body: '', by: want.length ? 'AI (parts only)' : 'No AI', at: Date.now() };
          SSIRO_DescKeep.apply(it, add, { only: want });
          it.st.seo = 'done';
        }
        const fresh = it.draft.keep ? [it.draft.keep.add.hook, it.draft.keep.add.detail].filter(Boolean).join('\n') : it.draft.body;
        if (!tooAlike(fresh)) { it._fresh = fresh; break; }
        if (k >= 1) throw Object.assign(new Error('लिखा हुआ दूसरे वीडियो जैसा था, इसलिए नहीं लगाया'), { code: 'incomplete' });
      }
      it.draft.weak = [...(g.desc ? ['Description'] : []), ...(g.tags ? ['Tags'] : []), ...g.parts];
      const same = (x) => String(x || '').replace(/\s+/g, ' ').trim();
      if (same(uapFullDescription(chId, it)) === same(sn.description) && same(it.draft.tags.join()) === same((sn.tags || []).join())) { // nothing could be added: no empty update
        rec.fin = Date.now(); rec.g = { desc: false, tags: false, parts: [] }; job?.done({ hi: 'जोड़ने लायक कुछ नहीं', en: 'Nothing to add' }); return { skip: true };
      }
      job?.step({ hi: 'पॉलिसी जाँच और YouTube पर अपडेट', en: 'Policy check, then YouTube' }, 80, 98);
      await tx('old', 'readwrite', s => s.put({ at: Date.now(), ch: chId, id: rec.id, snippet: { title: sn.title, description: sn.description || '', tags: sn.tags || [], categoryId: sn.categoryId || '27', defaultLanguage: sn.defaultLanguage || '', defaultAudioLanguage: sn.defaultAudioLanguage || '' } }, rec.id));
      await uapApplyMeta(chId, it, { auto: true, allowPublic: true }); // throws unless YouTube accepted the update
      if (it._fresh) S.recent = [String(it._fresh).slice(0, 900), ...(S.recent || [])].slice(0, 25);
      rec.done = rec.fin = Date.now(); rec.hold = 0; rec.why = ''; rec.g = { desc: false, tags: false, parts: [] };
      note('seo', { ch: chId, id: rec.id, t: it.title, d: g.desc, tg: g.tags });
      S.lastWrite = Date.now(); save();
      job?.done({ hi: 'YouTube पर अपडेट हुआ', en: 'Updated on YouTube' });
      return { ok: true, title: it.title };
    } catch (e) { job?.fail(String(e.message || e).slice(0, 90)); throw e; }
  }
  async function undo(id) {
    const o = await tx('old', 'readonly', s => s.get(id));
    if (!o) throw new Error('पुराना रिकॉर्ड इस डिवाइस पर नहीं है');
    const sn = { ...o.snippet }; ['defaultLanguage', 'defaultAudioLanguage'].forEach(k => { if (!sn[k]) delete sn[k]; });
    await uapApi(o.ch, 'PUT', 'videos', { params: { part: 'snippet' }, body: { id, snippet: sn }, cost: 50 });
    const r = (await inv(o.ch)).v[id]; if (r) { r.done = 0; r.no = Date.now(); r.why = 'आपने वापस किया'; await putInv(o.ch); } // never filled again by itself
    const e = S.events.find(x => x.k === 'seo' && x.id === id); if (e) e.undone = true; save();
  }

  // ---------- safety brake: YouTube says no → stop, never push on ----------
  // 403 without a quota reason = no permission, blocked or restricted. One is enough. Other refusals: five in a row.
  function refused(chId, e) {
    const r = `${e.reason || ''} ${e.message || ''}`;
    if (/quota|rateLimit|userRateLimit/i.test(r)) return false;
    const hard = e.status === 403 || /suspend|terminated|forbidden|closed|blocked/i.test(e.reason || '');
    S.bad = e.status >= 400 ? (S.bad || 0) + 1 : 0;
    if (!hard && S.bad < 5) { save(); return false; }
    S.brake = { ch: chId, at: Date.now(), why: String(e.message || e.reason || e.status).slice(0, 160) }; S.bad = 0; save(); paint();
    return true;
  }
  // first days go slowly, so he can read the first results: 5 a day for 3 days, 15 until day 7 (his own choice of speed goes first)
  function ramp(chId) {
    const c = cfg(chId); if (c.set) return c.perDay;
    const d = (Date.now() - (c.startAt || Date.now())) / 86400000;
    return Math.min(c.perDay, d < 3 ? 5 : d < 7 ? 15 : 50);
  }

  // ---------- 3. the 24x7 job ----------
  let turn = 0;
  function nextWhy() { // '' = there is work now, else why it rests
    const ids = active();
    if (!ids.length) return 'बंद है';
    if (S.brake) return '⚠ YouTube ने मना किया, काम रोका';
    const inn = ids.filter(login);
    if (!inn.length) return '⚠ Google लॉगिन चाहिए';
    if (inn.some(id => !INV[id] || Date.now() - (INV[id].at || 0) > INV_MS)) return '';
    if (inn.some(planDue)) return '';
    if (!inn.some(id => dueList(id).length)) return inn.some(id => openList(id).length) ? 'बाकी वीडियो बाद में दोबारा जाँचे जाएँगे' : 'सब पूरा, आराम';
    const T = target(ids), d = doneToday();
    if (d >= T.n) return `आज का काम पूरा (${d}/${T.n})`;
    if (Date.now() - S.lastWrite < gapMs() - 20000) return `अगला वीडियो ${hm(S.lastWrite + gapMs())}`;
    if (window.SSIRO_Quota && !inn.some(id => dueList(id).some(r => SSIRO_Quota.canSpend(costOf(r), 'background')))) return `YouTube कोटा ${SSIRO_Quota.resetText()} के बाद`;
    return '';
  }
  const planTried = {};
  function planDue(chId) {
    const P = window.SSIRO_PLM; if (!P || !P.MEM[chId]?.loaded) return false;
    if (P.UI.busy[chId] || Date.now() - (planTried[chId] || 0) < PLAN_MS) return false;
    const s = playlistState(chId);
    return s.s === 'plan' || (s.s === 'approve' && Date.now() - P.MEM[chId].plan.at > PLAN_MS);
  }
  async function run() {
    const ids = active().filter(login);
    if (!ids.length) return { ok: false, msg: 'Google लॉगिन चाहिए' };
    if (S.brake) return { ok: false, msg: 'YouTube ने मना किया, काम रोका' };
    UAP_BG++; // counts on the background share of the quota, live streams stay safe
    try {
      for (const id of ids) {
        const x = await inv(id);
        if (Date.now() - (x.at || 0) > INV_MS) { const n = await takeStock(id); setNote(id, ''); return `${title(id)}: ${nf(INV[id].total)} वीडियो जाँचे, ${nf(n)} अधूरे`; }
      }
      for (const id of ids) {
        if (!planDue(id)) continue;
        planTried[id] = Date.now();
        await SSIRO_PLM.makePlan(id);
        const s = playlistState(id); paint();
        if (s.s === 'approve') return `${title(id)}: प्लेलिस्ट का प्लान तैयार, आपकी मंज़ूरी चाहिए`;
        return `${title(id)}: प्लेलिस्ट का प्लान अभी नहीं बना`;
      }
      const why = nextWhy(); if (why) return why;
      for (let k = 0; k < ids.length; k++) {
        const chId = ids[(turn + k) % ids.length], list = dueList(chId);
        if (!list.length) continue;
        turn = (turn + k + 1) % ids.length;
        let tried = 0;
        for (const rec of list) {
          if (tried >= 4) break;
          if (window.SSIRO_Quota && !SSIRO_Quota.canSpend(costOf(rec), 'background')) continue; // a cheaper video may still fit today
          try {
            const r = await fillOne(chId, rec); S.bad = 0;
            await putInv(chId); setNote(chId, ''); paint();
            if (r.skip) continue;
            saveState();
            return `✓ ${r.title.slice(0, 60)} · आज ${doneToday()}/${target().n}`;
          } catch (e) {
            const m = String(e.message || e);
            if (e.code === 'quota') return m;
            if (e.code === 'nologin' || e.status === 401) { setNote(chId, 'login'); return { ok: false, msg: 'Google लॉगिन चाहिए' }; }
            if (e.status && refused(chId, e)) return { ok: false, msg: `YouTube ने मना किया, काम रोका: ${m.slice(0, 80)}` };
            if (/AI उपलब्ध नहीं/.test(m)) { setNote(chId, 'ai'); return { ok: false, msg: m }; }
            tried++;
            if (e.code === 'notr') { rec.noTr = (rec.noTr || 0) + 1; hold(rec, rec.noTr > 1 ? 30 : 7, m); }
            else hold(rec, (rec.tries || 0) >= 2 ? 30 : 2, m);
            await putInv(chId);
          }
        }
        if (tried) return `${title(chId)}: ${tried} वीडियो अभी नहीं हो पाए, बाद में फिर`;
      }
      return 'सब पूरा, आराम';
    } finally { UAP_BG = Math.max(0, UAP_BG - 1); paint(); }
  }
  function setNote(chId, why) { if ((S.note[chId] || '') !== why) { if (why) S.note[chId] = why; else delete S.note[chId]; save(); } }

  // other tools report what they really finished (Playlist Manager calls this after YouTube's OK)
  function note(k, o = {}) {
    const last = S.events[S.events.length - 1];
    if (k !== 'seo' && last && last.k === k && last.ch === o.ch && Date.now() - last.at < 3600000 && istDay(last.at) === istDay() && last.at > S.briefAt) { last.n = (last.n || 1) + 1; last.at = Date.now(); }
    else S.events.push({ at: Date.now(), k, ...o, t: String(o.t || '').slice(0, 100) });
    S.events = S.events.filter(e => Date.now() - e.at < 45 * 86400000).slice(-900);
    save(); paint();
    if (S.voice === 'each') { clearTimeout(eachT); eachT = setTimeout(() => brief({ each: true }), 45000); }
  }
  let eachT = null;

  // ---------- 4. briefing: built from the recorded events only, never written by AI ----------
  function needs() {
    const o = [];
    if (S.brake) o.push({ k: 'brake', go: 'resume', en: `Stopped: YouTube refused a change (${S.brake.why}). Check YouTube Studio first`, hi: 'यूट्यूब ने एक बदलाव मना किया, इसलिए मैंने सारा काम रोक दिया है। पहले यूट्यूब स्टूडियो में देख लें' });
    active().forEach(id => {
      const nm = title(id);
      if (!login(id) || S.note[id] === 'login') o.push({ k: 'login:' + id, go: 'login', en: `${nm}: sign in to Google again`, hi: `${nm} का गूगल लॉगिन दोबारा करना है, उसके बिना काम रुका है` });
      else if (S.note[id] === 'ai') o.push({ k: 'ai', go: 'autopilot', en: 'No AI key is working', hi: 'कोई ए आई की नहीं चल रही, नई की जोड़नी है' });
      const p = playlistState(id);
      if (p.s === 'approve') o.push({ k: 'plan:' + id, go: 'playlists', ch: id, en: `${nm}: approve the playlist plan (${p.n} changes)`, hi: `${nm} की प्लेलिस्ट का प्लान तैयार है, आपकी मंज़ूरी चाहिए` });
      let cm = 0; try { cm = SSIRO_Community.brief(id); } catch (e) {}
      if (cm) o.push({ k: 'cm:' + id, go: 'repurpose', ch: id, en: `${nm}: ${cm} community posts are ready to schedule`, hi: `${nm} की ${cm} कम्युनिटी पोस्ट तैयार हैं, एक बार बैठकर यूट्यूब पर शेड्यूल कर दें` });
      const nt = openList(id).filter(r => r.noTr).length;
      if (nt) o.push({ k: 'notr:' + id, quiet: true, en: `${nm}: ${nt} videos have no captions, so nothing was written`, hi: `${nm} के ${nt} वीडियो में कैप्शन नहीं मिले, उनमें कुछ नहीं लिखा` });
    });
    return o;
  }
  function briefText({ since = S.briefAt, all = false } = {}) {
    const ids = active(), ev = S.events.filter(e => e.at > since && !e.undone);
    // new uploads handled by Upload Autopilot since then (its own confirmed log)
    const up = {}; chans().forEach(c => (state.uploadPilot?.channels?.[c.id]?.log || []).forEach(e => { if (e.at > since && e.auto && ['schedule', 'thumb'].includes(e.kind) && !e.undone) up[e.kind] = (up[e.kind] || 0) + 1; }));
    const by = {}; ev.forEach(e => { const b = by[e.ch] = by[e.ch] || {}; b[e.k] = (b[e.k] || 0) + (e.n || 1); });
    const parts = [];
    Object.entries(by).forEach(([id, b]) => {
      const w = [];
      if (b.seo) w.push(`${b.seo} वीडियो के डिस्क्रिप्शन और टैग पूरे किए`);
      if (b.credit) w.push(`${b.credit} वीडियो में फ़ोटो के क्रेडिट जोड़े या सुधारे`);
      if (b.pl_add) w.push(`${b.pl_add} वीडियो सही प्लेलिस्ट में रखे`);
      if (b.pl_remove) w.push(`${b.pl_remove} वीडियो गलत प्लेलिस्ट से हटाए`);
      if (b.pl_create) w.push(`${b.pl_create} नई प्लेलिस्ट बनाई`);
      if (b.pl_delete) w.push(`${b.pl_delete} पुरानी प्लेलिस्ट हटाई`);
      if (b.pl_update) w.push(`${b.pl_update} प्लेलिस्ट का नाम सुधारा`);
      if (w.length) parts.push(`${title(id)} पर ${w.join(', ')}।`);
    });
    if (up.schedule) parts.push(`${up.schedule} नए वीडियो शेड्यूल किए।`);
    const did = parts.length > 0;
    const nd = needs().filter(x => !x.quiet && (all || !(Date.now() - (S.needsSaid[x.k] || 0) < 12 * 3600000)));
    if (!did && all) parts.push('पिछली बार के बाद कोई नया काम नहीं हुआ।');
    const D = daysLeft();
    if ((did || all) && ids.length && ids.every(id => INV[id]?.at)) {
      if (D.left) parts.push(`अभी ${nf(D.left).replace(/,/g, '')} वीडियो बाकी हैं${D.total ? `, रोज़ PC चले तो करीब ${D.total} दिन और लगेंगे` : ''}।`);
      else if (!D.plOps && !needs().some(x => !x.quiet)) parts.push('सब काम पूरा है, अब मैं आराम से सो रहा हूँ।');
    }
    nd.forEach(x => parts.push(x.hi + '।'));
    return { text: parts.join(' '), has: did || nd.length > 0, nd };
  }
  // never talk over a live stream: quiet in his live time (15 min before to 3 h 15 min after)
  function onAir() {
    const now = new Date(Date.now() + 5.5 * 3600000), m = now.getUTCHours() * 60 + now.getUTCMinutes();
    return active().some(id => { const [h, mm] = String(uapCh(id).liveTime || '20:45').split(':').map(Number); const d = (m - (h * 60 + mm) + 1440) % 1440; return d <= 195 || d >= 1425; });
  }
  let waitTap = false;
  function say(text) {
    const M = window.SSIRO_MANAGER; if (!M || !M.speak) return false;
    if (!isExe() && navigator.userActivation && !navigator.userActivation.hasBeenActive) return false; // browsers stay silent until the first tap
    M.speak(text); return true;
  }
  function brief({ force = false, each = false, short = false } = {}) {
    if (!active().length && !force) return false;
    if (!force && (S.voice === 'off' || onAir())) return false;
    if (!force && !each && Date.now() - S.briefAt < BRIEF_GAP) return false;
    if (!force && window.SSIRO_24x7 && !SSIRO_24x7.isLeader()) return false; // one window speaks
    const b = briefText({ all: force });
    if (!b.has && !force) return false; // nothing happened, nothing needed: silence
    const h = new Date(Date.now() + 5.5 * 3600000).getUTCHours();
    const text = each || short ? b.text : `${h < 12 ? 'सुप्रभात' : 'नमस्ते'}। ${b.text}`;
    if (!say(text)) {
      if (!waitTap) { waitTap = true; const go = () => { waitTap = false; document.removeEventListener('pointerdown', go, true); document.removeEventListener('keydown', go, true); setTimeout(() => brief({ force, each }), 300); }; document.addEventListener('pointerdown', go, true); document.addEventListener('keydown', go, true); }
      return false;
    }
    S.lastBrief = { at: Date.now(), text }; S.briefAt = Date.now(); b.nd.forEach(x => { S.needsSaid[x.k] = Date.now(); });
    save(); paint();
    return true;
  }
  // he is back: window opened again, first touch after a break, or the desktop app saw the PC unlock / wake
  let seen = Date.now(), hiddenAt = 0;
  const back = () => setTimeout(() => brief(), 1500);
  const touch = () => { const was = seen; seen = Date.now(); if (seen - was > AWAY_MS) back(); };
  ['pointerdown', 'keydown', 'pointermove', 'wheel'].forEach(t => document.addEventListener(t, touch, { passive: true, capture: true }));
  document.addEventListener('visibilitychange', () => { if (document.hidden) { hiddenAt = Date.now(); return; } if (hiddenAt && Date.now() - hiddenAt > 10 * 60000) back(); hiddenAt = 0; seen = Date.now(); });
  window.addEventListener('ssiro-user-back', () => { seen = Date.now(); back(); });
  // regular updates: he is at the PC (desktop app tells it, also from the tray; in a browser: touched the app in the last 5 min)
  const regular = () => { if (S.voice === 'regular' && active().length && Date.now() - S.briefAt > REGULAR_MS && S.events.some(e => e.at > S.briefAt && !e.undone)) brief({ short: true }); };
  window.addEventListener('ssiro-user-here', regular);
  setInterval(() => { if (Date.now() - seen < 5 * 60000 && !document.hidden) regular(); }, 5 * 60000);

  // ---------- desktop app: does it start with Windows? ----------
  const DESK = { auto: null, asked: false };
  async function desk(set) {
    if (!isExe()) return;
    try {
      const r = await fetch('/__ssiro_desktop/' + (set === undefined ? 'info' : 'autostart'), set === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ on: set }) });
      const j = r.ok ? await r.json() : {}; DESK.auto = typeof j.autostart === 'boolean' ? j.autostart : null;
    } catch (e) { DESK.auto = null; }
    DESK.asked = true; paint();
  }
  setTimeout(() => desk(), 4000);

  // ---------- card ----------
  const ic = (n) => `<i data-lucide="${n}" class="w-4 h-4"></i>`;
  const iconBtn = (act, icon, label, cls = '') => `<button type="button" class="ak-btn wk-ic ${cls}" data-wk="${act}" title="${label}" aria-label="${label}">${ic(icon)}</button>`;
  let pick = '', openSet = false;
  function cardHtml() {
    const list = chans(); if (!list.length) return '';
    if (!list.some(c => c.id === pick)) pick = active()[0] || state.selectedChannel || list[0].id;
    const on = isOn(pick), x = INV[pick], ids = active();
    if (!x) inv(pick).then(paint).catch(() => {});
    const open = openList(pick), total = x?.total || 0, full = Math.max(0, total - open.length);
    const why = on ? nextWhy() : '';
    const R = window.SSIRO_24x7, runs = R && R.running() === 'worker';
    const nd = needs().filter(n => on || !n.ch), hard = nd.some(n => ['login', 'autopilot', 'resume'].includes(n.go));
    const paused = R && R.paused();
    const other = on && R && !R.bgAllowed() && !paused;
    const pill = !on ? ['none', 'Off'] : hard ? ['bad', 'Needs you'] : paused ? ['warn', 'Paused'] : other ? ['none', navigator.onLine ? 'Other device' : 'Offline'] : runs ? ['ok', 'Working'] : why ? ['none', 'Sleeping'] : ['ok', 'On'];
    const T = target(ids.length ? ids : [pick]), D = on ? daysLeft() : null, p = playlistState(pick);
    const plTxt = { run: `${nf(p.left || 0)} left`, paused: 'Paused', done: 'Organised', approve: 'Approve plan', plan: on ? 'Planning soon' : '—', none: '—' }[p.s];
    const stat = (b, s) => `<div class="wk-stat"><b>${b}</b><span>${s}</span></div>`;
    const recent = S.events.filter(e => e.ch === pick && e.k === 'seo').slice(-6).reverse();
    return `<div id="ssiroWorkerCard" class="bento-card p-4 space-y-3">
      <div class="ak-head">
        <div class="ak-title">Channel Worker <span class="ak-pill is-${pill[0]}"><span></span>${pill[1]}</span></div>
        <div class="wk-acts">${iconBtn('say', 'volume-2', 'Speak briefing')}${iconBtn('set', 'settings-2', 'Settings')}${iconBtn(on ? 'stop' : 'start', on ? 'pause' : 'play', on ? 'Pause' : 'Start', on ? '' : 'ak-btn-green')}</div>
      </div>
      ${list.length > 1 ? `<div class="wk-chips">${list.map(c => `<button type="button" data-wk="ch" data-ch="${esc(c.id)}" class="wk-chip ${c.id === pick ? 'is-on' : ''}">${isOn(c.id) ? '<i></i>' : ''}${esc(c.title)}</button>`).join('')}</div>` : ''}
      ${total ? `<div><div class="wk-line"><span>Videos complete</span><b>${nf(full)} / ${nf(total)}</b></div><div class="ak-meter-bar wk-bar"><div class="bg-emerald-500" style="width:${(full / total * 100).toFixed(1)}%"></div></div></div>` : `<div class="ak-sub">${on ? 'Reading the channel…' : 'Start करते ही पूरा चैनल जाँचेगा'}</div>`}
      <div class="wk-stats">${stat(`${doneToday()} / ${T.n}`, 'Today')}${stat(x?.at ? nf(open.length) : '—', 'Left')}${stat(D && D.total != null && x?.at ? `~${nf(D.total)}` : '—', 'Days')}${stat(esc(plTxt), 'Playlists')}</div>
      ${on && why && !hard ? `<div class="ak-sub">${esc(why)}</div>` : ''}
      ${nd.map(n => `<div class="wk-need"><span>${esc(n.en)}</span>${n.go ? `<button type="button" class="ak-btn ak-btn-sm wk-ic" data-wk="go" data-go="${n.go}" data-ch="${esc(n.ch || '')}" title="${n.go === 'resume' ? 'Resume' : 'Open'}" aria-label="${n.go === 'resume' ? 'Resume' : 'Open'}">${ic(n.go === 'resume' ? 'play' : 'arrow-right')}</button>` : ''}</div>`).join('')}
      ${on && !loginLasts(pick) && login(pick) ? '<div class="wk-need"><span>This Google sign-in may end after an hour</span></div>' : ''}
      ${openSet ? `<div class="wk-set">
        <label><span>Videos per day</span><select data-wk-set="perDay" class="ak-sel">${SPEEDS.map(n => `<option value="${n}" ${cfg(pick).perDay === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <label><span>Voice</span><select data-wk-set="voice" class="ak-sel">${[['regular', 'Regular updates'], ['back', 'When I return'], ['each', 'After each job'], ['off', 'Off']].map(([v, l]) => `<option value="${v}" ${S.voice === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        ${DESK.auto !== null ? `<label><span>Start with PC</span><select data-wk-set="auto" class="ak-sel"><option value="1" ${DESK.auto ? 'selected' : ''}>On</option><option value="0" ${DESK.auto ? '' : 'selected'}>Off</option></select></label>` : ''}
      </div>` : ''}
      ${isExe() && DESK.asked && DESK.auto === null ? '<div class="wk-need"><span>Install the new PC app: it starts with Windows by itself</span></div>' : ''}
      ${S.lastBrief ? `<div class="wk-brief"><span>${hm(S.lastBrief.at)}</span>${esc(S.lastBrief.text)}</div>` : ''}
      ${auditHtml(pick)}
      ${recent.length ? `<details class="ak-fold"><summary>Recent work</summary><ul class="wk-rec">${recent.map(e => `<li class="${e.undone ? 'is-off' : ''}"><span>${esc(e.t)}</span>${e.undone ? '' : `<button type="button" class="ak-btn ak-btn-sm wk-ic" data-wk="undo" data-id="${esc(e.id)}" title="Undo" aria-label="Undo">${ic('undo-2')}</button>`}</li>`).join('')}</ul></details>` : ''}
      ${typeof helpToggle === 'function' ? helpToggle('worker', '<ul class="fa-bullets"><li>आपका लिखा हुआ, सोर्स और लाइसेंस नहीं हटाता, सिर्फ़ जो नहीं है वह जोड़ता है</li><li>कीवर्ड वाली शुरुआत, टाइमस्टैम्प, Related Videos, टैग और हैशटैग वीडियो की ट्रांसक्रिप्ट से</li><li>टाइटल और थंबनेल नहीं बदलता</li><li>ट्रांसक्रिप्ट न मिले तो नई बात नहीं लिखता</li><li>प्लेलिस्ट का प्लान बनाकर आपसे एक बार मंज़ूरी लेता है</li><li>40 मिनट तक के वीडियो Gemini सुनकर पढ़ता है, उसमें YouTube कोटा नहीं लगता; लंबी लाइव कैप्शन से</li><li>दिन की गिनती YouTube कोटे से तय होती है, बचा काम अगले दिन अपने-आप</li><li>पहले 3 दिन रोज़ 5, फिर हफ़्ते तक 15 वीडियो, ताकि आप नतीजे पढ़ सकें</li><li>YouTube मना करे तो सारा काम तुरंत रुकता है</li><li>लाइव के समय आवाज़ नहीं करता</li><li>यह चालू रहे तब तक Daily Fix रुका रहता है</li></ul>', 'How it works') : ''}
    </div>`;
  }
  let paintT = null;
  function paint() {
    clearTimeout(paintT);
    paintT = setTimeout(() => {
      const el = document.getElementById('ssiroWorkerCard'); if (!el || el.contains(document.activeElement) && document.activeElement.tagName === 'SELECT') return;
      const w = document.createElement('div'); w.innerHTML = cardHtml();
      const keep = [...el.querySelectorAll('details')].map(d => d.open);
      if (!w.firstElementChild) return;
      [...w.querySelectorAll('details')].forEach((d, i) => { if (keep[i]) d.open = true; });
      el.replaceWith(w.firstElementChild);
      try { window.lucide && lucide.createIcons(); } catch (e) {}
    }, 150);
  }
  // background AI calls a day must cover the chosen number (about 4 per video)
  function aiRoom() { try { const need = Math.max(0, ...active().map(id => cfg(id).perDay)) * 4 + 40; if (SSIRO_24x7.aiUsage().budget < need) SSIRO_24x7.setAiBudget(need); } catch (e) {} }
  // daily record: what was really done each day (kept 45 days)
  function auditHtml(chId) {
    const d = {};
    S.events.filter(e => e.ch === chId && !e.undone).forEach(e => { const k = istDay(e.at), x = d[k] = d[k] || { v: 0, p: 0 }; if (e.k === 'seo') x.v++; else x.p += e.n || 1; });
    const days = Object.keys(d).sort().reverse(); if (!days.length) return '';
    const sum = days.reduce((a, k) => ({ v: a.v + d[k].v, p: a.p + d[k].p }), { v: 0, p: 0 });
    const lbl = (k) => new Date(k + 'T12:00:00+05:30').toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short' });
    return `<details class="ak-fold"><summary>Work record <span>${nf(sum.v)} videos · ${nf(sum.p)} playlist changes</span></summary><ul class="wk-rec">${days.slice(0, 30).map(k => `<li><span>${lbl(k)}</span><b>${nf(d[k].v)} videos · ${nf(d[k].p)} playlist</b></li>`).join('')}</ul></details>`;
  }
  function start(chId) {
    if (!login(chId)) { toast('पहले इस चैनल पर Google लॉगिन करें', 'error'); return; }
    if (!confirm(`${title(chId)}\n\nजिन पब्लिक वीडियो के डिस्क्रिप्शन या टैग अधूरे हैं, उन्हें रोज़ थोड़ा-थोड़ा अपने-आप पूरा करे?\n\n• आपका लिखा हुआ, सोर्स और लाइसेंस नहीं हटेगा\n• टाइटल और थंबनेल नहीं बदलेंगे\n• हर बदलाव Undo हो सकता है\n• प्लेलिस्ट आपकी मंज़ूरी के बाद ही बदलेंगी`)) return;
    const c = cfg(chId); c.on = true; c.startAt = c.startAt || Date.now(); uapCh(chId).paused = false;
    if (!S.briefAt) S.briefAt = Date.now();
    aiRoom();
    save(); saveState(); paint();
    if (window.SSIRO_24x7) { if (SSIRO_24x7.paused()) SSIRO_24x7.setPaused(false); SSIRO_24x7.runNow('worker'); }
  }
  document.addEventListener('click', async (e) => {
    const b = e.target.closest?.('[data-wk]'); if (!b) return;
    const a = b.getAttribute('data-wk');
    if (a === 'ch') { pick = b.getAttribute('data-ch'); paint(); }
    else if (a === 'start') start(pick);
    else if (a === 'stop') { cfg(pick).on = false; saveState(); paint(); }
    else if (a === 'set') { openSet = !openSet; paint(); }
    else if (a === 'say') brief({ force: true });
    else if (a === 'go') {
      const go = b.getAttribute('data-go');
      if (go === 'resume') { if (confirm('YouTube Studio में कोई चेतावनी नहीं है, यह देख लिया?\n\nOK दबाने पर काम फिर शुरू होगा।')) { S.brake = null; S.bad = 0; save(); paint(); } return; }
      if (go === 'login') { try { openChannelConnectModal(); } catch (er) {} return; }
      if (go === 'repurpose') { try { SSIRO_Community.setView('plan'); const c = b.getAttribute('data-ch'); if (c && c !== state.selectedChannel) switchToSavedChannel(c); } catch (er) {} }
      if (go === 'playlists') { try { const c = JSON.parse(localStorage.getItem('ssiro_plm_cfg') || '{}'); c.ch = b.getAttribute('data-ch'); localStorage.setItem('ssiro_plm_cfg', JSON.stringify(c)); } catch (er) {} }
      state.activeTab = go; renderAll();
    } else if (a === 'undo') {
      if (!confirm('यह बदलाव वापस करें? YouTube पर पुराना डिस्क्रिप्शन और टैग लौट आएगा।')) return;
      b.disabled = true;
      try { await undo(b.getAttribute('data-id')); toast('वापस कर दिया'); } catch (er) { toast(er.message, 'error'); }
      paint();
    }
  });
  document.addEventListener('change', (e) => {
    const k = e.target?.getAttribute?.('data-wk-set'); if (!k) return;
    if (k === 'perDay') { const c = cfg(pick); c.perDay = Number(e.target.value); c.set = 1; aiRoom(); saveState(); } else if (k === 'voice') { S.voice = e.target.value; save(); } else if (k === 'auto') desk(e.target.value === '1');
    e.target.blur(); paint();
  });
  window.addEventListener('ssiro24x7', paint);
  setInterval(paint, 60000);

  if (window.SSIRO_24x7) SSIRO_24x7.register('worker', {
    label: { hi: 'Channel Worker (अधूरे डिस्क्रिप्शन और टैग)', en: 'Channel Worker (incomplete descriptions and tags)' },
    everyMin: 5, firstDelayMin: 0.5, ai: true, when: () => nextWhy() || true, run
  });
  // after a restart: read the saved lists first, then greet with what was done since the last briefing
  const boot = () => { if (!window.__tabReady || (typeof VAULT_READY !== 'undefined' && !VAULT_READY)) return setTimeout(boot, 2000); Promise.all(active().map(id => inv(id).catch(() => {}))).then(() => { if (active().length) aiRoom(); paint(); setTimeout(() => brief(), 12000); }); };
  setTimeout(boot, 3000);

  window.SSIRO_Worker = {
    cardHtml, paint, note, brief, start, undo, run, on: isOn, active, inventory: inv, takeStock, target, daysLeft, needs, briefText, nextWhy, onAir, fillOne, refused, braked: () => S.brake || null,
    // Daily Fix waits while this channel still has unfinished videos, so one channel never gets two lines of edits
    holdsFix: (chId) => isOn(chId) && (!INV[chId]?.at || dueList(chId).length > 0),
    pool: (chId) => Object.values(INV[chId]?.v || {}).filter(r => r.pub).map(r => ({ id: r.id, title: r.t, views: r.vw, type: r.kind === 'short' ? 'Short' : 'Video', tags: [] })),
    _test: { tooAlike, gapsOf, S: () => S, INV, dueList, openList }
  };
})();
