/* ===== SSIRO Manager: your own named voice assistant, inside the floating AI button =====
   - You give it a name; it calls itself by that name and replies by voice in Hindi
   - Knows every SSIRO feature, every saved channel's numbers, the latest audit, planner and upload queue
   - Knowledge refreshes once a day (channel data locally, YouTube news via Gemini web search when a Gemini key exists)
   - Free: browser speech recognition (hi-IN) + the phone/PC's own voices; answers use your own AI Pool keys
   - Hands-free talk, "Call by name" while the app is open, "याद रखो …" memory, rename by voice
   - Floating button and the panel can both be dragged anywhere; positions are remembered (phone and PC) */
(() => {
  const LS_POS = 'ssiro_mgr_pos', LS_FAB = 'ssiro_fab_pos', LS_KB = 'ssiro_mgr_kb';
  const DEF = { name: '', wakeAlt: '', voiceURI: '', rate: 1, pitch: 1, speak: 'voice', wake: false, say: '', engine: 'human', gVoice: 'Charon', notes: [] };
  const M = { mode: 'idle', rec: null, wakeRec: null, wakeTimer: null, wakeFails: 0, utterQ: 0, session: false, buf: '', cur: '', gapT: null, restarts: 0, lock: null, ttsAbort: null, srcs: [], warned: '', setOpen: false };
  const $ = (id) => document.getElementById(id);
  const en = () => (window.SSIRO_Progress && SSIRO_Progress.lang && SSIRO_Progress.lang() === 'en');
  const T = (hi, e) => (window.ssiroPick ? window.ssiroPick(hi, e) : (en() ? e : hi));
  const esc = (s) => (typeof escapeHtml === 'function' ? escapeHtml(s) : String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])));
  const toast = (m, t = 'info') => { try { showToast(m, t); } catch (e) {} };
  const today = () => new Date().toLocaleDateString('en-CA');
  const SR = () => window.SpeechRecognition || window.webkitSpeechRecognition;
  const hasTTS = () => 'speechSynthesis' in window;

  function cfg() {
    if (!state.manager || typeof state.manager !== 'object') state.manager = { ...DEF };
    const c = state.manager;
    Object.keys(DEF).forEach(k => { if (c[k] === undefined) c[k] = Array.isArray(DEF[k]) ? [] : DEF[k]; });
    if (!Array.isArray(c.notes)) c.notes = [];
    return c;
  }
  const mgrName = () => (cfg().name || '').trim();
  const shownName = () => mgrName() || 'SSIRO Manager';
  const save = () => { try { saveState(); } catch (e) {} };

  /* ---------------- knowledge ---------------- */
  const n = (x) => Number(x || 0).toLocaleString('en-IN');
  const kbGet = () => { try { return JSON.parse(localStorage.getItem(LS_KB) || '{}') || {}; } catch (e) { return {}; } };
  const kbSet = (o) => { try { localStorage.setItem(LS_KB, JSON.stringify(o)); } catch (e) {} };

  function channelBlock(title, vids, active) {
    if (!vids || !vids.length) return `• ${title}${active ? ' (active)' : ''}: no videos synced yet.`;
    const sc = (v) => { try { return computeVideoPerformanceScore(v); } catch (e) { return 0; } };
    const total = vids.reduce((a, v) => a + (Number(v.views) || 0), 0);
    const kind = (re) => vids.filter(v => re.test(String(v.type || ''))).length;
    const withCtr = vids.filter(v => Number(v.ctr) > 0), withRet = vids.filter(v => Number(v.avgRetention) > 0);
    const avg = (arr, k) => arr.length ? (arr.reduce((a, v) => a + Number(v[k]), 0) / arr.length).toFixed(1) : '?';
    const top = [...vids].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 3);
    const weak = vids.map(v => ({ v, s: sc(v) })).sort((a, b) => a.s - b.s).slice(0, 5);
    const recent = vids.filter(v => v.publishedAt).sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt)).slice(0, 3);
    const fixed = vids.filter(v => v.applied).length;
    return [
      `• ${title}${active ? ' (active)' : ''}: ${vids.length} videos (Long ${kind(/long/i)}, Shorts ${kind(/short/i)}, Live ${kind(/live/i)}), total views ${n(total)}, avg views ${n(Math.round(total / vids.length))}, avg CTR ${avg(withCtr, 'ctr')}%, avg retention ${avg(withRet, 'avgRetention')}%, fixed by SSIRO ${fixed}.`,
      `  Top: ${top.map(v => `"${String(v.title).slice(0, 70)}" (${n(v.views)})`).join('; ')}`,
      `  Weakest: ${weak.map(w => `"${String(w.v.title).slice(0, 70)}" (${n(w.v.views)} views, score ${Math.round(w.s)}${w.v.issues && w.v.issues.length ? ', ' + w.v.issues.slice(0, 2).join('/') : ''})`).join('; ')}`,
      recent.length ? `  Latest uploads: ${recent.map(v => `"${String(v.title).slice(0, 60)}" (${String(v.publishedAt).slice(0, 10)}, ${n(v.views)})`).join('; ')}` : ''
    ].filter(Boolean).join('\n');
  }

  function buildKnowledge() {
    const mods = (typeof AGENT_MODULES !== 'undefined' ? AGENT_MODULES : []).map(m => `• ${m.label} (${m.sub}): ${m.hindi}`).join('\n');
    const extra = [
      `• ${shownName()} (this manager, floating AI button): voice + text assistant; drag the button or panel anywhere; Settings has name, voice, speed, Hands-free, Call by name, memory.`,
      '• Channels sheet (header): switch, add (same or other Google ID), sync, log out.',
      '• Light / Dark theme, Ctrl+K Quick Jump (PC), Update Software button.',
      '• PC Engine (local, port 5050): FFmpeg cutting, heavy jobs on the PC; Chrome Bridge extension: paid ChatGPT/Gemini web bridge and bot login.',
      '• Phone ⇄ PC sync: live through the user\'s own Firebase (encrypted, same Gmail on both devices); Google Drive keeps a daily encrypted backup; 24x7 runner: background jobs while the app is open.'
    ].join('\n');
    const chans = (state.savedChannels || []).filter(Boolean);
    const chBlock = chans.length
      ? chans.map(c => channelBlock(c.title || 'Channel', c.id === state.selectedChannel ? state.videos : c.videos, c.id === state.selectedChannel)).join('\n')
      : channelBlock(state.oauth && state.oauth.channelTitle || 'Channel', state.videos, true);
    const keys = (typeof getActiveProviders === 'function' ? getActiveProviders() : []).map(p => p.name.split(' (')[0]);
    let jobs = '';
    try { const st = window.SSIRO_24x7 && SSIRO_24x7.status(); if (st) jobs = Object.entries(st.jobs || {}).slice(0, 10).map(([id, j]) => `${id}: ${j.ok ? 'ok' : 'failed'}${j.msg ? ' (' + String(j.msg).slice(0, 50) + ')' : ''}`).join('; ') + (st.paused ? ' [paused]' : ''); } catch (e) {}
    const plan = (state.planner || []).filter(Boolean).slice(0, 6).map(p => `${p.title || p.topic || p.name || 'item'}${p.date ? ' (' + String(p.date).slice(0, 10) + ')' : ''}${p.status ? ' [' + p.status + ']' : ''}`).join('; ');
    const comments = Array.isArray(state.comments) ? state.comments.length : 0;
    const audit = String(((state.savedChannels || []).find(c => c.id === state.selectedChannel) || {}).auditReport || '').replace(/\s+/g, ' ').slice(0, 1400);
    // Upload Autopilot's Creator Memory (recurring weak points found while it checks every video) + its watch progress
    const ids = chans.length ? chans.map(c => [c.id, c.title || 'Channel']) : [[state.selectedChannel, (state.oauth && state.oauth.channelTitle) || 'Channel']];
    const creator = ids.map(([id, t]) => {
      let weak = '', watch = '';
      try { weak = typeof window.uapCreatorWeakText === 'function' ? window.uapCreatorWeakText(id, 6) : ''; } catch (e) {}
      try { const w = typeof uapWatchStats === 'function' ? uapWatchStats(id) : null; if (w && w.total) watch = `watching ${w.total} videos, deep-checked ${w.checked}, ${w.left} left (growing ${w.by.growing}, stable ${w.by.stable}, slowing ${w.by.slowing}, dead ${w.by.dead})`; } catch (e) {}
      return weak || watch ? `${t}: ${watch}${weak ? '\n' + weak.split('\n').map(l => '  - ' + l).join('\n') : ''}` : '';
    }).filter(Boolean).join('\n');
    return {
      date: today(), at: Date.now(),
      features: mods + '\n' + extra,
      channels: chBlock,
      status: `YouTube: ${state.oauth && state.oauth.connected ? 'connected' : 'not connected'}; AI keys working: ${keys.join(', ') || 'none'}; 24x7 jobs: ${jobs || 'none'}; comments loaded: ${comments}.`,
      planner: plan || 'empty',
      audit: audit || 'no audit yet',
      creator: creator || 'not built yet (Upload Autopilot adds weak points as it checks videos)'
    };
  }

  async function webBrief() {
    const ask = `Today is ${today()}. Find the latest (last 30 days) YouTube changes useful for a Hindi-language Indian history and archaeology YouTuber who goes live daily and cuts Shorts: algorithm, search and SEO, Shorts, live streams, monetisation, YouTube Studio features. Give 5 to 7 short bullet points in simple Hindi (Devanagari), each starting with the month it was announced. Only real announcements you found. No guesses.`;
    const g = (state.providers || []).find(p => p.id === 'gemini' && p.enabled !== false && String(p.apiKey || '').trim().length > 6);
    if (g && navigator.onLine) {
      for (const model of [g.model, 'gemini-flash-latest'].filter((x, i, a) => x && a.indexOf(x) === i)) {
        try {
          const ac = new AbortController(); const to = setTimeout(() => ac.abort(), 45000);
          const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
            method: 'POST', signal: ac.signal,
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': g.apiKey.trim() },
            body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: ask }] }], tools: [{ google_search: {} }] })
          });
          clearTimeout(to);
          if (!r.ok) continue;
          const j = await r.json();
          const c = j && j.candidates && j.candidates[0];
          const text = c && c.content && (c.content.parts || []).map(p => p.text || '').join('').trim();
          if (text) return { text: text.slice(0, 2500), web: Boolean(c.groundingMetadata) };
        } catch (e) { /* try next */ }
      }
    }
    try {
      const res = await runMasterAI({ taskType: 'general', systemPrompt: 'You are a YouTube growth expert. Reply in simple Hindi (Devanagari), 5 short bullet points.', userPrompt: 'Give 5 practical, evergreen YouTube SEO and growth tips for a Hindi Indian-history channel that goes live daily and cuts Shorts. No claims about recent announcements.', maxTokens: 700, quiet: true });
      if (aiOk(res)) return { text: res.text.slice(0, 2000), web: false };
    } catch (e) {}
    return null;
  }

  async function refreshKnowledge({ withWeb = true, force = false } = {}) {
    const old = kbGet();
    const k = buildKnowledge();
    if (old.date === k.date && old.brief && !force) { k.brief = old.brief; k.web = old.web; k.briefAt = old.briefAt; }
    else if (withWeb) {
      const b = await webBrief();
      if (b) { k.brief = b.text; k.web = b.web; k.briefAt = Date.now(); }
      else if (old.brief) { k.brief = old.brief; k.web = old.web; k.briefAt = old.briefAt; }
    }
    kbSet(k);
    paintSettings();
    return k;
  }
  function knowledgeNow() {
    const k = kbGet();
    // channel numbers change all day: rebuild the local part every time (free, instant); keep the daily brief
    const fresh = buildKnowledge();
    return { ...fresh, brief: k.brief || '', web: k.web, briefAt: k.briefAt || 0 };
  }

  function systemPrompt({ agent, voice, channelSummary } = {}) {
    const c = cfg(), k = knowledgeNow();
    const me = shownName();
    const user = (state.oauth && (state.oauth.userName || '').split(' ')[0]) || 'Babu';
    const role = agent && agent.id && agent.id !== 'main' ? `For this question act as the ${agent.role} part of yourself, but you are still ${me}.` : '';
    let screen = '';
    try { screen = typeof getLiveScreenStateSummary === 'function' ? getLiveScreenStateSummary() : ''; } catch (e) {}
    return [
      `You are "${me}", the personal AI manager of SSIRO YT OS, working for ${user}, a Hindi-language Indian history and archaeology YouTuber (channels on history, inscriptions, archaeology, live debates). Your name is ${me}: use it when you introduce yourself, never call yourself ChatGPT, Gemini or an assistant. ${role}`,
      `You know this whole app and every channel. Use only the data below for numbers; if something is missing, say plainly that the app has not synced it yet. If asked about a feature that is not in the feature list, say clearly that SSIRO does not have it yet, explain what it would do and how it could be added.`,
      `APP FEATURES:\n${k.features}`,
      `CHANNELS (updated now):\n${k.channels}`,
      `APP STATUS: ${k.status}\nLive screen: ${screen}\n${channelSummary ? 'Quick context: ' + channelSummary : ''}`,
      typeof SEO_LANG_RULES === 'string' ? `WHEN YOU WRITE A YOUTUBE TITLE, DESCRIPTION, TAGS OR HASHTAGS, use the app's one rule:\n${SEO_LANG_RULES}\nShow the 3 titles as a numbered list and mark the best with ★.` : '',
      `PLANNER: ${k.planner}`,
      `LATEST CHANNEL AUDIT: ${k.audit}`,
      `CREATOR WEAK POINTS (Upload Autopilot's Creator Memory, from checking transcripts and videos): ${k.creator}. When the user asks where they are going wrong or what to improve, use these.`,
      k.brief ? `TODAY'S YOUTUBE BRIEF (${k.web ? 'from web search' : 'general tips, not web news'}, ${k.briefAt ? new Date(k.briefAt).toLocaleDateString('en-IN') : ''}):\n${k.brief}` : `TODAY'S YOUTUBE BRIEF: not fetched yet${k.web === false ? '' : ''}. If asked for latest YouTube news, say the daily update has not run and suggest Refresh in Settings.`,
      c.notes.length ? `THINGS ${user.toUpperCase()} ASKED YOU TO REMEMBER:\n${c.notes.map(x => '• ' + x.t).join('\n')}` : '',
      voice
        ? `This is a LIVE VOICE conversation, like a phone call with a smart, warm colleague. Reply in natural spoken Hindi (Devanagari), lively and friendly, a light touch of humour when it fits, address ${user} naturally. Keep it to 1 to 3 short sentences, answer first, then at most one short question back to keep the talk going. No lists, no symbols, no markdown, no emojis, numbers written simply. Write names the way they are spoken, in Devanagari: SSIRO = सिरो, Sanaatan Samiksha = सनातन समीक्षा, Decoding Indology = डिकोडिंग इंडोलॉजी, your own name as ${me}. Never write words in ALL CAPS.${femaleVoice() ? ' You speak with a female voice, so use feminine Hindi verb forms for yourself (करूँगी, बताती हूँ, समझ गई).' : ''}`
        : `Reply in clear, natural Hindi (Devanagari; English terms where natural) unless the user writes in English. Short paragraphs or short numbered points, no ### or ***. If something is a guess, say so.`
    ].filter(Boolean).join('\n\n');
  }

  /* ---------------- speaking (phone/PC voices) ---------------- */
  function allVoices() { try { return hasTTS() ? speechSynthesis.getVoices() : []; } catch (e) { return []; } }
  function rankVoice(v) {
    let s = 0;
    if (/^hi/i.test(v.lang)) s += 100; else if (/^en-IN/i.test(v.lang)) s += 40; else if (/^en/i.test(v.lang)) s += 10;
    if (/natural|neural|online|swara|madhur|wavenet/i.test(v.name)) s += 25;
    if (/google/i.test(v.name)) s += 15;
    if (v.localService === false) s += 3;
    return s;
  }
  function pickVoice() {
    const vs = allVoices(), want = cfg().voiceURI;
    return (want && vs.find(v => v.voiceURI === want)) || vs.slice().sort((a, b) => rankVoice(b) - rankVoice(a))[0] || null;
  }
  // Say names like a person, not letter by letter (S-S-I-R-O). Your own list in Settings > Pronunciation wins.
  const SAY = [
    [/decoding\s+indology/gi, 'डिकोडिंग इंडोलॉजी'], [/sana+tana?\s+sam[ie]ek?sha/gi, 'सनातन समीक्षा'],
    [/kushwaha\s+boys(\s+team)?/gi, (m, t) => 'कुशवाहा बॉयज़' + (t ? ' टीम' : '')],
    [/\bSSIRO\b/gi, 'सिरो'], [/\bdecoding\b/gi, 'डिकोडिंग'], [/\bindology\b/gi, 'इंडोलॉजी'], [/\bsana+tana?\b/gi, 'सनातन'], [/\bindia\b/gi, 'इंडिया'], [/\bsamiksha\b/gi, 'समीक्षा'],
    [/\bYT\b/g, 'यूट्यूब'], [/\byou\s?tube\b/gi, 'यूट्यूब'], [/\bOS\b/g, 'ओ एस'], [/\bOAuth\b/gi, 'ओ-ऑथ'], [/\bPWA\b/g, 'ऐप'],
    [/\bshorts\b/gi, 'शॉर्ट्स'], [/\bautopilot\b/gi, 'ऑटोपायलट'], [/\bthumbnails?\b/gi, 'थंबनेल'], [/\blive\b/gi, 'लाइव'],
    [/\bGemini\b/gi, 'जेमिनाई'], [/\bGroq\b/gi, 'ग्रोक'], [/\bNVIDIA\b/gi, 'एनवीडिया'], [/\bChatGPT\b/gi, 'चैट जी पी टी'],
    [/\bvs\.?\b/gi, 'बनाम'], [/(\d)\s?%/g, '$1 प्रतिशत'], [/₹\s?(\d)/g, '$1 रुपये ']
  ];
  const ACRONYM = new Set(['SEO', 'CTR', 'RPM', 'CPM', 'API', 'PC', 'AI', 'URL', 'PDF', 'PPT', 'FAQ', 'IST', 'USA', 'UK', 'ID', 'OTP', 'GPS', 'BCE', 'CE', 'ASI', 'UNESCO', 'NCERT', 'UPSC', 'ROI', 'KPI', 'FFMPEG', 'HD', 'TV']);
  function userSay() {
    return String(cfg().say || '').split(/\n+/).map(l => l.split(/\s*=\s*/)).filter(x => x.length === 2 && x[0].trim() && x[1].trim())
      .map(([w, say]) => [new RegExp('(^|[^\\p{L}\\p{M}])' + w.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=$|[^\\p{L}\\p{M}])', 'giu'), (m, pre) => pre + say.trim()]);
  }
  function sayFix(t) {
    let x = String(t || '');
    userSay().forEach(([re, f]) => { x = x.replace(re, f); });
    SAY.forEach(([re, f]) => { x = x.replace(re, f); });
    // any other ALL-CAPS word (DECODING, SANATAN…) is read as a word, not spelled out
    return x.replace(/\b[A-Z][A-Z]{3,}\b/g, w => ACRONYM.has(w) ? w : w.toLowerCase());
  }
  function speechText(t) {
    return sayFix(String(t || ''))
      .replace(/```[\s\S]*?```/g, ' ').replace(/https?:\/\/\S+/g, ' ').replace(/[*#_`>|~\[\]{}]/g, ' ')
      .replace(/^\s*[-•]\s*/gm, '').replace(/^\s*\d+[.)]\s*/gm, '')
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
      .replace(/\s+/g, ' ').trim().slice(0, 1600);
  }
  function chunks(t) {
    const parts = t.split(/(?<=[।.!?])\s+/), out = [];
    let cur = '';
    parts.forEach(p => {
      if ((cur + ' ' + p).length > 170 && cur) { out.push(cur); cur = p; } else cur = cur ? cur + ' ' + p : p;
    });
    if (cur) out.push(cur);
    return out.flatMap(c => c.length > 220 ? c.match(/.{1,200}(\s|$)/g) : [c]).filter(x => x && x.trim());
  }
  /* ---------------- human voice: Gemini TTS (free tier). Phone/PC voice only as backup ---------------- */
  const HV = {
    male: [['Charon', 'Deep'], ['Algenib', 'Bass'], ['Orus', 'Firm'], ['Iapetus', 'Clear']],
    female: [['Sulafat', 'Warm'], ['Kore', 'Crisp'], ['Aoede', 'Breezy'], ['Achernar', 'Soft']]
  };
  const TTS_MODEL = 'gemini-3.1-flash-tts-preview';
  const LS_TTS = 'ssiro_mgr_tts';
  let AC = null;
  function audioCtx() {
    try {
      if (!AC) { const C = window.AudioContext || window.webkitAudioContext; if (C) AC = new C(); }
      if (AC && AC.state === 'suspended') AC.resume().catch(() => {});
    } catch (e) {}
    return AC;
  }
  function femaleVoice() { const c = cfg(); return c.engine !== 'device' && HV.female.some(v => v[0] === c.gVoice); }
  function geminiKey() {
    const g = (state.providers || []).find(p => p.id === 'gemini' && p.enabled !== false && String(p.apiKey || '').trim().length > 6);
    return g ? g.apiKey.trim() : '';
  }
  function ttsStat() {
    try { const x = JSON.parse(localStorage.getItem(LS_TTS) || '{}'); if (x.day === today()) return x; } catch (e) {}
    return { day: today(), n: 0, cool: 0, why: '' };
  }
  function ttsSet(x) { try { localStorage.setItem(LS_TTS, JSON.stringify(x)); } catch (e) {} }
  function humanOn() {
    return cfg().engine !== 'device' && !!geminiKey() && navigator.onLine !== false
      && !!(window.AudioContext || window.webkitAudioContext) && Date.now() > (ttsStat().cool || 0);
  }
  function ttsFail(err) {
    const st = Number(err) || 0, x = ttsStat();
    if (st === 429) { x.cool = Date.now() + 60 * 60000; x.why = 'limit'; }
    else if (st === 400 || st === 403 || st === 404) { x.cool = Date.now() + 6 * 3600000; x.why = 'key'; }
    else return; // network hiccup: try the human voice again next time
    ttsSet(x);
    if (M.warned !== x.why) {
      M.warned = x.why;
      toast(x.why === 'limit' ? T('Gemini आवाज़ की मुफ़्त सीमा अभी पूरी, फ़ोन की आवाज़ चल रही है', 'Free Gemini voice limit reached, using device voice')
        : T('Gemini key से आवाज़ नहीं बनी, फ़ोन की आवाज़ चल रही है', 'Gemini voice unavailable, using device voice'), 'error');
    }
  }
  function b64bytes(b64) { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
  function paceWord() { const r = Number(cfg().rate) || 1; return r >= 1.15 ? 'a little brisk' : r <= 0.9 ? 'slow and calm' : 'natural'; }
  // Streams the audio and starts playing from the first piece, so the reply begins quickly.
  async function speakHuman(t, my) {
    const ctx = audioCtx(); if (!ctx) throw 0;
    const c = cfg(), ac = new AbortController(); M.ttsAbort = ac;
    const to = setTimeout(() => ac.abort(), 40000);
    const say = `Read aloud in natural, warm, conversational Hindi, like a friendly expert talking with a friend on a phone call, clear and crisp, with real human pauses and a ${paceWord()} pace. Say only this:\n${t}`;
    let at = 0, got = 0, carry = null, rate = 24000;
    const play = (b64, mime) => {
      if (my !== M.utterQ) return;
      const m = /rate=(\d+)/.exec(mime || ''); if (m) rate = Number(m[1]) || rate;
      let bytes = b64bytes(b64);
      if (carry) { const u = new Uint8Array(carry.length + bytes.length); u.set(carry); u.set(bytes, carry.length); bytes = u; carry = null; }
      if (bytes.length % 2) { carry = bytes.slice(-1); bytes = bytes.slice(0, -1); }
      const n = bytes.length / 2; if (!n) return;
      const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.length), f = new Float32Array(n);
      for (let i = 0; i < n; i++) f[i] = dv.getInt16(i * 2, true) / 32768;
      const buf = ctx.createBuffer(1, n, rate); buf.getChannelData(0).set(f);
      const src = ctx.createBufferSource(); src.buffer = buf; src.connect(ctx.destination);
      const start = Math.max(at, ctx.currentTime + 0.06); src.start(start); at = start + buf.duration;
      M.srcs.push(src);
      if (!got++) setMode('speaking');
    };
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${TTS_MODEL}:streamGenerateContent?alt=sse`, {
        method: 'POST', signal: ac.signal,
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey() },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: say }] }],
          generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: c.gVoice || 'Charon' } } } }
        })
      });
      if (!r.ok) throw r.status;
      const x = ttsStat(); x.n = (x.n || 0) + 1; ttsSet(x);
      const rd = r.body.getReader(), dec = new TextDecoder(); let line = '';
      const eat = (l) => {
        if (!l.startsWith('data:')) return;
        try {
          const j = JSON.parse(l.slice(5).trim());
          ((j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [])
            .forEach(pt => { if (pt.inlineData && pt.inlineData.data) play(pt.inlineData.data, pt.inlineData.mimeType); });
        } catch (e) {}
      };
      for (;;) {
        const { value, done } = await rd.read();
        if (my !== M.utterQ) { try { ac.abort(); } catch (e) {} return false; }
        if (done) break;
        line += dec.decode(value, { stream: true });
        const ls = line.split(/\r?\n/); line = ls.pop();
        ls.forEach(eat);
      }
      eat(line);
    } catch (e) {
      if (!got) throw e; // nothing played yet: let the device voice take over
    } finally { clearTimeout(to); }
    if (!got) throw 'noaudio';
    return new Promise(res => {
      const tick = () => { if (my !== M.utterQ) return res(false); if (ctx.currentTime >= at - 0.03) { M.srcs = []; res(true); } else setTimeout(tick, 120); };
      tick();
    });
  }
  function stopSpeaking() {
    M.utterQ++;
    try { M.ttsAbort && M.ttsAbort.abort(); } catch (e) {} M.ttsAbort = null;
    (M.srcs || []).forEach(s => { try { s.stop(); } catch (e) {} }); M.srcs = [];
    try { if (hasTTS()) speechSynthesis.cancel(); } catch (e) {}
    if (M.mode === 'speaking') setMode('idle');
  }
  function speakDevice(t, my, onDone) {
    if (!hasTTS()) { setMode('idle'); onDone && onDone(); return; }
    const v = pickVoice(), c = cfg(), list = chunks(t);
    setMode('speaking');
    let i = 0;
    const next = () => {
      if (my !== M.utterQ) return;
      if (i >= list.length) { setMode('idle'); onDone && onDone(); return; }
      const u = new SpeechSynthesisUtterance(list[i++]);
      if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'hi-IN';
      u.rate = Number(c.rate) || 1; u.pitch = Number(c.pitch) || 1;
      u.onend = next; u.onerror = next;
      try { speechSynthesis.speak(u); } catch (e) { next(); }
    };
    next();
  }
  function speak(text, onDone) {
    const t = speechText(text);
    if (!t) { onDone && onDone(); return; }
    stopSpeaking();
    const my = ++M.utterQ;
    if (humanOn()) {
      setMode('thinking');
      speakHuman(t, my).then(() => { if (my !== M.utterQ) return; setMode('idle'); onDone && onDone(); })
        .catch(err => { if (my !== M.utterQ) return; ttsFail(err); speakDevice(t, my, onDone); });
      return;
    }
    speakDevice(t, my, onDone);
  }

  /* ---------------- conversation: one tap, it keeps talking until you say "चलो ठीक है" ---------------- */
  const IS_ANDROID = /Android/i.test(navigator.userAgent || '');
  const GAP_MS = 1400; // this much quiet after you speak = your turn is over (a little longer after "और", "कि", "तो")
  function isClose(t) {
    const x = norm(t);
    if (!x || x.split(' ').length > 7) return false;
    return /(^|\s)(चलो\s+ठीक\s+है|ठीक\s+है\s+बस|अब\s+बस|बस\s+करो|बस\s+करते\s+हैं|काम\s+बंद\s+(करो|करते|कर\s+दो|करें|कर\s+लो)|बंद\s+(करो|कर\s+दो|हो\s+जाओ)|रुक\s+जाओ|शट\s*डाउन|shut\s*down|अलविदा|गुड\s*नाइट|good\s*night|फिर\s+मिलते\s+हैं)(\s|$)/.test(x)
      || /^(बस|stop|bye|बाय|बाय\s+बाय|ok\s+bye|ओके\s+बाय)$/.test(x);
  }
  async function wakeLockOn() { try { if (!M.lock && navigator.wakeLock) M.lock = await navigator.wakeLock.request('screen'); } catch (e) {} }
  function wakeLockOff() { try { M.lock && M.lock.release(); } catch (e) {} M.lock = null; }
  function paintMic() {
    const mic = $('floatMicBtn'), p = panel();
    mic && mic.classList.toggle('is-session', M.session);
    p && p.classList.toggle('mgr-session', M.session);
    mic && mic.setAttribute('aria-label', M.session ? 'End conversation' : 'Talk');
  }
  function killRec() { clearTimeout(M.gapT); const r = M.rec; M.rec = null; try { r && r.abort(); } catch (e) {} }
  function stopListening() { killRec(); M.buf = ''; M.cur = ''; live(''); if (M.mode === 'listening') setMode('idle'); }
  function startSession(greet) {
    if (!SR()) { toast(T('बोलकर बात करना Chrome या Edge में चलता है', 'Voice needs Chrome or Edge'), 'error'); return; }
    audioCtx(); pauseWake(); stopSpeaking();
    if (kbGet().date !== today()) refreshKnowledge().catch(() => {});
    M.session = true; M.buf = ''; M.cur = ''; M.restarts = 0;
    wakeLockOn(); paintMic();
    badge(T('बातचीत चालू · बंद करने के लिए "चलो ठीक है" बोलें', 'Talking · say "ok bye" to end'));
    if (greet) speak(greet, hear); else hear();
  }
  function endSession(bye) {
    const was = M.session;
    M.session = false; stopListening(); wakeLockOff(); paintMic();
    if (bye && was) speak(bye, () => { badge(T('बातचीत बंद', 'Conversation ended')); resumeWake(2500); });
    else { stopSpeaking(); setMode('idle'); badge(T('बातचीत बंद', 'Conversation ended')); resumeWake(2500); }
  }
  // Listens again and again; the browser stops a mic every few seconds, so it quietly restarts while the conversation is on
  function hear() {
    if (!M.session || M.rec || CHAT.busy || M.mode === 'speaking' || M.mode === 'thinking') return;
    if (document.hidden) { endSession(); return; }
    const R = SR(); const rec = new R();
    rec.lang = 'hi-IN'; rec.interimResults = true; rec.maxAlternatives = 1; rec.continuous = !IS_ANDROID;
    rec.onresult = (ev) => {
      let t = '';
      for (let i = 0; i < ev.results.length; i++) t += ev.results[i][0].transcript + ' ';
      M.cur = t.replace(/\s+/g, ' ').trim();
      const all = (M.buf + ' ' + M.cur).trim();
      live(all);
      clearTimeout(M.gapT);
      if (all) M.gapT = setTimeout(turnDone, /(\s|^)(और|कि|तो|लेकिन|मतलब|जैसे|यानी|and|so)$/i.test(all) ? GAP_MS + 900 : GAP_MS);
    };
    rec.onerror = (e) => {
      if (e && (e.error === 'not-allowed' || e.error === 'service-not-allowed')) { toast(T('माइक की इजाज़त नहीं मिली: ब्राउज़र सेटिंग में माइक चालू करें', 'Microphone blocked: allow it in browser settings'), 'error'); endSession(); }
    };
    rec.onend = () => {
      if (M.rec !== rec) return;
      M.rec = null;
      M.buf = (M.buf + ' ' + M.cur).replace(/\s+/g, ' ').trim(); M.cur = '';
      if (!M.session) return;
      // keep the mic open through silence; back off a little if the browser keeps refusing
      setTimeout(hear, M.restarts++ > 20 ? 1200 : 120);
    };
    M.rec = rec;
    try { rec.start(); setMode('listening'); } catch (e) { M.rec = null; setTimeout(hear, 600); }
  }
  function turnDone() {
    const said = (M.buf + ' ' + M.cur).replace(/\s+/g, ' ').trim();
    M.buf = ''; M.cur = ''; killRec(); live('');
    if (!said || !M.session) return;
    M.restarts = 0;
    if (isClose(said)) {
      const user = (state.oauth && (state.oauth.userName || '').split(' ')[0]) || '';
      endSession(T(`ठीक है${user ? ' ' + user : ''}, मिलते हैं। ज़रूरत हो तो बस बटन दबा दीजिए।`, 'Okay, talk soon. Tap the button when you need me.'));
      return;
    }
    ask(said, { voice: true });
  }
  // old name kept for callers: one tap = start the conversation
  function listen() { if (M.session) hear(); else startSession(); }

  /* "Call by name": listens in the background only while the app is open on screen */
  const norm = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  function wakeWords() { const c = cfg(); return [c.name, c.wakeAlt].map(norm).filter(w => w && w.length >= 2); }
  function pauseWake() { clearTimeout(M.wakeTimer); const r = M.wakeRec; M.wakeRec = null; try { r && r.abort(); } catch (e) {} }
  function resumeWake(delay = 900) {
    clearTimeout(M.wakeTimer);
    if (!cfg().wake || M.session || !SR() || document.hidden || M.rec || M.mode !== 'idle' || !wakeWords().length) return;
    if (document.documentElement.classList.contains('ssiro-auth-locked')) return;
    M.wakeTimer = setTimeout(startWake, delay);
  }
  function startWake() {
    if (M.wakeRec || M.rec || M.mode !== 'idle' || !cfg().wake) return;
    const R = SR(); if (!R) return;
    const rec = new R();
    rec.lang = 'hi-IN'; rec.interimResults = true; rec.continuous = true;
    const words = wakeWords();
    rec.onresult = (ev) => {
      let heard = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) heard += ' ' + ev.results[i][0].transcript;
      const h = norm(heard);
      if (!words.some(w => h.includes(w))) return;
      M.wakeFails = 0; pauseWake();
      let rest = h; words.forEach(w => { rest = rest.replace(w, ' '); });
      rest = rest.replace(/\b(hey|hi|ok|ओके|हे|अरे|सुनो|सुनिए)\b/g, ' ').replace(/\s+/g, ' ').trim();
      openPanel();
      if (rest.split(' ').length >= 3) { M.session = true; wakeLockOn(); paintMic(); ask(rest, { voice: true }); }
      else startSession(T('जी, बोलिए', 'Yes, tell me'));
    };
    rec.onerror = (e) => { if (e && (e.error === 'not-allowed' || e.error === 'service-not-allowed')) { cfg().wake = false; save(); paintSettings(); toast(T('Call by name बंद: माइक की इजाज़त नहीं मिली', 'Call by name off: microphone blocked'), 'error'); } else M.wakeFails++; };
    rec.onend = () => { if (M.wakeRec === rec) { M.wakeRec = null; resumeWake(Math.min(15000, 900 + M.wakeFails * 2000)); } };
    M.wakeRec = rec;
    try { rec.start(); } catch (e) { M.wakeRec = null; }
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pauseWake(); if (M.session) endSession(); else stopListening(); } else resumeWake(); });

  /* ---------------- asking ---------------- */
  function pushLocal(text) {
    if (!Array.isArray(state.chatMessages)) state.chatMessages = [];
    state.chatMessages.push({ role: 'assistant', at: Date.now(), agent: { hi: shownName(), en: shownName() }, ai: '', text });
    save(); try { chatRepaint(true); } catch (e) {}
  }
  function localCommand(txt) {
    const c = cfg();
    const nm = txt.match(/^(?:अब\s+(?:से\s+)?)?(?:तुम्हारा|तेरा|आपका|your)\s+(?:नया\s+)?(?:नाम|name)\s+(?:अब\s+)?(?:is\s+|होगा\s+)?["'“]?([^"'”।.!?]{2,24}?)["'”]?\s*(?:है|होगा|रहेगा|रखो|रख\s*दो|रखता\s*हूँ|रखती\s*हूँ)?\s*[।.!]?$/i)
      || txt.match(/^(?:call yourself|अपना नाम)\s+["'“]?([^"'”।.!?]{2,24}?)["'”]?\s*(?:रखो|रख\s*लो|बताओ)?\s*[।.!]?$/i);
    if (nm && !/क्या|what|\?/i.test(txt)) {
      const name = nm[1].trim().replace(/\s+/g, ' ');
      if (name && !/^(क्या|कौन)/.test(name)) {
        c.name = name; save(); paintHead(); paintSettings();
        return T(`ठीक है, अब से मेरा नाम ${name} है।`, `Done, my name is ${name} from now on.`);
      }
    }
    const vx = norm(txt);
    if (vx.split(' ').length <= 9 && /(आवाज़|आवाज|voice)/i.test(vx)) {
      const fem = /(लेडीज़|लेडीज|महिला|औरत|लड़की|लडकी|female|lady|ladies|स्त्री)/i.test(vx), mal = /(जेंट्स|जेन्ट्स|पुरुष|मर्द|लड़का|लडका|male|gents|आदमी)/i.test(vx);
      if (fem !== mal) {
        c.engine = 'human'; c.gVoice = fem ? 'Sulafat' : 'Charon'; save(); paintSettings();
        return fem ? T('ठीक है, अब मैं इस आवाज़ में बात करूँगी।', 'Done, switching to the female voice.') : T('ठीक है, अब मैं इस आवाज़ में बात करूँगा।', 'Done, switching to the male voice.');
      }
    }
    const rem = txt.match(/^(?:याद\s*रखो|याद\s*रखना|याद\s*कर\s*लो|remember(?:\s+that)?)[\s:,-]+(.{3,300})$/i);
    if (rem) {
      c.notes.push({ t: rem[1].trim(), at: Date.now() }); c.notes = c.notes.slice(-40); save(); paintSettings();
      return T('ठीक है, याद रख लिया।', 'Got it, I will remember that.');
    }
    const fg = txt.match(/^(?:भूल\s*जाओ|forget)[\s:,-]+(.{2,120})$/i);
    if (fg) {
      const q = norm(fg[1]); const before = c.notes.length;
      c.notes = c.notes.filter(x => !norm(x.t).includes(q)); save(); paintSettings();
      return before === c.notes.length ? T('यह बात मेरी याद में नहीं मिली।', 'I did not find that in my memory.') : T('ठीक है, भूल गया।', 'Done, forgotten.');
    }
    if (/^(?:तुम्हारा|आपका|तेरा)\s+नाम\s+क्या\s+है|^what(?:'s| is) your name/i.test(txt)) return mgrName() ? T(`मेरा नाम ${mgrName()} है।`, `My name is ${mgrName()}.`) : T('अभी मेरा कोई नाम नहीं है। बोलिए "तुम्हारा नाम … है" और मैं याद रख लूँगा।', 'I have no name yet. Say "your name is …" and I will remember it.');
    return '';
  }

  async function ask(text, { voice = false } = {}) {
    const txt = String(text || '').trim();
    if (!txt || CHAT.busy) { if (M.session) setTimeout(hear, 800); return; }
    if (voice && isClose(txt)) { endSession(T('ठीक है, मिलते हैं।', 'Okay, bye.')); return; }
    const local = localCommand(txt);
    if (local) {
      state.chatMessages = Array.isArray(state.chatMessages) ? state.chatMessages : [];
      state.chatMessages.push({ role: 'user', text: txt, at: Date.now() });
      pushLocal(local);
      afterAnswer(local, voice);
      return;
    }
    setMode('thinking');
    const prev = (state.chatMessages || []).length;
    await ssiroChatSend(txt, { voice });
    const last = (state.chatMessages || []).slice(-1)[0];
    setMode('idle');
    if (!last || state.chatMessages.length === prev || last.role !== 'assistant') { if (M.session) hear(); else resumeWake(); return; }
    if (last.error) { badge(T('जवाब नहीं मिला', 'No answer')); if (voice) speak(T('माफ़ कीजिए, अभी जवाब नहीं मिल पाया। फिर से बोलिए।', 'Sorry, no answer right now. Please say it again.'), () => { if (M.session) hear(); }); else resumeWake(); return; }
    badge(T(`${shownName()} · ${last.ai || 'AI'}`, `${shownName()} · ${last.ai || 'AI'}`));
    afterAnswer(last.text, voice);
  }
  function afterAnswer(text, voice) {
    const how = cfg().speak;
    const talk = how === 'always' || (how === 'voice' && voice);
    const then = () => { if (M.session) setTimeout(hear, 150); else resumeWake(); };
    if (!talk && !M.session) { resumeWake(); return; }
    speak(text, then);
  }

  /* ---------------- panel UI ---------------- */
  const panel = () => $('floatingChatDrawer');
  const isOpen = () => { const p = panel(); return p && !p.classList.contains('hidden'); };
  function badge(t) { const b = $('floatingAgentBadge'); if (b) b.textContent = t; }
  function live(t) { const l = $('mgrLive'); if (!l) return; l.textContent = t; l.classList.toggle('hidden', !t); }
  function setMode(m) {
    M.mode = m;
    const p = panel(), fab = $('floatingChatFab');
    ['listening', 'thinking', 'speaking'].forEach(k => { p && p.classList.toggle('mgr-' + k, m === k); fab && fab.classList.toggle('mgr-' + k, m === k); });
    const mic = $('floatMicBtn');
    if (mic) { mic.classList.toggle('is-on', m === 'listening' || m === 'speaking'); mic.setAttribute('aria-label', m === 'listening' ? 'Stop' : m === 'speaking' ? 'Stop speaking' : 'Talk'); }
    const txt = { listening: T('सुन रहा हूँ…', 'Listening…'), thinking: T('सोच रहा हूँ…', 'Thinking…'), speaking: T('बोल रहा हूँ… रोकने के लिए माइक दबाएँ', 'Speaking… tap mic to stop'), idle: '' }[m];
    if (txt) badge(txt); else if (!$('floatingAgentBadge')?.textContent) badge(T('तैयार', 'Ready'));
  }
  function paintHead() {
    const nm = shownName();
    const a = $('mgrAvatar'); if (a) a.textContent = (mgrName() || 'S').trim().charAt(0).toUpperCase();
    const t = $('mgrName'); if (t) t.textContent = nm;
    const fab = $('floatingChatFab'); if (fab) { fab.setAttribute('aria-label', nm); fab.title = nm; }
    const inp = $('floatChatInput'); if (inp) inp.placeholder = T(`${nm} से पूछें या माइक दबाएँ`, `Ask ${nm} or tap the mic`);
  }

  const sample = () => T(`नमस्ते! मैं ${shownName()} हूँ। सिरो, सनातन समीक्षा और डिकोडिंग इंडोलॉजी, सब मेरे ध्यान में है। बताइए, आज क्या करना है?`, `Hi, I am ${shownName()}. Tell me what we are doing today.`);
  function voiceOptions() {
    const c = cfg(), human = c.engine !== 'device';
    const g = (label, list) => `<optgroup label="${label}">` + list.map(([v, d]) => `<option value="g:${v}" ${human && c.gVoice === v ? 'selected' : ''}>${d} · ${v}</option>`).join('') + '</optgroup>';
    const vs = allVoices().slice().sort((a, b) => rankVoice(b) - rankVoice(a));
    const dev = `<optgroup label="Device (offline)"><option value="d:" ${!human && !c.voiceURI ? 'selected' : ''}>Auto (best Hindi)</option>`
      + vs.slice(0, 30).map(v => `<option value="d:${esc(v.voiceURI)}" ${!human && v.voiceURI === c.voiceURI ? 'selected' : ''}>${esc(v.name)} · ${esc(v.lang)}</option>`).join('') + '</optgroup>';
    return g('Human · Male', HV.male) + g('Human · Female', HV.female) + dev;
  }
  function voiceState() {
    const c = cfg(), x = ttsStat();
    if (c.engine === 'device') return T('फ़ोन/PC की आवाज़, बिना इंटरनेट भी चलती है', 'Device voice, works offline');
    if (!geminiKey()) return T('Human आवाज़ के लिए AI Pool में Gemini key डालें। अभी फ़ोन की आवाज़ चलेगी।', 'Add a Gemini key in AI Pool for the human voice');
    if (Date.now() < (x.cool || 0)) return T('मुफ़्त सीमा अभी पूरी, थोड़ी देर फ़ोन की आवाज़ चलेगी', 'Free limit reached, device voice for now');
    return T(`Gemini human voice · आज ${x.n || 0} जवाब बोले`, `Gemini human voice · ${x.n || 0} today`);
  }
  const sw = (id, on) => `<label class="mgr-switch"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span></span></label>`;
  function paintSettings() {
    const box = $('mgrSettings'); if (!box || !M.setOpen) return;
    const c = cfg(), k = kbGet();
    const kbWhen = k.at ? new Date(k.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : 'never';
    box.innerHTML = `
      <div class="mgr-set-row"><div class="mgr-set-l">Name</div>
        <div class="flex gap-1.5 flex-1 min-w-0"><input id="mgrNameIn" maxlength="24" value="${esc(c.name)}" placeholder="e.g. Sarthi" class="mgr-in flex-1 min-w-0"><button id="mgrNameSave" class="mgr-chip-btn">Save</button></div></div>
      <div class="mgr-set-row"><div class="mgr-set-l">Voice</div>
        <div class="flex gap-1.5 flex-1 min-w-0"><select id="mgrVoiceSel" class="mgr-in flex-1 min-w-0">${voiceOptions()}</select><button id="mgrVoiceTest" class="mgr-chip-btn">Test</button></div></div>
      <div class="mgr-set-row"><div class="mgr-set-l"></div><div class="flex-1 min-w-0 text-[11px] text-muted">${esc(voiceState())}</div></div>
      <div class="mgr-set-row"><div class="mgr-set-l">Speed</div>
        <input id="mgrRate" type="range" min="0.8" max="1.4" step="0.05" value="${Number(c.rate) || 1}" class="flex-1 mgr-range"><span class="text-[11px] text-muted w-9 text-right">${(Number(c.rate) || 1).toFixed(2)}x</span></div>
      <div class="mgr-set-row"><div class="mgr-set-l">Speak replies</div>
        <select id="mgrSpeakSel" class="mgr-in flex-1 min-w-0">
          <option value="voice" ${c.speak === 'voice' ? 'selected' : ''}>When I speak</option>
          <option value="always" ${c.speak === 'always' ? 'selected' : ''}>Always</option>
          <option value="off" ${c.speak === 'off' ? 'selected' : ''}>Off</option></select></div>
      <div class="mgr-set-row"><div class="mgr-set-l">Call by name</div><div class="flex-1"></div>${sw('mgrWakeSw', c.wake)}</div>
      ${c.wake ? `<div class="mgr-set-row"><div class="mgr-set-l">Name as heard</div><input id="mgrWakeAlt" maxlength="24" value="${esc(c.wakeAlt)}" placeholder="जैसे: सारथी" class="mgr-in flex-1 min-w-0"></div>` : ''}
      <div class="mgr-set-row items-start"><div class="mgr-set-l pt-1">Pronunciation</div>
        <textarea id="mgrSayIn" rows="2" placeholder="SSIRO = सिरो" class="mgr-in mgr-ta flex-1 min-w-0">${esc(c.say)}</textarea></div>
      <div class="mgr-set-row"><div class="mgr-set-l">Knowledge</div>
        <div class="flex-1 min-w-0 text-[11px] text-muted truncate">${esc(kbWhen)}${k.brief ? (k.web ? ' · Web news' : ' · Tips only') : ''}</div><button id="mgrKbRefresh" class="mgr-chip-btn">Refresh</button></div>
      <div class="mgr-set-row items-start"><div class="mgr-set-l pt-1">Memory</div>
        <div class="flex-1 min-w-0 space-y-1">${c.notes.length ? c.notes.slice().reverse().map((x, i) => `<div class="mgr-note"><span class="flex-1 min-w-0 break-words">${esc(x.t)}</span><button data-mgr-forget="${c.notes.length - 1 - i}" aria-label="Forget" class="mgr-x">×</button></div>`).join('') : `<div class="text-[11px] text-muted pt-1">Empty</div>`}</div></div>
      <div class="flex gap-1.5 pt-1">
        <button id="floatClearChatBtn" class="mgr-chip-btn mgr-chip-danger">Clear chat</button>
        <button id="mgrSetDone" class="mgr-chip-btn mgr-chip-dark ml-auto">Done</button>
      </div>
      <details class="mgr-help"><summary>Help</summary><ul>
        <li>माइक एक बार दबाएँ, फिर बस बात करते रहें।</li>
        <li>"चलो ठीक है" या "काम बंद करो" बोलें, बातचीत बंद।</li>
        <li>लाल माइक दोबारा दबाने से भी बंद होती है।</li>
        <li>"तुम्हारा नाम … है" बोलें, नाम बदल जाएगा।</li>
        <li>"याद रखो …" बोलें, बात हमेशा याद रहेगी।</li>
        <li>Voice में Male या Female, जो आवाज़ पसंद हो चुनें।</li>
        <li>"लेडीज़ आवाज़ में बोलो" या "जेंट्स आवाज़" बोलकर भी बदलें।</li>
        <li>Pronunciation में लिखें: शब्द = कैसे बोले।</li>
        <li>Call by name: ऐप खुला हो तो नाम पुकारें, पैनल खुल जाएगा।</li>
        <li>बटन को देर तक दबाएँ, सीधे बोलना शुरू।</li>
        <li>हर दिन चैनल डेटा और YouTube अपडेट (Gemini key से) ताज़ा होते हैं।</li>
      </ul></details>
      <details class="mgr-help"><summary>Limits</summary><ul>
        <li>ऐप बंद या स्क्रीन बंद हो तो नाम से नहीं जागेगा।</li>
        <li>Android पर Call by name में बीच-बीच में बीप आ सकती है।</li>
        <li>iPhone पर बोलकर पूछना कम चलता है, टाइप करके पूछें।</li>
        <li>Human आवाज़ Gemini key की मुफ़्त सीमा से चलती है। सीमा पूरी हो तो फ़ोन की आवाज़ अपने आप।</li>
        <li>Human आवाज़ शुरू होने में 1-2 सेकंड लगते हैं, इंटरनेट चाहिए।</li>
        <li>जवाब आपकी AI Pool keys से आते हैं, कोई खर्च नहीं।</li>
      </ul></details>`;
  }
  function toggleSettings(force) {
    M.setOpen = typeof force === 'boolean' ? force : !M.setOpen;
    const box = $('mgrSettings'), msgs = $('floatChatMessages');
    if (box) box.classList.toggle('hidden', !M.setOpen);
    if (msgs) msgs.classList.toggle('hidden', M.setOpen);
    $('mgrSetBtn')?.classList.toggle('is-on', M.setOpen);
    paintSettings();
    requestAnimationFrame(clampPanel);
  }

  function openPanel() {
    const p = panel(); if (!p) return;
    if (!isOpen()) {
      p.classList.remove('hidden'); p.classList.add('flex');
      try { renderFloatingChat(); } catch (e) {}
      paintHead();
      placePanel();
      if (window.lucide) try { lucide.createIcons(); } catch (e) {}
      if (!mgrName()) { toggleSettings(true); setTimeout(() => $('mgrNameIn')?.focus(), 80); }
      if (kbGet().date !== today()) refreshKnowledge().catch(() => {});
    }
  }
  function closePanel() {
    const p = panel(); if (!p) return;
    if (M.session) endSession(); else { stopListening(); stopSpeaking(); }
    p.classList.add('hidden'); p.classList.remove('flex');
    toggleSettings(false);
    resumeWake();
  }

  /* panel position: drag by the header, remembered per screen size */
  // the ChatGPT / Gemini panel of the desktop app is drawn over everything: stay left of it
  const freeW = () => window.innerWidth - (document.documentElement.classList.contains('ai-dock-open') ? document.getElementById('aiDock')?.offsetWidth || 0 : 0);
  const posKey = () => LS_POS + (window.innerWidth < 640 ? '_m' : '_d');
  function clampTo(el, x, y) {
    const w = el.offsetWidth, h = el.offsetHeight, m = 8;
    return { x: Math.max(m, Math.min(freeW() - w - m, x)), y: Math.max(m, Math.min(window.innerHeight - h - m, y)) };
  }
  function setXY(el, x, y) { const c = clampTo(el, x, y); el.style.left = c.x + 'px'; el.style.top = c.y + 'px'; el.style.right = 'auto'; el.style.bottom = 'auto'; return c; }
  function placePanel() {
    const p = panel(); if (!p) return;
    let s = null; try { s = JSON.parse(localStorage.getItem(posKey()) || 'null'); } catch (e) {}
    if (s && isFinite(s.x) && isFinite(s.y)) { setXY(p, s.x, s.y); return; }
    const fab = $('floatingChatFab'), r = fab ? fab.getBoundingClientRect() : null;
    const w = p.offsetWidth, h = p.offsetHeight;
    if (window.innerWidth < 640) setXY(p, (window.innerWidth - w) / 2, window.innerHeight - h - 76);
    else if (r) setXY(p, r.left + r.width / 2 > window.innerWidth / 2 ? r.right - w : r.left, r.top - h - 12 > 8 ? r.top - h - 12 : r.bottom + 12);
    else setXY(p, window.innerWidth - w - 24, window.innerHeight - h - 80);
  }
  function clampPanel() { const p = panel(); if (!p || !isOpen() || !p.style.left) return; setXY(p, parseFloat(p.style.left) || 8, parseFloat(p.style.top) || 8); }

  function dragify(el, handle, { onTap, onLong, key, ignore } = {}) {
    let st = null, longT = null;
    handle.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      if (ignore && e.target.closest(ignore)) return;
      const r = el.getBoundingClientRect();
      st = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: r.left, oy: r.top, moved: false, long: false };
      try { handle.setPointerCapture(e.pointerId); } catch (er) {}
      if (onLong) longT = setTimeout(() => { if (st && !st.moved) { st.long = true; onLong(); } }, 550);
    });
    handle.addEventListener('pointermove', (e) => {
      if (!st || e.pointerId !== st.id) return;
      const dx = e.clientX - st.sx, dy = e.clientY - st.sy;
      if (!st.moved && Math.hypot(dx, dy) < 6) return;
      st.moved = true; clearTimeout(longT);
      el.classList.add('mgr-dragging');
      setXY(el, st.ox + dx, st.oy + dy);
    });
    const end = (e) => {
      if (!st || (e && e.pointerId !== st.id)) return;
      clearTimeout(longT);
      el.classList.remove('mgr-dragging');
      const s = st; st = null;
      if (s.moved) { if (key) try { localStorage.setItem(typeof key === 'function' ? key() : key, JSON.stringify({ x: parseFloat(el.style.left), y: parseFloat(el.style.top) })); } catch (er) {} }
      else if (!s.long && onTap) onTap(e);
    };
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', (e) => { if (st && e.pointerId === st.id) { clearTimeout(longT); el.classList.remove('mgr-dragging'); st = null; } });
  }

  /* ---------------- wire up ---------------- */
  function init() {
    const fab = $('floatingChatFab'), p = panel(), head = $('mgrHead');
    if (!fab || !p || !head) return;
    cfg();
    // floating button: tap = open/close, drag = move, long press = talk now
    try { const s = JSON.parse(localStorage.getItem(LS_FAB) || 'null'); if (s && isFinite(s.x)) requestAnimationFrame(() => setXY(fab, s.x, s.y)); } catch (e) {}
    dragify(fab, fab, {
      key: LS_FAB,
      onTap: () => { isOpen() ? closePanel() : openPanel(); },
      onLong: () => { try { navigator.vibrate && navigator.vibrate(18); } catch (e) {} openPanel(); startSession(); }
    });
    fab.addEventListener('contextmenu', (e) => e.preventDefault());
    fab.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); isOpen() ? closePanel() : openPanel(); } });
    // panel: drag by header, double-tap header = back to default place
    dragify(p, head, { key: posKey, ignore: 'button, input, select, textarea, a, label' });
    head.addEventListener('dblclick', (e) => { if (e.target.closest('button')) return; try { localStorage.removeItem(posKey()); } catch (er) {} placePanel(); });
    window.addEventListener('resize', () => {
      clampPanel(); if (!fab.style.left) return;
      let s = null; try { s = JSON.parse(localStorage.getItem(LS_FAB) || 'null'); } catch (e) {} // back to his own place when there is room again
      setXY(fab, isFinite(s?.x) ? s.x : parseFloat(fab.style.left), isFinite(s?.y) ? s.y : parseFloat(fab.style.top));
    });

    $('closeFloatChatBtn')?.addEventListener('click', closePanel);
    $('mgrSetBtn')?.addEventListener('click', () => toggleSettings());
    $('floatMicBtn')?.addEventListener('click', () => {
      if (M.session) { endSession(); return; } // backup stop button
      if (M.mode === 'speaking') { stopSpeaking(); resumeWake(); return; }
      startSession();
    });
    const send = () => { const inp = $('floatChatInput'); const v = (inp?.value || '').trim(); if (!v) return; inp.value = ''; ask(v, { voice: false }); };
    $('floatSendBtn')?.addEventListener('click', send);
    $('floatChatInput')?.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });

    // settings (re-drawn often: one delegated listener)
    const box = $('mgrSettings');
    box?.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const c = cfg();
      if (b.id === 'mgrNameSave') {
        const v = ($('mgrNameIn')?.value || '').trim().slice(0, 24);
        if (!v) { toast(T('नाम लिखें', 'Type a name'), 'error'); return; }
        c.name = v; save(); paintHead(); paintSettings();
        toast(T(`नाम सेव: ${v}`, `Name saved: ${v}`), 'success');
        speak(T(`नमस्ते, मैं ${v} हूँ। आपके चैनल और पूरे SSIRO का ध्यान अब मैं रखूँगा।`, `Hi, I am ${v}. I will look after your channels and SSIRO.`));
      } else if (b.id === 'mgrVoiceTest') {
        audioCtx(); speak(sample());
      } else if (b.id === 'mgrKbRefresh') {
        b.disabled = true; b.textContent = '…';
        refreshKnowledge({ force: true }).then(k => toast(k.web ? T('जानकारी ताज़ा हुई (वेब से)', 'Knowledge refreshed (web)') : T('चैनल डेटा ताज़ा हुआ। वेब न्यूज़ के लिए Gemini key चाहिए', 'Channel data refreshed. Web news needs a Gemini key'), 'success')).catch(() => toast(T('ताज़ा नहीं हो पाया', 'Refresh failed'), 'error'));
      } else if (b.id === 'floatClearChatBtn') {
        state.chatMessages = []; save(); try { renderFloatingChat(); } catch (er) {} if (state.activeTab === 'chat') try { renderAll(); } catch (er) {}
        toast(T('चैट साफ़', 'Chat cleared'));
      } else if (b.id === 'mgrSetDone') toggleSettings(false);
      else if (b.hasAttribute('data-mgr-forget')) { c.notes.splice(Number(b.getAttribute('data-mgr-forget')), 1); save(); paintSettings(); }
    });
    box?.addEventListener('change', (e) => {
      const c = cfg(), t = e.target;
      if (t.id === 'mgrVoiceSel') {
        const v = String(t.value || '');
        if (v.startsWith('g:')) { c.engine = 'human'; c.gVoice = v.slice(2); } else { c.engine = 'device'; c.voiceURI = v.slice(2); }
        save(); paintSettings(); audioCtx(); speak(sample());
      }
      else if (t.id === 'mgrRate') { c.rate = Number(t.value) || 1; save(); paintSettings(); }
      else if (t.id === 'mgrSpeakSel') { c.speak = t.value; save(); }
      else if (t.id === 'mgrWakeSw') {
        c.wake = t.checked; save(); paintSettings();
        if (c.wake) { if (!SR()) { c.wake = false; save(); paintSettings(); toast(T('इस ब्राउज़र में नहीं चलेगा, Chrome या Edge खोलें', 'Not supported here, use Chrome or Edge'), 'error'); return; } toast(T(`अब "${shownName()}" पुकारें, पैनल खुलेगा`, `Say "${shownName()}" to call me`)); resumeWake(300); } else pauseWake();
      } else if (t.id === 'mgrWakeAlt') { c.wakeAlt = t.value.trim().slice(0, 24); save(); pauseWake(); resumeWake(); }
      else if (t.id === 'mgrNameIn') { /* saved by the Save button */ }
    });
    box?.addEventListener('keydown', (e) => { if (e.target.id === 'mgrNameIn' && e.key === 'Enter') { e.preventDefault(); $('mgrNameSave')?.click(); } });

    if (hasTTS()) try { speechSynthesis.addEventListener('voiceschanged', () => paintSettings()); } catch (e) {}
    paintHead(); setMode('idle'); badge(T('तैयार', 'Ready'));
    setTimeout(() => { paintHead(); resumeWake(1500); }, 2500); // settings arrive after loadState()

    if (window.SSIRO_24x7 && SSIRO_24x7.register) {
      SSIRO_24x7.register('manager_brief', {
        label: { hi: 'Manager daily knowledge', en: 'Manager daily knowledge' },
        everyMin: 360, firstDelayMin: 8, ai: true,
        when: () => kbGet().date === today() && kbGet().brief ? 'Done today' : true,
        run: async () => { const k = await refreshKnowledge({ force: kbGet().date !== today() }); return k.brief ? (k.web ? 'Updated (web news)' : 'Updated (tips, no web)') : 'Channel data updated'; }
      });
    }
  }

  window.SSIRO_MANAGER = { systemPrompt, sayFix, isClose, name: mgrName, shownName, ask, listen, startSession, endSession, speak, stopSpeaking, open: openPanel, close: closePanel, refresh: refreshKnowledge, knowledge: knowledgeNow };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
