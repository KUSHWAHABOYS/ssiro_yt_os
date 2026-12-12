/* ===== Clip Studio: link -> Gemini watches & listens -> timestamped long/short clips -> local preview -> cut & save with packages ===== */
(function () {
  const LS = 'ssiro_clipstudio';
  const CS = { url: '', length: '', model: 'fast', outDir: '', status: 'idle', err: '', note: '', analysis: null, sel: {}, filter: 'all', open: {}, partMin: {}, prev: {}, job: null, logs: [], results: [], outFolder: '', busy: '' };
  window.CS = CS;
  try { Object.assign(CS, JSON.parse(localStorage.getItem(LS) || '{}'), { status: 'idle', busy: '', err: '', note: '', job: null, logs: [], prev: {} }); if (CS.analysis) CS.status = 'ready'; } catch (e) {}
  const save = () => { try { localStorage.setItem(LS, JSON.stringify({ url: CS.url, length: CS.length, model: CS.model, outDir: CS.outDir, analysis: CS.analysis, sel: CS.sel, filter: CS.filter, partMin: CS.partMin, results: CS.results, outFolder: CS.outFolder })); } catch (e) {} };
  const esc = (s) => (typeof escapeHtml === 'function' ? escapeHtml(String(s ?? '')) : String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])));
  const tc = (s) => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
  const parseTc = (v) => { if (typeof v === 'number') return v; const p = String(v || '').trim().split(':').map(Number); if (!p.length || p.some(isNaN)) return NaN; return p.reduce((a, b) => a * 60 + b, 0); };
  const dur = (s) => { const m = Math.round(s / 60); return m >= 60 ? Math.floor(m / 60) + 'h ' + String(m % 60).padStart(2, '0') + 'm' : (s < 90 ? Math.round(s) + 's' : m + ' min'); };
  const vid = (u) => (String(u).match(/(?:v=|youtu\.be\/|shorts\/|live\/)([\w-]{11})/) || [])[1] || '';
  const segLen = (g) => g.ranges.reduce((a, r) => a + (r[1] - r[0]), 0);
  const cl = () => state.clipperLab;

  // ---------- engine helpers ----------
  const eng = () => ({ base: String(state.pcEngine.url || 'http://127.0.0.1:5050').replace(/\/+$/, ''), pin: (state.pcEngine.pin || '').trim() });
  async function pc(path, body, ms = 0) {
    const { base, pin } = eng();
    const ac = new AbortController(); const t = ms ? setTimeout(() => ac.abort(new Error('PC Engine timed out after ' + Math.round(ms / 1000) + 's')), ms) : null;
    try {
      const r = await fetch(base + path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', 'X-SSIRO-PIN': pin }, body: body ? JSON.stringify(body) : undefined, signal: ac.signal });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error(d.error || 'Engine HTTP ' + r.status), { status: r.status });
      return d;
    } finally { if (t) clearTimeout(t); }
  }
  async function ensureEngine() {
    if (state.pcEngine.connected && await pcQuickConnect()) return true;
    if (await pcQuickConnect()) { render(); return true; }
    showToast('Starting PC Engine…');
    return await pcStartEngine(null);
  }
  async function poll(jid, onTick) {
    for (let i = 0; i < 4000; i++) {
      await new Promise(r => setTimeout(r, 1800));
      let j; try { j = await pc('/api/job/' + encodeURIComponent(jid)); } catch (e) { if (i > 5) throw e; continue; }
      if (onTick) onTick(j);
      if (j.status === 'done') return j;
      if (j.status === 'error') throw new Error(j.error || 'Job failed');
    }
    throw new Error('Timed out');
  }

  // ---------- Gemini: watch + listen ----------
  const PROMPT = (a, b, total) => `You are the senior video editor of the Hindi YouTube channel "Sanaatan Samiksha" (Indian history, inscriptions, archaeology, live debates). You are given a full YouTube video (live stream / debate / lecture). WATCH and LISTEN to it, then decide the best clips like a human editor would.

${b ? `This call covers only the part from ${tc(a)} to ${tc(b)} of the video. All timestamps you return MUST be absolute video time (as in the YouTube player), not relative to this part.` : `Total length is about ${total ? tc(total) : 'unknown'}.`}

RULES
1. Identify the speakers by VOICE and by what is said (host = channel owner; guests, callers). Name them as heard, e.g. "Host", "Guest: <name>".
2. Find every complete, valuable segment:
   - kind "long": a full debate, argument-chain, lecture topic or evidence explanation that stands alone for 4 minutes or more (can be 60+ minutes).
   - kind "short": a self-contained 20-90 second moment (max 3 minutes): a strong claim, a decisive evidence reveal, a sharp rebuttal, a surprising fact. It must make sense with zero context and start with a hook.
3. FLOW IS MANDATORY: a clip must start where a thought/question genuinely begins and end where it concludes. Never start or end mid-sentence or mid-argument. No random cuts.
4. SAME-DEBATE MERGE: if the same two people debate one topic and it is interrupted (the guest leaves to fetch a reference, the host talks to someone else, a break, chat reading) and then the same debate resumes, make ONE segment spanning it and list the interruption in "gaps" ONLY when the interruption is unrelated to that debate/topic. Related talk (a reference being read out, a clarification) stays inside. "keep" must be the list of [start,end] ranges to keep, in order, with the gaps removed.
5. Give exact timestamps to the second, as "H:MM:SS" or "M:SS".
6. Quality bar: include only genuinely strong material. Do not invent content. Score 1-10 (engagement, information value, clarity). Prefer fewer, better clips; but do not skip an excellent long debate because it is long.
7. For each segment also write the upload package IN HINDI (Devanagari): a click-worthy but honest title (max 70 chars), a description (3 short paragraphs + 3-5 hashtags), 10-15 tags, and a one-line hook.
8. "why_cut" = why this part was chosen (1-2 sentences, Hindi or English). "why_reupload" = why it deserves a fresh upload (new audience, high information density, standalone, etc.).
9. "opening_words" and "closing_words": the first and last ~8 words actually spoken in the clip (original language) so the editor can verify the cut.

Return STRICT JSON only:
{"video_title":"","duration":"H:MM:SS","speakers":[{"name":"","role":""}],
"segments":[{"kind":"long|short","start":"","end":"","keep":[["",""]],"gaps":[{"start":"","end":"","reason":""}],"speakers":[""],"topic":"","score":8,"why_cut":"","why_reupload":"","opening_words":"","closing_words":"","title":"","description":"","tags":[""],"hook":""}]}`;

  function parseJson(txt) {
    let t = String(txt || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
    try { return JSON.parse(t); } catch (e) {}
    const i = t.indexOf('{'), j = t.lastIndexOf('}');
    if (i >= 0 && j > i) { try { return JSON.parse(t.slice(i, j + 1)); } catch (e) {} }
    // truncated output: cut at the last complete segment
    const k = t.lastIndexOf('},{"kind"'); if (k > 0) { try { return JSON.parse(t.slice(0, k + 1) + ']}'); } catch (e) {} }
    try { const r = typeof repairJsonText === 'function' ? repairJsonText(t) : null; if (r && typeof r === 'object') return r; } catch (e) {}
    throw new Error('AI reply was not valid JSON. Press Analyze again.');
  }

  // ---- Gemini core: tries every model, handles quota / bad-request / retired-model errors without giving up ----
  function gemModels() {
    const prov = state.providers.find(p => p.id === 'gemini');
    const saved = (prov?.model || '').trim();
    const validSaved = saved && !/gemini-(1\.5|2\.0|2\.5-pro)/i.test(saved) ? saved : '';
    return Array.from(new Set(
      CS.model === 'deep'
        ? ['gemini-4-carbon', 'gemini-4-argon', 'gemini-3.1-pro-preview', 'gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-flash-latest', 'gemini-2.5-flash']
        : [validSaved, 'gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3-flash-preview', 'gemini-flash-latest', 'gemini-2.5-flash', 'gemini-flash-lite-latest'].filter(Boolean)
    ));
  }
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  function retryDelayMs(txt) {
    const m = String(txt || '').match(/"retryDelay"\s*:\s*"([\d.]+)s"/) || String(txt || '').match(/retry in ([\d.]+)s/i);
    return m ? Math.ceil(parseFloat(m[1]) * 1000) : 0;
  }
  async function geminiGenerate(parts, { video = false, label = '' } = {}) {
    const prov = state.providers.find(p => p.id === 'gemini');
    if (!prov?.apiKey) throw Object.assign(new Error('Add your Gemini API key first (AI Keys in Settings).'), { status: 401 });
    const models = gemModels();
    const errs = [];
    let first = null;
    for (const model of models) {
      let maxOut = 16384, quota429 = 0;
      for (let k = 0; k < 4; k++) {
        const body = { contents: [{ role: 'user', parts }], generationConfig: { responseMimeType: 'application/json', temperature: 0.3, maxOutputTokens: maxOut } };
        if (video) body.generationConfig.mediaResolution = 'MEDIA_RESOLUTION_LOW';
        const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 10 * 60000);
        let status = 0, eb = '';
        try {
          const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(prov.apiKey)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ac.signal });
          if (r.ok) {
            const d = await r.json();
            const txt = (d?.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('');
            if (!txt) { errs.push(`${model}: empty (${d?.candidates?.[0]?.finishReason || d?.promptFeedback?.blockReason || 'no text'})`); break; }
            try { const j = parseJson(txt); CS.usedModel = model; return j; } catch (pe) { errs.push(`${model}: ${pe.message}`); break; }
          }
          status = r.status; eb = await r.text().catch(() => '');
        } catch (e) {
          if (e.name === 'AbortError') { errs.push(`${model}: timeout`); break; }
          errs.push(`${model}: ${e.message}`); await sleep(3000); continue; // network blip -> retry same model
        } finally { clearTimeout(t); }
        const msg = `${model}: HTTP ${status} ${eb.replace(/\s+/g, ' ').slice(0, 200)}`;
        if (!first) first = Object.assign(new Error('Gemini HTTP ' + status + ' ' + eb.slice(0, 220)), { status });
        if (status === 400 && /API key not valid|API_KEY_INVALID/i.test(eb)) throw Object.assign(new Error('Gemini API key is invalid — fix it in AI Keys.'), { status: 401 });
        if (status === 400 && /maxOutputTokens|max_output_tokens|output token/i.test(eb) && maxOut > 8192) { maxOut = 8192; continue; }
        if (video && /youtube|fileUri|file_uri|video|private|unavailable|age|duration|too long/i.test(eb) && [400, 403, 404].includes(status) && !/model/i.test(eb.slice(0, 120))) {
          throw Object.assign(new Error('Gemini cannot open this video directly: ' + eb.replace(/\s+/g, ' ').slice(0, 160)), { status, videoBlocked: true });
        }
        if (status === 429) {
          const d = retryDelayMs(eb);
          errs.push(msg);
          if (/PerDay|per day|daily/i.test(eb) || ++quota429 >= 2 || d > 60000) break; // quota gone for this model -> next model
          await sleep(Math.max(d, 8000)); continue;
        }
        if ([500, 502, 503, 504].includes(status)) { errs.push(msg); await sleep(5000 * (k + 1)); continue; }
        errs.push(msg); break; // 400/403/404/410: try the next model
      }
    }
    throw Object.assign(new Error(`Gemini failed on all models. ${errs.slice(0, 3).join(' | ')}`), { status: first?.status || 0, details: errs });
  }

  // Shared with Thumbnail Lab (topic from a video link) so there is one Gemini video reader
  window.SSIRO_geminiVideoJson = (url, prompt) => geminiGenerate([{ fileData: { fileUri: url } }, { text: prompt }], { video: true });

  async function geminiCall(url, a, b, total) {
    const id = vid(url);
    const canonUrl = id ? `https://www.youtube.com/watch?v=${id}` : url;
    const part = { fileData: { fileUri: canonUrl } };
    if (b) part.videoMetadata = { startOffset: Math.floor(a) + 's', endOffset: Math.floor(b) + 's' };
    return geminiGenerate([part, { text: PROMPT(a, b, total) }], { video: true });
  }

  // Gemini reading the transcript (text only): tiny token use, works on any video that has subtitles/audio via PC Engine
  async function geminiTranscriptCall(url, a, b, total, cache) {
    const tr = await fetchTranscriptForAI(url, a, b, cache);
    const items = b > 0 ? tr.items.filter(x => x.t >= Math.max(0, a - 15) && x.t <= b + 15) : tr.items;
    const lines = (items.length ? items : tr.items).map(x => `[${x.tc}] ${x.text}`);
    let transcript = lines.join('\n');
    if (transcript.length > 150000) { const step = Math.ceil(transcript.length / 150000); transcript = lines.filter((_, i) => i % step === 0).join('\n').slice(0, 150000); }
    const durTotal = total || tr.duration || 0;
    const note = '\n\nIMPORTANT: you cannot watch the video here; you are given its timestamped transcript instead. Use the [timestamps] exactly as given (absolute video time). Infer speakers from context (host asks/moderates; guests argue). opening_words/closing_words must be copied from the transcript.';
    return geminiGenerate([{ text: `${PROMPT(a, b, durTotal)}${note}\n\nVIDEO TITLE: ${tr.title || ''}\nTIMESTAMPED TRANSCRIPT:\n${transcript}` }], { video: false });
  }

  async function fetchTranscriptForAI(url, a, b, cache) {
    const cKey = url + ':' + (b > 0 ? `${a}-${b}` : 'full');
    if (cache[cKey]) return cache[cKey];
    if (cache[url + ':full']) return cache[url + ':full'];
    if (!(await ensureEngine())) throw Object.assign(new Error('PC Engine is off — start PC Engine to use NVIDIA/Backup AI on YouTube videos.'), { status: 0 });
    const groqKey = (state.providers.find(p => p.id === 'groq')?.apiKey || '').trim();
    const d = await pc('/api/yt_transcript', { url, groq_key: groqKey, start_sec: a || 0, end_sec: b || 0 }, 600000);
    if (!d?.items?.length) throw new Error('No subtitles/transcript found on this video.');
    cache[cKey] = d;
    if (d.source === 'subtitles') cache[url + ':full'] = d;
    return d;
  }

  async function multiAiCall(url, a, b, total, cache, pref = 'auto') {
    if (typeof runMasterAI !== 'function') throw new Error('AI manager not loaded');
    const tr = await fetchTranscriptForAI(url, a, b, cache);
    const items = b > 0 ? tr.items.filter(x => x.t >= Math.max(0, a - 15) && x.t <= b + 15) : tr.items;
    let lines = (items.length ? items : tr.items).map(x => `[${x.tc}] ${x.text}`);
    let transcript = lines.join('\n');
    if (transcript.length > 36000) {
      const step = Math.ceil(lines.length / Math.floor(36000 / 55));
      transcript = lines.filter((_, i) => i % Math.max(1, step) === 0).join('\n').slice(0, 36000);
    }
    const durTotal = total || tr.duration || 0;
    const basePrompt = `${PROMPT(a, b, durTotal)}\n\nVIDEO TITLE: ${tr.title || ''}\nTIMESTAMPED TRANSCRIPT:\n${transcript}`;
    const longTask = runMasterAI({
      taskType: 'reasoning',
      preferredProvider: pref,
      json: true,
      maxTokens: 4096,
      timeoutMs: 90000,
      temperature: 0.3,
      systemPrompt: 'You are a senior Hindi YouTube editor. Focus ONLY on finding complete LONG debates/lectures (4-60 min, kind="long") with unrelated gaps removed. Return STRICT JSON ONLY.',
      userPrompt: `${basePrompt}\n\nTASK FOCUS: Return ONLY "long" segments (complete debates/topics >= 4 min). Set kind="long".`
    });
    const shortTask = runMasterAI({
      taskType: 'seo',
      preferredProvider: 'auto',
      json: true,
      maxTokens: 4096,
      timeoutMs: 90000,
      temperature: 0.35,
      systemPrompt: 'You are a viral Hindi YouTube Shorts editor. Focus ONLY on finding punchy standalone SHORT clips (20-90 sec, max 3 min, kind="short") with strong hooks. Return STRICT JSON ONLY.',
      userPrompt: `${basePrompt}\n\nTASK FOCUS: Return ONLY "short" segments (20-90 sec standalone viral moments). Set kind="short".`
    });

    CS.note = 'Team AI working in parallel (Long Debates + Viral Shorts)…'; render();
    const [rLong, rShort] = await Promise.allSettled([longTask, shortTask]);
    const mergedSegs = [], viaList = [], errs = [];
    let meta = {};

    for (const [label, r] of [['Long', rLong], ['Shorts', rShort]]) {
      if (r.status === 'fulfilled' && r.value && !/^(Demo|API Error)/.test(r.value.providerUsed || '')) {
        try {
          const j = parseJson(r.value.text);
          if (!meta.video_title && j.video_title) meta = j;
          if (Array.isArray(j.segments)) mergedSegs.push(...j.segments);
          viaList.push(`${label}: ${r.value.providerUsed}`);
        } catch (pe) { errs.push(`${label}: ${pe.message}`); }
      } else {
        const msg = r.status === 'rejected' ? (r.reason?.message || 'failed') : (r.value?.text || 'no provider');
        errs.push(`${label}: ${String(msg).slice(0, 100)}`);
      }
    }

    if (!mergedSegs.length) {
      throw Object.assign(new Error(errs.join(' | ') || 'All AI providers failed'), { status: 429 });
    }
    return {
      raw: {
        video_title: meta.video_title || tr.title || '',
        duration: meta.duration || (tr.duration ? tc(tr.duration) : ''),
        speakers: meta.speakers || [],
        segments: mergedSegs
      },
      via: viaList.join(' · ')
    };
  }

  const pnote = (t, tone = '', ai = '') => { try { const j = window.SSIRO_Progress && SSIRO_Progress.current(); if (j) { j.setNote(t, tone); if (ai) j.setAI(ai); } } catch (e) {} };
  async function smartCall(url, a, b, total, cache) {
    const gem = (state.providers || []).find(p => p.id === 'gemini');
    const hasGem = !!(gem && gem.apiKey && gem.enabled !== false);
    const others = (state.providers || []).some(p => p.id !== 'gemini' && p.enabled && (p.apiKey || (p.id === 'ollama' && window.__SSIRO_OLLAMA_LIVE)));
    const errs = [];
    const viaMulti = async (pref) => {
      CS.note = 'Backup AI (NVIDIA / Groq / OpenRouter / Ollama) is analyzing the transcript…'; render();
      const { raw, via } = await multiAiCall(url, a, b, total, cache, pref);
      CS.via = via; return raw;
    };
    if (CS.model === 'nvidia' && others) {
      try { return await viaMulti('nvidia'); } catch (e) { errs.push('NVIDIA/Multi-AI: ' + e.message); }
    }
    if (hasGem) {
      // 1) Gemini watches + listens to the video
      try {
        CS.note = 'Gemini is watching & listening to the video…'; render();
        const raw = await geminiCall(url, a, b, total); CS.via = 'Gemini (video)'; return raw;
      } catch (e1) {
        errs.push('Gemini video: ' + e1.message);
        if (e1.status === 401 && !others) throw e1;
        // 2) Gemini reads the transcript instead (small, reliable)
        try {
          CS.note = 'Gemini video mode failed — Gemini is now reading the transcript…'; render();
          pnote({ hi: '🔁 Gemini वीडियो नहीं खोल पाया → अब ट्रांसक्रिप्ट पढ़ रहा है', en: '🔁 Gemini could not open the video → reading the transcript' }, 'warn', 'Gemini');
          showToast('Gemini video failed — using transcript mode');
          const raw = await geminiTranscriptCall(url, a, b, total, cache); CS.via = 'Gemini (transcript)'; return raw;
        } catch (e2) { errs.push('Gemini transcript: ' + e2.message); }
      }
    }
    // 3) other providers
    if (others && CS.model !== 'nvidia') {
      try { showToast('Switching to backup AI'); pnote({ hi: '🔁 Gemini नहीं चला → बैकअप AI (Groq/OpenRouter/NVIDIA) आज़मा रहा है', en: '🔁 Gemini failed → trying backup AI (Groq/OpenRouter/NVIDIA)' }, 'warn'); return await viaMulti('auto'); } catch (e3) { errs.push('Backup AI: ' + e3.message); }
    }
    if (!hasGem && !others) throw Object.assign(new Error('Add a Gemini API key (AI Keys in Settings) or any backup AI key (NVIDIA / Groq / OpenRouter).'), { status: 401 });
    throw Object.assign(new Error(errs.join('  ||  ').slice(0, 700)), { status: 0 });
  }

  function normalize(raw, offset, a, b) {
    const out = [];
    let all = (raw.segments || []);
    // chunk mode safety: if Gemini returned relative times, shift them
    if (a > 0 && all.length) { const mx = Math.max(...all.map(s => parseTc(s.end) || 0)), mn = Math.min(...all.map(s => parseTc(s.start) || 0)); if (mx <= (b - a) + 60 && mn < a) offset = a; }
    for (const s of all) {
      let ranges = (Array.isArray(s.keep) && s.keep.length ? s.keep : [[s.start, s.end]]).map(r => [parseTc(r[0]) + offset, parseTc(r[1]) + offset]).filter(r => isFinite(r[0]) && isFinite(r[1]) && r[1] - r[0] >= 3);
      if (!ranges.length) continue;
      ranges.sort((x, y) => x[0] - y[0]);
      const g = { id: '', kind: s.kind === 'short' ? 'short' : 'long', ranges, start: ranges[0][0], end: ranges[ranges.length - 1][1], gaps: (s.gaps || []).map(x => ({ s: parseTc(x.start) + offset, e: parseTc(x.end) + offset, reason: x.reason || '' })).filter(x => isFinite(x.s) && isFinite(x.e)), speakers: s.speakers || [], topic: s.topic || '', score: Number(s.score) || 0, why_cut: s.why_cut || '', why_reupload: s.why_reupload || '', opening: s.opening_words || '', closing: s.closing_words || '', title: s.title || s.topic || 'Clip', description: s.description || '', tags: Array.isArray(s.tags) ? s.tags : String(s.tags || '').split(','), hook: s.hook || '' };
      const L = segLen(g);
      if (g.kind === 'short' && L > 200) g.kind = 'long';
      if (g.kind === 'long' && L < 150) g.kind = 'short';
      out.push(g);
    }
    return out;
  }

  async function analyze() {
    const url = (CS.url || '').trim();
    if (!/^https?:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//i.test(url)) { showToast('Paste a YouTube video link', 'error'); return; }
    const run = CS.run = (CS.run || 0) + 1; const stopped = () => CS.run !== run;
    CS.status = 'analyzing'; CS.err = ''; CS.via = ''; CS.note = CS.model === 'nvidia' ? 'Checking video & fetching transcript…' : 'Checking video length & preparing AI…'; render();
    const trCache = {};
    const pj = window.SSIRO_Progress ? SSIRO_Progress.begin({ hi: 'क्लिप ढूँढ रहा है', en: 'Finding clips' }, { step: { hi: 'वीडियो की लंबाई देख रहा है', en: 'Checking video length' }, to: 8, expectMs: 8000 }) : null;
    if (pj && CS.model !== 'nvidia') pj.setAI('Gemini');
    try {
      let total = (parseFloat(CS.length) || 0) * 60;
      if (!total && state.pcEngine?.connected) {
        try {
          const info = await pc('/api/yt_info', { url }, 25000);
          if (info?.duration > 0) {
            total = info.duration;
            if (!CS.length) { CS.length = String(Math.round(total / 60)); save(); }
          }
        } catch (e) {}
      }
      if (!total) { // engine off: take the length from the synced channel video, so a 2-3h live is split into parts
        const sv = (state.videos || []).find(x => x.id === vid(url));
        const secs = sv ? String(sv.duration || '').split(':').reduce((a, n) => a * 60 + (parseInt(n, 10) || 0), 0) : 0;
        if (secs > 0) total = secs;
      }
      let segs = [], meta = {}; const failedParts = [];
      if (total > 1800) {
        const step = 1500, ov = 60;
        for (let a = 0, n = 1; a < total; a += step, n++) {
          if (stopped()) break;
          const b = Math.min(total, a + step + ov);
          CS.note = `AI is analyzing part ${n} of ${Math.ceil(total / step)}…`; render();
          const nParts = Math.ceil(total / step);
          if (pj) pj.expect(150000).step({ hi: `वीडियो देख-सुन रहा है — भाग ${n}/${nParts}`, en: `Watching and listening — part ${n}/${nParts}` }, 8 + 88 * (n - 1) / nParts, 8 + 88 * n / nParts);
          try {
            const raw = await smartCall(url, a, b, total, trCache);
            if (!meta.video_title) meta = raw;
            segs = segs.concat(normalize(raw, 0, a, b));
          } catch (ce) {
            failedParts.push(`part ${n}: ${String(ce.message).slice(0, 160)}`);
            if (n === 1 && a + step >= total) throw ce;
          }
          if (a + step < total && !stopped()) await new Promise(r => setTimeout(r, 2500));
        }
        if (stopped() && !segs.length) { if (pj) pj.fail({ hi: 'रोका गया', en: 'Stopped' }); return; }
        if (failedParts.length && !segs.length) throw new Error(failedParts.join(' | '));
        if (failedParts.length) showToast(`${failedParts.length} part(s) failed — showing clips from the rest. Press Analyze again to retry.`, 'error');
        // drop duplicates created by the overlap
        segs.sort((x, y) => y.score - x.score);
        const keep = [];
        for (const s of segs) if (!keep.some(k => Math.min(k.end, s.end) - Math.max(k.start, s.start) > 0.5 * Math.min(k.end - k.start, s.end - s.start))) keep.push(s);
        segs = keep;
      } else {
        if (pj) pj.expect(120000).step({ hi: 'वीडियो देख-सुन कर अच्छे हिस्से चुन रहा है', en: 'Watching and picking the best parts' }, 8, 95);
        const raw = await smartCall(url, 0, 0, total, trCache); if (stopped()) { if (pj) pj.fail({ hi: 'रोका गया', en: 'Stopped' }); return; } meta = raw; segs = normalize(raw, 0, 0, 0);
      }
      segs.sort((x, y) => x.start - y.start);
      segs.forEach((s, i) => { s.id = 'c' + (i + 1); });
      if (!segs.length) throw new Error('AI found no strong clips in this video.');
      CS.analysis = { url, title: meta.video_title || '', duration: meta.duration || '', speakers: meta.speakers || [], segments: segs, at: Date.now(), via: CS.via || '' };
      CS.sel = {}; segs.forEach(s => { CS.sel[s.id] = s.score >= 7; });
      CS.status = 'ready'; CS.note = ''; save(); render();
      if (pj) { if (CS.via) pj.setAI(CS.via); { const _l = segs.filter(s => s.kind === 'long').length, _s = segs.filter(s => s.kind === 'short').length; pj.done({ hi: `${_l} लंबी + ${_s} Shorts क्लिप मिलीं`, en: `Found ${_l} long + ${_s} Shorts clips` }); } }
      showToast(`✓ ${segs.filter(s => s.kind === 'long').length} long + ${segs.filter(s => s.kind === 'short').length} short clips found${CS.via ? ' (' + CS.via + ')' : ''}`);
    } catch (e) {
      if (pj) pj.fail(stopped() ? { hi: 'रोका गया', en: 'Stopped' } : { hi: '⚠️ क्लिप नहीं मिलीं — नीचे कारण देखें', en: '⚠️ No clips found — see the reason below' });
      if (stopped()) return;
      CS.status = CS.analysis ? 'ready' : 'idle'; CS.note = '';
      CS.err = e.message || String(e);
      if (e.status && /Gemini HTTP/i.test(e.message || '') && typeof showProviderFix === 'function') { try { showProviderFix(state.providers.find(p => p.id === 'gemini'), e); } catch (x) {} }
      render();
    }
  }

  // ---------- parts / export model ----------
  function partsOf(g) {
    const P = (CS.partMin[g.id] || 0) * 60;
    const L = segLen(g);
    if (g.kind !== 'long' || !P || L <= P * 1.15) return [{ label: g.id, title: g.title, ranges: g.ranges, len: L }];
    const n = Math.ceil(L / P), each = L / n, parts = [];
    let ri = 0, pos = g.ranges[0][0];
    for (let i = 0; i < n; i++) {
      let need = each; const rs = [];
      while (need > 1 && ri < g.ranges.length) {
        const [a, b] = g.ranges[ri]; const s0 = Math.max(a, pos);
        const take = Math.min(b - s0, need);
        rs.push([s0, s0 + take]); need -= take; pos = s0 + take;
        if (pos >= b - 0.5) { ri++; if (g.ranges[ri]) pos = g.ranges[ri][0]; }
      }
      parts.push({ title: `${g.title} (भाग ${i + 1}/${n})`, ranges: rs, len: rs.reduce((x, r) => x + r[1] - r[0], 0) });
    }
    return parts;
  }
  const qualityHint = (sec, cap) => { if (!cap) return 'original quality'; const v = cap * 0.94 * 8192 / Math.max(sec, 5) - (sec > 2400 ? 48 : sec > 600 ? 64 : 96); return v >= 2500 ? '1080p' : v >= 1100 ? '720p' : v >= 600 ? '540p' : v >= 330 ? '480p' : '360p (soft)'; };
  const chosen = () => (CS.analysis?.segments || []).filter(g => CS.sel[g.id]);
  function plan() {
    const items = []; let n = 0;
    chosen().forEach(g => partsOf(g).forEach(p => { n++; items.push({ g, label: `${g.kind}_${String(g.title).replace(/[^\w\u0900-\u097F ]+/g, '').trim().slice(0, 36)}${p.label === g.id ? '' : '_p' + (items.filter(x => x.g === g).length + 1)}`, ranges: p.ranges, len: p.len, title: p.title }); }));
    return items;
  }

  // ---------- preview (local, via PC engine: nothing plays from YouTube) ----------
  async function preview(id, mode) {
    const g = CS.analysis.segments.find(x => x.id === id); if (!g) return;
    if (!(await ensureEngine())) return;
    CS.prev[id] = { busy: true, mode }; render();
    try {
      const { job_id } = await pc('/api/clip_preview', { url: CS.analysis.url, ranges: g.ranges, mode });
      const j = await poll(job_id);
      CS.prev[id] = { token: j.token, mode }; CS.open[id] = true;
    } catch (e) { CS.prev[id] = { err: e.message }; showToast('Preview: ' + e.message.slice(0, 80), 'error'); }
    render();
  }

  // ---------- export ----------
  async function exportAll() {
    const items = plan(); if (!items.length) { showToast('Select at least one clip', 'error'); return; }
    if (!(await ensureEngine())) return;
    const c = cl();
    CS.busy = 'export'; CS.logs = ['Starting…']; CS.results = []; render();
    const pj = window.SSIRO_Progress ? SSIRO_Progress.begin({ hi: 'क्लिप काट कर सेव कर रहा है', en: 'Cutting and saving clips' }, { step: { hi: `0/${items.length} फ़ाइल`, en: `0/${items.length} files` }, to: 4 }) : null;
    try {
      const body = { url: CS.analysis.url, project: (CS.analysis.title || 'clips').slice(0, 40), out_dir: CS.outDir || c.outputDir || '', fmt: c.clipFormat === 'mp3' ? 'mp3' : 'mp4', max_mb: parseInt(c.compressTargetMb) || 0, watermark: c.watermarkText || '', burn_captions: !!c.burnCaptions, fade_edges: c.fadeEdges !== false, enhance_voice: c.voicePolish !== false,
        clips: items.map(it => ({ label: it.label, ranges: it.ranges, vertical: it.g.kind === 'short' && c.shortsVertical !== false, package: { title: it.title, description: it.g.description, tags: it.g.tags, hook: it.g.hook, why_cut: it.g.why_cut, why_reupload: it.g.why_reupload } })) };
      const { job_id } = await pc('/api/clip_export', body);
      const j = await poll(job_id, (j) => {
        CS.logs = (j.logs || []).slice(-6); CS.results = j.files_done || []; render();
        const doneN = (j.files_done || []).length;
        if (pj && pj.__n !== doneN) { pj.__n = doneN; pj.expect(90000).step({ hi: `${doneN}/${items.length} फ़ाइल तैयार — अगली काट रहा है`, en: `${doneN}/${items.length} files ready — cutting the next` }, 4 + 94 * doneN / items.length, 4 + 94 * (doneN + 1) / items.length); }
      });
      CS.results = j.results || []; CS.outFolder = j.out_dir || ''; CS.logs = []; CS.busy = ''; save(); render();
      if (pj) pj.done({ hi: `${CS.results.length} फ़ाइल सेव हुईं`, en: `${CS.results.length} files saved` });
      showToast(`✓ ${CS.results.length} files saved`);
    } catch (e) { CS.busy = ''; CS.err = 'Export: ' + e.message; render(); if (pj) pj.fail({ hi: '⚠️ काटना पूरा नहीं हुआ — नीचे कारण देखें', en: '⚠️ Cutting did not finish — see the reason below' }); }
  }

  // ---------- UI ----------
  const chip = (t, cls) => `<span class="px-2 py-0.5 rounded-md text-[10px] font-bold ${cls}">${t}</span>`;
  function summaryHtml() {
    const A = CS.analysis; if (!A) return '';
    const L = A.segments.filter(s => s.kind === 'long'), S = A.segments.filter(s => s.kind === 'short');
    const lm = L.reduce((a, s) => a + segLen(s), 0), sm = S.reduce((a, s) => a + segLen(s), 0);
    const items = plan(); const files = items.length;
    return `<div class="bento-card p-4 space-y-3">
      <div class="flex flex-wrap items-start justify-between gap-2">
        <div class="min-w-0"><div class="text-sm font-bold text-ink truncate">${esc(A.title || 'Analysis')}</div>
          <div class="text-[11px] text-muted">${A.duration ? esc(A.duration) + ' · ' : ''}${(A.speakers || []).map(s => esc(s.name)).join(', ')}</div></div>
        <div class="flex flex-wrap gap-1.5">
          ${chip(L.length + ' Long · ' + dur(lm), 'bg-blue-50 text-blue-700')}${chip(S.length + ' Shorts · ' + dur(sm), 'bg-red-50 text-crimson')}${chip(files + ' files selected', 'bg-emerald-50 text-emerald-700')}
        </div></div>
      <div class="flex flex-wrap items-center gap-1.5">
        ${[['all', 'All'], ['long', 'Long'], ['short', 'Shorts']].map(([k, n]) => `<button data-cs="filter" data-v="${k}" class="px-3 py-1 rounded-lg text-[11px] font-bold ${CS.filter === k ? 'bg-ink text-white' : 'bg-stone-100 text-muted'}">${n}</button>`).join('')}
        <span class="flex-1"></span>
        <button data-cs="selall" data-v="all" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-stone-100">Select all</button>
        <button data-cs="selall" data-v="good" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-stone-100">Score 7+</button>
        <button data-cs="selall" data-v="none" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-stone-100">Clear</button>
      </div></div>`;
  }
  function segHtml(g) {
    const on = !!CS.sel[g.id], open = !!CS.open[g.id], L = segLen(g), isLong = g.kind === 'long', pv = CS.prev[g.id] || {};
    const parts = isLong ? partsOf(g) : [];
    const cap = parseInt(cl().compressTargetMb) || 0;
    const base = eng().base;
    return `<div class="bento-card p-3.5 space-y-2.5 ${on ? 'ring-1 ring-emerald-300' : ''}">
      <div class="flex items-start gap-3">
        <input type="checkbox" data-cs="tog" data-id="${g.id}" ${on ? 'checked' : ''} class="mt-1 w-4 h-4 rounded shrink-0" />
        <div class="flex-1 min-w-0 space-y-1">
          <div class="flex flex-wrap items-center gap-1.5">
            ${chip(isLong ? 'LONG' : 'SHORT', isLong ? 'bg-blue-50 text-blue-700' : 'bg-red-50 text-crimson')}
            <span class="font-mono text-[12px] font-bold text-ink">${tc(g.start)} → ${tc(g.end)}</span>
            <span class="text-[11px] text-muted">${dur(L)}${g.gaps.length ? ' · ' + g.gaps.length + ' gap removed' : ''}</span>
            ${chip('★ ' + g.score, g.score >= 8 ? 'bg-emerald-50 text-emerald-700' : 'bg-stone-100 text-muted')}
          </div>
          <div class="text-[13px] font-bold text-ink leading-snug">${esc(g.title)}</div>
          <div class="text-[11px] text-muted leading-relaxed">${esc(g.why_cut)}</div>
        </div>
      </div>
      <div class="flex flex-wrap items-center gap-1.5 pl-7">
        <button data-cs="prev" data-id="${g.id}" data-mode="edges" class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-ink text-white">${pv.busy && pv.mode === 'edges' ? 'Loading…' : '▶ Check start & end'}</button>
        <button data-cs="prev" data-id="${g.id}" data-mode="full" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-stone-100">${pv.busy && pv.mode === 'full' ? 'Loading…' : '▶ Full clip'}</button>
        <button data-cs="open" data-id="${g.id}" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-stone-100">${open ? 'Hide' : 'Details & upload package'}</button>
        ${isLong && L > 1500 ? `<select data-cs="part" data-id="${g.id}" class="px-2 py-1 rounded-lg text-[11px] border border-warmborder bg-white">
          ${[[0, 'Whole'], [20, 'Split 20 min'], [30, 'Split 30 min'], [45, 'Split 45 min']].map(([v, n]) => `<option value="${v}" ${(CS.partMin[g.id] || 0) === v ? 'selected' : ''}>${n}</option>`).join('')}</select>
          <span class="text-[10px] text-muted">${parts.length > 1 ? parts.length + ' parts · ' : ''}${qualityHint(Math.max(...parts.map(p => p.len)), cap)}</span>` : ''}
      </div>
      ${pv.err ? `<div class="pl-7 text-[11px] text-crimson">${esc(pv.err)}</div>` : ''}
      ${pv.token ? `<div class="pl-7"><video controls preload="metadata" src="${base}/pv/${pv.token}.mp4" class="w-full max-w-xl rounded-xl bg-black"></video>
        </div>` : ''}
      ${open ? `<div class="pl-7 space-y-2.5 border-t border-warmborder pt-2.5">
        <div class="grid grid-cols-1 min-[400px]:grid-cols-2 gap-2 max-w-sm">
          ${[['start', 'Start'], ['end', 'End']].map(([f, n]) => `<label class="text-[10px] font-bold uppercase text-muted">${n}
            <div class="flex items-center gap-1 mt-0.5"><button data-cs="nudge" data-id="${g.id}" data-f="${f}" data-d="-5" class="px-1.5 py-1 rounded bg-stone-100 text-[11px]">−5s</button>
            <input data-cs="time" data-id="${g.id}" data-f="${f}" value="${tc(g[f])}" class="w-full px-2 py-1 rounded-lg border border-warmborder text-xs font-mono" />
            <button data-cs="nudge" data-id="${g.id}" data-f="${f}" data-d="5" class="px-1.5 py-1 rounded bg-stone-100 text-[11px]">+5s</button></div></label>`).join('')}
        </div>
        ${g.opening || g.closing ? `<div class="text-[11px] text-muted space-y-0.5"><div><b class="text-ink">Starts:</b> “${esc(g.opening)}”</div><div><b class="text-ink">Ends:</b> “${esc(g.closing)}”</div></div>` : ''}
        ${g.gaps.length ? `<div class="text-[11px] p-2 rounded-lg bg-amber-50 text-amber-800"><b>Removed (unrelated):</b> ${g.gaps.map(x => tc(x.s) + '–' + tc(x.e) + (x.reason ? ' (' + esc(x.reason) + ')' : '')).join(' · ')}</div>` : ''}
        <div class="text-[11px]"><b class="text-ink">Why re-upload:</b> <span class="text-muted">${esc(g.why_reupload)}</span></div>
        ${[['title', 'Title', 1], ['description', 'Description', 5], ['tags', 'Tags (comma separated)', 2]].map(([f, n, r]) => `<div><div class="flex items-center justify-between"><label class="text-[10px] font-bold uppercase text-muted">${n}</label><button data-cs="copy" data-id="${g.id}" data-f="${f}" class="text-[10px] font-bold text-crimson">Copy</button></div>
          <textarea data-cs="pkg" data-id="${g.id}" data-f="${f}" rows="${r}" class="w-full px-2.5 py-1.5 rounded-lg border border-warmborder text-xs bg-white">${esc(f === 'tags' ? (g.tags || []).join(', ') : g[f])}</textarea></div>`).join('')}
      </div>` : ''}
    </div>`;
  }
  // One place for cut settings (used by Cut & Save here and by Manual Cut below).
  function settingsHtml() {
    const c = cl();
    const btn = (on, cls, attr, label) => `<button ${attr} class="px-3 py-1.5 rounded-lg text-[11px] font-bold ${on ? cls : 'bg-stone-100 text-muted'}">${label}</button>`;
    return `<div class="space-y-2">
      <div class="flex flex-wrap items-center gap-1.5">
        ${btn(c.clipFormat !== 'mp3', 'bg-ink text-white', 'data-cs="set" data-k="clipFormat" data-v="mp4"', 'MP4 video')}${btn(c.clipFormat === 'mp3', 'bg-crimson text-white', 'data-cs="set" data-k="clipFormat" data-v="mp3"', 'MP3 audio')}
        <span class="w-px h-5 bg-warmborder mx-1"></span>
        ${[[0, 'No limit'], [42, '≤ 42 MB'], [88, '≤ 88 MB']].map(([v, n]) => btn((parseInt(c.compressTargetMb) || 0) === v, 'bg-emeraldpro text-white', `data-cs="set" data-k="compressTargetMb" data-v="${v}"`, n)).join('')}
      </div>
      <div class="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-ink">
        <label class="flex items-center gap-1 cursor-pointer"><input type="checkbox" data-cs="chk" data-k="shortsVertical" ${c.shortsVertical !== false ? 'checked' : ''} /> Shorts 9:16</label>
        <label class="flex items-center gap-1 cursor-pointer"><input type="checkbox" data-cs="chk" data-k="voicePolish" ${c.voicePolish !== false ? 'checked' : ''} /> Pro Studio Voice</label>
        <label class="flex items-center gap-1 cursor-pointer"><input type="checkbox" data-cs="chk" data-k="burnCaptions" ${c.burnCaptions ? 'checked' : ''} /> Burn Captions</label>
        <label class="flex items-center gap-1 cursor-pointer"><input type="checkbox" data-cs="chk" data-k="fadeEdges" ${c.fadeEdges !== false ? 'checked' : ''} /> Smooth Fade</label>
        <input data-cs="wm" value="${esc(c.watermarkText || '')}" placeholder="Watermark (@Channel)" class="px-2.5 py-1 rounded-lg border border-warmborder text-[11px] bg-white w-40" />
      </div>
    </div>`;
  }
  function exportHtml() {
    const c = cl(), items = plan(), cap = parseInt(c.compressTargetMb) || 0;
    const totalMin = items.reduce((a, i) => a + i.len, 0) / 60;
    const btn = (on, cls, attr, label) => `<button ${attr} class="px-3 py-1.5 rounded-lg text-[11px] font-bold ${on ? cls : 'bg-stone-100 text-muted'}">${label}</button>`;
    return `<div class="bento-card p-4 space-y-3 border-emerald-200">
      <div class="flex flex-wrap items-center justify-between gap-2"><div class="text-sm font-bold text-ink">Cut &amp; Save</div>
        <div class="text-[11px] text-muted">${items.length} files · ${Math.round(totalMin)} min total</div></div>
      <div class="flex flex-wrap items-center gap-2">
        <button data-cs="export" ${CS.busy ? 'disabled' : ''} class="px-5 py-2 rounded-xl text-xs font-bold bg-crimson text-white hover:bg-red-600 disabled:opacity-60">${CS.busy === 'export' ? 'Cutting… please wait' : '✂ Cut & Save ' + items.length + ' files'}</button>
        <span class="text-[11px] text-muted">${cap ? 'Each file stays under ' + cap + ' MB' : 'Original quality, no size limit'}</span>
      </div>
      ${CS.busy === 'export' ? `<pre class="p-2.5 rounded-xl bg-zinc-900 text-emerald-300 text-[10px] font-mono max-h-28 overflow-y-auto">${esc(CS.logs.join('\n'))}</pre>` : ''}
      ${CS.results.length ? `<div class="space-y-1">
        <div class="text-[11px] font-bold text-emerald-700">Saved in: <span class="font-mono">${esc(CS.outFolder || '')}</span></div>
        ${CS.results.map(r => `<div class="flex items-center justify-between gap-2 text-[11px] p-2 rounded-lg bg-emerald-50"><span class="truncate font-semibold">${esc(r.name)}</span><span class="shrink-0 text-muted">${r.minutes} min · ${r.mb} MB</span></div>`).join('')}</div>` : ''}
    </div>`;
  }
  function html() {
    const st = state.pcEngine.status || {}, outShown = CS.outDir || st.output_dir || cl().outputDir || 'D:\\SSIRO_Clips';
    const connected = !!state.pcEngine.connected;
    const A = CS.analysis, segs = A ? A.segments.filter(s => CS.filter === 'all' || s.kind === CS.filter) : [];
    return `<div class="space-y-3">
      <div class="bento-card p-4 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="text-sm font-bold text-ink">Smart Clip Studio</div>
          <div class="flex items-center gap-2"><span class="inline-flex items-center gap-1.5 text-[11px] font-semibold ${connected ? 'text-emerald-700' : 'text-muted'}"><span class="w-1.5 h-1.5 rounded-full ${connected ? 'bg-emerald-500' : 'bg-stone-300'}"></span>PC Engine ${connected ? 'connected' : 'off'}</span>
          ${connected || (window.SSIRO_Device && SSIRO_Device.kind() !== 'desktop') ? '' : `<button data-cs="engine" ${CS.engineBusy ? 'disabled' : ''} class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-ink text-white disabled:opacity-60">${CS.engineBusy ? 'Starting…' : '▶ Start'}</button>`}</div>
        </div>
        ${!connected && window.SSIRO_Device && SSIRO_Device.needsPc('clip') ? SSIRO_Device.pcOnlyNotice('क्लिप का प्रीव्यू और सेव (काटना)', 'Clip preview and saving (cutting)') : ''}
        <div class="flex flex-col sm:flex-row gap-2">
          <input data-cs="url" value="${esc(CS.url)}" placeholder="https://www.youtube.com/watch?v=… (finished live / video)" class="flex-1 px-3.5 py-2 rounded-xl border border-warmborder text-xs focus:outline-none focus:border-ink" />
          <button data-cs="analyze" ${CS.status === 'analyzing' ? 'disabled' : ''} class="px-5 py-2 rounded-xl text-xs font-bold bg-crimson text-white hover:bg-red-600 disabled:opacity-60 shrink-0">${CS.status === 'analyzing' ? 'AI is working…' : '✨ Analyze with AI'}</button>
        </div>
        <div class="flex flex-wrap items-center gap-2 text-[11px]">
          <div class="flex gap-1 p-0.5 rounded-lg bg-stone-100">
            <button data-cs="model" data-v="fast" class="px-2.5 py-1 rounded-md font-bold ${CS.model !== 'deep' && CS.model !== 'nvidia' ? 'bg-white shadow-sm text-ink' : 'text-muted'}">Fast</button>
            <button data-cs="model" data-v="deep" class="px-2.5 py-1 rounded-md font-bold ${CS.model === 'deep' ? 'bg-white shadow-sm text-ink' : 'text-muted'}">Deep (Pro)</button>
            <button data-cs="model" data-v="nvidia" class="px-2.5 py-1 rounded-md font-bold ${CS.model === 'nvidia' ? 'bg-white shadow-sm text-emerald-700' : 'text-muted'}">NVIDIA / Multi-AI</button></div>
          <label class="flex items-center gap-1 text-muted">Video length <input data-cs="length" value="${esc(CS.length)}" placeholder="min" class="w-14 px-2 py-1 rounded-lg border border-warmborder text-xs" /></label>
        </div>
        <div class="flex flex-wrap items-center gap-2 p-2 rounded-xl bg-[#F7F6F2] border border-warmborder">
          <span class="text-[11px] font-bold text-ink shrink-0">📁 Save to</span>
          <input data-cs="outdir" value="${esc(outShown)}" class="flex-1 min-w-[160px] px-2.5 py-1 rounded-lg border border-warmborder text-[11px] font-mono bg-white" />
          <button data-cs="outsave" class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-ink text-white">Set</button>
          <button data-cs="browse" class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white border border-warmborder">Browse…</button>
        </div>
        ${settingsHtml()}
        ${CS.status === 'analyzing' ? `<div class="flex items-center gap-2 text-[11px] text-ink p-2.5 rounded-xl bg-amber-50"><span class="w-3 h-3 rounded-full border-2 border-amber-500 border-t-transparent animate-spin shrink-0"></span><span class="flex-1">${esc(CS.note)}</span><button data-cs="stop" class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white border border-warmborder text-crimson shrink-0">■ Stop</button></div>` : ''}
        ${CS.err ? `<div class="text-[11px] p-2.5 rounded-xl bg-red-50 text-crimson break-words">${esc(CS.err)}</div>` : ''}
      </div>
      ${A ? summaryHtml() + segs.map(segHtml).join('') + exportHtml() : ''}
    </div>`;
  }
  function render() {
    const r = document.getElementById('clipStudioRoot'); if (!r) return;
    const keep = [...r.querySelectorAll('video')].map(v => [v.src, v.currentTime, !v.paused]);
    const sy = window.scrollY;
    r.innerHTML = html();
    r.querySelectorAll('video').forEach(v => { const k = keep.find(x => x[0] === v.src); if (k) { v.currentTime = k[1]; if (k[2]) v.play().catch(() => {}); } });
    window.scrollTo(0, sy);
  }
  window.csHtml = () => `<div id="clipStudioRoot">${html()}</div>`;
  window.csRender = render;
  window.csPc = pc; window.csEnsureEngine = ensureEngine;
  window.csSetUrl = (u, secs) => { CS.url = u; CS.length = secs > 0 ? String(Math.round(secs / 60)) : ''; CS.err = ''; save(); render(); };

  // ---------- events (delegated, installed once) ----------
  const seg = (id) => CS.analysis?.segments.find(x => x.id === id);
  document.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-cs]'); if (!t || !t.closest('#clipStudioRoot')) return;
    const a = t.dataset.cs, id = t.dataset.id;
    if (a === 'analyze') analyze();
    else if (a === 'stop') { CS.run = (CS.run || 0) + 1; CS.status = CS.analysis ? 'ready' : 'idle'; CS.note = ''; render(); showToast('Analysis stopped'); }
    else if (a === 'engine') { CS.engineBusy = true; render(); try { await ensureEngine(); } catch (x) { showToast(String(x.message || x).slice(0, 90), 'error'); } CS.engineBusy = false; render(); }
    else if (a === 'model') { CS.model = t.dataset.v; save(); render(); }
    else if (a === 'filter') { CS.filter = t.dataset.v; save(); render(); }
    else if (a === 'selall') { const v = t.dataset.v; CS.analysis.segments.forEach(s => { CS.sel[s.id] = v === 'all' ? true : v === 'good' ? s.score >= 7 : false; }); save(); render(); }
    else if (a === 'open') { CS.open[id] = !CS.open[id]; render(); }
    else if (a === 'prev') preview(id, t.dataset.mode);
    else if (a === 'export') exportAll();
    else if (a === 'set') { cl()[t.dataset.k] = t.dataset.k === 'compressTargetMb' ? parseInt(t.dataset.v) : t.dataset.v; saveState(); render(); }
    else if (a === 'nudge') { const g = seg(id), f = t.dataset.f, nv = Math.max(0, g[f] + parseInt(t.dataset.d)); if (f === 'start' ? nv > g.end - 3 : nv < g.start + 3) { showToast('End must be after start', 'error'); return; } g[f] = nv; if (f === 'start') g.ranges[0][0] = g.start; else g.ranges[g.ranges.length - 1][1] = g.end; CS.prev[id] = {}; save(); render(); }
    else if (a === 'copy') { const g = seg(id), f = t.dataset.f; copyText(f === 'tags' ? (g.tags || []).join(', ') : g[f] || ''); }
    else if (a === 'outsave') { const v = document.querySelector('[data-cs="outdir"]').value.trim(); try { if (await ensureEngine()) { const d = await pc('/api/set_output', { path: v }); CS.outDir = d.output_dir; state.pcEngine.status = { ...(state.pcEngine.status || {}), output_dir: d.output_dir }; cl().outputDir = d.output_dir; saveState(); save(); showToast('Folder set: ' + d.output_dir); render(); } } catch (x) { showToast(x.message.slice(0, 90), 'error'); } }
    else if (a === 'browse') { try { if (await ensureEngine()) { showToast('Choose the folder in the window that opened on your PC'); const d = await pc('/api/pick_folder', {}, 190000); if (d.output_dir) { CS.outDir = d.output_dir; cl().outputDir = d.output_dir; state.pcEngine.status = { ...(state.pcEngine.status || {}), output_dir: d.output_dir }; saveState(); save(); render(); } } } catch (x) { showToast(x.message.slice(0, 90), 'error'); } }
  });
  document.addEventListener('change', (e) => {
    const t = e.target.closest('[data-cs]'); if (!t || !t.closest('#clipStudioRoot')) return;
    const a = t.dataset.cs, id = t.dataset.id;
    if (a === 'tog') { CS.sel[id] = t.checked; save(); render(); }
    else if (a === 'part') { CS.partMin[id] = parseInt(t.value) || 0; save(); render(); }
    else if (a === 'chk') { cl()[t.dataset.k] = t.checked; saveState(); }
    else if (a === 'wm') { cl().watermarkText = t.value; saveState(); }
    else if (a === 'time') { const g = seg(id), f = t.dataset.f, v = parseTc(t.value); if (isFinite(v) && v >= 0 && (f === 'start' ? v <= g.end - 3 : v >= g.start + 3)) { g[f] = v; if (f === 'start') g.ranges[0][0] = v; else g.ranges[g.ranges.length - 1][1] = v; CS.prev[id] = {}; save(); } render(); }
  });
  document.addEventListener('input', (e) => {
    const t = e.target.closest('[data-cs]'); if (!t || !t.closest('#clipStudioRoot')) return;
    const a = t.dataset.cs;
    if (a === 'url') { CS.url = t.value; save(); }
    else if (a === 'length') { CS.length = t.value; save(); }
    else if (a === 'wm') { cl().watermarkText = t.value; }
    else if (a === 'pkg') { const g = seg(t.dataset.id), f = t.dataset.f; if (f === 'tags') g.tags = t.value.split(',').map(x => x.trim()).filter(Boolean); else g[f] = t.value; save(); }
  });
})();
