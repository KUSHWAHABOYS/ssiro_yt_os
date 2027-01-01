// ============================================================================
// SSIRO YT OS — PLAYLIST MANAGER v2 (v239)
// Goal: a few clean playlists per channel, every public video in the ONE that fits it best.
//   • Long videos → at most N topic playlists (AI designs the topics once from the channel itself).
//   • Real live streams (YouTube's own Live list) → their own topic-wise Live playlists.   • All Shorts → ONE Shorts playlist.
//   • 24x7 (PC first): misplaced videos are moved to their best playlist, empty playlists are deleted by themselves.
//   • Every other playlist of the channel is merged into these and removed — only after he confirms.
// YouTube is the source of truth: every plan starts from a fresh read of the channel, existing playlists
// are reused (by the saved id, the same title, or the most shared videos), so a second device never makes
// duplicates. The "brain" (topics, which playlist each video belongs to, new-upload log, approved goal)
// travels with Drive Sync, so phone and PC continue each other's work instead of starting again.
// Safety: login checked against this exact channel before any write; backup before every edit/delete;
// nothing is created, renamed or deleted until he approves the plan (Auto-add only adds new uploads).
// ============================================================================
(function () {
  'use strict';
  const CFG_LS = 'ssiro_plm_cfg';
  const PLB = 'ssiro_plm_brain';
  const UNIT_WRITE = 50;
  const KINDS = { video: 'Video', stream: 'Live', short: 'Shorts' };
  const ACTS = { create: 'Create', edit: 'Edit', merge: 'Merge', delete: 'Delete', keep: 'Keep' };

  const esc = (s) => (typeof escapeHtml === 'function' ? escapeHtml(String(s ?? '')) : String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const toast = (m, t) => { try { showToast(m, t); } catch (e) {} };
  const log = (m, tone) => { try { addLog('Playlist Manager', m, tone || 'emerald'); } catch (e) {} };
  const nf = (n) => Math.round(Number(n) || 0).toLocaleString('en-IN');
  const thumb = (vid) => `https://i.ytimg.com/vi/${encodeURIComponent(vid)}/mqdefault.jpg`;
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const when = (t) => new Date(t).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const ago = (t) => { const s = Math.max(0, (Date.now() - t) / 1000); return s < 90 ? 'now' : s < 3600 ? Math.round(s / 60) + 'm' : s < 86400 ? Math.round(s / 3600) + 'h' : Math.round(s / 86400) + 'd'; };
  const devId = () => { try { return syncDevId(); } catch (e) { return 'dev'; } };
  const normT = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();

  // ---------- settings (small, synced) ----------
  function cfg() {
    let c = {};
    try { c = JSON.parse(localStorage.getItem(CFG_LS) || '{}') || {}; } catch (e) {}
    c = Object.assign({ del: true, privacy: 'public', ch: '', budget: 2500, auto: true, maxPl: 12 }, c);
    c.maxPl = [10, 12, 15].includes(Number(c.maxPl)) ? Number(c.maxPl) : 12;
    return c;
  }
  function setCfg(patch) { const c = Object.assign(cfg(), patch); try { localStorage.setItem(CFG_LS, JSON.stringify(c)); } catch (e) {} return c; }

  // ---------- own daily YouTube budget (rest of the quota stays for the other tools) ----------
  const SPEND_LS = 'ssiro_plm_spend';
  const qDay = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' }); // YouTube quota day
  function spendObj() { let o = null; try { o = JSON.parse(localStorage.getItem(SPEND_LS) || 'null'); } catch (e) {} return (o && o.day === qDay()) ? o : { day: qDay(), units: 0 }; }
  function addSpend(n) { const o = spendObj(); o.units += Number(n) || 0; try { localStorage.setItem(SPEND_LS, JSON.stringify(o)); } catch (e) {} }
  const spentToday = () => spendObj().units;
  const budgetLeft = () => Math.max(0, cfg().budget - spentToday());
  const resetTxt = () => (window.SSIRO_Quota ? SSIRO_Quota.resetText() : 'कल');

  // ---------- the brain: small, per channel, travels with Drive Sync (phone ⇄ PC) ----------
  function brainAll() { try { const o = JSON.parse(localStorage.getItem(PLB) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
  function brain(chId) {
    const b = brainAll()[chId] || {};
    b.topics = Array.isArray(b.topics) ? b.topics : []; b.cls = b.cls || {}; b.seen = b.seen || {}; b.log = Array.isArray(b.log) ? b.log : []; b.tv = Number(b.tv) || 0;
    return b;
  }
  // read fresh → change → save (two jobs never overwrite each other's change)
  function editBrain(chId, fn) {
    const all = brainAll();
    const b = brain(chId);
    const r = fn(b);
    b.at = Date.now();
    all[chId] = b;
    try { localStorage.setItem(PLB, JSON.stringify(all)); } catch (e) {}
    try { if (typeof cloudSyncMarkDirty === 'function') cloudSyncMarkDirty(); } catch (e) {}
    return r;
  }
  let brT = null;
  function brainChanged() { clearTimeout(brT); brT = setTimeout(() => { if (!Object.values(UI.busy).some(Boolean)) rerender(); }, 400); }

  // ---------- big data (IndexedDB, per channel, this device only) ----------
  let dbP = null;
  function db() {
    if (dbP) return dbP;
    dbP = new Promise((res, rej) => {
      const q = indexedDB.open('ssiro_plm', 1);
      q.onupgradeneeded = () => q.result.createObjectStore('kv');
      q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error);
    });
    return dbP;
  }
  async function idbGet(k) {
    try { const d = await db(); return await new Promise((res) => { const q = d.transaction('kv', 'readonly').objectStore('kv').get(k); q.onsuccess = () => res(q.result ?? null); q.onerror = () => res(null); }); } catch (e) { return null; }
  }
  async function idbPut(k, v) {
    try { const d = await db(); await new Promise((res, rej) => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = res; t.onerror = () => rej(t.error); }); return true; } catch (e) { return false; }
  }

  const MEM = {};      // chId -> { data, plan, queue, backups, maint(lastCheck, err), loaded }
  const UI = { filter: 'all', busy: {}, msg: {}, open: {}, loading: {} };
  async function mem(chId) {
    if (MEM[chId]?.loaded) return MEM[chId];
    const [data, plan, queue, backups, maint] = await Promise.all([idbGet('ch:' + chId), idbGet('plan2:' + chId), idbGet('queue:' + chId), idbGet('bk:' + chId), idbGet('mt:' + chId)]);
    // v239: a queue left from the old planner (many small playlists) is stopped — the new plan replaces it
    if (queue && !queue.goalAt && !queue.restore && !queue.audit && queue.ops.some(o => !o.st)) { queue.ops.forEach(o => { if (!o.st) { o.st = 'skip'; o.err = 'old plan'; } }); queue.note = 'पुराना प्लान रोका — नया Plan बनाएँ'; idbPut('queue:' + chId, queue); }
    MEM[chId] = { data, plan, queue, backups: (backups || []).filter(x => Date.now() - (x.at || 0) < 30 * 86400000), // v253: old backups go by themselves after 30 days
      maint: maint || { lastCheck: 0 }, loaded: true };
    return MEM[chId];
  }
  const persist = (chId, part) => { const m = MEM[chId]; if (!m) return; const keyOf = { data: 'ch:', plan: 'plan2:', queue: 'queue:', backups: 'bk:', maint: 'mt:' }; return idbPut(keyOf[part] + chId, m[part]); };

  function chans() { return state.savedChannels || []; }
  function curCh() {
    const list = chans();
    const c = cfg().ch;
    if (c && list.some(x => x.id === c)) return c;
    if (list.some(x => x.id === state.selectedChannel)) return state.selectedChannel;
    return list[0]?.id || '';
  }
  const chTitle = (chId) => (chans().find(c => c.id === chId)?.title) || 'Channel';
  const hasLogin = (chId) => (typeof uapHasLogin === 'function' ? uapHasLogin(chId) : chId === state.selectedChannel && Boolean(state.oauth?.accessToken));
  function rerender() { if (state.activeTab === 'playlists') { try { renderAll(); } catch (e) {} } }

  // ---------- YouTube calls (per-channel token, counted by the quota manager) ----------
  let PLM_BG = 0; // >0 while the 24x7 job runs: its reads and writes count on the background quota lane
  async function yt(chId, method, path, opts = {}) {
    if (typeof uapApi !== 'function') throw new Error('YouTube module not loaded');
    const r = await uapApi(chId, method, path, PLM_BG > 0 && !(window.__ssiroUserWork > 0) ? { lane: 'background', ...opts } : opts);
    addSpend(opts.cost || 1);
    return r;
  }
  async function pageAll(chId, path, params, max = 4000) {
    const out = []; let tok = '';
    do {
      const r = await yt(chId, 'GET', path, { params: { ...params, maxResults: '50', ...(tok ? { pageToken: tok } : {}) }, cost: 1 });
      out.push(...(r.items || []));
      tok = r.nextPageToken || '';
    } while (tok && out.length < max);
    return out;
  }
  // YouTube's own Shorts / Live lists: null = could not read (then length / live details decide)
  async function idSet(chId, playlistId) {
    try { const it = await pageAll(chId, 'playlistItems', { part: 'contentDetails', playlistId }); return new Set(it.map(x => x.contentDetails?.videoId).filter(Boolean)); }
    catch (e) { return (e.status === 404 || /notFound/i.test(e.reason || e.message || '')) ? new Set() : null; }
  }
  async function inList(chId, playlistId, videoId) {
    try { const r = await yt(chId, 'GET', 'playlistItems', { params: { part: 'id', playlistId, videoId, maxResults: '1' }, cost: 1 }); return (r.items || [])[0]?.id || ''; }
    catch (e) { if (e.status === 404) return ''; throw e; }
  }
  const OWN_OK = {};
  async function verifyOwner(chId) {
    if (OWN_OK[chId] && Date.now() - OWN_OK[chId] < 3600000) return true;
    const r = await yt(chId, 'GET', 'channels', { params: { part: 'id', mine: 'true' }, cost: 1 });
    const id = r.items?.[0]?.id || '';
    if (id !== chId) throw Object.assign(new Error('यह लॉगिन इस चैनल का नहीं है — Connect से इसी चैनल पर दोबारा लॉगिन करें'), { code: 'owner' });
    OWN_OK[chId] = Date.now();
    return true;
  }

  // ======================= 1. SCAN (YouTube = truth) =======================
  async function scan(chId, { quiet = false } = {}) {
    if (UI.busy[chId]) return;
    if (!hasLogin(chId)) { if (!quiet) toast('इस चैनल पर Google लॉगिन नहीं है', 'error'); return; }
    UI.busy[chId] = 'scan'; UI.msg[chId] = ''; rerender();
    const job = (window.SSIRO_Progress && !quiet) ? SSIRO_Progress.begin({ hi: 'चैनल स्कैन हो रहा है', en: 'Scanning channel' }, { expectMs: 40000 }) : null;
    try {
      const m = await mem(chId);
      await verifyOwner(chId);
      job?.step({ hi: 'सभी वीडियो की लिस्ट', en: 'All uploads' }, 3, 30);
      const sfx = chId.slice(2);
      const upl = await pageAll(chId, 'playlistItems', { part: 'contentDetails', playlistId: 'UU' + sfx });
      const ids = [...new Set(upl.map(x => x.contentDetails?.videoId).filter(Boolean))];
      job?.step({ hi: 'वीडियो की जानकारी', en: 'Video details' }, 30, 55);
      const videos = {};
      for (let i = 0; i < ids.length; i += 50) {
        const r = await yt(chId, 'GET', 'videos', { params: { part: 'snippet,contentDetails,liveStreamingDetails,status', id: ids.slice(i, i + 50).join(',') }, cost: 1 });
        (r.items || []).forEach(v => {
          videos[v.id] = {
            t: v.snippet?.title || '', d: String(v.snippet?.description || '').slice(0, 300), tags: (v.snippet?.tags || []).slice(0, 8),
            dur: typeof parseIsoDurSec === 'function' ? parseIsoDurSec(v.contentDetails?.duration) : 0,
            live: Boolean(v.liveStreamingDetails?.actualStartTime), lbc: v.snippet?.liveBroadcastContent || 'none',
            pub: v.snippet?.publishedAt || '', priv: v.status?.privacyStatus || ''
          };
        });
      }
      job?.step({ hi: 'Shorts और Live पहचान', en: 'Finding Shorts and streams' }, 55, 70);
      const [shortSet, liveSet] = await Promise.all([idSet(chId, 'UUSH' + sfx), idSet(chId, 'UULV' + sfx)]);
      Object.entries(videos).forEach(([id, v]) => {
        // Live = only what YouTube lists as a live stream (a Premiere is a normal video)
        const isLive = liveSet ? liveSet.has(id) : v.live;
        const isShort = shortSet ? shortSet.has(id) || (!isLive && v.dur > 0 && v.dur <= 60) : (v.dur > 0 && v.dur <= 60);
        v.kind = isLive ? 'stream' : isShort ? 'short' : 'video';
      });
      job?.step({ hi: 'मौजूदा प्लेलिस्ट', en: 'Existing playlists' }, 70, 95);
      const pls = await pageAll(chId, 'playlists', { part: 'snippet,status,contentDetails', mine: 'true' }, 500);
      const playlists = [];
      for (const p of pls) {
        if (p.snippet?.channelId && p.snippet.channelId !== chId) continue;
        const items = (p.contentDetails?.itemCount || 0) ? await pageAll(chId, 'playlistItems', { part: 'snippet,contentDetails', playlistId: p.id }, 5000) : [];
        playlists.push({
          id: p.id, title: p.snippet?.title || '', desc: p.snippet?.description || '', privacy: p.status?.privacyStatus || 'public', lang: p.snippet?.defaultLanguage || '',
          items: items.map(it => ({ iid: it.id, vid: it.contentDetails?.videoId || it.snippet?.resourceId?.videoId || '', pos: it.snippet?.position ?? 0, own: it.snippet?.videoOwnerChannelId ? it.snippet.videoOwnerChannelId === chId : null }))
            .filter(x => x.vid).sort((a, b) => a.pos - b.pos)
        });
      }
      playlists.forEach(p => p.items.forEach(x => { if (x.own === null) x.own = Boolean(videos[x.vid]); }));
      m.data = { at: Date.now(), videos, order: ids, playlists };
      await persist(chId, 'data');
      job?.done({ hi: `${ids.length} वीडियो · ${playlists.length} प्लेलिस्ट`, en: `${ids.length} videos · ${playlists.length} playlists` });
      log(`${chTitle(chId)}: scanned ${ids.length} videos, ${playlists.length} playlists`);
    } catch (e) {
      job?.fail('⚠️ ' + String(e.message || e).slice(0, 90));
      UI.msg[chId] = '⚠ ' + String(e.message || e).slice(0, 160);
    } finally { UI.busy[chId] = false; rerender(); }
  }

  // ======================= 2a. TOPICS (designed once, shared by both devices) =======================
  const placeable = (x) => x && x.priv === 'public' && (x.lbc || 'none') === 'none';
  function channelLang(m) {
    const ts = Object.values(m.data.videos).slice(0, 80).map(v => v.t);
    const dev = ts.filter(t => /[ऀ-ॿ]/.test(t)).length;
    return { hindi: dev >= ts.length * 0.35, txt: dev >= ts.length * 0.35 ? 'Hindi written in Devanagari script (a few English search words are fine)' : 'the same language and script as the channel\'s video titles' };
  }
  function kindMix(m, p) {
    const n = { short: 0, video: 0, stream: 0 }; let all = 0;
    p.items.forEach(x => { if (!x.own) return; const k = m.data.videos[x.vid]?.kind; if (k) { n[k]++; all++; } });
    return { n, all };
  }
  function fitsKind(m, p, kind) {
    const { n, all } = kindMix(m, p);
    if (!all) return kind === 'short' ? /short|शॉर्ट/i.test(p.title) : kind === 'stream' ? /\blive\b|लाइव/i.test(p.title) : !/short|शॉर्ट|\blive\b|लाइव/i.test(p.title);
    if (kind === 'short') return n.short / all >= 0.6;
    if (kind === 'stream') return n.stream / all >= 0.5;
    return n.short / all < 0.5 && n.stream / all < 0.5;
  }
  // v239: playlist names are short, sharp and English only (his rule); the keywords may also be Hindi so Hindi titles match
  function fallbackTopics(n, kind = 'video') {
    if (kind === 'stream') return [['Live: Debates', 'Live debates and open discussions.', 'debate बहस चर्चा challenge'], ['Live: History', 'Live sessions on Indian history and archaeology.', 'history archaeology इतिहास पुरातत्व'],
      ['Live: Religion', 'Live sessions on dharma, religion and philosophy.', 'religion dharma धर्म बौद्ध'], ['Live: Q&A', 'Live questions and answers with viewers.', 'question answer सवाल जवाब']].slice(0, Math.max(1, n)).map(([title, desc, kw]) => ({ title, desc, kw: kw.split(' ') }));
    const base = [['Archaeology', 'Excavations and archaeological finds from ancient India.', 'archaeology excavation पुरातत्व उत्खनन'], ['Inscriptions & Scripts', 'Ancient inscriptions, Brahmi, Pali, Prakrit and Sanskrit.', 'inscription brahmi pali sanskrit अभिलेख लिपि'],
      ['Ancient India', 'Ancient Indian history from the evidence.', 'ancient maurya gupta प्राचीन'], ['Mughal History', 'Mughal and medieval Indian history.', 'mughal medieval मुगल मध्यकाल'],
      ['Buddhism', 'Buddhist history, claims and evidence.', 'buddha buddhism बौद्ध'], ['Sanatan Dharma', 'Vedas, Ramayana, Puranas and Hindu dharma.', 'veda ramayan purana वेद रामायण पुराण सनातन'],
      ['Religion & Philosophy', 'Religions and philosophy, explained with sources.', 'religion philosophy धर्म दर्शन'], ['Debates & Rebuttals', 'Debates and replies to false claims.', 'debate rebuttal खंडन बहस'], ['History Explained', 'More Indian history topics.', 'history इतिहास']];
    return base.slice(0, Math.max(3, n)).map(([title, desc, kw]) => ({ title, desc, kw: kw.split(' ') }));
  }
  const enOnly = (t) => !/[\u0900-\u097F]/.test(t);
  // v253: his rule for every channel: no playlist is ever called mythology / myth / legend
  const banned = (t) => NO_MYTH_RE.test(String(t || ''));
  function goodName(t, used = [], live = false) {
    if (!banned(t)) return t;
    const have = new Set(used.map(normT)), pre = live || /^live\b/i.test(t) ? 'Live: ' : '';
    return ['Sanatan Culture', 'Sanatan Dharma', 'Itihasa & Scriptures', 'Dharma & Traditions', 'Sanatan Heritage'].map(x => pre + x).find(x => !have.has(normT(x))) || `${pre}Sanatan Studies`;
  }
  const goodDesc = (d) => banned(d) ? 'Sanatan culture, scriptures and traditions, explained with evidence.' : d;
  // topics, a waiting plan and unfinished work made before this rule are corrected; the name on YouTube follows by itself
  async function healNames(chId) {
    const m = await mem(chId), b = brain(chId);
    const wasBad = new Set(b.topics.filter(t => banned(t.title)).map(t => t.k));
    const bad = b.topics.some(t => banned(t.title) || banned(t.desc) || (t.kw || []).some(banned));
    if (bad) editBrain(chId, (bb) => {
      bb.topics.forEach(t => {
        t.title = goodName(t.title, bb.topics.filter(x => x !== t).map(x => x.title), t.kind === 'stream'); t.desc = goodDesc(t.desc);
        t.kw = (t.kw || []).filter(k => !banned(k));
      });
      if (bb.goal && bb.goal.done) bb.auditAt = 0; // look again now: renames the playlist on YouTube
    });
    const names = brain(chId).topics.map(t => t.title);
    let ch = false;
    (m.plan?.cards || []).forEach(c => { if (c.slot && (banned(c.newT) || banned(c.newD))) { const t = brain(chId).topics.find(x => x.k === c.slot); c.newT = t ? t.title : goodName(c.newT, names); c.adopt = c.adopt ? c.newT : c.adopt; c.newD = goodDesc(c.newD); ch = true; } });
    if (ch) await persist(chId, 'plan');
    let q = false;
    (m.queue && !m.queue.restore ? m.queue.ops : []).forEach(o => { if (!o.st && ['create', 'update'].includes(o.op) && (banned(o.title) || banned(o.desc))) { const t = brain(chId).topics.find(x => x.k === o.slot); o.title = t ? t.title : goodName(o.title, names); o.desc = goodDesc(o.desc); q = true; } });
    if (bad && m.queue && !m.queue.restore && pending(m.queue)) { // work is still running: the playlists already made get their new name first
      brain(chId).topics.filter(t => t.pid && !m.queue.ops.some(o => !o.st && o.op === 'update' && o.pid === t.pid) && wasBad.has(t.k)).forEach(t => { m.queue.ops.unshift({ op: 'update', pid: t.pid, title: t.title, desc: t.desc }); q = true; });
    }
    if (q) await persist(chId, 'queue');
    return bad || ch || q;
  }
  async function designTopics(chId, m, n, kind = 'video') {
    const lang = channelLang(m);
    const live = kind === 'stream';
    const longs = m.data.order.map(id => ({ id, ...m.data.videos[id] })).filter(v => v.kind === kind && placeable(v));
    const step = Math.max(1, Math.floor(longs.length / 140));
    const sample = longs.filter((_, i) => i % step === 0).slice(0, 140).map(v => `- ${v.t.slice(0, 90)}`).join('\n');
    const existing = m.data.playlists.map(p => ({ p, k: kindMix(m, p) })).filter(x => x.k.all && (x.k.n[kind] || 0) / x.k.all >= 0.5).sort((a, b) => b.k.all - a.k.all).slice(0, 40)
      .map(x => `- ${x.p.title} (${x.k.all} videos)`).join('\n') || '-';
    let topics = [];
    for (let attempt = 0; attempt < 2 && !topics.length; attempt++) {
      const res = await runMasterAI({
        taskType: 'seo', json: true, maxTokens: 2600, manual: true, fresh: attempt > 0,
        systemPrompt: `You plan the playlists of the YouTube channel "${chTitle(chId)}".
${SSIRO_IDENTITY} No playlist title, description or keyword may use those words, even if an existing playlist does.
${live ? `Make at most ${n} topic playlists for its LIVE STREAMS only (normal videos and Shorts have their own playlists). Every title starts with "Live: " (e.g. "Live: Debates", "Live: Buddhism").` : `Make at most ${n} topic playlists for its normal long videos. Shorts and live streams get their own separate playlists, so make no Shorts or Live playlist.`}
Topics must be broad and clear, the way a viewer browses: by subject (for example archaeology, inscriptions and scripts, ancient history, medieval or Mughal history, a religion and its claims, scriptures, philosophy, debates and rebuttals). Use only what this channel really covers, and make each topic big enough for many videos.
Every video must fit exactly one topic. The LAST topic is a broad catch-all for the rest of the channel's subject.
If an existing playlist title already names one of your topics well, reuse that exact title.
Titles: ENGLISH ONLY (no Hindi, no Devanagari, no mixing), SHORT and sharp: 1-3 words, at most 25 characters, instantly clear (e.g. "Archaeology", "Mughal History", "Inscriptions & Scripts"). No clickbait, no emoji, no hashtags, no ALL CAPS.
Description: ENGLISH ONLY, one or two short sentences, at most 160 characters, with natural search words. No links.
"kw": 4-8 short words that mark videos of this topic, in English AND in the channel's video language (${lang.txt}) so they match its titles.
Return STRICT JSON only: {"t":[{"title":"","desc":"","kw":[""]}]}`,
        userPrompt: `EXISTING PLAYLISTS (${live ? 'live streams' : 'long videos'}):\n${existing}\n\nSAMPLE ${live ? 'LIVE STREAM' : 'VIDEO'} TITLES:\n${sample}`,
        demoFallbackFn: () => ''
      }).catch(() => null);
      if (!aiOk(res)) continue;
      try {
        const j = extractJsonFromAI(res.text);
        const arr = Array.isArray(j) ? j : (j.t || j.topics || j.playlists || []);
        topics = (arr || []).map(t => {
          let title = String(t.title || '').replace(/^["'“”]+|["'“”]+$/g, '').replace(/\*+/g, '').replace(/\s+/g, ' ').trim();
          let desc = String(t.desc || t.description || '').replace(/\*+/g, '').replace(/\r/g, '').replace(/\s*\n\s*/g, ' ').trim().slice(0, 220);
          if (!enOnly(title) || title.length > 34) title = ''; if (!enOnly(desc)) desc = '';
          desc = desc.split('\n').filter(l => !/https?:\/\//i.test(l)).join('\n').trim();
          if (typeof metaEchoIssues === 'function') { if (metaEchoIssues(title, desc).length) title = ''; if (metaEchoIssues('ok title here', desc).length) desc = ''; }
          return { title, desc, kw: (Array.isArray(t.kw) ? t.kw : []).map(x => String(x).trim()).filter(Boolean).slice(0, 8) };
        }).filter(t => t.title.length >= 4).filter((t, i, a) => a.findIndex(x => normT(x.title) === normT(t.title)) === i).slice(0, n);
      } catch (e) {}
    }
    if (live) topics.forEach(t => { if (!/^live\b/i.test(t.title)) t.title = ('Live: ' + t.title).slice(0, 34); });
    topics.forEach(t => { t.title = goodName(t.title, topics.filter(x => x !== t).map(x => x.title), live); t.desc = goodDesc(t.desc); t.kw = t.kw.filter(k => !banned(k)); });
    if (!topics.length) topics = fallbackTopics(n, kind);
    else { const fb = [...fallbackTopics(12), ...fallbackTopics(4, 'stream')]; topics.forEach(t => { if (!t.desc) t.desc = (fb.find(x => normT(x.title) === normT(t.title)) || {}).desc || `${t.title} videos from ${chTitle(chId)}.`; }); }
    return topics.map(t => ({ ...t, kind }));
  }

  // ======================= 2b. WHICH TOPIC FOR EACH LONG VIDEO =======================
  function wordPick(b, v, kind = 'video') {
    const words = (t) => new Set(String(t || '').toLowerCase().replace(/[^\p{L}\p{M}\p{N} ]/gu, ' ').split(/\s+/).filter(w => w.length > 2));
    const vw = words(`${v.t} ${(v.tags || []).join(' ')}`);
    let best = null, bs = 0;
    b.topics.filter(t => (t.kind || 'video') === kind).forEach(t => { const tw = words(`${t.title} ${(t.kw || []).join(' ')}`); let s = 0; vw.forEach(w => { if (tw.has(w)) s++; }); if (s > bs) { bs = s; best = t; } });
    return bs >= 1 ? best.k : '';
  }
  async function classifyLong(chId, m, opts = {}) {
    let n = 0;
    for (const kind of ['video', 'stream']) n += await classifyKind(chId, m, kind, opts);
    return n;
  }
  async function classifyKind(chId, m, kind, { manual = true, quiet = false, only = null } = {}) {
    let b = brain(chId);
    const tops = b.topics.filter(t => (t.kind || 'video') === kind);
    if (!tops.length) return 0;
    const tv = b.tv;
    const keys = new Set(tops.map(t => t.k));
    const todo = (only || m.data.order).filter(id => { const v = m.data.videos[id]; return v && v.kind === kind && (placeable(v) || only) && !keys.has(b.cls[id]); });
    if (!todo.length) return 0;
    const aiOn = typeof getActiveProviders === 'function' && getActiveProviders().length;
    const job = (window.SSIRO_Progress && !quiet && todo.length > 5) ? SSIRO_Progress.begin({ hi: 'हर वीडियो का विषय तय हो रहा है', en: 'Choosing a topic for every video' }, { expectMs: todo.length * 500 }) : null;
    const list = tops.map((t, i) => `${i + 1}. ${t.title}${t.kw?.length ? ' — ' + t.kw.slice(0, 6).join(', ') : ''}`).join('\n');
    const B = 40; let done = 0, fails = 0;
    for (let i = 0; i < todo.length; i += B) {
      const batch = todo.slice(i, i + B);
      job?.step({ hi: `वीडियो ${i + 1}-${Math.min(i + B, todo.length)} / ${todo.length}`, en: `Videos ${i + 1}-${Math.min(i + B, todo.length)} of ${todo.length}` }, Math.round(i / todo.length * 100), Math.round(Math.min(i + B, todo.length) / todo.length * 100));
      const got = {};
      if (aiOn && fails < 3) {
        const lines = batch.map((id, k) => { const v = m.data.videos[id]; return `${k} | ${v.t.slice(0, 110)} | ${v.d.replace(/\s+/g, ' ').slice(0, 110)} | ${(v.tags || []).slice(0, 5).join(', ')}`; }).join('\n');
        let ok = false;
        for (let attempt = 0; attempt < 2 && !ok; attempt++) {
          const res = await runMasterAI({
            taskType: 'general', json: true, maxTokens: 1400, manual, fresh: attempt > 0, quiet: !manual,
            systemPrompt: `Put every YouTube ${kind === 'stream' ? 'live stream' : 'video'} into the ONE playlist topic that fits it best (by its main subject). The last topic is the catch-all.\nTOPICS:\n${list}\nReturn STRICT JSON only: {"v":[{"i":0,"t":1}]} (t = topic number)`,
            userPrompt: `VIDEOS (index | title | description | tags):\n${lines}`,
            demoFallbackFn: () => ''
          }).catch(() => null);
          if (!aiOk(res)) continue;
          try {
            const j = extractJsonFromAI(res.text);
            const arr = Array.isArray(j) ? j : (j.v || j.videos || []);
            (arr || []).forEach(r => { const id = batch[Number(r.i)]; const t = tops[Number(r.t) - 1]; if (id && t) got[id] = t.k; });
            ok = Object.keys(got).length > 0;
          } catch (e) {}
        }
        if (!ok) fails++;
      }
      if (!aiOn || fails >= 3) batch.forEach(id => { if (!got[id]) { const k = wordPick(b, m.data.videos[id], kind); if (k) got[id] = k; } });
      if (Object.keys(got).length) {
        const stale = editBrain(chId, (bb) => { if (bb.tv !== tv) return true; Object.assign(bb.cls, got); return false; });
        if (stale) break; // topics were redesigned meanwhile (maybe on the other device)
        done += Object.keys(got).length;
      }
      b = brain(chId);
    }
    const left = todo.filter(id => !brain(chId).cls[id]).length;
    if (left && !quiet && !only) { UI.msg[chId] = `⚠ ${left} वीडियो का विषय तय नहीं हुआ — Plan दोबारा दबाएँ (सिर्फ़ बचे वीडियो चलेंगे)`; job?.fail(`⚠️ ${left} videos left`); }
    else job?.done({ hi: `${done} वीडियो का विषय तय`, en: `${done} videos placed` });
    return done;
  }

  // ======================= 2c. THE PLAN (pure: fresh scan + brain → cards) =======================
  function slotTitles(chId, m) {
    const ch = chTitle(chId);
    return { S: { title: 'Shorts', desc: `All Shorts from ${ch}.` }, L: { title: 'Live Streams', desc: `All live streams from ${ch}.` } };
  }
  function computePlan(chId, m, b, c) {
    const v = m.data.videos;
    const keys = new Set(b.topics.map(t => t.k));
    const target = {};
    m.data.order.forEach(id => {
      const x = v[id]; if (!placeable(x)) return;
      if (x.kind === 'short') target[id] = 'S';
      else if (keys.has(b.cls[id])) { const t = b.topics.find(z => z.k === b.cls[id]); if (t && (t.kind || 'video') === x.kind) target[id] = b.cls[id]; }
    });
    const st = slotTitles(chId, m);
    const slots = [
      ...b.topics.map(t => ({ key: t.k, kind: (t.kind || 'video'), title: t.title, desc: t.desc || '', pid: t.pid || '', ids: [] })),
      { key: 'S', kind: 'short', title: b.shorts?.title || st.S.title, desc: st.S.desc, pid: b.shorts?.pid || '', ids: [] }
    ];
    const byKey = Object.fromEntries(slots.map(s => [s.key, s]));
    m.data.order.forEach(id => { if (target[id]) byKey[target[id]].ids.push(id); });
    const pls = m.data.playlists;
    const byId = Object.fromEntries(pls.map(p => [p.id, p]));
    const taken = new Set();
    // 1) the playlist saved in the brain (made on this or the other device) — if it still exists on YouTube
    // a slot with no video claims no playlist (its old playlist is then emptied/merged like any extra one)
    slots.forEach(s => { if (s.pid && (!byId[s.pid] || !s.ids.length)) s.pid = ''; if (s.pid) { taken.add(s.pid); s.from = 'brain'; } });
    // 2) same title already on the channel (never a second playlist with one name)
    slots.forEach(s => { if (s.pid || !s.ids.length) return; const p = pls.find(p => !taken.has(p.id) && normT(p.title) === normT(s.title)); if (p) { s.pid = p.id; taken.add(p.id); s.from = 'title'; } });
    // 3) the playlist that already holds most of this slot's videos (fewest YouTube writes)
    const pairs = [];
    slots.forEach(s => {
      if (s.pid || !s.ids.length) return;
      const want = new Set(s.ids);
      pls.forEach(p => {
        if (taken.has(p.id) || p.privacy === 'private') return;
        const own = p.items.filter(x => x.own); if (own.length < 2 || !fitsKind(m, p, s.kind)) return;
        let inter = 0; own.forEach(x => { if (want.has(x.vid)) inter++; });
        if (inter >= 2 && inter / own.length >= 0.4) pairs.push({ s, p, score: inter + inter / own.length });
      });
    });
    pairs.sort((a, b2) => b2.score - a.score);
    pairs.forEach(({ s, p }) => { if (s.pid || taken.has(p.id)) return; s.pid = p.id; taken.add(p.id); s.from = 'overlap'; });
    // 4) Shorts / Live: any playlist named so
    slots.filter(s => !s.pid && s.ids.length && s.kind === 'short').forEach(s => {
      const p = pls.find(p => !taken.has(p.id) && p.privacy !== 'private' && fitsKind(m, p, s.kind) && /short|शॉर्ट/i.test(p.title));
      if (p) { s.pid = p.id; taken.add(p.id); s.from = 'title'; }
    });

    const cards = [];
    slots.forEach(s => {
      if (!s.ids.length) return; // no videos: nothing to make
      const p = s.pid ? byId[s.pid] : null;
      if (!p) {
        cards.push({ key: s.key, slot: s.key, act: 'create', pid: '', kind: s.kind, oldT: '', oldD: '', newT: s.title, newD: s.desc, privacy: c.privacy, add: s.ids.slice(), rem: [], total: s.ids.length, on: true, skip: {}, ids: s.ids });
        return;
      }
      // a playlist he already has keeps its own name (the brain learns it); one taken over by overlap gets the topic name
      const bad = !enOnly(p.title) || p.title.length > 34 || banned(p.title); // his rule: short English names only, never mythology
      const rename = (s.from === 'overlap' && s.kind !== 'short') || (s.kind === 'short' && s.from !== 'brain') || bad;
      const newT = rename ? s.title : p.title;
      const newD = rename ? (s.desc || p.desc) : (p.desc && enOnly(p.desc) && p.desc.length <= 300 && !banned(p.desc) ? p.desc : (s.desc || p.desc || ''));
      const have = new Set(p.items.map(x => x.vid));
      const add = s.ids.filter(id => !have.has(id));
      const rem = p.items.filter(x => x.own && target[x.vid] && target[x.vid] !== s.key).map(x => ({ iid: x.iid, vid: x.vid }));
      const changed = newT !== p.title || (newD || '') !== (p.desc || '') || add.length || rem.length;
      cards.push({ key: s.key, slot: s.key, act: changed ? 'edit' : 'keep', pid: p.id, kind: s.kind, oldT: p.title, oldD: p.desc, newT, newD, privacy: p.privacy, add, rem, total: s.ids.length + p.items.filter(x => !x.own).length, on: Boolean(changed), skip: {}, ids: s.ids, adopt: newT });
    });
    // every other playlist of the channel
    pls.filter(p => !taken.has(p.id)).forEach(p => {
      const own = p.items.filter(x => x.own);
      const foreign = p.items.length - own.length;
      const into = {}; own.forEach(x => { if (target[x.vid]) into[target[x.vid]] = (into[target[x.vid]] || 0) + 1; });
      const covered = own.filter(x => target[x.vid]).length;
      const top = Object.entries(into).sort((a, b2) => b2[1] - a[1])[0];
      let act = 'keep', reason = '', on = false;
      let empty = false;
      if (!p.items.length) { act = 'delete'; reason = 'खाली प्लेलिस्ट — अपने-आप हटेगी'; on = true; empty = true; }
      else if (foreign) { act = 'delete'; reason = `${foreign} वीडियो दूसरे चैनल के हैं — आप चाहें तो टिक करें`; }
      else if (covered === own.length) { act = 'merge'; reason = 'सारे वीडियो सही प्लेलिस्ट में पहुँच जाएँगे'; on = p.privacy !== 'private'; if (p.privacy === 'private') reason += ' · Private प्लेलिस्ट है, टिक करें तो हटेगी'; }
      else { act = 'keep'; reason = `${own.length - covered} वीडियो Public नहीं या विषय तय नहीं — रखी रहेगी`; }
      if (act !== 'keep' && !c.del) { act = 'keep'; on = false; reason = 'Delete बंद है (Settings)'; }
      if (empty && !c.del) { act = 'delete'; on = true; reason = 'खाली प्लेलिस्ट — अपने-आप हटेगी'; }
      cards.push({ key: 'old:' + p.id, act, pid: p.id, oldT: p.title, oldD: p.desc, newT: p.title, newD: p.desc, privacy: p.privacy, add: [], rem: [], total: p.items.length, on, skip: {}, into: top ? top[0] : '', reason, kind: '', empty });
    });
    const order = { create: 0, edit: 1, merge: 2, delete: 3, keep: 4 };
    cards.sort((a, b2) => order[a.act] - order[b2.act] || b2.total - a.total);
    return { cards, slots: slots.map(s => ({ key: s.key, kind: s.kind, title: s.title, pid: s.pid, n: s.ids.length, from: s.from || '' })) };
  }

  async function makePlan(chId, { redesign = false } = {}) {
    if (UI.busy[chId]) return;
    await healNames(chId);
    const m = await mem(chId);
    if (m.queue && m.queue.ops.some(o => !o.st)) { toast('पिछला काम अभी चल रहा है — पहले उसे पूरा या रद्द करें', 'info'); return; }
    if (!m.data || Date.now() - m.data.at > 3 * 3600000) { await scan(chId); if (!m.data || Date.now() - m.data.at > 3 * 3600000) return; } // plan only from a fresh read of YouTube
    UI.busy[chId] = 'plan'; UI.msg[chId] = ''; rerender();
    const job = window.SSIRO_Progress ? SSIRO_Progress.begin({ hi: 'प्लेलिस्ट का प्लान बन रहा है', en: 'Making the playlist plan' }, { expectMs: 30000 }) : null;
    try {
      const c = cfg();
      const v = m.data.videos;
      const hasS = m.data.order.some(id => v[id]?.kind === 'short' && placeable(v[id]));
      const nV = m.data.order.filter(id => v[id]?.kind === 'video' && placeable(v[id])).length;
      const nS = m.data.order.filter(id => v[id]?.kind === 'stream' && placeable(v[id])).length;
      // the playlist count is shared: 1 Shorts, the rest split between video topics and live topics by how many of each
      const free = Math.max(4, c.maxPl - (hasS ? 1 : 0));
      let lim = { video: 0, stream: 0 };
      if (nV && nS) { lim.stream = Math.min(free - 3, Math.max(2, Math.round(free * nS / (nV + nS)))); lim.video = free - lim.stream; }
      else if (nV) lim.video = free; else if (nS) lim.stream = free;
      let b = brain(chId);
      const tv = Date.now();
      let changedT = false;
      for (const kind of ['video', 'stream']) {
        const have = b.topics.filter(t => (t.kind || 'video') === kind);
        if (!lim[kind]) continue;
        if (!redesign && have.length && have.length <= lim[kind]) continue;
        job?.step({ hi: kind === 'stream' ? 'लाइव के विषय तय हो रहे हैं' : 'चैनल के विषय तय हो रहे हैं', en: kind === 'stream' ? 'Choosing live topics' : 'Choosing the topics' }, kind === 'stream' ? 18 : 5, 30);
        const t = await designTopics(chId, m, lim[kind], kind);
        editBrain(chId, (bb) => {
          const old = bb.topics.filter(z => (z.kind || 'video') === kind);
          const other = bb.topics.filter(z => (z.kind || 'video') !== kind);
          // a topic with the same name keeps its playlist
          bb.topics = [...other, ...t.map((x, i) => { const o = old.find(z => normT(z.title) === normT(x.title)); return { k: 't' + tv.toString(36) + kind[0] + i, kind, title: x.title, desc: x.desc, kw: x.kw, pid: o?.pid || '', pa: o?.pa || 0 }; })];
          bb.tv = tv;
        });
        changedT = true;
        b = brain(chId);
      }
      if (changedT) b = brain(chId);
      job?.step({ hi: 'हर वीडियो का विषय', en: 'A topic for every video' }, 30, 85);
      await classifyLong(chId, m, { manual: true, quiet: true });
      b = brain(chId);
      job?.step({ hi: 'मौजूदा प्लेलिस्ट से मिलान', en: 'Matching your playlists' }, 85, 95);
      const r = computePlan(chId, m, b, c);
      m.plan = { at: Date.now(), cards: r.cards, slots: r.slots, cfg: c, tv: b.tv };
      await persist(chId, 'plan');
      UI.filter = 'all';
      const n = r.cards.filter(x => x.on && x.act !== 'keep').length;
      job?.done({ hi: `${n} बदलाव का प्लान तैयार`, en: `Plan ready: ${n} changes` });
      const tkeys = new Set(b.topics.map(t => t.k));
      const left = m.data.order.filter(id => (v[id]?.kind === 'video' || v[id]?.kind === 'stream') && placeable(v[id]) && !tkeys.has(b.cls[id])).length;
      if (left) UI.msg[chId] = `⚠ ${left} वीडियो का विषय अभी तय नहीं हुआ (AI व्यस्त) — Remake दबाएँ`;
      log(`${chTitle(chId)}: plan ready (${r.cards.length} playlists)`);
    } catch (e) {
      job?.fail('⚠️ ' + String(e.message || e).slice(0, 90));
      UI.msg[chId] = '⚠ ' + String(e.message || e).slice(0, 160);
    } finally { UI.busy[chId] = false; rerender(); }
  }

  // ======================= 3. APPLY (queue, resumable, shared goal) =======================
  function opsFor(card, cards) {
    const ops = [];
    const adds = card.add.filter(v => !card.skip[v]);
    const rems = card.rem.filter(x => !card.skip[x.vid]);
    if (card.act === 'create') {
      ops.push({ op: 'create', key: card.key, slot: card.slot, title: card.newT, desc: card.newD, privacy: card.privacy });
      adds.forEach(vid => ops.push({ op: 'add', key: card.key, vid }));
    } else if (card.act === 'edit') {
      if (card.newT !== card.oldT || (card.newD || '') !== (card.oldD || '')) ops.push({ op: 'update', pid: card.pid, title: card.newT, desc: card.newD });
      adds.forEach(vid => ops.push({ op: 'add', pid: card.pid, vid }));
      rems.forEach(x => ops.push({ op: 'remove', pid: card.pid, iid: x.iid, vid: x.vid }));
    } else if (card.act === 'merge' || card.act === 'delete') {
      const tc = card.act === 'merge' && card.into ? cards.find(x => x.key === card.into) : null;
      ops.push({ op: 'delete', pid: card.pid, title: card.oldT, ...(card.empty ? { empty: true } : {}), ...(tc ? { into: tc.key, intoPid: tc.pid || '' } : {}) });
    }
    return ops;
  }
  // order: empty-playlist deletes first (free space), then creates + adds (long videos first), Shorts, moves out, merges last
  function buildQueue(cards) {
    const on = cards.filter(c => c.on && c.act !== 'keep');
    const rank = (c) => c.act === 'delete' && !c.total ? 0 : c.act === 'create' ? 1 : c.act === 'edit' ? (c.kind === 'short' ? 3 : 2) : 4;
    const ops = [];
    on.slice().sort((a, b) => rank(a) - rank(b)).forEach(c => ops.push(...opsFor(c, cards)));
    // "remove" (move-outs) after every add, so a video is never out of all playlists for a day
    // names first (v253): a corrected playlist name shows at once, not after hundreds of videos
    return [...ops.filter(o => o.op === 'update'), ...ops.filter(o => !['update', 'remove', 'delete'].includes(o.op)), ...ops.filter(o => o.op === 'remove'), ...ops.filter(o => o.op === 'delete')];
  }
  function unitsText(units) { const perDay = Math.max(UNIT_WRITE, cfg().budget); return { units, days: Math.max(1, Math.ceil(units / perDay)) }; }
  function confirmApply(chId) {
    const m = MEM[chId];
    if (!m?.plan) return;
    if (Date.now() - m.plan.at > 12 * 3600000 || (m.data && m.data.at > m.plan.at + 60000) || m.plan.tv !== brain(chId).tv) { toast('प्लान पुराना है — Remake दबाकर नया बनाएँ', 'info'); return; }
    const ops = buildQueue(m.plan.cards);
    if (!ops.length) { toast('कोई बदलाव चुना नहीं गया', 'info'); return; }
    const n = (k) => ops.filter(o => o.op === k).length;
    const dels = m.plan.cards.filter(c => c.on && (c.act === 'delete' || c.act === 'merge'));
    const slotName = (k) => m.plan.cards.find(c => c.key === k)?.newT || '';
    const est = unitsText(ops.length * UNIT_WRITE);
    openModal('Apply to YouTube?', `
      <div class="plm-confirm">
        <div class="plm-conf-ch">${esc(chTitle(chId))}</div>
        <div class="plm-conf-grid">
          <div><b>${n('create')}</b><span>New playlists</span></div>
          <div><b>${n('update')}</b><span>Renamed</span></div>
          <div><b>${n('add')}</b><span>Videos added</span></div>
          <div><b>${n('remove')}</b><span>Videos moved out</span></div>
          <div class="${dels.length ? 'plm-red' : ''}"><b>${dels.length}</b><span>Playlists deleted</span></div>
          <div><b>${est.days} day${est.days > 1 ? 's' : ''}</b><span>≈ ${nf(est.units)} units at ${nf(cfg().budget)}/day</span></div>
        </div>
        ${dels.length ? `<details class="plm-det" open><summary>Will be deleted <span class="plm-muted">${dels.length}</span></summary><div class="plm-pre plm-del-list">${dels.map(c => `• ${esc(c.oldT)} (${c.total})${c.into ? ` → ${esc(slotName(c.into))}` : c.total ? '' : ' · खाली'}`).join('\n')}</div></details>` : ''}
        <ul class="plm-hi">
          <li>हटाने/बदलने से पहले हर प्लेलिस्ट का बैकअप बनेगा — Backups से वापस ला सकते हैं।</li>
          <li>किसी प्लेलिस्ट को हटाने से पहले उसके सारे वीडियो सही प्लेलिस्ट में पहुँचेंगे।</li>
          <li>रोज़ ${nf(cfg().budget)} units तक काम होगा, अगले दिन अपने-आप आगे चलेगा — फ़ोन या PC, जो भी खुला हो।</li>
        </ul>
        <div class="plm-row">
          <button type="button" class="plm-btn" onclick="closeModal()">Cancel</button>
          <button type="button" class="plm-btn plm-btn-main" id="plmConfirmApply">Apply ${ops.length} changes</button>
        </div>
      </div>`);
    document.getElementById('plmConfirmApply')?.addEventListener('click', async () => { closeModal(); await startQueue(chId, ops); });
  }
  async function backupTouched(chId, m, ops) {
    const touched = new Set(ops.filter(o => o.pid && (o.op === 'update' || o.op === 'remove' || o.op === 'delete')).map(o => o.pid));
    m.data.playlists.filter(p => touched.has(p.id)).forEach(p => {
      m.backups.unshift({ at: Date.now(), pid: p.id, title: p.title, desc: p.desc, privacy: p.privacy, vids: p.items.map(x => x.vid), why: ops.some(o => o.op === 'delete' && o.pid === p.id) ? 'delete' : 'edit' });
    });
    m.backups = m.backups.slice(0, 200);
    await persist(chId, 'backups');
  }
  async function startQueue(chId, ops, { goalAt = 0, auto = false } = {}) {
    const m = await mem(chId);
    await backupTouched(chId, m, ops);
    const at = goalAt || Date.now();
    if (!goalAt) {
      // the approved goal travels to the other device: it continues from YouTube's state if this one is closed
      const plan = m.plan;
      const dels = plan.cards.filter(c => c.on && (c.act === 'delete' || c.act === 'merge')).map(c => c.pid);
      editBrain(chId, (b) => {
        (plan.cards || []).forEach(c => {
          if (!c.slot || !c.pid) return;
          if (c.slot === 'S') b.shorts = { pid: c.pid, title: c.adopt || c.newT, pa: Date.now() };
          else { const t = b.topics.find(x => x.k === c.slot); if (t) { t.pid = c.pid; t.title = c.adopt || t.title; t.pa = Date.now(); } }
        });
        b.goal = { at, dels, done: 0, by: devId(), run: { dev: devId(), at: Date.now() } };
      });
      m.plan = null; UI.open = {};
      await persist(chId, 'plan');
    }
    m.queue = { at: Date.now(), goalAt: at, ops, map: {}, paused: false, note: '' };
    await persist(chId, 'queue');
    log(`${chTitle(chId)}: ${goalAt ? 'continuing' : 'approved'} ${ops.length} playlist changes`);
    return runQueue(chId, { auto });
  }
  const pending = (q) => q ? q.ops.filter(o => !o.st).length : 0;
  function setSlotPid(chId, slot, pid, title) {
    editBrain(chId, (b) => {
      if (slot === 'S') b.shorts = { pid, title, pa: Date.now() };
      else { const t = b.topics.find(x => x.k === slot); if (t) { t.pid = pid; t.pa = Date.now(); } }
    });
  }

  async function runOp(chId, q, o, auto) {
    if (!q.restore && ['create', 'update'].includes(o.op)) { o.title = goodName(o.title, brain(chId).topics.map(t => t.title)); o.desc = goodDesc(o.desc); } // last check before YouTube
    const pidOf = () => o.pid || q.map[o.key] || '';
    if (o.op === 'create') {
      // the other device may have made it already: same title on the channel → use it (no duplicate)
      if (!q.names) { try { q.names = (await pageAll(chId, 'playlists', { part: 'snippet', mine: 'true' }, 500)).map(p => ({ id: p.id, t: normT(p.snippet?.title) })); } catch (e) { q.names = []; } }
      const ex = q.names.find(x => x.t === normT(o.title));
      if (ex) { q.map[o.key] = ex.id; if (o.slot) setSlotPid(chId, o.slot, ex.id, o.title); o.st = 'done'; o.err = 'already there'; return; }
      const r = await yt(chId, 'POST', 'playlists', { params: { part: 'snippet,status' }, body: { snippet: { title: o.title.slice(0, 150), description: String(o.desc || '').slice(0, 4900) }, status: { privacyStatus: o.privacy || 'public' } }, cost: UNIT_WRITE, auto });
      if (!r.id) throw new Error('Playlist not created');
      q.map[o.key] = r.id; q.names.push({ id: r.id, t: normT(o.title) });
      if (o.slot) setSlotPid(chId, o.slot, r.id, o.title);
      log(`${chTitle(chId)}: created playlist "${o.title}"`);
    } else if (o.op === 'add') {
      const pid = pidOf(); if (!pid) { o.st = 'skip'; o.err = 'playlist missing'; return; }
      if (await inList(chId, pid, o.vid)) { o.st = 'done'; o.err = 'already there'; return; } // added on the other device: never twice
      await yt(chId, 'POST', 'playlistItems', { params: { part: 'snippet' }, body: { snippet: { playlistId: pid, resourceId: { kind: 'youtube#video', videoId: o.vid } } }, cost: UNIT_WRITE, auto });
    } else if (o.op === 'update') {
      const lang = MEM[chId]?.data?.playlists?.find(p => p.id === o.pid)?.lang || ''; // a snippet PUT clears what it leaves out
      await yt(chId, 'PUT', 'playlists', { params: { part: 'snippet' }, body: { id: o.pid, snippet: { title: o.title.slice(0, 150), description: String(o.desc || '').slice(0, 4900), ...(lang ? { defaultLanguage: lang } : {}) } }, cost: UNIT_WRITE, auto });
    } else if (o.op === 'remove') {
      await yt(chId, 'DELETE', 'playlistItems', { params: { id: o.iid }, cost: UNIT_WRITE, auto, text: true });
    } else if (o.op === 'delete') {
      if (o.into) { // a merge: its videos must have reached their playlists first
        const tPid = o.intoPid || q.map[o.into] || '';
        const bad = q.ops.some(x => x !== o && (x.op === 'create' || x.op === 'add') && (x.key === o.into || (tPid && x.pid === tPid)) && (!x.st || x.st === 'fail' || (x.st === 'skip' && x.err === 'playlist missing')));
        if (bad) { o.st = 'skip'; o.err = 'earlier step failed'; return; }
      }
      const m = MEM[chId];
      try { // fresh backup right before delete
        const items = await pageAll(chId, 'playlistItems', { part: 'contentDetails', playlistId: o.pid }, 5000);
        const b = m.backups.find(x => x.pid === o.pid);
        const vids = items.map(x => x.contentDetails?.videoId).filter(Boolean);
        if (o.empty && vids.length) { o.st = 'skip'; o.err = 'not empty any more'; return; } // an automatic delete only ever removes an empty playlist
        if (b) { b.vids = vids; b.at = Date.now(); b.why = 'delete'; } else m.backups.unshift({ at: Date.now(), pid: o.pid, title: o.title, desc: '', privacy: 'public', vids, why: 'delete' });
        await persist(chId, 'backups');
      } catch (e) { if (e.status === 404) { o.st = 'skip'; o.err = 'already gone'; return; } throw e; }
      await yt(chId, 'DELETE', 'playlists', { params: { id: o.pid }, cost: UNIT_WRITE, auto, text: true });
      log(`${chTitle(chId)}: deleted playlist "${o.title}" (backup saved)`, 'amber');
    }
    o.st = 'done';
  }

  const RUNNING = {};
  async function runQueue(chId, { auto = false } = {}) {
    const m = await mem(chId);
    const q = m.queue;
    if (!q || RUNNING[chId] || !pending(q)) return '';
    if (q.paused && auto) return 'रुका हुआ';
    const g = brain(chId).goal;
    if (q.goalAt && g && g.at === q.goalAt && g.done) { // the other device finished this goal
      q.ops.forEach(o => { if (!o.st) { o.st = 'skip'; o.err = 'done on other device'; } }); q.note = 'दूसरे डिवाइस पर पूरा हो गया ✓';
      await persist(chId, 'queue'); rerender(); return q.note;
    }
    if (q.goalAt && g && g.at !== q.goalAt && g.at > q.goalAt) { // a newer plan was approved meanwhile
      q.ops.forEach(o => { if (!o.st) { o.st = 'skip'; o.err = 'newer plan'; } }); q.note = 'नया प्लान मंज़ूर हुआ — यह काम रोका';
      await persist(chId, 'queue'); rerender(); return q.note;
    }
    RUNNING[chId] = true; q.paused = false; q.note = ''; q.names = null; rerender();
    let fails = 0, did = 0, beatAt = 0;
    const beat = () => { if (!q.goalAt || Date.now() - beatAt < 120000) return; beatAt = Date.now(); editBrain(chId, (b) => { if (b.goal && b.goal.at === q.goalAt) b.goal.run = { dev: devId(), at: Date.now() }; }); };
    try {
      await verifyOwner(chId);
      for (const o of q.ops) {
        if (o.st) continue;
        if (q.paused) break;
        beat();
        if (budgetLeft() < UNIT_WRITE + 5) { q.note = `आज का हिस्सा पूरा (${nf(spentToday())}/${nf(cfg().budget)} units) — ${resetTxt()} के बाद अपने-आप आगे चलेगा`; break; }
        if (window.SSIRO_Quota && !SSIRO_Quota.canSpend(UNIT_WRITE, auto ? 'background' : 'manual')) { q.note = `आज का YouTube कोटा कम है — ${resetTxt()} के बाद अपने-आप आगे चलेगा`; break; }
        try {
          await runOp(chId, q, o, true);
          did++; fails = 0;
          if (o.st === 'done' && !o.err && !q.restore) { try { window.SSIRO_Worker?.note('pl_' + o.op, { ch: chId, t: o.title || '' }); } catch (e) {} }
        } catch (e) {
          if (e.code === 'quota' || /quota/i.test(e.reason || '') || /quota/i.test(e.message || '')) { q.note = `YouTube कोटा पूरा — ${resetTxt()} के बाद आगे चलेगा`; break; }
          if (e.code === 'nologin' || e.status === 401 || e.code === 'owner') { q.note = '⚠ ' + e.message; break; }
          if (e.status === 403) { q.note = '⚠ YouTube ने मना किया, काम रोका: ' + String(e.message || '').slice(0, 100); q.paused = true; break; } // never push on against a refusal
          if (e.status === 404 || /notFound|videoNotFound|playlistItemNotFound/i.test(e.reason || '')) { o.st = 'skip'; o.err = 'not found'; }
          else { o.st = 'fail'; o.err = String(e.message || e).slice(0, 120); fails++; }
          if (fails >= 5) { q.note = '⚠ लगातार 5 गलतियाँ — काम रोका: ' + o.err; break; }
        }
        await persist(chId, 'queue'); // after every op: a reload never repeats a create/add
        if (did % 5 === 0) rerender();
        await sleep(300);
      }
    } catch (e) {
      q.note = '⚠ ' + String(e.message || e).slice(0, 160);
    } finally {
      RUNNING[chId] = false;
      if (!pending(q)) {
        const fl = q.ops.filter(o => o.st === 'fail').length;
        q.note = fl ? `पूरा — ${fl} बदलाव नहीं हो पाए` : 'सब बदलाव YouTube पर हो गए ✓';
        q.finishedAt = Date.now();
        if (q.goalAt) editBrain(chId, (b) => { if (b.goal && b.goal.at === q.goalAt) b.goal.done = Date.now(); });
        log(`${chTitle(chId)}: playlist changes finished${fl ? ` (${fl} failed)` : ''}`, fl ? 'amber' : 'emerald');
        if (m.data) setTimeout(() => { if (!UI.busy[chId]) scan(chId, { quiet: true }).catch(() => {}); }, 1500);
      }
      await persist(chId, 'queue');
      rerender();
    }
    return q.note || `${did} बदलाव`;
  }

  // The approved goal goes on from YouTube's own state on whichever device runs the 24x7 work.
  async function goalTick(chId) {
    const g = brain(chId).goal;
    if (!g || g.done) return '';
    const m = await mem(chId);
    if (m.queue && pending(m.queue) && m.queue.goalAt === g.at) return m.queue.paused ? 'रुका हुआ' : runQueue(chId, { auto: true });
    if (g.run && g.run.dev !== devId() && Date.now() - (g.run.at || 0) < 15 * 60000) return 'दूसरे डिवाइस पर चल रहा है';
    if (m.queue && m.queue.goalAt === g.at && !pending(m.queue)) { editBrain(chId, (b) => { if (b.goal && b.goal.at === g.at) b.goal.done = Date.now(); }); return 'पूरा'; }
    if (budgetLeft() < UNIT_WRITE * 2) return 'आज का हिस्सा पूरा';
    if (!m.data || Date.now() - m.data.at > 2 * 3600000) { await scan(chId, { quiet: true }); if (!m.data) return '⚠ चैनल पढ़ा नहीं गया'; }
    await classifyLong(chId, m, { manual: false, quiet: true });
    const b = brain(chId);
    const r = computePlan(chId, m, b, cfg());
    const dels = new Set(g.dels || []);
    r.cards.forEach(c => { c.on = c.act === 'create' || c.act === 'edit' ? true : c.empty ? true : (c.act === 'merge' || c.act === 'delete') ? dels.has(c.pid) : false; });
    const ops = buildQueue(r.cards);
    if (!ops.length) { editBrain(chId, (bb) => { if (bb.goal && bb.goal.at === g.at) bb.goal.done = Date.now(); }); return 'सब प्लेलिस्ट ठीक ✓'; }
    editBrain(chId, (bb) => { if (bb.goal && bb.goal.at === g.at) bb.goal.run = { dev: devId(), at: Date.now() }; });
    return startQueue(chId, ops, { goalAt: g.at, auto: true });
  }

  // 24x7 check after the plan is done (PC first): misplaced videos go to their best playlist, empty playlists are deleted.
  // Only inside the structure he approved: nothing that still holds videos is deleted without his confirm.
  const AUDIT_EVERY = 6 * 3600000;
  async function auditTick(chId, { force = false } = {}) {
    const b = brain(chId);
    if (!b.goal || !b.goal.done) return '';
    if (!force && Date.now() - (b.auditAt || 0) < AUDIT_EVERY) return '';
    const m = await mem(chId);
    if (m.queue && pending(m.queue)) return '';
    if (budgetLeft() < UNIT_WRITE * 2) return '';
    editBrain(chId, (bb) => { bb.auditAt = Date.now(); }); // travels to the other device: it doesn't check again
    await scan(chId, { quiet: true });
    if (!m.data || Date.now() - m.data.at > 600000) return '⚠ चैनल पढ़ा नहीं गया';
    await classifyLong(chId, m, { manual: false, quiet: true });
    const r = computePlan(chId, m, brain(chId), cfg());
    r.cards.forEach(c => { c.on = c.act === 'create' || c.act === 'edit' || Boolean(c.empty); });
    const ops = buildQueue(r.cards);
    if (!ops.length) return 'सब प्लेलिस्ट ठीक ✓';
    await backupTouched(chId, m, ops);
    m.queue = { at: Date.now(), goalAt: 0, audit: true, ops, map: {}, paused: false, note: '' };
    await persist(chId, 'queue');
    log(`${chTitle(chId)}: 24x7 check — ${ops.length} playlist fixes`);
    return runQueue(chId, { auto: true });
  }

  // ---------- restore from a backup (queued like everything else, after a confirm) ----------
  async function restore(chId, idx) {
    const m = await mem(chId);
    const b = m.backups[idx];
    if (!b) return;
    if (m.queue && pending(m.queue)) { toast('पहले चल रहा काम पूरा होने दें', 'info'); return; }
    let exists = null;
    try {
      const r = await yt(chId, 'GET', 'playlists', { params: { part: 'snippet,status', id: b.pid }, cost: 1 });
      exists = r.items?.[0] || null;
    } catch (e) { toast('YouTube से जाँच नहीं हो पाई: ' + e.message, 'error'); return; }
    const ops = [];
    if (exists) {
      let items;
      try { items = await pageAll(chId, 'playlistItems', { part: 'contentDetails', playlistId: b.pid }, 5000); }
      catch (e) { toast('YouTube से जाँच नहीं हो पाई: ' + e.message, 'error'); return; }
      const now = new Set(items.map(x => x.contentDetails?.videoId));
      const want = new Set(b.vids);
      if (exists.snippet?.title !== b.title || (exists.snippet?.description || '') !== (b.desc || '')) ops.push({ op: 'update', pid: b.pid, title: b.title, desc: b.desc || '' });
      b.vids.filter(v => !now.has(v)).forEach(vid => ops.push({ op: 'add', pid: b.pid, vid }));
      items.filter(x => !want.has(x.contentDetails?.videoId)).forEach(x => ops.push({ op: 'remove', pid: b.pid, iid: x.id, vid: x.contentDetails?.videoId }));
    } else {
      const key = 'restore:' + b.pid;
      ops.push({ op: 'create', key, title: b.title + ' ', desc: b.desc || '', privacy: b.privacy || 'public' });
      b.vids.forEach(vid => ops.push({ op: 'add', key, vid }));
    }
    if (!ops.length) { toast('यह प्लेलिस्ट पहले जैसी ही है', 'info'); return; }
    openModal('Restore playlist?', `<div class="plm-confirm">
      <div class="plm-conf-ch">${esc(b.title)}</div>
      <ul class="plm-hi"><li>${exists ? 'नाम, डिस्क्रिप्शन और वीडियो बैकअप जैसे कर दिए जाएँगे।' : 'प्लेलिस्ट दोबारा बनेगी (नया लिंक) और उसके सारे वीडियो वापस जुड़ेंगे।'}</li><li>${ops.length} बदलाव · ≈ ${nf(ops.length * UNIT_WRITE)} quota units</li></ul>
      <div class="plm-row"><button type="button" class="plm-btn" onclick="closeModal()">Cancel</button><button type="button" class="plm-btn plm-btn-main" id="plmConfirmRestore">Restore</button></div></div>`);
    document.getElementById('plmConfirmRestore')?.addEventListener('click', async () => {
      closeModal();
      m.queue = { at: Date.now(), ops, map: {}, paused: false, note: '', restore: true };
      await persist(chId, 'queue');
      runQueue(chId, { auto: false });
    });
  }

  // ---------- one click: backups out, old playlists out ----------
  async function dropBackups(chId, idx = -1) {
    const m = await mem(chId);
    m.backups = idx >= 0 ? m.backups.filter((_, i) => i !== idx) : [];
    await persist(chId, 'backups'); rerender();
  }
  // old playlists that are no longer needed: every one of their videos already sits in one of the new playlists (read fresh from YouTube)
  function oldOnes(chId, m) {
    const b = brain(chId);
    if (!m?.data || !b.goal || !b.goal.done || (m.queue && pending(m.queue))) return [];
    const mine = new Set([...b.topics.map(t => t.pid), b.shorts?.pid].filter(Boolean));
    const inNew = new Set(m.data.playlists.filter(p => mine.has(p.id)).flatMap(p => p.items.map(x => x.vid)));
    return m.data.playlists.filter(p => !mine.has(p.id) && p.items.every(x => x.own && inNew.has(x.vid)));
  }
  async function dropOld(chId) {
    toast('YouTube से ताज़ा जाँच…', 'info');
    await scan(chId, { quiet: true });
    const m = await mem(chId), list = oldOnes(chId, m);
    if (!m.data || Date.now() - m.data.at > 120000) { toast('चैनल पढ़ा नहीं गया, थोड़ी देर बाद करें', 'error'); return; }
    if (!list.length) { toast('हटाने लायक पुरानी प्लेलिस्ट नहीं है', 'info'); rerender(); return; }
    openModal('Delete old playlists?', `<div class="plm-confirm">
      <div class="plm-pre plm-del-list">${list.map(p => `• ${esc(p.title)} (${p.items.length})`).join('\n')}</div>
      <ul class="plm-hi"><li>इनके सारे वीडियो नई प्लेलिस्ट में मौजूद हैं, वीडियो नहीं हटेंगे।</li><li>प्लेलिस्ट YouTube से हमेशा के लिए हटेगी, उसका पुराना लिंक बंद हो जाएगा।</li></ul>
      <div class="plm-row"><button type="button" class="plm-btn" onclick="closeModal()">Cancel</button><button type="button" class="plm-btn plm-btn-main" id="plmOldGo">Delete ${list.length}</button></div></div>`);
    document.getElementById('plmOldGo')?.addEventListener('click', async () => {
      closeModal();
      const ops = list.map(p => ({ op: 'delete', pid: p.id, title: p.title, empty: !p.items.length }));
      await backupTouched(chId, m, ops);
      m.queue = { at: Date.now(), goalAt: 0, audit: true, ops, map: {}, paused: false, note: '' };
      await persist(chId, 'queue');
      runQueue(chId, { auto: false });
    });
  }

  // ======================= 4. NEW UPLOADS → the right playlist, by themselves =======================
  const MAINT_EVERY = 20 * 60000; // a look costs 1-2 quota units
  const PL_STOP = new Set('the a an of and or to in on for with is are was were this that by from at as live video videos shorts short full part episode ep new hindi india indian में की का के और है से को पर ने एक ये वो क्या'.split(' '));
  const plWords = (t) => new Set(String(t || '').toLowerCase().replace(/[^\p{L}\p{M}\p{N} ]/gu, ' ').split(/\s+/).filter(w => w.length > 2 && !PL_STOP.has(w)));
  // before any plan exists: pick the closest existing playlist of the same kind
  async function pickExisting(m, v) {
    const own = (m.data.playlists || []).filter(p => p.privacy !== 'private' && fitsKind(m, p, v.kind));
    if (!own.length) return { pid: '', how: '' };
    const sample = (p) => p.items.slice(-4).map(x => m.data.videos[x.vid]?.t).filter(Boolean).map(t => t.slice(0, 70));
    const vw = plWords(`${v.t} ${(v.tags || []).join(' ')}`);
    const scored = own.map(p => { const pw = plWords(`${p.title} ${p.desc || ''} ${sample(p).join(' ')}`); let inter = 0; vw.forEach(w => { if (pw.has(w)) inter++; }); return { p, inter }; }).sort((a, b) => b.inter - a.inter);
    if (v.kind !== 'video' || scored.length === 1) return { pid: scored[0].p.id, how: 'kind' };
    return scored[0].inter >= 2 ? { pid: scored[0].p.id, how: 'words' } : { pid: '', how: '' };
  }
  async function ensureSlotPlaylist(chId, m, slot, auto) {
    const b = brain(chId);
    const cur = b.shorts;
    if (cur?.pid) return cur.pid;
    // one already on the channel?
    const want = slot === 'S' ? 'short' : 'stream';
    const p = (m.data.playlists || []).filter(p => p.privacy !== 'private' && fitsKind(m, p, want)).sort((a, b2) => kindMix(m, b2).all - kindMix(m, a).all)[0];
    if (p) { setSlotPid(chId, slot, p.id, p.title); return p.id; }
    if (!b.topics.length) return ''; // he hasn't approved a plan yet: no new playlist by itself
    const st = slotTitles(chId, m)[slot];
    const names = (await pageAll(chId, 'playlists', { part: 'snippet', mine: 'true' }, 500)).map(x => ({ id: x.id, t: normT(x.snippet?.title) }));
    const ex = names.find(x => x.t === normT(st.title));
    if (ex) { setSlotPid(chId, slot, ex.id, st.title); return ex.id; }
    if (budgetLeft() < UNIT_WRITE * 2) return '';
    const r = await yt(chId, 'POST', 'playlists', { params: { part: 'snippet,status' }, body: { snippet: { title: st.title, description: st.desc }, status: { privacyStatus: cfg().privacy || 'public' } }, cost: UNIT_WRITE, auto });
    if (!r.id) return '';
    setSlotPid(chId, slot, r.id, st.title);
    m.data.playlists.push({ id: r.id, title: st.title, desc: st.desc, privacy: cfg().privacy, lang: '', items: [] });
    log(`${chTitle(chId)}: created playlist "${st.title}"`);
    return r.id;
  }
  const MAINT_RUN = {};
  async function maintTick(chId, opts = {}) {
    if (MAINT_RUN[chId]) return 'पहले से चल रहा है';
    MAINT_RUN[chId] = true;
    try { return await maintTickRun(chId, opts); } finally { MAINT_RUN[chId] = false; }
  }
  async function maintTickRun(chId, { force = false, auto = true } = {}) {
    const m = await mem(chId);
    const c = cfg();
    if (!c.auto && !force) return '';
    if (m.queue && pending(m.queue) && RUNNING[chId]) return '';
    if (!force && Date.now() - (m.maint.lastCheck || 0) < MAINT_EVERY) return '';
    if (budgetLeft() < 4) return 'आज का हिस्सा पूरा';
    if (!m.data) { await scan(chId, { quiet: true }); if (!m.data) return '⚠ चैनल पढ़ा नहीं गया'; }
    let b = brain(chId);
    if (!b.seenInit) { // first time on any device: every public video already up counts as handled
      const seen0 = {}; Object.entries(m.data.videos || {}).forEach(([id, v]) => { if (placeable(v)) seen0[id] = 1; });
      editBrain(chId, (bb) => { if (!bb.seenInit) { bb.seen = { ...seen0, ...bb.seen }; bb.seenInit = Date.now(); } });
      b = brain(chId);
    }
    m.maint.lastCheck = Date.now();
    let added = 0, err = '';
    try {
      const up = await yt(chId, 'GET', 'playlistItems', { params: { part: 'contentDetails', playlistId: 'UU' + chId.slice(2), maxResults: '15' }, cost: 1 });
      const fresh = (up.items || []).map(x => x.contentDetails?.videoId).filter(id => id && !b.seen[id]);
      if (fresh.length) {
        const r = await yt(chId, 'GET', 'videos', { params: { part: 'snippet,contentDetails,liveStreamingDetails,status', id: fresh.join(',') }, cost: 1 });
        const ready = [];
        for (const v of (r.items || [])) {
          const lbc = v.snippet?.liveBroadcastContent || 'none';
          const priv = v.status?.privacyStatus || '';
          // only a video the public can see; an unlisted / private / upcoming one is checked again later
          if (priv !== 'public' || lbc !== 'none') continue;
          if (typeof uapPlaceholderTitle === 'function' && uapPlaceholderTitle(v.snippet?.title || '')) continue; // raw file name: wait for the real title
          const dur = typeof parseIsoDurSec === 'function' ? parseIsoDurSec(v.contentDetails?.duration) : 0;
          const x = { t: v.snippet?.title || '', d: String(v.snippet?.description || '').slice(0, 300), tags: (v.snippet?.tags || []).slice(0, 8), dur, live: Boolean(v.liveStreamingDetails?.actualStartTime), lbc, pub: v.snippet?.publishedAt || '', priv, kind: 'video' };
          if (x.live) { try { x.kind = (await inList(chId, 'UULV' + chId.slice(2), v.id)) ? 'stream' : 'video'; } catch (e) { x.kind = 'stream'; } } // a Premiere is a normal video
          if (x.kind === 'video' && dur > 0 && dur <= 180) { try { if (await inList(chId, 'UUSH' + chId.slice(2), v.id)) x.kind = 'short'; } catch (e) { if (dur <= 60) x.kind = 'short'; } }
          m.data.videos[v.id] = x;
          if (!m.data.order.includes(v.id)) m.data.order.unshift(v.id);
          ready.push(v.id);
        }
        if (ready.length) {
          await persist(chId, 'data');
          const longs = ready.filter(id => m.data.videos[id].kind === 'video' || m.data.videos[id].kind === 'stream');
          if (b.topics.length && longs.length) { editBrain(chId, (bb) => { longs.forEach(id => { delete bb.cls[id]; }); }); await classifyLong(chId, m, { manual: !auto, quiet: true, only: longs }); } // judge the final title
          b = brain(chId);
          for (const id of ready) {
            const v = m.data.videos[id];
            let pid = '', how = 'plan', pt = '';
            if (v.kind === 'short') pid = await ensureSlotPlaylist(chId, m, 'S', auto);
            else if (b.topics.some(t => (t.kind || 'video') === v.kind)) { const t = b.topics.find(t => t.k === b.cls[id]); if (!t) continue; pid = t.pid || ''; pt = t.title; if (!pid) { editBrain(chId, (bb) => { bb.seen[id] = 1; bb.log.unshift({ at: Date.now(), vid: id, t: v.t.slice(0, 90), pid: '', pt: '', note: 'विषय की प्लेलिस्ट अभी नहीं बनी — Plan Apply होने पर जुड़ेगा' }); bb.log = bb.log.slice(0, 40); }); continue; } }
            else { const r2 = await pickExisting(m, v); pid = r2.pid; how = r2.how; }
            const pl = m.data.playlists.find(p => p.id === pid);
            if (!pid) { editBrain(chId, (bb) => { bb.seen[id] = 1; bb.log.unshift({ at: Date.now(), vid: id, t: v.t.slice(0, 90), pid: '', pt: '', note: 'कोई मिलती प्लेलिस्ट नहीं — Plan बनाएँ' }); bb.log = bb.log.slice(0, 40); }); continue; }
            if (budgetLeft() < UNIT_WRITE + 1) break; // tomorrow
            try {
              const exIid = await inList(chId, pid, id); // phone or PC may have added it a moment ago
              let iid = exIid;
              if (!exIid) {
                const ins = await yt(chId, 'POST', 'playlistItems', { params: { part: 'snippet' }, body: { snippet: { playlistId: pid, resourceId: { kind: 'youtube#video', videoId: id } } }, cost: UNIT_WRITE, auto: true });
                iid = ins.id || ''; added++;
                log(`${chTitle(chId)}: "${v.t.slice(0, 50)}" → ${pl ? pl.title : pt || pid}`);
              }
              if (pl && !pl.items.some(x => x.vid === id)) pl.items.push({ iid, vid: id, pos: pl.items.length, own: true });
              editBrain(chId, (bb) => { bb.seen[id] = 1; if (!exIid) { bb.log.unshift({ at: Date.now(), vid: id, t: v.t.slice(0, 90), pid, pt: pl ? pl.title : pt, iid, how, dev: devId() }); bb.log = bb.log.slice(0, 40); } });
            } catch (e) {
              if (e.status === 404) {
                editBrain(chId, (bb) => { // that playlist was deleted on YouTube: forget it, the next plan makes a new one
                  if (bb.shorts?.pid === pid) bb.shorts = null;
                  bb.topics.forEach(t => { if (t.pid === pid) t.pid = ''; });
                });
              } else throw e;
            }
          }
          await persist(chId, 'data');
        }
      }
    } catch (e) { err = String(e.message || e).slice(0, 140); }
    m.maint.err = err;
    await persist(chId, 'maint');
    rerender();
    return err ? '⚠ ' + err : added ? `${added} नए वीडियो प्लेलिस्ट में डाले` : 'कोई नया वीडियो नहीं';
  }
  async function undoAdd(chId, idx) {
    const e = brain(chId).log[idx];
    if (!e || !e.iid || e.undone) return;
    try {
      await yt(chId, 'DELETE', 'playlistItems', { params: { id: e.iid }, cost: UNIT_WRITE, text: true });
    } catch (err) { if (err.status !== 404) { toast('Undo नहीं हुआ: ' + err.message, 'error'); return; } }
    editBrain(chId, (b) => { const x = b.log.find(z => z.at === e.at && z.vid === e.vid); if (x) x.undone = true; });
    const pl = MEM[chId]?.data?.playlists.find(p => p.id === e.pid);
    if (pl) pl.items = pl.items.filter(x => x.iid !== e.iid);
    toast('हटा दिया');
    rerender();
  }

  // ======================= UI =======================
  function hiList(items) { return `<ul class="plm-hi">${items.map(x => `<li>${x}</li>`).join('')}</ul>`; }
  function stepCard(n, title, stat, btnHtml, state_) {
    return `<div class="plm-step ${state_ || ''}"><div class="plm-step-n">${n}</div><div class="plm-step-b"><div class="plm-step-t">${title}</div><div class="plm-step-s">${stat}</div></div>${btnHtml}</div>`;
  }
  // Phone ⇄ PC: are both devices on the same Drive Sync?
  function syncCard() {
    const on = typeof hasSyncAccount === 'function' && hasSyncAccount();
    const code = typeof syncCode === 'function' ? syncCode() : '';
    const pr = window.SSIRO_Presence ? SSIRO_Presence.status() : null;
    const me = window.SSIRO_Presence && SSIRO_Presence.me ? SSIRO_Presence.me() : devId();
    const kindName = (k) => k === 'desktop' ? 'PC' : k === 'tablet' ? 'Tablet' : 'Phone';
    const devs = pr ? Object.entries(pr.devices || {}).filter(([, d]) => d && Date.now() - (d.at || 0) < 7 * 86400000).sort((a, b) => (b[1].at || 0) - (a[1].at || 0)) : [];
    const others = devs.filter(([id]) => id !== me);
    const err = typeof SYNC !== 'undefined' && SYNC.err;
    const fixed = typeof syncAuth === 'function' && syncAuth().rt;
    const home = typeof syncHomeCh === 'function' ? syncHomeCh() : '';
    const list = chans().filter(c => c.refreshToken || c.accessToken || c.id === state.selectedChannel);
    const status = !on ? 'Off' : err ? 'Error' : others.length ? 'Linked' : 'Only this device';
    const dot = !on || err ? 'plm-dot-r' : others.length ? 'plm-dot-g' : 'plm-dot-a';
    return `<div class="bento-card plm-q">
      <div class="plm-q-h"><b><span class="plm-dot ${dot}"></span>Phone ⇄ PC</b><span>${esc(status)}</span></div>
      <div class="plm-sync-row">
        ${code ? `<span class="plm-chip">Sync ID <b>${esc(code)}</b></span>` : ''}
        ${devs.map(([id, d]) => `<span class="plm-chip">${id === me ? '● ' : ''}${kindName(d.kind)} <i>${id === me ? 'this' : ago(d.at)}</i></span>`).join('')}
      </div>
      ${err ? `<div class="plm-muted">⚠ ${esc(String(err).slice(0, 120))}</div>` : ''}
      ${on && !fixed && !(typeof fbSync === 'function' && fbSync()) && list.length > 1 ? `<label class="plm-sel"><span>Sync via</span><select data-plm-synchome>${list.map(c => `<option value="${esc(c.id)}" ${c.id === home ? 'selected' : ''}>${esc(String(c.title || 'Channel').slice(0, 26))}</option>`).join('')}</select></label>` : ''}
      <details class="plm-det plm-det-in"><summary>Help</summary>${hiList([
        'फ़ोन और PC पर Sync ID एक जैसा होना चाहिए, तभी दोनों एक ही डेटा देखते हैं।',
        'Sync ID अलग हो तो दोनों पर Phone ⇄ PC sync में एक ही Gmail से साइन इन करें।',
        'दूसरा डिवाइस यहाँ तभी दिखता है जब उस पर ऐप खुला हो (हर मिनट अपडेट)।',
        'प्लेलिस्ट के विषय, हर वीडियो की जगह और मंज़ूर प्लान दोनों पर अपने-आप पहुँचते हैं; अधूरा काम दूसरा डिवाइस आगे बढ़ाता है।'
      ])}</details>
    </div>`;
  }
  function topicsCard(chId, m, b) {
    if (!b.topics.length) return '';
    const v = m.data?.videos || {};
    const cnt = {}; Object.entries(b.cls).forEach(([id, k]) => { if (placeable(v[id])) cnt[k] = (cnt[k] || 0) + 1; });
    const ns = m.data ? m.data.order.filter(id => v[id]?.kind === 'short' && placeable(v[id])).length : 0;
    const row = (title, n, pid) => `<div class="plm-bk-row"><div><b>${esc(title)}</b><span>${nf(n)} videos · ${pid ? 'Playlist ✓' : 'New'}</span></div></div>`;
    const grp = (kind) => b.topics.filter(t => (t.kind || 'video') === kind && cnt[t.k]); // only playlists that really hold videos
    const vt = grp('video'), lt = grp('stream');
    const total = vt.length + lt.length + (ns ? 1 : 0);
    return `<details class="plm-det" ${UI.topicsOpen ? 'open' : ''} data-plm-topics><summary>Playlists <span class="plm-muted">${total} / ${cfg().maxPl}</span></summary>
      ${vt.length ? `<div class="plm-lbl">Videos</div><div class="plm-bk">${vt.map(t => row(t.title, cnt[t.k], t.pid)).join('')}</div>` : ''}
      ${lt.length ? `<div class="plm-lbl plm-mt">Live</div><div class="plm-bk">${lt.map(t => row(t.title, cnt[t.k], t.pid)).join('')}</div>` : ''}
      ${ns ? `<div class="plm-lbl plm-mt">Shorts</div><div class="plm-bk">${row(b.shorts?.title || 'Shorts', ns, b.shorts?.pid)}</div>` : ''}
      <div class="plm-row plm-row-r"><button type="button" class="plm-btn plm-btn-xs" data-plm-act="redesign"><i data-lucide="wand-2" class="plm-ic"></i>Redesign</button></div>
      ${hiList(['वीडियो और लाइव की प्लेलिस्ट अलग-अलग विषय पर; Shorts की एक ही।', 'ये विषय फ़ोन-PC दोनों पर एक ही रहते हैं। Redesign से AI नए सिरे से तय करता है (फिर Plan → Apply)।'])}
    </details>`;
  }
  function vidStrip(m, card, list, mode) {
    if (!list.length) return '';
    return `<div class="plm-vs-h">${mode === 'add' ? `+ ${list.length} videos to add` : `− ${list.length} videos to move out`} <span class="plm-muted">· tap a video to leave it out</span></div>
      <div class="plm-vs" data-m-skip>${list.slice(0, 60).map(vid => {
        const v = m.data.videos[vid] || {};
        const off = card.skip[vid];
        return `<button type="button" class="plm-v ${off ? 'plm-v-off' : ''} wrap-ok" data-m-card data-plm-skip="${esc(card.key)}" data-vid="${esc(vid)}" title="${esc(v.t || vid)}"><img loading="lazy" src="${thumb(vid)}" alt=""><span>${esc(String(v.t || vid).slice(0, 60))}</span>${off ? '<em>Left out</em>' : ''}</button>`;
      }).join('')}${list.length > 60 ? `<div class="plm-more">+${list.length - 60}</div>` : ''}</div>`;
  }
  function cardHtml(m, card) {
    const open = UI.open[card.key];
    const tChanged = card.act !== 'create' && card.newT !== card.oldT;
    const dChanged = (card.newD || '') !== (card.oldD || '') && card.act !== 'delete' && card.act !== 'merge';
    const adds = card.add.filter(v => !card.skip[v]).length, rems = card.rem.filter(x => !card.skip[x.vid]).length;
    const into = card.into ? m.plan.cards.find(c => c.key === card.into) : null;
    const lead = card.act === 'create' ? card.add[0] : (card.ids?.[0] || m.data?.playlists.find(p => p.id === card.pid)?.items[0]?.vid || '');
    const editable = card.act === 'create' || card.act === 'edit';
    return `<div class="plm-card plm-a-${card.act} ${card.on ? '' : 'plm-card-off'}">
      <div class="plm-card-top">
        ${card.act !== 'keep' ? `<label class="plm-tick" data-m-card><input type="checkbox" data-plm-on="${esc(card.key)}" ${card.on ? 'checked' : ''}><span></span></label>` : '<span class="plm-tick-ph"></span>'}
        ${lead ? `<img class="plm-card-img" loading="lazy" src="${thumb(lead)}" alt="">` : '<div class="plm-card-img"></div>'}
        <div class="plm-card-main">
          <div class="plm-badges"><span class="plm-act">${ACTS[card.act]}</span>${card.kind ? `<span class="plm-kind">${KINDS[card.kind]}</span>` : ''}${card.privacy === 'private' ? '<span class="plm-kind">Private</span>' : ''}</div>
          ${tChanged ? `<div class="plm-old">${esc(card.oldT)}</div>` : ''}
          <div class="plm-title ${tChanged || card.act === 'create' ? 'plm-new' : ''} ${card.act === 'delete' || card.act === 'merge' ? 'plm-strike' : ''}">${esc(card.newT)}</div>
          <div class="plm-meta">${card.total} videos${adds ? ` · <b class="plm-g">+${adds}</b>` : ''}${rems ? ` · <b class="plm-r">−${rems}</b>` : ''}${dChanged ? ' · new description' : ''}${into ? ` → ${esc(into.newT)}` : ''}${card.reason ? ` · ${esc(card.reason)}` : ''}</div>
        </div>
      </div>
      ${(editable || dChanged || adds || rems) ? `<button type="button" class="plm-open" data-plm-open="${esc(card.key)}">${open ? 'Hide details' : 'Details'}</button>` : ''}
      ${open ? `<div class="plm-body">
        ${editable ? `<label class="plm-lbl">Title</label><input class="plm-in" maxlength="150" data-plm-t="${esc(card.key)}" value="${esc(card.newT)}">
          <label class="plm-lbl">Description</label><textarea class="plm-in" rows="4" maxlength="4900" data-plm-d="${esc(card.key)}">${esc(card.newD)}</textarea>
          ${dChanged && card.oldD ? `<details class="plm-det plm-det-in"><summary>Old description</summary><div class="plm-pre">${esc(card.oldD)}</div></details>` : ''}`
        : `<div class="plm-pre">${esc(card.oldD || '—')}</div>`}
        ${vidStrip(m, card, card.add, 'add')}
        ${vidStrip(m, card, card.rem.map(x => x.vid), 'rem')}
      </div>` : ''}
    </div>`;
  }
  function queueCard(chId, m, b) {
    const q = m.queue;
    const g = b.goal;
    if (!q) {
      if (g && !g.done) {
        const other = g.run && g.run.dev !== devId() && Date.now() - (g.run.at || 0) < 15 * 60000;
        return `<div class="bento-card plm-q"><div class="plm-q-h"><b>Approved plan</b><span>${other ? 'On other device' : 'Waiting'}</span></div><div class="plm-muted">${other ? 'दूसरे डिवाइस पर चल रहा है — यहाँ दोबारा नहीं होगा।' : 'यह डिवाइस YouTube से ताज़ा पढ़कर बचा काम आगे बढ़ाएगा।'}</div>
          ${other ? '' : `<div class="plm-row"><button type="button" class="plm-btn plm-btn-main" data-plm-act="goalnow"><i data-lucide="play" class="plm-ic"></i>Continue here</button></div>`}</div>`;
      }
      return '';
    }
    const total = q.ops.length, done = q.ops.filter(o => o.st).length, left = total - done;
    const fail = q.ops.filter(o => o.st === 'fail');
    const pct = total ? Math.round(done / total * 100) : 0;
    const run = RUNNING[chId];
    const est = unitsText(left * UNIT_WRITE);
    return `<div class="bento-card plm-q">
      <div class="plm-q-h"><b>${run ? 'Applying on YouTube…' : left ? 'Changes waiting' : 'Done'}</b><span>${done}/${total}</span></div>
      <div class="plm-bar"><i style="width:${pct}%"></i></div>
      <div class="plm-muted">${left ? `${left} left · about ${est.days} day${est.days > 1 ? 's' : ''} · today ${nf(spentToday())}/${nf(cfg().budget)} units` : ''}</div>
      ${q.note ? `<div class="plm-muted">${esc(q.note)}</div>` : ''}
      ${fail.length ? `<details class="plm-det"><summary>${fail.length} failed</summary><div class="plm-pre">${fail.slice(0, 20).map(o => esc(`${o.op} ${o.vid || o.title || ''}: ${o.err}`)).join('\n')}</div></details>` : ''}
      ${left ? `<div class="plm-row">
        ${run ? `<button type="button" class="plm-btn" data-plm-act="pause"><i data-lucide="pause" class="plm-ic"></i>Pause</button>` : `<button type="button" class="plm-btn plm-btn-main" data-plm-act="resume"><i data-lucide="play" class="plm-ic"></i>Resume</button>`}
        ${run ? '' : `<button type="button" class="plm-btn" data-plm-act="cancel"><i data-lucide="x" class="plm-ic"></i>Cancel rest</button>`}
      </div>` : `<div class="plm-row"><button type="button" class="plm-btn" data-plm-act="clearq"><i data-lucide="check" class="plm-ic"></i>Close</button></div>`}
    </div>`;
  }
  function maintCard(chId, m, b) {
    const c = cfg();
    const lg = b.log.slice(0, 10);
    return `<div class="bento-card plm-q">
      <div class="plm-q-h"><b>Auto-add new uploads</b><span>${c.auto ? 'On' : 'Off'}</span></div>
      <div class="plm-muted">${m.maint.lastCheck ? `last check ${when(m.maint.lastCheck)}` : 'not checked yet'} · every 20 min · PC first</div>
      ${b.goal && b.goal.done ? `<div class="plm-muted">24x7 check: ${b.auditAt ? when(b.auditAt) : 'soon'} · every 6 h · misplaced videos moved, empty playlists deleted</div>` : ''}
      ${m.maint.err ? `<div class="plm-muted">⚠ ${esc(m.maint.err)}</div>` : ''}
      ${lg.length ? `<div class="plm-bk">${lg.map((e, i) => `<div class="plm-bk-row"><div><b>${esc(String(e.t).slice(0, 80))}</b><span>${e.pid ? `→ ${esc(e.pt || 'playlist')}` : esc(e.note || '')} · ${when(e.at)}</span></div>${e.iid ? (e.undone ? '<span class="plm-muted">Undone</span>' : `<button type="button" class="plm-btn plm-btn-xs" data-plm-undo="${i}" title="Undo" aria-label="Undo"><i data-lucide="undo-2" class="plm-ic"></i></button>`) : ''}</div>`).join('')}</div>` : ''}
      <div class="plm-row"><button type="button" class="plm-btn" data-plm-act="maintnow" ${c.auto ? '' : 'disabled'}><i data-lucide="refresh-cw" class="plm-ic"></i>Check now</button></div>
    </div>`;
  }

  window.renderPlaylistView = function renderPlaylistView() {
    const chId = curCh();
    const list = chans();
    const c = cfg();
    const pills = list.length > 1 ? `<div class="plm-pills">${list.map(x => `<button type="button" class="plm-pill ${x.id === chId ? 'plm-pill-on' : ''}" data-plm-ch="${esc(x.id)}">${x.avatar ? `<img src="${esc(x.avatar)}" alt="">` : ''}${esc(String(x.title || 'Channel').slice(0, 22))}</button>`).join('')}</div>` : '';
    const head = typeof moduleHeader === 'function' ? moduleHeader('playlists') : '';
    if (!chId) return `${head}<div class="bento-card plm-empty"><div>📺</div><b>Connect a YouTube channel first</b></div>`;
    const m = MEM[chId];
    if (!m?.loaded) {
      if (!UI.loading[chId]) { UI.loading[chId] = true; mem(chId).then(() => { UI.loading[chId] = false; rerender(); }); }
      return `${head}${pills}<div class="bento-card plm-empty"><div class="plm-spin"></div></div>`;
    }
    const b = brain(chId);
    const busy = UI.busy[chId];
    const login = hasLogin(chId);
    const d = m.data;
    const scanStat = d ? `${nf(d.order.length)} videos · ${d.playlists.length} playlists · ${when(d.at)}` : 'Not scanned yet';
    const plan = m.plan && m.plan.tv === b.tv ? m.plan : null;
    const qPending = m.queue && pending(m.queue);
    const cnt = (a) => plan ? plan.cards.filter(x => x.act === a).length : 0;
    const onCards = plan ? plan.cards.filter(x => x.on && x.act !== 'keep') : [];
    const ops = plan ? buildQueue(plan.cards) : [];
    const est = unitsText(ops.length * UNIT_WRITE);

    const steps = `<div class="plm-steps">
      ${stepCard(1, 'Scan channel', busy === 'scan' ? 'Scanning…' : scanStat,
        `<button type="button" class="plm-btn ${d ? '' : 'plm-btn-main'}" data-plm-act="scan" ${busy || !login ? 'disabled' : ''} title="${d ? 'Rescan' : 'Scan'}" aria-label="${d ? 'Rescan' : 'Scan'}"><i data-lucide="scan-search" class="plm-ic"></i></button>`, d ? 'plm-done' : 'plm-now')}
      ${stepCard(2, 'Make plan', busy === 'plan' ? 'AI is choosing topics and placing videos…' : plan ? `${onCards.length} changes · ${when(plan.at)}` : `Max ${c.maxPl} playlists · videos · live · 1 Shorts`,
        `<button type="button" class="plm-btn ${d && !plan ? 'plm-btn-main' : ''}" data-plm-act="plan" ${busy || !d || qPending ? 'disabled' : ''} title="${plan ? 'Remake' : 'Plan'}" aria-label="${plan ? 'Remake' : 'Plan'}"><i data-lucide="sparkles" class="plm-ic"></i></button>`, plan ? 'plm-done' : d ? 'plm-now' : '')}
      ${stepCard(3, 'Approve & apply', qPending ? 'Running — see below' : plan ? `${ops.length} YouTube changes · about ${est.days} day${est.days > 1 ? 's' : ''}` : 'Nothing changes until you approve',
        `<button type="button" class="plm-btn ${plan && ops.length ? 'plm-btn-main' : ''}" data-plm-act="apply" ${busy || !plan || !ops.length || qPending || !login ? 'disabled' : ''} title="Apply" aria-label="Apply"><i data-lucide="upload" class="plm-ic"></i></button>`, plan && !qPending ? 'plm-now' : '')}
    </div>`;

    const settings = `<details class="plm-det"><summary>Settings</summary>
      <div class="plm-set">
        <label class="plm-sel"><span>Max playlists</span><select data-plm-cfg="maxPl">${[10, 12, 15].map(n => `<option value="${n}" ${c.maxPl === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <label class="plm-sw"><input type="checkbox" data-plm-cfg="del" ${c.del ? 'checked' : ''}><span>Delete extra playlists</span></label>
        <label class="plm-sw"><input type="checkbox" data-plm-cfg="auto" ${c.auto ? 'checked' : ''}><span>Auto-add new uploads</span></label>
        <label class="plm-sel"><span>New playlists</span><select data-plm-cfg="privacy"><option value="public" ${c.privacy === 'public' ? 'selected' : ''}>Public</option><option value="unlisted" ${c.privacy === 'unlisted' ? 'selected' : ''}>Unlisted</option><option value="private" ${c.privacy === 'private' ? 'selected' : ''}>Private</option></select></label>
        <label class="plm-sel"><span>Daily budget</span><select data-plm-cfg="budget">${[1000, 2500, 4000, 6000].map(n => `<option value="${n}" ${c.budget === n ? 'selected' : ''}>${nf(n)}/day</option>`).join('')}</select></label>
      </div>
      ${hiList(['Max playlists में वीडियो, लाइव और 1 Shorts — सब गिने जाते हैं।', 'Daily budget: एक बदलाव = 50 units। ज़्यादा budget = जल्दी पूरा, पर दूसरे कामों के लिए कोटा कम।', 'बदलाव के बाद Remake दबाएँ।'])}
    </details>`;
    const help = `<details class="plm-det"><summary>How it works</summary>${hiList([
      'हर वीडियो अपने विषय की एक प्लेलिस्ट में; असली लाइव स्ट्रीम अलग Live विषय-प्लेलिस्ट में; सारे Shorts एक Shorts प्लेलिस्ट में।',
      'Apply के बाद हर 6 घंटे ऐप चैनल दोबारा जाँचता है: गलत जगह पड़ा वीडियो सही प्लेलिस्ट में, खाली प्लेलिस्ट अपने-आप हटती है।',
      'बैकअप अपने-आप बनता है — आपको कुछ नहीं करना।',
      'आपकी मौजूदा प्लेलिस्ट पहले इस्तेमाल होती हैं — एक नाम की दूसरी प्लेलिस्ट कभी नहीं बनती।',
      'बाकी फ़ालतू प्लेलिस्ट के वीडियो सही जगह पहुँचने के बाद वह हटती है — आपकी मंज़ूरी और बैकअप के साथ।',
      'नया वीडियो 20 मिनट में अपने-आप सही प्लेलिस्ट में जाता है। PC पर ऐप खुला हो तो काम PC पर चलता है (डेस्कटॉप ऐप बंद करने पर भी ट्रे में चलता है)।',
      'फ़ोन और PC एक-दूसरे का काम जानते हैं; जो काम एक पर हुआ वह दूसरे पर दोबारा नहीं होता।'
    ])}</details>`;

    let planHtml = '';
    if (plan) {
      const F = [['all', 'All', plan.cards.length], ['create', 'Create', cnt('create')], ['edit', 'Edit', cnt('edit')], ['merge', 'Merge', cnt('merge')], ['delete', 'Delete', cnt('delete')], ['keep', 'Keep', cnt('keep')]].filter(x => x[0] === 'all' || x[2]);
      const shown = plan.cards.filter(x => UI.filter === 'all' || x.act === UI.filter);
      planHtml = `<div class="plm-filter" data-m-skip>${F.map(([k, l, n]) => `<button type="button" class="plm-chip-btn ${UI.filter === k ? 'on' : ''}" data-plm-filter="${k}">${l} <i>${n}</i></button>`).join('')}</div>
        <div class="plm-row plm-row-r">
          <button type="button" class="plm-btn" data-plm-act="allon"><i data-lucide="check-check" class="plm-ic"></i>Select all</button>
          <button type="button" class="plm-btn" data-plm-act="alloff"><i data-lucide="square" class="plm-ic"></i>Clear</button>
        </div>
        <div class="plm-cards">${shown.map(x => cardHtml(m, x)).join('')}</div>
        ${ops.length && !qPending ? `<div class="plm-sticky"><span>${onCards.length} playlists · ${ops.length} changes</span><button type="button" class="plm-btn plm-btn-main" data-plm-act="apply" ${busy || !login ? 'disabled' : ''}><i data-lucide="upload" class="plm-ic"></i>Apply</button></div>` : ''}`;
    }
    const old = oldOnes(chId, m);
    const oldCard = old.length ? `<div class="bento-card plm-bk-all"><span>${old.length} old playlist${old.length > 1 ? 's' : ''} no longer needed</span><button type="button" class="plm-btn plm-del" data-plm-act="dropold" ${busy || !login ? 'disabled' : ''} title="Delete old playlists" aria-label="Delete old playlists"><i data-lucide="trash-2" class="plm-ic"></i></button></div>` : '';
    const bk = m.backups.length ? `<details class="plm-det" ${UI.bkOpen ? 'open' : ''} data-plm-bkbox><summary>Backups <span class="plm-muted">${m.backups.length}</span></summary>
      <div class="plm-bk-all"><span>Kept 30 days</span><button type="button" class="plm-btn plm-btn-xs plm-del" data-plm-act="bkall" title="Delete all backups" aria-label="Delete all backups"><i data-lucide="trash-2" class="plm-ic"></i>All</button></div>
      <div class="plm-bk">${m.backups.slice(0, 40).map((x, i) => `<div class="plm-bk-row"><div><b>${esc(x.title)}</b><span>${x.vids.length} videos · ${x.why === 'delete' ? 'before delete' : 'before edit'} · ${when(x.at)}</span></div><div class="plm-bk-acts"><button type="button" class="plm-btn plm-btn-xs" data-plm-restore="${i}" ${qPending || !login ? 'disabled' : ''} title="Restore" aria-label="Restore"><i data-lucide="rotate-ccw" class="plm-ic"></i></button><button type="button" class="plm-btn plm-btn-xs plm-del" data-plm-bkdel="${i}" title="Delete backup" aria-label="Delete backup"><i data-lucide="trash-2" class="plm-ic"></i></button></div></div>`).join('')}</div>
      ${hiList(['Restore से प्लेलिस्ट बैकअप जैसी वापस हो जाती है; हटाई गई प्लेलिस्ट नए लिंक से बनती है।', 'Delete सिर्फ़ बैकअप हटाता है, YouTube की प्लेलिस्ट नहीं।'])}</details>` : '';

    return `${head}
      ${pills}
      ${!login ? `<div class="bento-card plm-warn">⚠ इस चैनल पर Google लॉगिन नहीं है — Connect से लॉगिन करें।</div>` : ''}
      ${UI.msg[chId] ? `<div class="bento-card plm-warn">${esc(UI.msg[chId])}</div>` : ''}
      ${syncCard()}
      ${steps}
      ${queueCard(chId, m, b)}
      ${oldCard}
      ${topicsCard(chId, m, b)}
      ${planHtml}
      ${maintCard(chId, m, b)}
      ${settings}${help}${bk}`;
  };

  window.bindPlaylistView = function bindPlaylistView(root) {
    const chId = curCh();
    if (!root || !chId) return;
    const m = MEM[chId];
    const card = (k) => m?.plan?.cards.find(x => x.key === k);
    const savePlan = () => persist(chId, 'plan');
    root.querySelectorAll('[data-plm-ch]').forEach(b => b.addEventListener('click', () => { setCfg({ ch: b.getAttribute('data-plm-ch') }); UI.filter = 'all'; rerender(); }));
    root.querySelectorAll('[data-plm-topics]').forEach(d => d.addEventListener('toggle', () => { UI.topicsOpen = d.open; }));
    root.querySelectorAll('[data-plm-synchome]').forEach(s => s.addEventListener('change', () => { if (typeof setSyncHome === 'function') { setSyncHome(s.value); toast('Sync updated — do the same on the other device', 'info'); setTimeout(rerender, 1500); } }));
    root.querySelectorAll('[data-plm-act]').forEach(b => b.addEventListener('click', async () => {
      const a = b.getAttribute('data-plm-act');
      if (a === 'scan') scan(chId);
      else if (a === 'plan') makePlan(chId);
      else if (a === 'redesign') {
        openModal('Redesign topics?', `<div class="plm-confirm">${hiList(['AI चैनल के विषय नए सिरे से तय करेगा, फिर नया प्लान बनेगा।', 'YouTube पर कुछ नहीं बदलेगा जब तक आप Apply न करें।'])}<div class="plm-row"><button type="button" class="plm-btn" onclick="closeModal()">Cancel</button><button type="button" class="plm-btn plm-btn-main" id="plmRedesignGo">Redesign</button></div></div>`);
        document.getElementById('plmRedesignGo')?.addEventListener('click', () => { closeModal(); makePlan(chId, { redesign: true }); });
      }
      else if (a === 'apply') confirmApply(chId);
      else if (a === 'allon' || a === 'alloff') { m.plan.cards.forEach(x => { if (x.act !== 'keep' && (UI.filter === 'all' || x.act === UI.filter)) x.on = a === 'allon'; }); await savePlan(); rerender(); }
      else if (a === 'pause') { if (m.queue) m.queue.paused = true; await persist(chId, 'queue'); rerender(); }
      else if (a === 'resume') { if (m.queue) m.queue.paused = false; runQueue(chId, { auto: false }); }
      else if (a === 'cancel') {
        if (m.queue) { m.queue.ops.forEach(o => { if (!o.st) { o.st = 'skip'; o.err = 'cancelled'; } }); m.queue.note = 'बाकी काम रद्द किया'; if (m.queue.goalAt) editBrain(chId, (bb) => { if (bb.goal && bb.goal.at === m.queue.goalAt) bb.goal.done = Date.now(); }); }
        await persist(chId, 'queue'); rerender();
      }
      else if (a === 'goalnow') { b.disabled = true; const r = await goalTick(chId); toast(r || 'कुछ नहीं', 'info'); rerender(); }
      else if (a === 'maintnow') { b.disabled = true; const r = await maintTick(chId, { force: true, auto: false }); toast(r || 'कुछ नहीं', 'info'); }
      else if (a === 'dropold') { b.disabled = true; await dropOld(chId); rerender(); }
      else if (a === 'bkall') { if (confirm(`${m.backups.length} बैकअप हटाएँ?\n\nYouTube की प्लेलिस्ट पर कोई असर नहीं होगा, पर इन बैकअप से वापस लाना संभव नहीं रहेगा।`)) await dropBackups(chId); }
      else if (a === 'clearq') { m.queue = null; await persist(chId, 'queue'); rerender(); }
    }));
    root.querySelectorAll('[data-plm-filter]').forEach(b => b.addEventListener('click', () => { UI.filter = b.getAttribute('data-plm-filter'); rerender(); }));
    root.querySelectorAll('[data-plm-on]').forEach(cb => cb.addEventListener('change', async () => { const x = card(cb.getAttribute('data-plm-on')); if (x) { x.on = cb.checked; await savePlan(); rerender(); } }));
    root.querySelectorAll('[data-plm-open]').forEach(b => b.addEventListener('click', () => { const k = b.getAttribute('data-plm-open'); UI.open[k] = !UI.open[k]; rerender(); }));
    root.querySelectorAll('[data-plm-skip]').forEach(b => b.addEventListener('click', async () => { const x = card(b.getAttribute('data-plm-skip')); const v = b.getAttribute('data-vid'); if (!x) return; if (x.skip[v]) delete x.skip[v]; else x.skip[v] = true; await savePlan(); rerender(); }));
    root.querySelectorAll('[data-plm-t]').forEach(inp => inp.addEventListener('change', async () => {
      const x = card(inp.getAttribute('data-plm-t')); if (!x) return;
      const t = inp.value.replace(/\s+/g, ' ').trim().slice(0, 150);
      if (t.length < 2) { toast('Title खाली नहीं हो सकता', 'error'); inp.value = x.newT; return; }
      x.newT = t; x.adopt = t;
      if (x.slot && x.slot !== 'S' && x.slot !== 'L') editBrain(chId, (bb) => { const tp = bb.topics.find(z => z.k === x.slot); if (tp) tp.title = t; });
      await savePlan(); rerender();
    }));
    root.querySelectorAll('[data-plm-d]').forEach(ta => ta.addEventListener('change', async () => { const x = card(ta.getAttribute('data-plm-d')); if (!x) return; x.newD = ta.value.slice(0, 4900); await savePlan(); }));
    root.querySelectorAll('[data-plm-cfg]').forEach(el => el.addEventListener('change', () => {
      const k = el.getAttribute('data-plm-cfg');
      const v = el.type === 'checkbox' ? el.checked : (k === 'budget' || k === 'maxPl' ? Number(el.value) : el.value);
      setCfg({ [k]: v });
      toast(k === 'budget' || k === 'auto' ? 'Saved' : 'Saved — Remake plan to use it', 'info');
      rerender();
    }));
    root.querySelectorAll('[data-plm-undo]').forEach(b => b.addEventListener('click', () => undoAdd(chId, Number(b.getAttribute('data-plm-undo')))));
    root.querySelectorAll('[data-plm-bkbox]').forEach(d => d.addEventListener('toggle', () => { UI.bkOpen = d.open; }));
    root.querySelectorAll('[data-plm-bkdel]').forEach(b => b.addEventListener('click', () => dropBackups(chId, Number(b.getAttribute('data-plm-bkdel')))));
    root.querySelectorAll('[data-plm-restore]').forEach(b => b.addEventListener('click', () => restore(chId, Number(b.getAttribute('data-plm-restore')))));
  };

  window.SSIRO_PLM = { healNames, goodName, oldOnes, dropOld, dropBackups, scan, makePlan, runQueue, buildQueue, startQueue, goalTick, auditTick, maintTick, undoAdd, mem, MEM, UI, spentToday, brain, brainChanged, computePlan, _test: { fitsKind, kindMix, placeable, normT } };

  // ---------- 24x7: approved work goes on after the daily quota reset, on whichever device runs the jobs ----------
  if (window.SSIRO_24x7 && !window.__plmJob) {
    window.__plmJob = true;
    SSIRO_24x7.register('playlists', {
      label: { hi: 'Playlist Manager (मंज़ूर बदलाव + नए वीडियो)', en: 'Playlist Manager (approved changes + new uploads)' },
      everyMin: 10, firstDelayMin: 1, ai: true,
      when: () => {
        if (budgetLeft() < 4) return `आज का हिस्सा पूरा (${nf(cfg().budget)} units)`;
        return chans().some(ch => {
          const mm = MEM[ch.id]; if (!mm || !hasLogin(ch.id)) return false;
          const g = brain(ch.id).goal;
          return (g && !g.done) || (mm.queue && pending(mm.queue) && !mm.queue.paused) || (cfg().auto && Date.now() - (mm.maint?.lastCheck || 0) >= MAINT_EVERY) || (g && g.done && Date.now() - (brain(ch.id).auditAt || 0) >= AUDIT_EVERY);
        }) || 'कोई काम बाकी नहीं';
      },
      run: async () => {
        const out = [];
        PLM_BG++;
        try {
          for (const ch of chans()) {
            await healNames(ch.id);
            const mm = await mem(ch.id);
            if (!hasLogin(ch.id)) continue;
            const g = brain(ch.id).goal;
            if (g && !g.done) { out.push(await goalTick(ch.id)); continue; }
            if (mm.queue && pending(mm.queue)) { if (!mm.queue.paused) out.push(await runQueue(ch.id, { auto: true })); continue; }
            out.push(await maintTick(ch.id, { auto: true }));
            out.push(await auditTick(ch.id));
          }
        } finally { PLM_BG = Math.max(0, PLM_BG - 1); }
        return out.filter(Boolean).join(' · ') || 'कुछ नहीं';
      }
    });
    setTimeout(() => { chans().forEach(ch => { mem(ch.id).then(() => healNames(ch.id)).catch(() => {}); }); }, 15000);
  }
})();
