// ============================================================================
// SSIRO YT OS — PLAYLIST MANAGER (own tab, one channel at a time)
// 1. Scan   : every upload (video / live stream / Short) + every existing playlist of the channel
// 2. Plan   : AI understands each video (topic + type), groups them into clear playlists, matches the
//             old playlists, and writes titles/descriptions in the channel's own language.
//             Result = a list of changes (create / edit / merge / delete / keep) with a diff per playlist.
// 3. Apply  : no playlist is created, renamed or deleted until he approves cards and confirms (Auto-add only puts new
//             public uploads into existing playlists, when it is switched on). Writes run as a
//             resumable queue inside the YouTube quota manager (continues by itself after the daily reset).
// Safety    : the login is checked to belong to this exact channel before any write; every playlist
//             that will be edited or deleted is backed up first (Restore button brings it back);
//             AI text that looks like a prompt / JSON / placeholder never reaches YouTube.
// Channels stay independent: data, plan, queue and backups are stored per channel id.
// ============================================================================
(function () {
  'use strict';
  const CFG_LS = 'ssiro_plm_cfg';
  const UNIT_WRITE = 50;
  const MAINS = {
    history: 'History', archaeology: 'Archaeology', debate: 'Debate', rebuttal: 'Rebuttal',
    religion: 'Religion & Philosophy', language: 'Language & Script', science: 'Science', other: 'Other'
  };
  const KINDS = { video: 'Video', stream: 'Live', short: 'Shorts' };
  const ACTS = { create: 'Create', edit: 'Edit', merge: 'Merge', delete: 'Delete', keep: 'Keep' };

  const esc = (s) => (typeof escapeHtml === 'function' ? escapeHtml(String(s ?? '')) : String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const toast = (m, t) => { try { showToast(m, t); } catch (e) {} };
  const log = (m, tone) => { try { addLog('Playlist Manager', m, tone || 'emerald'); } catch (e) {} };
  const nf = (n) => Math.round(Number(n) || 0).toLocaleString('en-IN');
  const thumb = (vid) => `https://i.ytimg.com/vi/${encodeURIComponent(vid)}/mqdefault.jpg`;
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));

  // ---------- settings (small, localStorage) ----------
  function cfg() {
    let c = {};
    try { c = JSON.parse(localStorage.getItem(CFG_LS) || '{}') || {}; } catch (e) {}
    return Object.assign({ shorts: true, move: true, del: true, resort: false, privacy: 'public', min: 3, ch: '', budget: 1000, auto: true }, c);
  }
  // ---------- own small daily YouTube budget (rest of the quota stays for the other tools) ----------
  const SPEND_LS = 'ssiro_plm_spend';
  const qDay = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' }); // YouTube quota day
  function spendObj() { let o = null; try { o = JSON.parse(localStorage.getItem(SPEND_LS) || 'null'); } catch (e) {} return (o && o.day === qDay()) ? o : { day: qDay(), units: 0 }; }
  function addSpend(n) { const o = spendObj(); o.units += Number(n) || 0; try { localStorage.setItem(SPEND_LS, JSON.stringify(o)); } catch (e) {} }
  const spentToday = () => spendObj().units;
  const budgetLeft = () => Math.max(0, cfg().budget - spentToday());
  const resetTxt = () => (window.SSIRO_Quota ? SSIRO_Quota.resetText() : 'कल');
  function setCfg(patch) { const c = Object.assign(cfg(), patch); try { localStorage.setItem(CFG_LS, JSON.stringify(c)); } catch (e) {} return c; }

  // ---------- big data (IndexedDB, per channel) ----------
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

  const MEM = {};      // chId -> { data, cls, plan, queue, backups, loaded }
  const UI = { filter: 'all', busy: {}, msg: {}, open: {}, loading: {} };
  async function mem(chId) {
    if (MEM[chId]?.loaded) return MEM[chId];
    const [data, cls, plan, queue, backups, maint] = await Promise.all([idbGet('ch:' + chId), idbGet('cls:' + chId), idbGet('plan:' + chId), idbGet('queue:' + chId), idbGet('bk:' + chId), idbGet('mt:' + chId)]);
    MEM[chId] = { data, cls: cls || {}, plan, queue, backups: backups || [], maint: maint || null, loaded: true };
    return MEM[chId];
  }
  const persist = (chId, part) => { const m = MEM[chId]; if (!m) return; const keyOf = { data: 'ch:', cls: 'cls:', plan: 'plan:', queue: 'queue:', backups: 'bk:', maint: 'mt:' }; return idbPut(keyOf[part] + chId, m[part]); };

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
  let PLM_BG = 0; // v231: >0 while the 24x7 job runs: its reads and writes count on the background quota lane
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
  async function idSet(chId, playlistId) {
    try { const it = await pageAll(chId, 'playlistItems', { part: 'contentDetails', playlistId }); return new Set(it.map(x => x.contentDetails?.videoId).filter(Boolean)); }
    catch (e) { return new Set(); }
  }
  // The login must belong to THIS channel, or nothing is written.
  const OWN_OK = {};
  async function verifyOwner(chId) {
    if (OWN_OK[chId] && Date.now() - OWN_OK[chId] < 3600000) return true;
    const r = await yt(chId, 'GET', 'channels', { params: { part: 'id', mine: 'true' }, cost: 1 });
    const id = r.items?.[0]?.id || '';
    if (id !== chId) throw Object.assign(new Error('यह लॉगिन इस चैनल का नहीं है — Connect से इसी चैनल पर दोबारा लॉगिन करें'), { code: 'owner' });
    OWN_OK[chId] = Date.now();
    return true;
  }

  // ======================= 1. SCAN =======================
  async function scan(chId, { cls = true, quiet = false } = {}) {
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
        const r = await yt(chId, 'GET', 'videos', { params: { part: 'snippet,contentDetails,statistics,liveStreamingDetails,status', id: ids.slice(i, i + 50).join(',') }, cost: 1 });
        (r.items || []).forEach(v => {
          videos[v.id] = {
            t: v.snippet?.title || '', d: String(v.snippet?.description || '').slice(0, 400), tags: (v.snippet?.tags || []).slice(0, 10),
            dur: typeof parseIsoDurSec === 'function' ? parseIsoDurSec(v.contentDetails?.duration) : 0,
            live: Boolean(v.liveStreamingDetails?.actualStartTime), lbc: v.snippet?.liveBroadcastContent || 'none',
            pub: v.snippet?.publishedAt || '', views: Number(v.statistics?.viewCount || 0), priv: v.status?.privacyStatus || ''
          };
        });
      }
      job?.step({ hi: 'Shorts और Live पहचान', en: 'Finding Shorts and streams' }, 55, 70);
      const [shortSet, liveSet] = await Promise.all([idSet(chId, 'UUSH' + sfx), idSet(chId, 'UULV' + sfx)]);
      Object.entries(videos).forEach(([id, v]) => {
        v.kind = liveSet.has(id) || v.live ? 'stream' : (shortSet.has(id) || (v.dur > 0 && v.dur <= 60) ? 'short' : 'video');
      });
      job?.step({ hi: 'पुरानी प्लेलिस्ट', en: 'Existing playlists' }, 70, 95);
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
      if (cls) { UI.busy[chId] = 'classify'; rerender(); await classify(chId, {}); }
    } catch (e) {
      job?.fail('⚠️ ' + String(e.message || e).slice(0, 90));
      UI.msg[chId] = '⚠ ' + String(e.message || e).slice(0, 160);
    } finally { UI.busy[chId] = false; rerender(); }
  }

  // ======================= 2a. UNDERSTAND EVERY VIDEO =======================
  function transcriptOf(vid) {
    const v = (state.videos || []).find(x => x.id === vid);
    const t = (v && v.transcript) || (window.__capCache && window.__capCache[vid]) || '';
    return String(t).replace(/\[\d[\d:]*\]\s*/g, ' ').replace(/\s+/g, ' ').slice(0, 350);
  }
  function knownSubs(cls) {
    const by = {};
    Object.values(cls).forEach(c => { if (c && c.m && c.s) { (by[c.m] = by[c.m] || {})[c.s] = ((by[c.m] || {})[c.s] || 0) + 1; } });
    return Object.entries(by).map(([m, o]) => `${m}: ${Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 25).map(x => x[0]).join(' | ')}`).join('\n');
  }
  const normSub = (s) => String(s || '').replace(/[^\p{L}\p{N}&:,'’\- ]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 40).replace(/\b\w/g, c => c.toUpperCase());
  async function classify(chId, { all = false, manual = true, quiet = false } = {}) {
    const m = await mem(chId);
    if (!m.data) return;
    if (all) m.cls = {};
    const c = cfg();
    const todo = m.data.order.filter(id => m.data.videos[id] && !m.cls[id] && (c.shorts || m.data.videos[id].kind !== 'short'));
    if (!todo.length) return;
    const job = (window.SSIRO_Progress && !quiet) ? SSIRO_Progress.begin({ hi: 'हर वीडियो को समझ रहा है', en: 'Understanding every video' }, { expectMs: todo.length * 900 }) : null;
    const B = 30;
    let fails = 0, done = 0;
    for (let i = 0; i < todo.length; i += B) {
      const batch = todo.slice(i, i + B);
      job?.step({ hi: `वीडियो ${i + 1}-${Math.min(i + B, todo.length)} / ${todo.length}`, en: `Videos ${i + 1}-${Math.min(i + B, todo.length)} of ${todo.length}` }, Math.round(i / todo.length * 100), Math.round(Math.min(i + B, todo.length) / todo.length * 100));
      const lines = batch.map((id, k) => {
        const v = m.data.videos[id];
        const tr = transcriptOf(id);
        return `${k} | ${KINDS[v.kind]} | ${v.t} | ${v.d.replace(/\s+/g, ' ').slice(0, 160)} | tags: ${v.tags.slice(0, 6).join(', ')}${tr ? ` | transcript: ${tr}` : ''}`;
      }).join('\n');
      let got = null;
      for (let attempt = 0; attempt < 2 && !got; attempt++) {
        const res = await runMasterAI({
          taskType: 'general', json: true, maxTokens: 2200, manual, fresh: attempt > 0,
          systemPrompt: `You sort the videos of a YouTube channel about Indian history, archaeology and religion into sections for playlists.
For every video return:
"m" = main section, exactly one of: history, archaeology, debate, rebuttal, religion, language, science, other.
  - debate = a live or recorded debate / discussion with callers or opponents.
  - rebuttal = answering or refuting someone's claim, video, book or post (खंडन).
  - language = languages, scripts, inscriptions read as language (Pali, Sanskrit, Prakrit, Brahmi).
"s" = the specific section inside it, 1 to 4 English words. History: the period, dynasty or region (e.g. "Maurya Empire", "Indus Valley", "Gupta Period"). Archaeology: the kind (e.g. "Inscriptions", "Excavations", "Sculptures & Idols", "Coins", "Caves & Temples"). Debate: the type (e.g. "Religious Debate", "Scientific Debate", "Historical Debate", "Caste & Society Debate"). Rebuttal: whose claims or which topic (e.g. "Buddhism Claims", "Ramayana Claims").
Reuse a section name from the KNOWN list whenever it fits, spelled exactly the same, so similar videos land together.
Use only what the input says. Return STRICT JSON only: {"v":[{"i":0,"m":"history","s":"Maurya Empire"}]}`,
          userPrompt: `KNOWN sections so far:\n${knownSubs(m.cls) || '-'}\n\nVIDEOS (index | type | title | description | tags | transcript):\n${lines}`,
          demoFallbackFn: () => ''
        }).catch(() => null);
        if (!aiOk(res)) continue;
        try {
          const j = extractJsonFromAI(res.text);
          const arr = Array.isArray(j) ? j : (j.v || j.videos || j.items || []);
          if (Array.isArray(arr) && arr.length) got = arr;
        } catch (e) {}
      }
      if (!got) { fails++; if (fails >= 3) break; continue; }
      got.forEach(r => {
        const id = batch[Number(r.i)];
        if (!id) return;
        const mm = String(r.m || '').toLowerCase().trim();
        m.cls[id] = { m: MAINS[mm] ? mm : 'other', s: normSub(r.s) };
        done++;
      });
      await persist(chId, 'cls');
      if (state.activeTab === 'playlists' && i % (B * 3) === 0) rerender();
    }
    const left = todo.filter(id => !m.cls[id]).length;
    if (left && !quiet) { UI.msg[chId] = `⚠ ${left} वीडियो AI समझ नहीं पाया — Scan दोबारा दबाएँ (सिर्फ़ बचे हुए वीडियो चलेंगे)`; job?.fail(`⚠️ ${left} videos left`); }
    else job?.done({ hi: `${done} वीडियो समझ लिए`, en: `${done} videos understood` });
  }

  // ======================= 2b. MAKE THE PLAN =======================
  function groupsOf(m, c) {
    const v = m.data.videos, cls = m.cls;
    const raw = {};
    m.data.order.forEach(id => {
      const x = v[id], k = cls[id];
      if (!x || !k || x.priv === 'private' || x.lbc === 'upcoming' || x.lbc === 'live') return;
      if (x.kind === 'short' && !c.shorts) return;
      const sub = x.kind === 'short' ? '' : k.s;
      const key = `${x.kind}|${k.m}|${sub}`;
      (raw[key] = raw[key] || []).push(id);
    });
    // small sections roll up into their main section
    const out = {};
    Object.entries(raw).forEach(([key, ids]) => {
      const [kind, main, sub] = key.split('|');
      const k2 = ids.length >= c.min ? key : `${kind}|${main}|`;
      (out[k2] = out[k2] || []).push(...ids);
    });
    return Object.entries(out).filter(([, ids]) => ids.length >= Math.min(2, c.min)).map(([key, ids]) => {
      const [kind, main, sub] = key.split('|');
      ids.sort((a, b) => String(v[b].pub).localeCompare(String(v[a].pub)));
      return { key, kind, main, sub, ids };
    }).sort((a, b) => b.ids.length - a.ids.length);
  }
  const fallbackTitle = (g) => `${MAINS[g.main] || 'Videos'}${g.sub ? ' · ' + g.sub : ''}${g.kind === 'stream' ? ' (Live)' : g.kind === 'short' ? ' (Shorts)' : ''}`;
  function channelLang(m) {
    const ts = Object.values(m.data.videos).slice(0, 80).map(v => v.t);
    const dev = ts.filter(t => /[ऀ-ॿ]/.test(t)).length;
    return dev >= ts.length * 0.35 ? 'Hindi written in Devanagari script (English search words in brackets are fine, like the channel does)' : 'the same language and script as the channel\'s video titles below';
  }
  async function nameGroups(chId, m, groups) {
    const lang = channelLang(m);
    const style = m.data.playlists.slice(0, 6).map(p => `- ${p.title}`).join('\n') || '-';
    const best = m.data.order.map(id => m.data.videos[id]).filter(Boolean).sort((a, b) => b.views - a.views).slice(0, 6).map(v => `- ${v.t}`).join('\n');
    const B = 12;
    for (let i = 0; i < groups.length; i += B) {
      const part = groups.slice(i, i + B);
      const lines = part.map((g, k) => `${k} | ${KINDS[g.kind]} | ${MAINS[g.main]}${g.sub ? ' > ' + g.sub : ''} | ${g.ids.length} videos | current playlist: ${g.match ? `"${g.match.title}" / ${g.match.desc.replace(/\s+/g, ' ').slice(0, 160)}` : 'none'} | samples: ${g.ids.slice(0, 6).map(id => m.data.videos[id].t).join(' ; ')}`).join('\n');
      const res = await runMasterAI({
        taskType: 'seo', json: true, maxTokens: 2600, manual: true,
        systemPrompt: `You write YouTube playlist titles and descriptions for the channel "${chTitle(chId)}" (Indian history, archaeology, debates).
Write in ${lang}. Match the voice of the channel's titles. Honest to the videos, no clickbait, no ALL CAPS, at most one emoji (usually none), no links, no hashtags.
Title: 25-60 characters, the main search words first, clear to a new viewer. Say "Live" in the title for Live groups and "Shorts" for Shorts groups.
Description: 2-4 short lines (max 450 characters): what the viewer will find, with 3-6 natural search words. No promises the videos don't keep.
If the current playlist title is already clear and fits the group, set "keep": true and still give its improved description.
Return STRICT JSON only: {"p":[{"i":0,"title":"","description":"","keep":false}]}`,
        userPrompt: `Channel's playlist titles:\n${style}\n\nChannel's best video titles:\n${best}\n\nGROUPS (index | type | section | size | current playlist | sample titles):\n${lines}`,
        demoFallbackFn: () => ''
      }).catch(() => null);
      let arr = [];
      if (aiOk(res)) { try { const j = extractJsonFromAI(res.text); arr = Array.isArray(j) ? j : (j.p || j.playlists || j.items || []); } catch (e) {} }
      part.forEach((g, k) => {
        const r = (arr || []).find(x => Number(x.i) === k) || {};
        let t = String(r.title || '').replace(/^["'“”]+|["'“”]+$/g, '').replace(/\*+/g, '').replace(/\s+/g, ' ').trim().slice(0, 100);
        let d = String(r.description || '').replace(/\*+/g, '').replace(/\r/g, '').trim().slice(0, 1200);
        if (typeof stripOtherChannelLinks === 'function') d = stripOtherChannelLinks(d, chId);
        d = d.split('\n').filter(l => !/https?:\/\//i.test(l)).join('\n').trim();
        const bad = typeof metaEchoIssues === 'function' ? metaEchoIssues(t, d) : [];
        if (bad.length || t.length < 4) { t = ''; }
        if (typeof metaEchoIssues === 'function' && metaEchoIssues('ok title here', d).length) d = '';
        g.ai = { title: t, desc: d, keep: Boolean(r.keep) && Boolean(g.match) };
      });
    }
  }
  function jaccard(a, b) { let inter = 0; a.forEach(x => { if (b.has(x)) inter++; }); return { inter, j: inter / Math.max(1, a.size + b.size - inter) }; }

  async function makePlan(chId) {
    if (UI.busy[chId]) return;
    const m = await mem(chId);
    if (!m.data) { toast('पहले Scan करें', 'info'); return; }
    if (m.queue && m.queue.ops.some(o => !o.st)) { toast('पिछला काम अभी बाकी है — पहले उसे पूरा या रद्द करें', 'info'); return; }
    if (Date.now() - m.data.at > 3 * 3600000) { await scan(chId); if (!m.data || Date.now() - m.data.at > 3 * 3600000) return; } // plan only from a fresh scan
    UI.busy[chId] = 'plan'; UI.msg[chId] = ''; rerender();
    const job = window.SSIRO_Progress ? SSIRO_Progress.begin({ hi: 'प्लेलिस्ट का प्लान बन रहा है', en: 'Making the playlist plan' }, { expectMs: 30000 }) : null;
    try {
      const c = cfg();
      await classify(chId, {});
      const groups = groupsOf(m, c);
      if (!groups.length) throw new Error('कोई ग्रुप नहीं बना — पहले Scan पूरा होने दें');
      job?.step({ hi: 'पुरानी प्लेलिस्ट से मिलान', en: 'Matching old playlists' }, 10, 25);
      const vidGroup = {};
      groups.forEach(g => g.ids.forEach(id => { vidGroup[id] = g.key; }));
      const pls = m.data.playlists.map(p => ({ p, own: new Set(p.items.filter(x => x.own).map(x => x.vid)), foreign: p.items.filter(x => !x.own).length }));
      // greedy one-to-one matching by overlap
      const pairs = [];
      groups.forEach(g => { const gs = new Set(g.ids); pls.forEach(P => { if (!P.own.size) return; const { inter, j } = jaccard(P.own, gs); const contain = inter / P.own.size; if (j >= 0.2 || (contain >= 0.6 && inter >= 2)) pairs.push({ g, P, score: j + contain * 0.5 }); }); });
      pairs.sort((a, b) => b.score - a.score);
      const usedG = new Set(), usedP = new Set();
      pairs.forEach(({ g, P }) => { if (usedG.has(g.key) || usedP.has(P.p.id)) return; usedG.add(g.key); usedP.add(P.p.id); g.match = P.p; g.matchInfo = P; });
      job?.step({ hi: 'नाम और डिस्क्रिप्शन लिख रहा है', en: 'Writing titles and descriptions' }, 25, 90);
      await nameGroups(chId, m, groups);
      const cards = [];
      const titles = new Set();
      groups.forEach(g => {
        const P = g.matchInfo;
        let newT = g.ai?.keep && g.match ? g.match.title : (g.ai?.title || (g.match ? g.match.title : fallbackTitle(g)));
        if (titles.has(newT.toLowerCase())) newT = `${newT} · ${g.sub || KINDS[g.kind]}`.slice(0, 100);
        titles.add(newT.toLowerCase());
        const newD = g.ai?.desc || (g.match ? g.match.desc : '');
        const have = P ? P.own : new Set();
        const add = g.ids.filter(id => !have.has(id));
        const rem = (P && c.move) ? g.match.items.filter(x => x.own && vidGroup[x.vid] && vidGroup[x.vid] !== g.key).map(x => ({ iid: x.iid, vid: x.vid })) : [];
        const changed = !P || newT !== g.match.title || (newD && newD !== g.match.desc) || add.length || rem.length;
        cards.push({
          key: g.key, act: !P ? 'create' : changed ? 'edit' : 'keep', pid: P ? g.match.id : '', kind: g.kind, main: g.main, sub: g.sub,
          oldT: P ? g.match.title : '', oldD: P ? g.match.desc : '', newT, newD: newD || (P ? g.match.desc : ''), privacy: P ? g.match.privacy : c.privacy,
          add, rem, total: g.ids.length + (P ? P.foreign : 0), on: !P || changed, skip: {}, ids: g.ids
        });
      });
      // old playlists that no group took over
      pls.filter(P => !usedP.has(P.p.id)).forEach(P => {
        const p = P.p;
        const intoKeys = {};
        P.own.forEach(id => { if (vidGroup[id]) intoKeys[vidGroup[id]] = (intoKeys[vidGroup[id]] || 0) + 1; });
        const covered = [...P.own].filter(id => vidGroup[id]).length;
        const top = Object.entries(intoKeys).sort((a, b) => b[1] - a[1])[0];
        const into = top ? top[0] : '';
        let act = 'keep', reason = 'इसके वीडियो किसी नए ग्रुप से पूरे नहीं मिलते — जैसी है वैसी रहेगी';
        if (!p.items.length) { act = 'delete'; reason = 'खाली प्लेलिस्ट'; }
        else if (!P.foreign && covered === P.own.size && into) { act = 'merge'; reason = `सारे वीडियो दूसरी प्लेलिस्ट में चले जाएँगे`; }
        if (act !== 'keep' && !c.del) { act = 'keep'; reason = 'Delete बंद है (Settings)'; }
        cards.push({ key: 'old:' + p.id, act, pid: p.id, oldT: p.title, oldD: p.desc, newT: p.title, newD: p.desc, privacy: p.privacy, add: [], rem: [], total: p.items.length, on: act !== 'keep', skip: {}, into, reason, kind: '', main: '', sub: '' });
      });
      const order = { create: 0, edit: 1, merge: 2, delete: 3, keep: 4 };
      cards.sort((a, b) => order[a.act] - order[b.act] || b.total - a.total);
      m.plan = { at: Date.now(), cards, cfg: c };
      await persist(chId, 'plan');
      UI.filter = 'all';
      job?.done({ hi: `${cards.filter(x => x.act !== 'keep').length} बदलाव का प्लान तैयार`, en: `Plan ready: ${cards.filter(x => x.act !== 'keep').length} changes` });
      log(`${chTitle(chId)}: plan ready (${cards.length} playlists)`);
    } catch (e) {
      job?.fail('⚠️ ' + String(e.message || e).slice(0, 90));
      UI.msg[chId] = '⚠ ' + String(e.message || e).slice(0, 160);
    } finally { UI.busy[chId] = false; rerender(); }
  }

  // ======================= 3. APPLY (queue) =======================
  function opsFor(card, plan) {
    const ops = [];
    const adds = card.add.filter(v => !card.skip[v]);
    const rems = card.rem.filter(x => !card.skip[x.vid]);
    if (card.act === 'create') {
      ops.push({ op: 'create', key: card.key, title: card.newT, desc: card.newD, privacy: card.privacy });
      adds.forEach(vid => ops.push({ op: 'add', key: card.key, vid }));
    } else if (card.act === 'edit') {
      if (card.newT !== card.oldT || card.newD !== card.oldD) ops.push({ op: 'update', pid: card.pid, title: card.newT, desc: card.newD });
      adds.forEach(vid => ops.push({ op: 'add', pid: card.pid, vid }));
      rems.forEach(x => ops.push({ op: 'remove', pid: card.pid, iid: x.iid, vid: x.vid }));
      if (plan.cfg.resort) ops.push({ op: 'resort', pid: card.pid });
    } else if (card.act === 'merge' || card.act === 'delete') {
      const tc = card.act === 'merge' && card.into ? plan.cards.find(x => x.key === card.into) : null;
      ops.push({ op: 'delete', pid: card.pid, title: card.oldT, ...(tc ? { into: tc.key, intoPid: tc.pid || '' } : {}) });
    }
    return ops;
  }
  function buildQueue(m) {
    const cards = m.plan.cards.filter(c => c.on && c.act !== 'keep');
    // first everything that adds, last the deletes (a merged playlist is deleted only after its videos moved)
    const ops = [];
    cards.filter(c => c.act === 'create' || c.act === 'edit').forEach(c => ops.push(...opsFor(c, m.plan)));
    cards.filter(c => c.act === 'merge' || c.act === 'delete').forEach(c => ops.push(...opsFor(c, m.plan)));
    // a merge is safe only if its target playlist is also approved
    const approvedKeys = new Set(cards.map(c => c.key));
    return ops.filter(o => {
      if (o.op !== 'delete') return true;
      const c = cards.find(x => x.pid === o.pid);
      return !(c && c.act === 'merge' && c.into && !approvedKeys.has(c.into) && !m.plan.cards.some(x => x.key === c.into && x.act === 'keep'));
    });
  }
  function unitsText(units) {
    const perDay = Math.max(UNIT_WRITE, cfg().budget);
    const days = Math.max(1, Math.ceil(units / perDay));
    return { units, days };
  }
  function confirmApply(chId) {
    const m = MEM[chId];
    if (!m?.plan) return;
    if (Date.now() - m.plan.at > 12 * 3600000 || (m.data && m.data.at > m.plan.at + 60000)) { toast('प्लान पुराना है — Remake दबाकर नया बनाएँ', 'info'); return; }
    const ops = buildQueue(m);
    if (!ops.length) { toast('कोई बदलाव चुना नहीं गया', 'info'); return; }
    const n = (k) => ops.filter(o => o.op === k).length;
    const dels = m.plan.cards.filter(c => c.on && (c.act === 'delete' || c.act === 'merge'));
    const est = unitsText(ops.length * UNIT_WRITE + n('resort') * 40);
    openModal('Apply to YouTube?', `
      <div class="plm-confirm">
        <div class="plm-conf-ch">${esc(chTitle(chId))}</div>
        <div class="plm-conf-grid">
          <div><b>${n('create')}</b><span>New playlists</span></div>
          <div><b>${n('update')}</b><span>Title / description edits</span></div>
          <div><b>${n('add')}</b><span>Videos added</span></div>
          <div><b>${n('remove')}</b><span>Videos moved out</span></div>
          <div class="${dels.length ? 'plm-red' : ''}"><b>${dels.length}</b><span>Playlists deleted</span></div>
          <div><b>${est.days} day${est.days > 1 ? 's' : ''}</b><span>≈ ${nf(est.units)} units at ${nf(cfg().budget)}/day</span></div>
        </div>
        ${dels.length ? `<div class="plm-conf-del"><b>Deleted:</b> ${dels.slice(0, 8).map(c => esc(c.oldT)).join(', ')}${dels.length > 8 ? ` +${dels.length - 8}` : ''}</div>` : ''}
        <ul class="plm-hi">
          <li>बदलने/हटाने से पहले हर प्लेलिस्ट का बैकअप बनेगा — Backups से वापस ला सकते हैं।</li>
          <li>रोज़ सिर्फ़ ${nf(cfg().budget)} units तक काम होगा, अगले दिन अपने-आप आगे चलेगा — बाकी कोटा दूसरे टूल्स के लिए बचेगा।</li>
          <li>पूरा होने के बाद हर नया वीडियो अपने-आप सही प्लेलिस्ट में जुड़ेगा।</li>
        </ul>
        <div class="plm-row">
          <button type="button" class="plm-btn" onclick="closeModal()">Cancel</button>
          <button type="button" class="plm-btn plm-btn-main" id="plmConfirmApply">Apply ${ops.length} changes</button>
        </div>
      </div>`);
    document.getElementById('plmConfirmApply')?.addEventListener('click', async () => {
      closeModal();
      await startQueue(chId, ops);
    });
  }
  async function startQueue(chId, ops) {
    const m = await mem(chId);
    // backup every playlist that will be edited or deleted (from the scan; deletes refresh it live just before)
    const touched = new Set(ops.filter(o => o.pid).map(o => o.pid));
    m.data.playlists.filter(p => touched.has(p.id)).forEach(p => {
      m.backups.unshift({ at: Date.now(), pid: p.id, title: p.title, desc: p.desc, privacy: p.privacy, vids: p.items.map(x => x.vid), why: ops.some(o => o.op === 'delete' && o.pid === p.id) ? 'delete' : 'edit' });
    });
    m.backups = m.backups.slice(0, 200);
    await persist(chId, 'backups');
    const groups = {};
    m.plan.cards.forEach(c => { if (!c.kind || !c.main) return; if (c.act === 'edit' || c.act === 'keep') groups[c.key] = c.pid; else if (c.act === 'create' && c.on) groups[c.key] = '@' + c.key; });
    m.queue = { at: Date.now(), ops, map: {}, paused: false, note: '', groups };
    await persist(chId, 'queue');
    m.plan = null; UI.open = {}; // the plan is used up; a new one is made from a fresh scan
    await persist(chId, 'plan');
    log(`${chTitle(chId)}: approved ${ops.length} playlist changes`);
    runQueue(chId, { auto: false });
  }
  const pending = (q) => q ? q.ops.filter(o => !o.st).length : 0;

  async function runOp(chId, q, o, auto) {
    const pidOf = () => o.pid || q.map[o.key] || '';
    if (o.op === 'create') {
      const r = await yt(chId, 'POST', 'playlists', { params: { part: 'snippet,status' }, body: { snippet: { title: o.title.slice(0, 150), description: o.desc.slice(0, 4900) }, status: { privacyStatus: o.privacy || 'public' } }, cost: UNIT_WRITE, auto });
      if (!r.id) throw new Error('Playlist not created');
      q.map[o.key] = r.id;
      log(`${chTitle(chId)}: created playlist "${o.title}"`);
    } else if (o.op === 'add') {
      const pid = pidOf(); if (!pid) { o.st = 'skip'; o.err = 'playlist missing'; return; }
      await yt(chId, 'POST', 'playlistItems', { params: { part: 'snippet' }, body: { snippet: { playlistId: pid, resourceId: { kind: 'youtube#video', videoId: o.vid } } }, cost: UNIT_WRITE, auto });
    } else if (o.op === 'update') {
      const lang = MEM[chId]?.data?.playlists?.find(p => p.id === o.pid)?.lang || ''; // a snippet PUT clears what it leaves out
      await yt(chId, 'PUT', 'playlists', { params: { part: 'snippet' }, body: { id: o.pid, snippet: { title: o.title.slice(0, 150), description: String(o.desc || '').slice(0, 4900), ...(lang ? { defaultLanguage: lang } : {}) } }, cost: UNIT_WRITE, auto });
    } else if (o.op === 'remove') {
      await yt(chId, 'DELETE', `playlistItems`, { params: { id: o.iid }, cost: UNIT_WRITE, auto, text: true });
    } else if (o.op === 'delete') {
      // a merge: its videos must have reached the target first
      const into = o.into || (MEM[chId]?.plan?.cards || []).find(x => x.pid === o.pid && x.act === 'merge')?.into || '';
      if (into) {
        const tPid = o.intoPid || (MEM[chId]?.plan?.cards || []).find(x => x.key === into)?.pid || '';
        const bad = q.ops.some(x => x !== o && (x.op === 'create' || x.op === 'add') && (x.key === into || (tPid && x.pid === tPid)) && (!x.st || x.st === 'fail' || (x.st === 'skip' && x.err === 'playlist missing')));
        if (bad) { o.st = 'skip'; o.err = 'earlier step failed'; return; }
      }
      // fresh backup right before delete
      const m = MEM[chId];
      try {
        const items = await pageAll(chId, 'playlistItems', { part: 'contentDetails', playlistId: o.pid }, 5000);
        const b = m.backups.find(x => x.pid === o.pid);
        const vids = items.map(x => x.contentDetails?.videoId).filter(Boolean);
        if (b) { b.vids = vids; b.at = Date.now(); b.why = 'delete'; } else m.backups.unshift({ at: Date.now(), pid: o.pid, title: o.title, desc: '', privacy: 'public', vids, why: 'delete' });
        await persist(chId, 'backups');
      } catch (e) { if (e.status === 404) { o.st = 'skip'; o.err = 'already gone'; return; } throw e; }
      await yt(chId, 'DELETE', 'playlists', { params: { id: o.pid }, cost: UNIT_WRITE, auto, text: true });
      log(`${chTitle(chId)}: deleted playlist "${o.title}" (backup saved)`, 'amber');
    } else if (o.op === 'resort') {
      const m = MEM[chId];
      const items = await pageAll(chId, 'playlistItems', { part: 'snippet,contentDetails', playlistId: o.pid }, 5000);
      const pubOf = (it) => m.data.videos[it.contentDetails?.videoId]?.pub || it.contentDetails?.videoPublishedAt || '';
      const want = [...items].sort((a, b) => String(pubOf(b)).localeCompare(String(pubOf(a))));
      const moves = [];
      want.forEach((it, pos) => { if (it.snippet?.position !== pos) moves.push({ op: 'pos', pid: o.pid, iid: it.id, vid: it.contentDetails?.videoId, pos }); });
      const at = q.ops.indexOf(o);
      q.ops.splice(at + 1, 0, ...moves);
    } else if (o.op === 'pos') {
      await yt(chId, 'PUT', 'playlistItems', { params: { part: 'snippet' }, body: { id: o.iid, snippet: { playlistId: o.pid, resourceId: { kind: 'youtube#video', videoId: o.vid }, position: o.pos } }, cost: UNIT_WRITE, auto });
    }
    o.st = 'done';
  }

  const RUNNING = {};
  async function runQueue(chId, { auto = false } = {}) {
    const m = await mem(chId);
    const q = m.queue;
    if (!q || RUNNING[chId] || !pending(q)) return '';
    if (q.paused && auto) return 'रुका हुआ';
    RUNNING[chId] = true; q.paused = false; q.note = ''; rerender();
    let fails = 0, did = 0;
    try {
      await verifyOwner(chId);
      for (const o of q.ops) {
        if (o.st) continue;
        if (q.paused) break;
        if (budgetLeft() < UNIT_WRITE + (o.op === 'delete' || o.op === 'resort' ? 5 : 0)) { q.note = `आज का हिस्सा पूरा (${nf(spentToday())}/${nf(cfg().budget)} units) — ${resetTxt()} के बाद अपने-आप आगे चलेगा`; break; }
        if (window.SSIRO_Quota && !SSIRO_Quota.canSpend(UNIT_WRITE, 'background')) { q.note = `आज का YouTube कोटा कम है — ${resetTxt()} के बाद अपने-आप आगे चलेगा`; break; }
        try {
          await runOp(chId, q, o, true);
          did++; fails = 0;
        } catch (e) {
          if (e.code === 'quota' || /quota/i.test(e.reason || '') || /quota/i.test(e.message || '')) { q.note = `YouTube कोटा पूरा — ${window.SSIRO_Quota ? SSIRO_Quota.resetText() : 'कल'} के बाद आगे चलेगा`; break; }
          if (e.code === 'nologin' || e.status === 401 || e.code === 'owner') { q.note = '⚠ ' + e.message; break; }
          if (e.status === 404 || /notFound|videoNotFound|playlistItemNotFound/i.test(e.reason || '')) { o.st = 'skip'; o.err = 'not found'; }
          else { o.st = 'fail'; o.err = String(e.message || e).slice(0, 120); fails++; }
          if (fails >= 5) { q.note = '⚠ लगातार 5 गलतियाँ — काम रोका: ' + o.err; break; }
        }
        await persist(chId, 'queue'); // after every op: a reload must never repeat a create/add
        if (did % 5 === 0) rerender();
        await sleep(350);
      }
    } catch (e) {
      q.note = '⚠ ' + String(e.message || e).slice(0, 160);
    } finally {
      RUNNING[chId] = false;
      if (!pending(q)) {
        const fl = q.ops.filter(o => o.st === 'fail').length;
        q.note = fl ? `पूरा — ${fl} बदलाव नहीं हो पाए` : 'सब बदलाव YouTube पर हो गए ✓';
        q.finishedAt = Date.now();
        if (q.groups && !q.restore) {
          const map = {};
          Object.entries(q.groups).forEach(([k, v]) => { const pid = String(v).startsWith('@') ? q.map[String(v).slice(1)] : v; if (pid) map[k] = pid; });
          const seen = {}; Object.entries(m.data?.videos || {}).forEach(([id, v]) => { if (v.priv === 'public' && (v.lbc || 'none') === 'none') seen[id] = 1; }); // private / scheduled / upcoming: added when they go public
          m.maint = { ...(m.maint || {}), map, seen, since: Date.now(), log: m.maint?.log || [], lastCheck: 0 };
          await persist(chId, 'maint');
        }
        log(`${chTitle(chId)}: playlist changes finished${fl ? ` (${fl} failed)` : ''}`, fl ? 'amber' : 'emerald');
        if (m.data) setTimeout(() => { if (!UI.busy[chId]) scanQuiet(chId); }, 1500);
      }
      await persist(chId, 'queue');
      rerender();
    }
    return q.note || `${did} बदलाव`;
  }
  async function scanQuiet(chId) { try { await scan(chId); } catch (e) {} }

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
      ops.push({ op: 'create', key, title: b.title, desc: b.desc || '', privacy: b.privacy || 'public' });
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

  // ======================= 4. MAINTENANCE: new uploads go into the right playlist =======================
  const MAINT_EVERY = 20 * 60000; // v226: new uploads are looked for every 20 min (1-2 quota units a look)
  function maintTarget(mt, kind, cl) {
    if (!cl) return '';
    return mt.map[`${kind}|${cl.m}|${kind === 'short' ? '' : cl.s}`] || mt.map[`${kind}|${cl.m}|`] || '';
  }
  // v226: which existing playlist fits a new video, without any Plan: Short → Shorts playlists, long → long ones, live → live ones; then the closest topic.
  const PL_STOP = new Set('the a an of and or to in on for with is are was were this that by from at as live video videos shorts short full part episode ep new hindi india indian में की का के और है से को पर ने एक ये वो क्या'.split(' '));
  const plWords = (t) => new Set(String(t || '').toLowerCase().replace(/[^\p{L}\p{M}\p{N} ]/gu, ' ').split(/\s+/).filter(w => w.length > 2 && !PL_STOP.has(w)));
  function playlistKinds(m, p) {
    const n = { short: 0, video: 0, stream: 0 }; let all = 0;
    p.items.forEach(x => { const k = m.data.videos[x.vid]?.kind; if (k) { n[k]++; all++; } });
    return { n, all };
  }
  function kindFits(m, p, kind) {
    const { n, all } = playlistKinds(m, p);
    if (!all) return /short/i.test(p.title) ? kind === 'short' : /\blive\b|लाइव/i.test(p.title) ? kind === 'stream' : true;
    const share = (n[kind] || 0) / all;
    if (kind === 'short') return share >= 0.5;
    if (kind === 'stream') return share >= 0.5 || (n.video / all >= 0.5 && !p.items.length);
    return n.short / all < 0.5 && n.stream / all < 0.5; // a long video never goes into a Shorts or a Live-only playlist
  }
  async function pickPlaylistFor(m, v) {
    const own = (m.data.playlists || []).filter(p => p.privacy !== 'private' || p.items.length);
    let cands = own.filter(p => kindFits(m, p, v.kind));
    if (!cands.length && v.kind === 'stream') cands = own.filter(p => kindFits(m, p, 'video')); // no live playlists: long-video ones
    if (!cands.length && v.kind === 'video') cands = own.filter(p => { const { n, all } = playlistKinds(m, p); return !all || n.short / all < 0.5; }); // channel keeps lives and videos together
    if (!cands.length) return { pid: '', how: '' };
    const sample = (p) => p.items.slice(-4).map(x => m.data.videos[x.vid]?.t).filter(Boolean).map(t => t.slice(0, 70));
    const vw = plWords(`${v.t} ${(v.tags || []).join(' ')}`);
    const scored = cands.map(p => { const pw = plWords(`${p.title} ${p.desc || ''} ${sample(p).join(' ')}`); let inter = 0; vw.forEach(w => { if (pw.has(w)) inter++; }); return { p, inter }; }).sort((a, b) => b.inter - a.inter);
    const list = scored.slice(0, 25).map(x => x.p);
    if (list.length === 1 && scored[0].inter > 0) return { pid: list[0].id, how: 'kind' };
    const ai = typeof getActiveProviders === 'function' && getActiveProviders().length && typeof runMasterAI === 'function';
    if (ai) {
      try {
        const res = await runMasterAI({
          taskType: 'reasoning', json: true, maxTokens: 120, temperature: 0, quiet: true, deadlineMs: 45000,
          systemPrompt: 'Pick the ONE existing YouTube playlist this new video belongs in, by topic and type. Return STRICT JSON ONLY: {"n": playlist number, or 0 if none fits well}.',
          userPrompt: `NEW ${v.kind === 'short' ? 'SHORT' : v.kind === 'stream' ? 'LIVE STREAM' : 'VIDEO'}: ${v.t}\n${String(v.d || '').slice(0, 300)}\nTags: ${(v.tags || []).join(', ')}\n\nPLAYLISTS:\n${list.map((p, i) => `${i + 1}. ${p.title}${sample(p).length ? ' — e.g. ' + sample(p).join(' | ') : ''}`).join('\n')}`,
          demoFallbackFn: () => '{}'
        });
        if (!/^Demo/.test(res.providerUsed || '')) {
          const j = (typeof extractJsonFromAI === 'function' ? extractJsonFromAI(res.text || '') : JSON.parse(res.text || '{}')) || {};
          const k = Number(j.n);
          if (k >= 1 && k <= list.length) return { pid: list[k - 1].id, how: 'ai' };
          if (k === 0) return { pid: '', how: '' };
        }
      } catch (e) { if (/429|rate|quota|busy/i.test(String(e.message || ''))) return null; }
    }
    return scored[0].inter >= 2 ? { pid: scored[0].p.id, how: 'words' } : { pid: '', how: '' }; // no AI: only a clear word match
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
    if (m.queue && pending(m.queue)) return '';
    if (!force && m.maint && Date.now() - (m.maint.lastCheck || 0) < MAINT_EVERY) return '';
    if (budgetLeft() < 4) return 'आज का हिस्सा पूरा';
    // v226: works without a Plan. First time: read the channel's playlists once (no AI); every video already up counts as seen.
    if (!m.data) { await scan(chId, { cls: false, quiet: true }); if (!m.data) return '⚠ चैनल पढ़ा नहीं गया'; }
    if (!m.maint) {
      const seen0 = {}; Object.entries(m.data.videos || {}).forEach(([id, v]) => { if (v.priv === 'public' && (v.lbc || 'none') === 'none') seen0[id] = 1; });
      m.maint = { map: {}, seen: seen0, since: Date.now(), log: [], lastCheck: 0 };
      await persist(chId, 'maint');
    }
    const mt = m.maint; mt.map = mt.map || {}; mt.log = mt.log || [];
    mt.lastCheck = Date.now();
    let added = 0;
    try {
      const up = await yt(chId, 'GET', 'playlistItems', { params: { part: 'contentDetails', playlistId: 'UU' + chId.slice(2), maxResults: '15' }, cost: 1 });
      mt.seen = mt.seen || {};
      const fresh = (up.items || []).map(x => x.contentDetails?.videoId).filter(id => id && !mt.seen[id]);
      if (fresh.length) {
        const r = await yt(chId, 'GET', 'videos', { params: { part: 'snippet,contentDetails,liveStreamingDetails,status', id: fresh.join(',') }, cost: 1 });
        const ready = [];
        (r.items || []).forEach(v => {
          const lbc = v.snippet?.liveBroadcastContent || 'none';
          const priv = v.status?.privacyStatus || '';
          // v231: only a video the public can see (or one scheduled to go public) goes into a playlist. An unlisted video stays
          // out (a public playlist would show it before its time); it is checked again and added once it is public.
          const scheduled = priv === 'private' && Boolean(v.status?.publishAt);
          if ((priv !== 'public' && !scheduled) || lbc !== 'none') return;
          if (typeof uapPlaceholderTitle === 'function' && uapPlaceholderTitle(v.snippet?.title || '')) return; // raw file name: wait for the real title
          const dur = typeof parseIsoDurSec === 'function' ? parseIsoDurSec(v.contentDetails?.duration) : 0;
          const live = Boolean(v.liveStreamingDetails?.actualStartTime);
          m.data.videos[v.id] = { t: v.snippet?.title || '', d: String(v.snippet?.description || '').slice(0, 400), tags: (v.snippet?.tags || []).slice(0, 10), dur, live, lbc, pub: v.snippet?.publishedAt || '', views: 0, priv, kind: live ? 'stream' : (dur > 0 && dur <= 60) ? 'short' : 'video' };
          if (!m.data.order.includes(v.id)) m.data.order.unshift(v.id);
          ready.push(v.id);
        });
        for (const id of ready) { // Shorts can run up to 3 min: ask YouTube's own Shorts list (1 unit)
          const v = m.data.videos[id];
          if (v.kind !== 'video' || !(v.dur > 0 && v.dur <= 180)) continue;
          try { const r2 = await yt(chId, 'GET', 'playlistItems', { params: { part: 'id', playlistId: 'UUSH' + chId.slice(2), videoId: id, maxResults: '1' }, cost: 1 }); if ((r2.items || []).length) v.kind = 'short'; } catch (e) {}
        }
        if (ready.length) {
          await persist(chId, 'data');
          const hasMap = Object.keys(mt.map).length > 0;
          if (hasMap) { ready.forEach(id => { delete m.cls[id]; }); await classify(chId, { manual: !auto, quiet: true }); } // judge the final title, not an old draft
          for (const id of ready) {
            const v = m.data.videos[id];
            if (v.kind === 'short' && !c.shorts) { mt.seen[id] = 1; continue; }
            let pid = (hasMap && m.cls[id]) ? maintTarget(mt, v.kind, m.cls[id]) : '';
            let how = pid ? 'plan' : '';
            if (!pid) { const r = await pickPlaylistFor(m, v); if (r === null) continue; pid = r.pid; how = r.how; } // null: AI busy, try next time
            const pl = m.data.playlists.find(p => p.id === pid);
            if (!pid) {
              // If still Unlisted (e.g. raw filename before SEO title is set), keep unseen so it is re-checked once title is ready
              if (v.priv !== 'unlisted') { mt.seen[id] = 1; mt.log.unshift({ at: Date.now(), vid: id, t: v.t, pid: '', pt: '', note: 'कोई मिलती प्लेलिस्ट नहीं — Plan में नई बनेगी' }); }
              continue;
            }
            if (pl && pl.items.some(x => x.vid === id)) { mt.seen[id] = 1; continue; } // already there (added by hand)
            if (budgetLeft() < UNIT_WRITE + 1) continue; // try again tomorrow
            try { // another device (phone / PC) may have added it a moment ago: ask YouTube first (1 unit)
              const ex = await yt(chId, 'GET', 'playlistItems', { params: { part: 'id', playlistId: pid, videoId: id, maxResults: '1' }, cost: 1 });
              if ((ex.items || []).length) { mt.seen[id] = 1; if (pl && !pl.items.some(x => x.vid === id)) pl.items.push({ iid: ex.items[0].id, vid: id, pos: pl.items.length, own: true }); continue; }
            } catch (e) { if (e.status === 404) { /* playlist gone: handled by the insert below */ } }
            try {
              const ins = await yt(chId, 'POST', 'playlistItems', { params: { part: 'snippet' }, body: { snippet: { playlistId: pid, resourceId: { kind: 'youtube#video', videoId: id } } }, cost: UNIT_WRITE, auto: true });
              mt.seen[id] = 1;
              if (pl) pl.items.push({ iid: ins.id, vid: id, pos: pl.items.length, own: true });
              mt.log.unshift({ at: Date.now(), vid: id, t: v.t, pid, pt: pl ? pl.title : '', iid: ins.id || '', how });
              added++;
              log(`${chTitle(chId)}: "${v.t.slice(0, 50)}" → ${pl ? pl.title : pid}`);
            } catch (e) {
              if (e.status === 404) { mt.seen[id] = 1; Object.keys(mt.map).forEach(k => { if (mt.map[k] === pid) delete mt.map[k]; }); mt.log.unshift({ at: Date.now(), vid: id, t: v.t, pid: '', pt: '', note: 'प्लेलिस्ट नहीं मिली — Rescan + Plan करें' }); }
              else throw e;
            }
          }
          await persist(chId, 'data');
        }
      }
      mt.err = '';
    } catch (e) { mt.err = String(e.message || e).slice(0, 140); }
    mt.log = (mt.log || []).slice(0, 60);
    await persist(chId, 'maint');
    rerender();
    return mt.err ? '⚠ ' + mt.err : added ? `${added} नए वीडियो प्लेलिस्ट में डाले` : 'कोई नया वीडियो नहीं';
  }
  async function undoAdd(chId, idx) {
    const m = await mem(chId);
    const e = m.maint?.log?.[idx];
    if (!e || !e.iid || e.undone) return;
    try {
      await yt(chId, 'DELETE', 'playlistItems', { params: { id: e.iid }, cost: UNIT_WRITE, text: true });
    } catch (err) { if (err.status !== 404) { toast('Undo नहीं हुआ: ' + err.message, 'error'); return; } }
    e.undone = true;
    const pl = m.data?.playlists.find(p => p.id === e.pid);
    if (pl) pl.items = pl.items.filter(x => x.iid !== e.iid);
    await persist(chId, 'maint');
    toast('हटा दिया');
    rerender();
  }

  // ======================= UI =======================
  function hiList(items) { return `<ul class="plm-hi">${items.map(x => `<li>${x}</li>`).join('')}</ul>`; }
  function stepCard(n, title, stat, btnHtml, state_) {
    return `<div class="plm-step ${state_ || ''}"><div class="plm-step-n">${n}</div><div class="plm-step-b"><div class="plm-step-t">${title}</div><div class="plm-step-s">${stat}</div></div>${btnHtml}</div>`;
  }
  function breakdown(m) {
    const by = {};
    Object.entries(m.cls).forEach(([id, c]) => {
      const v = m.data?.videos[id]; if (!v) return;
      const k = c.m; by[k] = by[k] || { n: 0, kinds: { video: 0, stream: 0, short: 0 }, subs: {} };
      by[k].n++; by[k].kinds[v.kind]++; if (c.s) by[k].subs[c.s] = (by[k].subs[c.s] || 0) + 1;
    });
    const rows = Object.entries(by).sort((a, b) => b[1].n - a[1].n);
    if (!rows.length) return '';
    return `<details class="plm-det"><summary>Video sections <span class="plm-muted">${Object.keys(m.cls).length} videos understood</span></summary>
      <div class="plm-bd">${rows.map(([k, x]) => `<div class="plm-bd-row"><div class="plm-bd-h"><b>${esc(MAINS[k] || k)}</b><span>${x.n} · ${x.kinds.video} Video · ${x.kinds.stream} Live · ${x.kinds.short} Shorts</span></div>
        <div class="plm-chips">${Object.entries(x.subs).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([s, c]) => `<span class="plm-chip">${esc(s)} <i>${c}</i></span>`).join('')}</div></div>`).join('')}</div></details>`;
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
  function cardHtml(m, card, i) {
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
          <div class="plm-badges"><span class="plm-act">${ACTS[card.act]}</span>${card.kind ? `<span class="plm-kind">${KINDS[card.kind]}</span>` : ''}${card.main ? `<span class="plm-kind">${esc(MAINS[card.main] || '')}${card.sub ? ' · ' + esc(card.sub) : ''}</span>` : ''}</div>
          ${tChanged ? `<div class="plm-old">${esc(card.oldT)}</div>` : ''}
          <div class="plm-title ${tChanged || card.act === 'create' ? 'plm-new' : ''} ${card.act === 'delete' || card.act === 'merge' ? 'plm-strike' : ''}">${esc(card.newT)}</div>
          <div class="plm-meta">${card.total} videos${adds ? ` · <b class="plm-g">+${adds}</b>` : ''}${rems ? ` · <b class="plm-r">−${rems}</b>` : ''}${dChanged ? ' · new description' : ''}${card.reason ? ` · ${esc(card.reason)}` : ''}${into ? ` → ${esc(into.newT)}` : ''}</div>
        </div>
      </div>
      ${(editable || card.act === 'keep' || dChanged || adds || rems) ? `<button type="button" class="plm-open" data-plm-open="${esc(card.key)}">${open ? 'Hide details' : 'Details'}</button>` : ''}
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
  function queueCard(chId, m) {
    const q = m.queue;
    if (!q) return '';
    const total = q.ops.length, done = q.ops.filter(o => o.st).length, left = total - done;
    const fail = q.ops.filter(o => o.st === 'fail');
    const pct = total ? Math.round(done / total * 100) : 0;
    const run = RUNNING[chId];
    const est = unitsText(left * UNIT_WRITE);
    return `<div class="bento-card plm-q">
      <div class="plm-q-h"><b>${run ? 'Applying on YouTube…' : left ? 'Changes waiting' : 'Done'}</b><span>${done}/${total}</span></div>
      <div class="plm-bar"><i style="width:${pct}%"></i></div>
      <div class="plm-muted">${left ? `${done}/${total} done · ${left} left · about ${est.days} day${est.days > 1 ? 's' : ''} at ${nf(cfg().budget)} units/day · today ${nf(spentToday())}/${nf(cfg().budget)}` : ''}</div>
      ${q.note ? `<div class="plm-muted">${esc(q.note)}</div>` : ''}
      ${fail.length ? `<details class="plm-det"><summary>${fail.length} failed</summary><div class="plm-pre">${fail.slice(0, 20).map(o => esc(`${o.op} ${o.vid || o.title || ''}: ${o.err}`)).join('\n')}</div></details>` : ''}
      ${left ? `<div class="plm-row">
        ${run ? `<button type="button" class="plm-btn" data-plm-act="pause"><i data-lucide="pause" class="plm-ic"></i>Pause</button>` : `<button type="button" class="plm-btn plm-btn-main" data-plm-act="resume"><i data-lucide="play" class="plm-ic"></i>Resume</button>`}
        ${run ? '' : `<button type="button" class="plm-btn" data-plm-act="cancel"><i data-lucide="x" class="plm-ic"></i>Cancel rest</button>`}
      </div>` : `<div class="plm-row"><button type="button" class="plm-btn" data-plm-act="clearq"><i data-lucide="check" class="plm-ic"></i>Close</button></div>`}
    </div>`;
  }

  function maintCard(chId, m) {
    const mt = m.maint, c = cfg();
    if (!mt) return c.auto ? `<div class="bento-card plm-q"><div class="plm-q-h"><b>Auto-add new uploads</b><span>On</span></div><div class="plm-muted">Starts by itself within 20 min · or tap Check now</div><div class="plm-row"><button type="button" class="plm-btn" data-plm-act="maintnow"><i data-lucide="refresh-cw" class="plm-ic"></i>Check now</button></div></div>` : '';
    const lg = (mt.log || []).slice(0, 10);
    return `<div class="bento-card plm-q">
      <div class="plm-q-h"><b>Auto-add new uploads</b><span>${c.auto ? 'On' : 'Off'}</span></div>
      <div class="plm-muted">${Object.keys(mt.map || {}).length ? Object.keys(mt.map).length + ' plan groups' : 'All playlists'} · ${mt.lastCheck ? `last check ${new Date(mt.lastCheck).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}` : 'not checked yet'} · every 20 min</div>
      ${mt.err ? `<div class="plm-muted">⚠ ${esc(mt.err)}</div>` : ''}
      ${lg.length ? `<div class="plm-bk">${lg.map((e, i) => `<div class="plm-bk-row"><div><b>${esc(String(e.t).slice(0, 80))}</b><span>${e.pid ? `→ ${esc(e.pt || 'playlist')}` : esc(e.note || '')} · ${new Date(e.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</span></div>${e.iid ? (e.undone ? '<span class="plm-muted">Undone</span>' : `<button type="button" class="plm-btn plm-btn-xs" data-plm-undo="${i}"><i data-lucide="undo-2" class="plm-ic"></i>Undo</button>`) : ''}</div>`).join('')}</div>` : ''}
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
    const busy = UI.busy[chId];
    const login = hasLogin(chId);
    const d = m.data;
    const nCls = d ? d.order.filter(id => m.cls[id]).length : 0;
    const nVid = d ? d.order.filter(id => c.shorts || d.videos[id]?.kind !== 'short').length : 0;
    const scanStat = d ? `${nf(d.order.length)} videos · ${d.playlists.length} playlists · ${nCls}/${nVid} understood · ${new Date(d.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}` : 'Not scanned yet';
    const plan = m.plan;
    const qPending = m.queue && pending(m.queue);
    const cnt = (a) => plan ? plan.cards.filter(x => x.act === a).length : 0;
    const onCards = plan ? plan.cards.filter(x => x.on && x.act !== 'keep') : [];
    const ops = plan ? buildQueue(m) : [];
    const est = unitsText(ops.length * UNIT_WRITE);

    const steps = `<div class="plm-steps">
      ${stepCard(1, 'Scan channel', busy === 'scan' ? 'Scanning…' : busy === 'classify' ? `Understanding videos… ${nCls}/${nVid}` : scanStat,
        `<button type="button" class="plm-btn ${d ? '' : 'plm-btn-main'}" data-plm-act="scan" ${busy || !login ? 'disabled' : ''}><i data-lucide="scan-search" class="plm-ic"></i>${d ? 'Rescan' : 'Scan'}</button>`, d ? 'plm-done' : 'plm-now')}
      ${stepCard(2, 'Make plan', busy === 'plan' ? 'AI is grouping videos and writing names…' : plan ? `${onCards.length} changes picked · ${new Date(plan.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}` : 'Groups every video by topic and type',
        `<button type="button" class="plm-btn ${d && !plan ? 'plm-btn-main' : ''}" data-plm-act="plan" ${busy || !d || qPending ? 'disabled' : ''}><i data-lucide="sparkles" class="plm-ic"></i>${plan ? 'Remake' : 'Plan'}</button>`, plan ? 'plm-done' : d ? 'plm-now' : '')}
      ${stepCard(3, 'Approve & apply', qPending ? 'Running — see below' : plan ? `${ops.length} YouTube changes · about ${est.days} day${est.days > 1 ? 's' : ''} at ${nf(c.budget)}/day` : 'Nothing changes until you approve',
        `<button type="button" class="plm-btn ${plan && ops.length ? 'plm-btn-main' : ''}" data-plm-act="apply" ${busy || !plan || !ops.length || qPending || !login ? 'disabled' : ''}><i data-lucide="upload" class="plm-ic"></i>Apply</button>`, plan && !qPending ? 'plm-now' : '')}
    </div>`;

    const settings = `<details class="plm-det"><summary>Settings</summary>
      <div class="plm-set">
        <label class="plm-sw"><input type="checkbox" data-plm-cfg="shorts" ${c.shorts ? 'checked' : ''}><span>Include Shorts</span></label>
        <label class="plm-sw"><input type="checkbox" data-plm-cfg="move" ${c.move ? 'checked' : ''}><span>Move misplaced videos</span></label>
        <label class="plm-sw"><input type="checkbox" data-plm-cfg="del" ${c.del ? 'checked' : ''}><span>Delete empty / merged playlists</span></label>
        <label class="plm-sw"><input type="checkbox" data-plm-cfg="resort" ${c.resort ? 'checked' : ''}><span>Re-sort old playlists (newest first)</span></label>
        <label class="plm-sel"><span>New playlists</span><select data-plm-cfg="privacy"><option value="public" ${c.privacy === 'public' ? 'selected' : ''}>Public</option><option value="unlisted" ${c.privacy === 'unlisted' ? 'selected' : ''}>Unlisted</option><option value="private" ${c.privacy === 'private' ? 'selected' : ''}>Private</option></select></label>
        <label class="plm-sw"><input type="checkbox" data-plm-cfg="auto" ${c.auto ? 'checked' : ''}><span>Auto-add new uploads</span></label>
        <label class="plm-sel"><span>Daily budget</span><select data-plm-cfg="budget">${[300, 500, 1000, 1500, 2500].map(n => `<option value="${n}" ${c.budget === n ? 'selected' : ''}>${nf(n)}/day</option>`).join('')}</select></label>
        <label class="plm-sel"><span>Min videos per section</span><select data-plm-cfg="min">${[2, 3, 4, 5, 6, 8].map(n => `<option value="${n}" ${c.min === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      </div>
      ${hiList(['Shorts की अलग प्लेलिस्ट बनती हैं (विषय के हिसाब से)।', 'गलत प्लेलिस्ट में पड़े अपने वीडियो सही प्लेलिस्ट में जाते हैं; दूसरे चैनल के वीडियो नहीं छेड़े जाते।', 'Re-sort हर वीडियो पर कोटा लेता है, इसलिए बंद रखा है।',
        'Daily budget: यह टैब रोज़ इतने ही YouTube units खर्च करेगा (एक बदलाव = 50 units)। बाकी कोटा लाइव, कमेंट और बाकी टूल्स के लिए बचा रहता है।',
        'Auto-add: हर नया Public वीडियो (या पब्लिश के लिए शेड्यूल हुआ) 20 मिनट के अंदर अपने-आप सही प्लेलिस्ट में जुड़ता है, बिना पूछे। Unlisted वीडियो तब जुड़ता है जब वह Public हो जाए। गलत लगे तो Undo।', 'यह तब चलता है जब ऐप PC या फ़ोन पर कहीं खुला हो — PC पर एक टैब खुला रखें।', 'Settings बदलने के बाद Remake दबाएँ।'])}
    </details>`;
    const help = `<details class="plm-det"><summary>How it works</summary>${hiList([
      'Scan: चैनल के सारे वीडियो, Live और Shorts और सारी पुरानी प्लेलिस्ट पढ़ता है।',
      'AI हर वीडियो का विषय (History, Archaeology, Debate, Rebuttal…) और अंदर का हिस्सा (जैसे Maurya Empire, Religious Debate) तय करता है। Live वीडियो की अलग Live प्लेलिस्ट।',
      'Plan: नई प्लेलिस्ट, पुरानी का सुधार, मिलाना (Merge) और खाली को हटाना — हर कार्ड पर पहले/बाद दिखता है।',
      'आप टिक हटाकर कोई भी बदलाव रोक सकते हैं, नाम/डिस्क्रिप्शन खुद बदल सकते हैं, किसी वीडियो को बाहर रख सकते हैं।',
      'Apply दबाने और पक्का करने से पहले YouTube पर कुछ नहीं बदलता। हर बदली/हटाई प्लेलिस्ट का बैकअप बनता है।',
      'मंज़ूर काम रोज़ थोड़ा-थोड़ा (Daily budget तक) होता है और अगले दिन अपने-आप आगे चलता है — कोई जल्दी नहीं।',
      'नई प्लेलिस्ट बनाना, नाम बदलना या हटाना हमेशा Plan और आपकी मंज़ूरी से ही होगा। सिर्फ़ Auto-add (चालू हो तो) नए Public वीडियो बिना पूछे जोड़ता है।',
      'दोनों चैनल पूरी तरह अलग: हर चैनल का अपना स्कैन, प्लान और बैकअप।'
    ])}</details>`;

    let planHtml = '';
    if (plan) {
      const F = [['all', 'All', plan.cards.length], ['create', 'Create', cnt('create')], ['edit', 'Edit', cnt('edit')], ['merge', 'Merge', cnt('merge')], ['delete', 'Delete', cnt('delete')], ['keep', 'Keep', cnt('keep')]].filter(x => x[0] === 'all' || x[2]);
      const shown = plan.cards.filter(x => UI.filter === 'all' || x.act === UI.filter);
      planHtml = `<div class="plm-filter" data-m-skip>${F.map(([k, l, n]) => `<button type="button" class="plm-chip-btn ${UI.filter === k ? 'on' : ''}" data-plm-filter="${k}">${l} <i>${n}</i></button>`).join('')}</div>
        <div class="plm-row plm-row-r">
          <button type="button" class="plm-btn" data-plm-act="allon"><i data-lucide="check-check" class="plm-ic"></i>Approve all</button>
          <button type="button" class="plm-btn" data-plm-act="alloff"><i data-lucide="square" class="plm-ic"></i>Clear</button>
        </div>
        <div class="plm-cards">${shown.map((x, i) => cardHtml(m, x, i)).join('')}</div>
        ${ops.length && !qPending ? `<div class="plm-sticky"><span>${onCards.length} playlists · ${ops.length} changes</span><button type="button" class="plm-btn plm-btn-main" data-plm-act="apply" ${busy || !login ? 'disabled' : ''}><i data-lucide="upload" class="plm-ic"></i>Apply</button></div>` : ''}`;
    }
    const bk = m.backups.length ? `<details class="plm-det"><summary>Backups <span class="plm-muted">${m.backups.length}</span></summary>
      <div class="plm-bk">${m.backups.slice(0, 40).map((b, i) => `<div class="plm-bk-row"><div><b>${esc(b.title)}</b><span>${b.vids.length} videos · ${b.why === 'delete' ? 'before delete' : 'before edit'} · ${new Date(b.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</span></div><button type="button" class="plm-btn plm-btn-xs" data-plm-restore="${i}" ${qPending || !login ? 'disabled' : ''}><i data-lucide="rotate-ccw" class="plm-ic"></i>Restore</button></div>`).join('')}</div>
      ${hiList(['Restore से प्लेलिस्ट बैकअप जैसी वापस हो जाती है; हटाई गई प्लेलिस्ट नए लिंक से बनती है।'])}</details>` : '';

    return `${head}
      ${pills}
      ${!login ? `<div class="bento-card plm-warn">⚠ इस चैनल पर Google लॉगिन नहीं है — Connect से लॉगिन करें।</div>` : ''}
      ${UI.msg[chId] ? `<div class="bento-card plm-warn">${esc(UI.msg[chId])}</div>` : ''}
      ${steps}
      ${queueCard(chId, m)}
      ${maintCard(chId, m)}
      ${planHtml}
      ${d ? breakdown(m) : ''}
      ${settings}${help}${bk}`;
  };

  window.bindPlaylistView = function bindPlaylistView(root) {
    const chId = curCh();
    if (!root || !chId) return;
    const m = MEM[chId];
    const card = (k) => m?.plan?.cards.find(x => x.key === k);
    const savePlan = () => persist(chId, 'plan');
    root.querySelectorAll('[data-plm-ch]').forEach(b => b.addEventListener('click', () => { setCfg({ ch: b.getAttribute('data-plm-ch') }); UI.filter = 'all'; rerender(); }));
    root.querySelectorAll('[data-plm-act]').forEach(b => b.addEventListener('click', async () => {
      const a = b.getAttribute('data-plm-act');
      if (a === 'scan') scan(chId);
      else if (a === 'plan') makePlan(chId);
      else if (a === 'apply') confirmApply(chId);
      else if (a === 'allon' || a === 'alloff') { m.plan.cards.forEach(x => { if (x.act !== 'keep' && (UI.filter === 'all' || x.act === UI.filter)) x.on = a === 'allon'; }); await savePlan(); rerender(); }
      else if (a === 'pause') { if (m.queue) m.queue.paused = true; await persist(chId, 'queue'); rerender(); }
      else if (a === 'resume') { if (m.queue) m.queue.paused = false; runQueue(chId, { auto: false }); }
      else if (a === 'cancel') { if (m.queue) { m.queue.ops.forEach(o => { if (!o.st) { o.st = 'skip'; o.err = 'cancelled'; } }); m.queue.note = 'बाकी काम रद्द किया'; } await persist(chId, 'queue'); rerender(); }
      else if (a === 'maintnow') { b.disabled = true; const r = await maintTick(chId, { force: true, auto: false }); toast(r || 'कुछ नहीं', 'info'); }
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
      x.newT = t; if (x.act === 'keep' && x.newT !== x.oldT) { x.act = 'edit'; x.on = true; } await savePlan(); rerender();
    }));
    root.querySelectorAll('[data-plm-d]').forEach(ta => ta.addEventListener('change', async () => { const x = card(ta.getAttribute('data-plm-d')); if (!x) return; x.newD = ta.value.slice(0, 4900); await savePlan(); }));
    root.querySelectorAll('[data-plm-cfg]').forEach(el => el.addEventListener('change', () => {
      const k = el.getAttribute('data-plm-cfg');
      const v = el.type === 'checkbox' ? el.checked : (k === 'min' || k === 'budget' ? Number(el.value) : el.value);
      setCfg({ [k]: v });
      toast(k === 'budget' || k === 'auto' ? 'Saved' : 'Saved — Remake plan to use it', 'info');
      rerender();
    }));
    root.querySelectorAll('[data-plm-undo]').forEach(b => b.addEventListener('click', () => undoAdd(chId, Number(b.getAttribute('data-plm-undo')))));
    root.querySelectorAll('[data-plm-restore]').forEach(b => b.addEventListener('click', () => restore(chId, Number(b.getAttribute('data-plm-restore')))));
  };

  window.SSIRO_PLM = { scan, makePlan, runQueue, buildQueue, startQueue, maintTick, undoAdd, mem, MEM, UI, spentToday };

  // ---------- keep approved work going after the daily quota reset (one window only) ----------
  if (window.SSIRO_24x7 && !window.__plmJob) {
    window.__plmJob = true;
    SSIRO_24x7.register('playlists', {
      label: { hi: 'Playlist Manager (मंज़ूर बदलाव + नए वीडियो)', en: 'Playlist Manager (approved changes + new uploads)' },
      everyMin: 10, firstDelayMin: 1, ai: true,
      when: () => {
        if (budgetLeft() < 4) return `आज का हिस्सा पूरा (${nf(cfg().budget)} units)`;
        return chans().some(ch => { const mm = MEM[ch.id]; if (!mm || !hasLogin(ch.id)) return false; return (mm.queue && pending(mm.queue) && !mm.queue.paused) || (cfg().auto && Date.now() - (mm.maint?.lastCheck || 0) >= MAINT_EVERY); }) || 'कोई काम बाकी नहीं';
      },
      run: async () => {
        const out = [];
        PLM_BG++;
        try {
        for (const ch of chans()) {
          const mm = await mem(ch.id);
          if (!hasLogin(ch.id)) continue;
          if (mm.queue && pending(mm.queue)) { if (!mm.queue.paused) out.push(await runQueue(ch.id, { auto: true })); continue; }
          out.push(await maintTick(ch.id, { auto: true }));
        }
        } finally { PLM_BG = Math.max(0, PLM_BG - 1); }
        return out.filter(Boolean).join(' · ') || 'कुछ नहीं';
      }
    });
    // load each channel's saved queue so the runner knows about approved work after a restart
    setTimeout(() => { chans().forEach(ch => { mem(ch.id).catch(() => {}); }); }, 15000);
  }
})();
