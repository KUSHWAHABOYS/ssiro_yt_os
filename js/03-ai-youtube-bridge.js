// ============================================================================
// DYNAMIC MASTER MANAGER (MULTI-PROVIDER AI ORCHESTRATOR + AUTO-FALLBACK)
// ============================================================================
function pickProviderChain(taskType = 'general', preferredId = 'auto') {
  const active = getActiveProviders();
  if (active.length === 0) return [];
  if (preferredId !== 'auto') {
    const chosen = active.find(p => p.id === preferredId);
    if (chosen) return [chosen, ...active.filter(p => p.id !== preferredId)];
  }
  const priorityMap = {
    vision: ['gemini', 'openrouter', 'github', 'openai', 'nvidia', 'groq', 'ollama'],
    transcript: ['gemini', 'openrouter', 'groq', 'github', 'nvidia', 'openai', 'ollama'],
    seo: ['groq', 'gemini', 'github', 'openrouter', 'nvidia', 'openai', 'ollama'],
    reasoning: ['gemini', 'github', 'openrouter', 'nvidia', 'groq', 'openai', 'ollama'],
    general: ['groq', 'gemini', 'github', 'openrouter', 'nvidia', 'openai', 'ollama']
  };
  const order = priorityMap[taskType] || priorityMap.general;
  return [...active].sort((a, b) => {
    const ia = order.indexOf(a.id);
    const ib = order.indexOf(b.id);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
}

async function detectOllamaOnStartup() {
  // Phone/tablet without a reachable PC Engine: no localhost Ollama there, so don't probe (cloud AI is used)
  if (window.SSIRO_Device && SSIRO_Device.skipLocalProbe()) { window.__SSIRO_OLLAMA_LIVE = false; return false; }
  let models = [];
  try {
    const res = await fetchWithTimeout('http://127.0.0.1:11434/api/tags', { method: 'GET' }, 1800);
    if (res.ok) {
      const data = await aiReadBody(() => res.json(), 3000).catch(() => ({}));
      models = (data.models || []).map(m => m.name).filter(Boolean);
    }
  } catch (e) {}
  if (!models.length) {
    try {
      const pcUrl = String(state.pcEngine?.url || 'http://127.0.0.1:5050').trim().replace(/\/+$/, '');
      const pcPin = String(state.pcEngine?.pin || '').trim();
      if (pcUrl && pcPin) {
        const r2 = await fetchWithTimeout(`${pcUrl}/api/ollama/status`, { method: 'GET', headers: { 'X-SSIRO-PIN': pcPin } }, 2500);
        if (r2.ok) {
          const d2 = await aiReadBody(() => r2.json(), 3000).catch(() => ({}));
          if (d2.running && Array.isArray(d2.models)) models = d2.models.filter(Boolean);
        }
      }
    } catch (e) {}
  }
  window.__SSIRO_OLLAMA_LIVE = models.length > 0;
  const prov = (state.providers || []).find(p => p.id === 'ollama');
  if (prov) {
    if (models.length) {
      const fastPref = ['qwen2.5:7b', 'qwen2.5:3b', 'llama3.2:3b', 'gemma3:4b', 'llama3.1:8b', 'phi3:mini'];
      prov.model = fastPref.find(x => models.includes(x)) || models[0];
      if (window.SSIRO_Device) prov.model = SSIRO_Device.pickOllamaModel(models, prov.model);
      prov.status = 'ok';
    } else {
      prov.status = 'idle';
    }
    try { renderHeaderAndPoolStatus?.(); } catch (e) {}
  }
  return window.__SSIRO_OLLAMA_LIVE;
}

async function autoDiscoverBestFreeModel(prov) {
  if (prov.id === 'ollama') {
    await detectOllamaOnStartup();
    return prov.model;
  }
  const key = (prov.apiKey || '').trim();
  if (!key) return prov.model;
  try {
    if (prov.id === 'gemini') {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`, { signal: (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) ? AbortSignal.timeout(12000) : undefined }); // v232: a stuck list never holds the provider
      if (res.ok) {
        const data = await res.json();
        const names = (data.models || [])
          .filter(m => (m.supportedGenerationMethods || []).includes('generateContent'))
          .map(m => (m.name || '').replace('models/', ''))
          .filter(n => !/(embedding|imagen|veo|tts|aqa|robotics|computer-use)/i.test(n));
        const preferred = AI_MODEL_LADDER.gemini;
        const hit = preferred.find(p => names.includes(p)) || names.find(n => n.includes('flash')) || names[0];
        if (hit) prov.model = hit;
      }
    } else if (prov.id === 'groq') {
      const res = await fetch('https://api.groq.com/openai/v1/models', { headers: { 'Authorization': `Bearer ${key}` }, signal: (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) ? AbortSignal.timeout(12000) : undefined });
      if (res.ok) {
        const data = await res.json();
        const ids = (data.data || []).map(m => m.id).filter(id => !/(whisper|guard|tts|playai)/i.test(id));
        const preferred = AI_MODEL_LADDER.groq;
        const hit = preferred.find(p => ids.includes(p)) || ids[0];
        if (hit) prov.model = hit;
      }
    } else if (prov.id === 'openrouter') {
      const res = await fetch('https://openrouter.ai/api/v1/models', { headers: { 'Authorization': `Bearer ${key}` }, signal: (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) ? AbortSignal.timeout(12000) : undefined });
      if (res.ok) {
        const data = await res.json();
        const freeIds = (data.data || []).filter(m => m.id.endsWith(':free') || (m.pricing && Number(m.pricing.prompt) === 0)).map(m => m.id);
        const preferred = AI_MODEL_LADDER.openrouter;
        const hit = preferred.find(p => freeIds.includes(p)) || freeIds[0];
        if (hit) prov.model = hit;
      }
    } else if (prov.id === 'nvidia') {
      const NVIDIA_BEST_MODELS = [
        'nvidia/nemotron-3-ultra-550b-a55b',
        'mistralai/mistral-large-4-1t-a52b',
        'nvidia/nemotron-3.5-super-vl-120b-a12b',
        'moonshotai/kimi-k3.1-pro',
        'nvidia/nemotron-3.5-lightning-30b-a3b',
        'google/gemma-3-12b-it',
        'google/gemma-3-4b-it',
        'minimaxai/minimax-m3.1-flash',
        'z-ai/glm-5.3-flash'
      ];
      const res = await nvidiaFetch('models', { method: 'GET', apiKey: key, timeoutMs: 15000 });
      if (res.ok) {
        const data = await res.json();
        const ids = (data.data || []).map(m => m.id).filter(Boolean);
        const chatIds = ids.filter(id => !/embed|rerank|guard|shield|riva|whisper|parakeet|clip|dino|flux|sdxl|diffusion|retriever|neva|cosmos|vila|deplot|paligemma|safety|pii|detector|calibration/i.test(id));
        const hit = NVIDIA_BEST_MODELS.find(p => chatIds.includes(p))
          || chatIds.find(id => /nemotron|mistral|gemma|kimi|minimax|glm|instruct|chat/i.test(id))
          || chatIds[0] || ids[0];
        if (hit) prov.model = hit;
      }
    }
  } catch (e) { /* keep current model if /models fails */ }
  return prov.model;
}

async function nvidiaFetch(subPath, { method = 'POST', apiKey, payload = null, timeoutMs = 30000, signal = null } = {}) {
  const pcUrl = String(state.pcEngine?.url || 'http://127.0.0.1:5050').trim().replace(/\/+$/, '');
  const pcPin = String(state.pcEngine?.pin || '').trim();
  if ((state.pcEngine?.connected || pcPin) && pcUrl && pcPin) {
    return fetchWithTimeout(`${pcUrl}/api/nvidia-proxy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-SSIRO-PIN': pcPin },
      body: JSON.stringify({ path: subPath, method, apiKey, payload })
    }, timeoutMs, signal);
  }
  const headers = { 'Authorization': `Bearer ${apiKey}` };
  if (method === 'POST') headers['Content-Type'] = 'application/json';
  return fetchWithTimeout(`https://integrate.api.nvidia.com/v1/${subPath}`, {
    method,
    headers,
    body: method === 'POST' ? JSON.stringify(payload || {}) : undefined
  }, timeoutMs, signal);
}

// v273: the models of one key, best first. Each model has its own free limit (Gemini Flash: about 20 answers a day, Flash-Lite: 500),
// so when one is used up or switched off the next one is tried before the key counts as failed.
const AI_MODEL_LADDER = {
  gemini: ['gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3-flash-preview', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-flash-latest'],
  groq: ['openai/gpt-oss-120b', 'qwen/qwen3.8-27b', 'openai/gpt-oss-20b'],
  openrouter: ['google/gemma-4-31b-it:free', 'z-ai/glm-5.3:free', 'nvidia/nemotron-3-ultra-550b-a55b:free', 'google/gemma-4-26b-a4b-it:free', 'openrouter/free']
};
const AI_MODEL_REST = {}; // 'provider|model' -> { until, daily }: a used-up model is not asked again and again
function aiModelRest(provId, model, body) {
  const daily = /per.?day|daily|\bRPD\b|\bTPD\b/i.test(String(body || ''));
  AI_MODEL_REST[`${provId}|${model}`] = { until: Date.now() + (daily ? 60 : 1) * 60000, daily };
  return daily;
}
const aiModelResting = (provId, model) => { const r = AI_MODEL_REST[`${provId}|${model}`]; return r && r.until > Date.now() ? r : null; };
const aiModelsFor = (prov) => Array.from(new Set([prov.model, ...(AI_MODEL_LADDER[prov.id] || [])].filter(Boolean)));

const PROVIDER_HEALTH = {}; // id -> { coolUntil, ewma, discovered }
// Free-tier pacing: keep a small gap between calls to the same provider so bursts never hit 429
const PROVIDER_MIN_GAP = { gemini: 4200, groq: 2100, github: 4000, openrouter: 3200, nvidia: 1600 };
const __provNextAt = {};
async function paceProvider(p) {
  const gap = PROVIDER_MIN_GAP[p.id] || 1200;
  const now = Date.now();
  const at = Math.max(now, __provNextAt[p.id] || 0);
  __provNextAt[p.id] = at + gap;
  if (at > now) await new Promise(r => setTimeout(r, at - now));
}
// True only when a real AI model answered (not demo text or an error report). v231: the PC's own Ollama model counts as real AI.
function aiOk(res) { return Boolean(res && String(res.text || '').trim() && !/^(Demo|API Error|Rule-based|Daily Smart Template)/.test(res.providerUsed || '')); }
const VISION_CAPABLE_PROVIDERS = new Set(['gemini', 'openrouter', 'openai', 'github']);
function providerIsCooling(p) { return (PROVIDER_HEALTH[p.id]?.coolUntil || 0) > Date.now(); }
function providerFailedRecently(p) { return Date.now() - (PROVIDER_HEALTH[p.id]?.failAt || 0) < 180000; }
function markProviderResult(p, ok, ms = 0, status = 0) {
  const h = PROVIDER_HEALTH[p.id] || (PROVIDER_HEALTH[p.id] = { coolUntil: 0, ewma: 0, discovered: false });
  if (ok) { h.coolUntil = 0; h.failAt = 0; h.ewma = h.ewma ? Math.round(h.ewma * 0.7 + ms * 0.3) : Math.round(ms); window.__aiLast = { id: p.id, name: p.name, at: Date.now(), ms: Math.round(ms) }; return; }
  h.lastStatus = status;
  h.failAt = Date.now();
  const noProxy = !(String(state.pcEngine?.pin || '').trim());
  // NVIDIA from a phone/browser without the PC Engine proxy is blocked by CORS: stop trying it for 10 min
  const cool = (p.id === 'nvidia' && status === 0 && noProxy) ? 600000
    : status === 429 ? 60000 : (status === 401 || status === 403) ? 600000
    : (status === 400 || status === 413 || status === 422) ? 0 : status >= 500 ? 20000 : 30000;
  if (cool) h.coolUntil = Date.now() + cool;
}
async function fetchWithTimeout(url, opts = {}, ms = 30000, outerSignal = null) {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), ms);
  const onOuter = () => ac.abort();
  if (outerSignal) { if (outerSignal.aborted) ac.abort(); else outerSignal.addEventListener('abort', onOuter, { once: true }); }
  try { return await fetch(url, { ...opts, signal: ac.signal }); }
  catch (e) { const err = new Error(outerSignal?.aborted ? 'cancelled' : `timeout/network after ${Math.round(ms / 1000)}s`); err.status = 0; throw err; }
  finally { clearTimeout(timer); if (outerSignal) outerSignal.removeEventListener('abort', onOuter); }
}
function providerHttpError(msg, status) { const e = new Error(msg); e.status = status; return e; }

// v273: fetchWithTimeout stops counting when the headers are in. A provider that sent headers and then nothing
// kept the job waiting for ever, so reading the body has the same limit.
function aiReadBody(read, ms, sig) {
  return new Promise((ok, no) => {
    const bad = (m) => no(Object.assign(new Error(m), { status: 0 }));
    const t = setTimeout(() => bad(`timeout/network after ${Math.round(ms / 1000)}s (no reply body)`), ms);
    const stop = () => bad('cancelled');
    if (sig) { if (sig.aborted) stop(); else sig.addEventListener('abort', stop, { once: true }); }
    Promise.resolve().then(read).then(ok, no).finally(() => { clearTimeout(t); if (sig) sig.removeEventListener('abort', stop); });
  });
}
async function callSingleProvider(prov, systemPrompt, userPrompt, history = [], images = [], opts = {}) {
  const key = prov.id === 'ollama' ? 'ollama' : (prov.apiKey || '').trim();
  const tMs = opts.timeoutMs || 30000, sig = opts.signal || null;
  const validImgs = (Array.isArray(images) ? images : []).filter(im => im && (im.dataUrl || im.url));
  if (prov.id === 'gemini') {
    const modelsToTry = aiModelsFor(prov);
    let lastErr = '', lastStatus = 404, daily = false, goneOnly = true;
    for (const mName of modelsToTry) {
      const rest = aiModelResting('gemini', mName);
      if (rest) { lastStatus = 429; daily = daily || rest.daily; goneOnly = false; lastErr = lastErr || `Gemini ${mName} free limit used up`; continue; }
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${mName}:generateContent?key=${encodeURIComponent(key)}`;
      const contents = [];
      for (const h of history) {
        if (!h.text) continue;
        contents.push({ role: h.role === 'user' ? 'user' : 'model', parts: [{ text: h.text }] });
      }
      const userParts = [{ text: userPrompt }];
      for (const im of validImgs) {
        if (im.dataUrl && im.dataUrl.includes(',')) {
          const [meta, b64] = im.dataUrl.split(',');
          const mime = (meta?.match(/data:(.*?);/) || [])[1] || 'image/jpeg';
          if (im.label) userParts.push({ text: `[Attached Image: ${im.label}]` });
          if (b64) userParts.push({ inlineData: { mimeType: mime, data: b64 } });
        }
      }
      contents.push({ role: 'user', parts: userParts });
      const wantOut = opts.maxTokens || 2048;
      // Newer Gemini models "think" inside the same output budget: without headroom long Hindi JSON came back cut or empty
      const genCfg = { temperature: opts.temperature ?? 0.7, maxOutputTokens: /2\.5-flash/i.test(mName) ? wantOut : Math.min(16384, wantOut * 2 + 2048) };
      if (opts.json) genCfg.responseMimeType = 'application/json';
      if (/2\.5-flash/i.test(mName)) genCfg.thinkingConfig = { thinkingBudget: 0 }; // fast mode, full output budget
      const res = await fetchWithTimeout(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: genCfg
        })
      }, tMs, sig);
      if (res.ok) {
        const data = await aiReadBody(() => res.json(), tMs, sig);
        const txt = (data?.candidates?.[0]?.content?.parts || []).map(pt => pt.text || '').join('');
        if (txt && data?.candidates?.[0]?.finishReason === 'MAX_TOKENS') throw Object.assign(new Error(`Gemini ${mName} reply cut off (out of tokens)`), { status: 0, truncated: true, partialText: txt });
        if (txt) { if (goneOnly && prov.model !== mName) { prov.model = mName; try { saveState(); } catch (e) {} } return txt; } // remember the model that works (not when the usual one is only used up for now)
        goneOnly = false;
        lastErr = `Gemini ${mName} empty response (${data?.candidates?.[0]?.finishReason || 'no candidates'})`;
      } else {
        const errBody = await aiReadBody(() => res.text(), 8000, sig).catch(() => '');
        lastErr = `Gemini ${mName} HTTP ${res.status} ${errBody.slice(0, 120)}`;
        // 429: each Gemini model has its own free quota, so try the next one before giving up
        if (res.status === 429) { lastStatus = 429; goneOnly = false; daily = aiModelRest('gemini', mName, errBody) || daily; continue; }
        if (res.status === 500 || res.status === 503) { goneOnly = false; if (lastStatus !== 429) lastStatus = res.status; continue; } // overloaded model -> next model
        if (res.status !== 404 && res.status !== 410) throw providerHttpError(lastErr, res.status);
      }
    }
    throw Object.assign(providerHttpError(lastErr || 'Gemini call failed', lastStatus), { daily: daily && lastStatus === 429 });
  }

  // OpenAI-compatible providers (Groq, OpenRouter, OpenAI, NVIDIA, GitHub)
  const headers = { 'Content-Type': 'application/json', 'Authorization': `Bearer ${key}` };
  if (prov.id === 'openrouter') {
    headers['HTTP-Referer'] = location.origin || 'https://kushwahaboys.github.io';
    headers['X-Title'] = 'SSIRO YT OS';
  }
  const messages = [{ role: 'system', content: systemPrompt }];
  for (const h of history) {
    if (h.text) messages.push({ role: h.role === 'user' ? 'user' : 'assistant', content: h.text });
  }
  if (validImgs.length && ['openrouter', 'openai', 'github'].includes(prov.id)) {
    const contentArr = [{ type: 'text', text: userPrompt }];
    validImgs.forEach(im => {
      if (im.label) contentArr.push({ type: 'text', text: `[Attached Image: ${im.label}]` });
      contentArr.push({ type: 'image_url', image_url: { url: im.dataUrl || im.url } });
    });
    messages.push({ role: 'user', content: contentArr });
  } else {
    messages.push({ role: 'user', content: userPrompt });
  }
  // v273: today's free models think first, inside the same token budget. With only the answer's budget they gave back
  // nothing at all ("Empty AI response"), and every key looked broken, so they get room to think and are told to think little.
  const want = opts.maxTokens || 1800;
  const inTok = aiEstimateTokens(systemPrompt) + aiEstimateTokens(userPrompt);
  const ladder = AI_MODEL_LADDER[prov.id] ? aiModelsFor(prov) : [prov.model];
  let lastE = null, daily = false, goneOnly = true;
  for (const mName of ladder) {
    const rest = ladder.length > 1 ? aiModelResting(prov.id, mName) : null;
    if (rest) { daily = daily || rest.daily; goneOnly = false; if (!lastE || lastE.status !== 429) lastE = providerHttpError(`${prov.name} ${mName} free limit used up`, 429); continue; }
    try {
      const txt = await callOpenAiStyle(prov, mName, { headers, messages, want, inTok, tMs, sig, opts });
      if (goneOnly && !validImgs.length && mName !== prov.model) { prov.model = mName; try { saveState(); } catch (e) {} }
      return txt;
    } catch (e) {
      const gone = e.status === 404 || e.status === 410 || (e.status === 400 && /decommission|no longer (?:available|supported)|model.{0,40}(?:not exist|not found)|not a valid model/i.test(e.message));
      if (!gone) goneOnly = false;
      if (e.status === 429) daily = aiModelRest(prov.id, mName, e.message) || daily;
      if (!lastE || lastE.status !== 429 || e.status === 429) lastE = e;
      if (ladder.length < 2 || (sig && sig.aborted) || !(gone || e.emptyReply || [413, 429, 500, 502, 503].includes(e.status))) throw e;
    }
  }
  throw Object.assign(lastE || new Error('Empty AI response'), { daily: daily && (!lastE || lastE.status === 429) });
}
// One request to one model of an OpenAI-compatible service
async function callOpenAiStyle(prov, model, { headers, messages, want, inTok, tMs, sig, opts }) {
  const key = prov.id === 'ollama' ? 'ollama' : (prov.apiKey || '').trim();
  const room = prov.id === 'groq' ? Math.max(Math.min(want, 2000), Math.min(want + 900, 7600 - inTok)) // Groq counts question + answer against 8,000 a minute
    : prov.id === 'openrouter' || prov.id === 'nvidia' ? want + 1800 : want;
  const reqBody = { model, messages, temperature: opts.temperature ?? 0.7, max_tokens: room };
  if (prov.id === 'groq') { if (/gpt-oss/.test(model)) { reqBody.reasoning_effort = 'low'; reqBody.include_reasoning = false; } else if (/qwen/.test(model)) reqBody.reasoning_effort = 'none'; }
  if (prov.id === 'openrouter') reqBody.reasoning = { effort: 'low', exclude: true };
  let res;
  if (prov.id === 'nvidia') {
    res = await nvidiaFetch('chat/completions', { method: 'POST', apiKey: key, payload: reqBody, timeoutMs: tMs, signal: sig });
  } else if (prov.id === 'ollama') {
    const pcUrl = String(state.pcEngine?.url || 'http://127.0.0.1:5050').trim().replace(/\/+$/, '');
    const pcPin = String(state.pcEngine?.pin || '').trim();
    try {
      res = await fetchWithTimeout(prov.endpoint, { method: 'POST', headers, body: JSON.stringify(reqBody) }, tMs, sig);
    } catch (directErr) {
      if ((state.pcEngine?.connected || pcPin) && pcUrl && pcPin) {
        res = await fetchWithTimeout(`${pcUrl}/api/ollama-proxy`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-SSIRO-PIN': pcPin },
          body: JSON.stringify(reqBody)
        }, tMs, sig);
      } else {
        throw directErr;
      }
    }
  } else {
    res = await fetchWithTimeout(prov.endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(reqBody)
    }, tMs, sig);
  }
  if (!res.ok) {
    const errBody = await aiReadBody(() => res.text(), 8000, sig).catch(() => '');
    throw providerHttpError(`${prov.name} HTTP ${res.status} ${errBody.slice(0, 400)}`, res.status);
  }
  const data = await aiReadBody(() => res.json(), tMs, sig);
  const msgObj = data?.choices?.[0]?.message || {};
  const content = String(msgObj.content || '').replace(/<think>[\s\S]*?(<\/think>|$)/g, '').trim(); // the model's thinking is not the answer
  if (data?.choices?.[0]?.finish_reason === 'length') throw Object.assign(new Error(`${prov.name} reply cut off (out of tokens)`), { status: 0, truncated: true, partialText: content });
  if (!content) throw Object.assign(new Error('Empty AI response'), { status: 0, emptyReply: true });
  return content;
}
// A reply that stopped because the token budget ran out is asked again once with twice the budget,
// so a half-written title or description never reaches the caller as if it were finished.
async function callProviderFull(prov, systemPrompt, userPrompt, history, images, opts) {
  try { return await callSingleProvider(prov, systemPrompt, userPrompt, history, images, opts); }
  catch (e) {
    if (!e.truncated || (opts.signal && opts.signal.aborted)) throw e;
    const more = Math.min(12000, Math.max(3000, (opts.maxTokens || 1800) * 2));
    return await callSingleProvider(prov, systemPrompt, userPrompt, history, images, { ...opts, maxTokens: more, timeoutMs: Math.round((opts.timeoutMs || 30000) * 1.5) });
  }
}

// ---------------------------------------------------------------------------
// SHARED AI ROUTER: every AI job in the app goes through runMasterAI().
// - ordered free providers per job type, healthy + idle ones first
// - instant switch to the next AI on 429 / 5xx / timeout / empty / broken JSON
// - JSON replies are checked and repaired (cut-off Hindi JSON no longer fails)
// - identical requests share one call; identical JSON answers are reused for 90 s
// - big requests skip providers whose free tier can't take them
// - one small status pill shows which AI is working / answered
// ---------------------------------------------------------------------------
const AI_RESULT_CACHE = new Map();
const AI_INFLIGHT = new Map();
const AI_CACHE_MS = 90000;
const PROVIDER_TOKEN_CAP = { groq: 6500, ollama: 6000 }; // free-tier request size (input + output tokens)
function aiHash(str) { let h = 5381; for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + ':' + str.length; }
function aiEstimateTokens(text) {
  const s = String(text || '');
  const dev = (s.match(/[ऀ-ॿ]/g) || []).length; // Devanagari costs ~2-3x more tokens than English
  return Math.round(dev / 1.6 + (s.length - dev) / 3.8);
}
let __aiBusyCount = 0;
// Plain-Hindi names for the live progress panel (js/02b-ai-progress.js) when a caller opened no job of its own
const AI_TASK_LABEL = { seo: { hi: 'AI लिख रहा है', en: 'AI is writing' }, vision: { hi: 'AI फ़ोटो देख रहा है', en: 'AI is looking at the image' }, transcript: { hi: 'AI वीडियो/टेक्स्ट पढ़ रहा है', en: 'AI is reading the video/text' }, reasoning: { hi: 'AI सोच-समझ रहा है', en: 'AI is thinking it through' }, general: { hi: 'AI काम कर रहा है', en: 'AI is working' } };
const AI_TASK_STEP = { seo: { hi: 'टाइटल/टेक्स्ट तैयार कर रहा है', en: 'Preparing title/text' }, vision: { hi: 'तस्वीर जाँच रहा है', en: 'Checking the image' }, transcript: { hi: 'सामग्री पढ़ रहा है', en: 'Reading the content' }, reasoning: { hi: 'जानकारी जोड़कर जवाब बना रहा है', en: 'Putting the answer together' }, general: { hi: 'जवाब बना रहा है', en: 'Writing the answer' } };
const AI_TAB_LABEL = { dashboard: { hi: 'डैशबोर्ड', en: 'Dashboard' }, impact: 'Impact', full_audit: { hi: 'चैनल ऑडिट', en: 'Channel Audit' }, doctor: 'Channel Doctor', seo: 'SEO', clipper: { hi: 'क्लिपर', en: 'Clipper' }, thumbnail: { hi: 'थंबनेल लैब', en: 'Thumbnail Lab' }, planner: 'Planner', repurpose: 'Repurpose', chat: { hi: 'चैट', en: 'Chat' }, autopilot: 'Autopilot', uploads: 'Upload Autopilot' };
const aiTr = (x) => (window.SSIRO_Progress && SSIRO_Progress.t) ? SSIRO_Progress.t(x) : (x && typeof x === 'object' ? (x.hi || x.en || '') : String(x ?? ''));
const aiBi = (hi, en) => ({ hi, en });
const aiAutoLabel = (taskType) => { const tab = AI_TAB_LABEL[(typeof state !== 'undefined' && state.activeTab) || '']; const base = AI_TASK_LABEL[taskType] || AI_TASK_LABEL.general; if (!tab) return base; return { hi: `${aiTr2(tab, 'hi')} · ${base.hi}`, en: `${aiTr2(tab, 'en')} · ${base.en}` }; };
const aiTr2 = (x, l) => (x && typeof x === 'object') ? (x[l] || x.hi || x.en) : String(x ?? '');
const aiShortName = (n) => String(n || '').split(' (')[0].split(' ')[0];

async function runMasterAI(o = {}) {
  const imgs = (Array.isArray(o.images) ? o.images : []).filter(im => im && (im.dataUrl || im.url));
  const key = aiHash([o.taskType || 'general', o.preferredProvider || 'auto', o.json ? 1 : 0, o.maxTokens || 0, o.temperature ?? '', o.systemPrompt || '', o.userPrompt || '',
    (o.history || []).map(h => `${h.role}:${h.text || ''}`).join('\u0002'),
    imgs.map(im => { const u = String(im.dataUrl || im.url); return u.length + u.slice(-64); }).join('|')].join('\u0001'));
  if (!o.fresh) {
    const hit = AI_RESULT_CACHE.get(key);
    if (hit && Date.now() - hit.at < AI_CACHE_MS) return { ...hit.res, cached: true };
    if (AI_INFLIGHT.has(key)) return AI_INFLIGHT.get(key).then(r => ({ ...r })); // same question already on its way: share the answer
  }
  // Background jobs (24x7 runner) have a daily AI budget so free tokens last; your own clicks are never limited
  const R247 = window.SSIRO_24x7;
  if (R247 && R247.inBackground() && !o.manual && !(window.__ssiroUserWork > 0) && !(navigator.userActivation && navigator.userActivation.isActive)) { // a click of his own is never a background job
    if (!R247.aiAllowed()) return { text: '', providerUsed: 'Demo Mode (daily background AI limit reached)' };
    R247.countAi();
  }
  __aiBusyCount++;
  const p = runMasterAICore(o).then((res) => {
    if (o.json && aiOk(res) && !res.partial) {
      AI_RESULT_CACHE.set(key, { at: Date.now(), res: { ...res } });
      if (AI_RESULT_CACHE.size > 60) AI_RESULT_CACHE.delete(AI_RESULT_CACHE.keys().next().value);
    }
    return res;
  }).finally(() => { __aiBusyCount = Math.max(0, __aiBusyCount - 1); if (!o.fresh) AI_INFLIGHT.delete(key); });
  if (!o.fresh) AI_INFLIGHT.set(key, p);
  return p;
}

async function runMasterAICore({ taskType = 'general', preferredProvider = 'auto', systemPrompt = '', userPrompt = '', history = [], images = [], demoFallbackFn, json = false, maxTokens = 0, timeoutMs = 0, temperature, deadlineMs = 0, retry = true, quiet = false, progressLabel = '', progressStep = '', avoid = [], hedgeAfterMs = 0, only = '' }) {
  let chain = pickProviderChain(taskType, preferredProvider);
  if (Array.isArray(avoid) && avoid.length) { const kept = chain.filter(p => !avoid.includes(p.id)); if (kept.length) chain = kept; } // v239: a job can skip providers that write badly for it (only if another one is left)
  if (only) chain = chain.filter(p => p.id === only);
  const needsVision = (Array.isArray(images) ? images : []).some(im => im && (im.dataUrl || im.url));
  if (needsVision) chain = chain.filter(p => VISION_CAPABLE_PROVIDERS.has(p.id));
  const demoText = () => { try { return typeof demoFallbackFn === 'function' ? demoFallbackFn() : ''; } catch (e) { return ''; } };
  if (chain.length === 0) {
    return { text: demoText(), providerUsed: needsVision ? 'Demo Mode (No vision-capable key: add Gemini)' : 'Demo Mode (Add API Key in 24/7 Kit)' };
  }
  // A prompt that asks for JSON gets its reply checked (and repaired) before it is accepted
  const wantJson = json || /\b(return|output|respond|reply)\b[^\n.]{0,30}\bjson\b|\bjson\s+only\b/i.test(String(systemPrompt));
  const estIn = aiEstimateTokens(systemPrompt) + aiEstimateTokens(userPrompt) + history.reduce((n, h) => n + aiEstimateTokens(h.text), 0);
  const estOut = maxTokens || 1800;
  // Order: preferred priority, but skip ahead of providers that are cooling down, failed in the last 3 min,
  // are still pacing a previous call, or can't take a request this big on the free tier
  const now = Date.now();
  const base = new Map(chain.map((p, i) => [p.id, i]));
  const score = (p) => {
    let s = base.get(p.id);
    if (providerIsCooling(p)) s += 300; else if (providerFailedRecently(p)) s += 100;
    if (PROVIDER_TOKEN_CAP[p.id] && estIn + estOut > PROVIDER_TOKEN_CAP[p.id]) s += 500;
    if (preferredProvider === 'auto' && ((__provNextAt[p.id] || 0) - now) > 2500) s += 40;
    return s;
  };
  chain = [...chain].sort((a, b) => score(a) - score(b));
  const perCallMs = timeoutMs || (needsVision ? 45000 : Math.min(90000, 25000 + estOut * 12)); // long answers need time
  const hedgeMs = hedgeAfterMs || Math.max(needsVision ? 25000 : 18000, Math.round(perCallMs * 0.6)); // only a really stuck provider starts a parallel backup
  const outer = new AbortController();
  const errors = [], fails = {}; // fails: provider id -> why, for the message he reads
  let bestRaw = null;
  const opts = { json, maxTokens, timeoutMs: perCallMs, signal: outer.signal, temperature };
  const t0All = performance.now();
  // Live progress: report on the caller's open job, or show a small job of our own
  const PG = window.SSIRO_Progress;
  const pjOuter = (!quiet && PG) ? PG.current() : null;
  const pjOwn = (!quiet && PG && !pjOuter) ? PG.auto(progressLabel || aiAutoLabel(taskType), { step: progressStep || AI_TASK_STEP[taskType] || AI_TASK_STEP.general, expectMs: perCallMs * 0.55, to: 92 }) : null;
  const pjob = pjOuter || pjOwn;
  if (pjOuter) pjOuter.expect(perCallMs * 0.55);
  if (pjob) pjob.setAI(chain[0].name);

  const accept = (prov, content) => {
    if (!wantJson) return content;
    const parsed = typeof repairJsonText === 'function' ? repairJsonText(content) : null;
    // A reply that was cut off mid-value only "parses" because the repair closed it: try the next AI first
    if (parsed && typeof parsed === 'object' && !repairJsonText.lastCut) return JSON.stringify(parsed);
    if (!bestRaw) bestRaw = { text: content, prov };
    throw Object.assign(new Error(parsed ? 'reply was cut off' : 'reply was not valid JSON'), { status: 0, badJson: true });
  };
  const keepCut = (prov, err) => { // both tries ran out of tokens: keep the longer partial only as a last resort
    if (!err || !err.truncated || !err.partialText) return;
    if (!wantJson) { if (!bestRaw || bestRaw.text.length < err.partialText.length) bestRaw = { text: err.partialText, prov }; return; }
    if (!bestRaw) bestRaw = { text: err.partialText, prov };
  };
  const attempt = async (prov) => {
    try {
      await paceProvider(prov);
      return accept(prov, await callProviderFull(prov, systemPrompt, userPrompt, history, images, opts));
    } catch (err) {
      keepCut(prov, err);
      const h = PROVIDER_HEALTH[prov.id] || (PROVIDER_HEALTH[prov.id] = { coolUntil: 0, ewma: 0, discovered: false });
      if ((err.status === 404 || err.status === 410) && !h.discovered && !outer.signal.aborted) { // model retired -> discover once per session
        h.discovered = true;
        const prevModel = prov.model;
        await autoDiscoverBestFreeModel(prov);
        if (prov.model && prov.model !== prevModel) {
          saveState();
          addLog('Master Manager', `Auto-healed ${prov.name} -> ${prov.model}`, 'emerald');
          return accept(prov, await callProviderFull(prov, systemPrompt, userPrompt, history, images, opts));
        }
      }
      throw err;
    }
  };

  const runOnce = (allowRetry) => new Promise((resolve) => {
    let next = 0, running = 0, done = false, hedgeTimer = null;
    const finish = (val) => { if (done) return; done = true; clearTimeout(hedgeTimer); resolve(val); };
    const fail = () => {
      if (bestRaw) { // nobody gave clean JSON: hand back the best raw reply so the caller's own parser/fallback can still use it
        finish({ text: bestRaw.text, providerUsed: `${bestRaw.prov.name} (${bestRaw.prov.model})`, partial: true, cut: true });
        return;
      }
      if (allowRetry && errors.length && errors.every(e => /429|quota|rate|timeout|abort|network|fetch|5\d\d|empty|overload|unavailable/i.test(e))) { finish(null); return; }
      if (!quiet) showToast(aiFailText(fails), 'error');
      finish({
        fails: { ...fails },
        text: `⚠️ आपकी डाली हुई API Key से जवाब नहीं मिल पाया (कारण नीचे देखें):\n• ${errors.join('\n• ')}\n\nसुझाव: 24/7 Kit → AI Pool में key जाँचें, या 1 मिनट बाद फिर कोशिश करें (free tier rate-limit)।`,
        providerUsed: 'API Error Diagnostic'
      });
    };
    const launch = () => {
      if (done) return;
      if (next >= chain.length) { if (running === 0) fail(); return; }
      const prov = chain[next++];
      if (running > 0 && pjob) pjob.setNote(aiBi(`धीमा जवाब — साथ में ${aiShortName(prov.name)} भी आज़मा रहा है`, `Slow reply — also trying ${aiShortName(prov.name)}`), 'warn');
      running++;
      const t0 = performance.now();
      clearTimeout(hedgeTimer);
      hedgeTimer = setTimeout(launch, hedgeMs);
      attempt(prov).then((content) => {
        if (!String(content || '').trim()) throw Object.assign(new Error('empty reply'), { status: 0 });
        running--;
        if (done) return;
        outer.abort(); // cancel slower parallel calls
        prov.status = 'ok'; prov.err = null;
        const ms = performance.now() - t0;
        markProviderResult(prov, true, ms);
        addLog('Master Manager', `Routed [${taskType}] to ${prov.name} (${prov.model}) in ${(ms / 1000).toFixed(1)}s`, 'emerald');
        window.SSIRO_lastAI = { provider: prov.name, model: prov.model, taskType, ms: Math.round(ms), at: Date.now() };
        if (pjob) pjob.setAI(prov.name);
        if (pjOwn) { const _s = ((performance.now() - t0All) / 1000).toFixed(1); pjOwn.done(aiBi(`✓ ${aiShortName(prov.name)} ने ${_s}s में जवाब दिया`, `✓ ${aiShortName(prov.name)} answered in ${_s}s`)); }
        else if (pjOuter) pjOuter.setNote(aiBi(`✓ ${aiShortName(prov.name)} ने जवाब दिया`, `✓ ${aiShortName(prov.name)} answered`));
        finish({ text: content, providerUsed: `${prov.name} (${prov.model})` });
      }).catch((err) => {
        running--;
        if (done) return;
        if (outer.signal.aborted) { finish(null); return; } // deadline hit: a cancelled call is not this provider's fault
        const code = classifyProviderError(prov, err);
        fails[prov.id] = { name: aiShortName(prov.name), code };
        prov.status = code === 'limit' || code === 'daylimit' ? 'limit' : 'warn'; prov.err = { status: err.status || 0, msg: String(err.message || '').slice(0, 160), code };
        markProviderResult(prov, false, 0, err.badJson ? 400 : (err.status || 0));
        if ([401, 402, 403].includes(err.status) && !(window.__provPop ||= {})[prov.id]) { window.__provPop[prov.id] = 1; try { saveState(); showProviderFix(prov, err); } catch (e) {} }
        errors.push(`${prov.name}: ${err.message}`);
        addLog('Master Manager', `${prov.name} failed (${String(err.message).slice(0, 80)}), switching...`, 'amber');
        if (pjob && next < chain.length) { pjob.setNote(aiBi(`🔁 ${aiShortName(prov.name)} नहीं चला → ${aiShortName(chain[next].name)} आज़मा रहा है`, `🔁 ${aiShortName(prov.name)} failed → trying ${aiShortName(chain[next].name)}`), 'warn'); pjob.setAI(chain[next].name); }
        clearTimeout(hedgeTimer);
        launch(); // immediate failover to the next provider
      });
    };
    launch();
  });

  const work = (async () => {
    let out = await runOnce(retry);
    if (out) return out;
    // Every provider was busy (free-tier limit / network). Wait once and try again instead of failing.
    if (pjob) pjob.setNote(aiBi('⏳ सभी AI व्यस्त — 15 सेकंड में दोबारा कोशिश…', '⏳ All AIs busy — retrying in 15 seconds…'), 'warn');
    await new Promise(r => setTimeout(r, 15000));
    if (outer.signal.aborted && deadlineMs) return null;
    chain.forEach(p => { if (PROVIDER_HEALTH[p.id]) PROVIDER_HEALTH[p.id].coolUntil = 0; });
    errors.length = 0;
    return await runOnce(false);
  })();
  let res;
  if (deadlineMs > 0) {
    let dl;
    res = await Promise.race([work, new Promise(r => { dl = setTimeout(() => r('__deadline'), deadlineMs); })]);
    clearTimeout(dl);
    if (res === '__deadline') { outer.abort(); res = { text: demoText(), providerUsed: 'API Error (AI too slow)', fails: { ...fails }, slow: true }; }
  } else {
    res = await work;
  }
  if (!res) res = { text: demoText(), providerUsed: 'API Error (AI too slow)' };
  if (!aiOk(res)) {
    if (pjOwn) pjOwn.fail(/too slow/i.test(res.providerUsed || '') ? aiBi('⚠️ AI बहुत धीमा था — बैकअप जवाब इस्तेमाल हुआ', '⚠️ AI was too slow — used the backup answer') : aiBi('⚠️ AI जवाब नहीं मिला — key/इंटरनेट जाँचें या थोड़ी देर बाद', '⚠️ No AI reply — check key/internet or try a bit later'));
    else if (pjOuter) pjOuter.setNote(aiBi('⚠️ AI जवाब नहीं मिला — बैकअप तरीका इस्तेमाल हुआ', '⚠️ No AI reply — used the backup method'), 'err');
  } else if (pjOwn) pjOwn.done(res.partial ? aiBi(`✓ ${aiShortName(res.providerUsed)} (अधूरा जवाब ठीक किया)`, `✓ ${aiShortName(res.providerUsed)} (fixed a partial reply)`) : '');
  return res;
}

// ============================================================================
// 1-CLICK PAID CHATGPT / GEMINI BRIDGE + PASTE BACK APPLY
// ============================================================================
function buildBridgePrompt(video, purpose = 'Full Diagnosis & SEO Fix') {
  if (!video) video = { title: state.thumbLab?.manualTitle || 'My YouTube Channel', type: 'Video', duration: 'N/A', views: 0, ctr: 0, avgRetention: 0, issues: [], description: '', tags: [], transcript: state.clipperLab?.customTranscript || '' };
  // Same channel links and hashtag count as the in-app SEO writer
  const kb = typeof getChannelLinkBlocks === 'function' ? getChannelLinkBlocks() : null;
  const trText = String(video.transcript || '');
  return `You are my YouTube Editorial Strategist & Scriptwriter (Claude-style natural, thoughtful human writer — NEVER sound like robotic ChatGPT/AI).
Task: ${purpose}
Video Title: ${video.title}
Video Type: ${video.type} | Duration: ${video.duration}
Current Metrics: Views=${video.views}, CTR=${video.ctr}%, Avg Retention=${video.avgRetention}%
Detected Issues: ${(video.issues || []).join(', ')}
Current Description:
${video.description}

Current Tags: ${(video.tags || []).join(', ')}
Transcript Excerpt:
${trText.length > 20000 ? trText.slice(0, 20000) + '\n…' : trText}

WRITING RULES (100% HUMANIZED, ZERO AI VIBES):
• Write natural, crisp conversational Hindi/Hinglish like an experienced documentary creator speaking directly to thoughtful viewers.
• NEVER use robotic AI clichés ("आज हम जानेंगे", "प्रमाणित विश्लेषण", "गहन विश्लेषण", "99% लोग", "मुख्य बिंदु", excessive emojis, or markdown ** asterisks).
• Keep descriptions cleanly spaced (Claude editorial style): a compelling 2-line human story/context opener, Timestamps (00:00) only if the transcript has real timestamps, References only if named in the transcript, a genuine 1-line viewer question, then the channel link blocks below exactly once, the disclaimer, and exactly 3 organic #hashtags on the very last line.
• Tags must sound like real searches viewers type on YouTube India, written in English letters.

Please return cleanly:
1. 3 Natural High-CTR Titles, one per style of the LANGUAGE rule below (Hindi, Hinglish, Hindi + English keywords); mark the best one with ★ and say why in one Hindi line
2. Clean, Humanized SEO Description (Chapters only from real timestamps, exactly 3 hashtags at the bottom)${kb ? `\n   Copy these blocks exactly, once, near the end:\n${kb.text}\n\n${kb.disclaimer}` : ''}
3. ${SEO_RULES.tags.min}-${SEO_RULES.tags.max} Real-Search YouTube Tags (comma-separated)\n\n${seoRuleText(String(video.type || '').toLowerCase() === 'short' ? 'short' : 'long')}
4. Exact Timestamps to CUT (slow parts) vs EXTRACT as Shorts.
${typeof SEO_COMPLETE_RULES === 'string' ? SEO_COMPLETE_RULES : ''}`;
}

// YouTube wants a 16:9 image under 2 MB: center-crop to 16:9, resize to 1280x720, JPEG (quality lowered until it fits).
async function ytThumbBlob(src) {
  const orig = await (await fetch(src)).blob();
  try {
    const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
    const W = im.naturalWidth, H = im.naturalHeight;
    if (!W || !H) return orig;
    // Already a clean 16:9 file under 2 MB: send it as it is (every re-encode loses a little quality)
    if (Math.abs(W / H - 16 / 9) < 0.01 && W >= 1280 && orig.size < 2000000 && /^image\/(jpeg|png)$/.test(orig.type)) return orig;
    let sw = W, sh = Math.round(W * 9 / 16), sx = 0, sy = Math.round((H - sh) * 0.4);
    if (sh > H) { sh = H; sw = Math.round(H * 16 / 9); sy = 0; sx = Math.round((W - sw) / 2); }
    const c = document.createElement('canvas'); c.width = 1280; c.height = 720;
    const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(im, sx, sy, sw, sh, 0, 0, 1280, 720);
    const enc = (q) => new Promise(res => c.toBlob(res, 'image/jpeg', q));
    let best = await enc(0.95);
    if (best && best.size < 2000000) return best;
    let lo = 0.6, hi = 0.95; best = await enc(lo);
    for (let i = 0; i < 5; i++) { const mid = (lo + hi) / 2, b = await enc(mid); if (b && b.size < 2000000) { best = b; lo = mid; } else hi = mid; }
    if (best && best.size < 2000000) return best;
  } catch (e) {}
  return orig;
}
// Is the SSIRO YT Bridge extension really listening? v3.7+ answers a ping. After an extension reload the old
// page script goes silent (sends were lost without any message), so the app falls back instead of waiting.
// Returns true (alive), false (missing or disconnected) or null (older extension that can't answer).
function bridgeAlive(ms = 600) {
  const ds = document.documentElement.dataset;
  if (ds.ssiroBridge !== '1') return Promise.resolve(false);
  if (!ds.ssiroBridgeVersion) return Promise.resolve(null);
  return new Promise((resolve) => {
    const nonce = Math.random().toString(36).slice(2);
    const on = (e) => {
      if (e.source !== window || e.data?.type !== 'SSIRO_BRIDGE_PONG' || e.data.nonce !== nonce) return;
      window.removeEventListener('message', on); clearTimeout(t); resolve(true);
    };
    window.addEventListener('message', on);
    const t = setTimeout(() => { window.removeEventListener('message', on); resolve(false); }, ms);
    window.postMessage({ type: 'SSIRO_BRIDGE_PING', nonce }, '*');
  });
}
// ---------- Photos we send as references must never come back as "finished thumbnails" ----------
// a tiny picture fingerprint (9x8 difference hash): the same photo, even re-saved or resized, gives almost the same bits
function imgFingerprint(src) {
  return new Promise((res) => {
    const s = sanitizeImageUrl(src);
    if (!s) return res('');
    const im = new Image();
    im.onload = () => {
      try {
        const c = document.createElement('canvas'); c.width = 9; c.height = 8;
        const g = c.getContext('2d'); g.drawImage(im, 0, 0, 9, 8);
        const d = g.getImageData(0, 0, 9, 8).data;
        let bits = '';
        for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
          const a = (y * 9 + x) * 4, b = a + 4;
          bits += (d[a] * 3 + d[a + 1] * 6 + d[a + 2]) > (d[b] * 3 + d[b + 1] * 6 + d[b + 2]) ? '1' : '0';
        }
        res(bits);
      } catch (e) { res(''); }
    };
    im.onerror = () => res('');
    im.src = s;
  });
}
const fpNear = (a, b) => { if (!a || !b || a.length !== b.length) return false; let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n <= 8; };
const SENT_REF_KEY = 'ssiro_sent_ref_fps';
function sentRefFps() { try { const j = JSON.parse(localStorage.getItem(SENT_REF_KEY) || '{}'); return j && Array.isArray(j.fps) ? j : { fps: [], at: 0 }; } catch (e) { return { fps: [], at: 0 }; } }
async function rememberSentRefs(images) {
  const fps = (await Promise.all((images || []).map(imgFingerprint))).filter(Boolean);
  const old = sentRefFps();
  try { localStorage.setItem(SENT_REF_KEY, JSON.stringify({ fps: [...fps, ...old.fps].slice(0, 40), at: Date.now() })); } catch (e) {}
}
// every picture of the creator's own that could be mistaken for a result
async function ownRefFps() {
  const tl = state.thumbLab || {};
  const srcs = [tl.hostPhoto, tl.opponentPhoto, ...(tl.selectedWikiUrls || []).map(u => tl.wikiDataUrlCache?.[u] || u), ...((tl.wikiImages || []).filter(w => w.source === 'My photo' || w.fromDoc).map(w => w.thumb || w.url))].filter(Boolean).slice(0, 20);
  return [...sentRefFps().fps, ...(await Promise.all(srcs.map(imgFingerprint))).filter(Boolean)];
}

// ChatGPT opens a prompt from the link only while the link stays short; a long Hindi prompt is pasted instead (never cut)
function chatgptLinkFor(fullP) { const q = encodeURIComponent(String(fullP || '')); return q.length <= 7000 ? `https://chatgpt.com/?q=${q}` : 'https://chatgpt.com/'; }
// v225: only pictures go through the bridge (a .ttf font file made ChatGPT refuse the upload), at most 10.
// Resolves true when the extension confirms it stored the prompt + pictures, false when it stays silent.
function sendToChromeBridgeExtension(target, prompt, images = [], opts = {}) {
  images = (images || []).filter(d => typeof d === 'string' && d.startsWith('data:image/')).slice(0, 10);
  const acked = new Promise((resolve) => {
    const kind = target === 'gemini' ? 'gemini' : 'chatgpt';
    const on = (e) => {
      if (e.source !== window || e.data?.type !== 'SSIRO_BRIDGE_ACK' || (e.data.kind && e.data.kind !== kind)) return;
      window.removeEventListener('message', on); clearTimeout(t); resolve(e.data.ok !== false);
    };
    window.addEventListener('message', on);
    const t = setTimeout(() => { window.removeEventListener('message', on); resolve(false); }, opts.ackMs || 3000);
  });
  const bv = parseFloat(document.documentElement.dataset.ssiroBridgeVersion || '0');
  if (bv && bv < 5 && !window.__ssiroBridgeOldTold) { window.__ssiroBridgeOldTold = true; setTimeout(() => showToast(BRIDGE_OLD_TEXT, 'info'), 2500); }
  rememberSentRefs(images).catch(() => {});
  // remember which topic these pictures are for, so a late reply never lands in a newer topic
  if (opts.returnImages) { try { const tl = state.thumbLab; tl.sentFor = thumbTopicKey(tl); tl.sentAt = Date.now(); saveState(); } catch (e) {} }
  try {
    // 1. Existing yt-seo Chrome Bridge protocol (SSIRO_CHATGPT_SEND / SSIRO_GEMINI_SEND)
    const legacyType = target === 'gemini' ? 'SSIRO_GEMINI_SEND' : 'SSIRO_CHATGPT_SEND';
    // One message only: a second (SSIRO_DISPATCH_AI) copy made the extension send the prompt twice.
    // returnImages: the extension watches the reply and sends finished thumbnails back on its own.
    window.postMessage({ type: legacyType, prompt, images, returnImages: Boolean(opts.returnImages), code: opts.code || '', openTab: Boolean(opts.openTab), sameChat: Boolean(opts.sameChat) }, '*');
  } catch (e) { /* safe fallback */ }
  return acked;
}
// ---------- v258: one way out for every "send to ChatGPT / Gemini" button ----------
const BRIDGE_OLD_TEXT = 'Bridge 5.0 आया है: Chrome में एक्सटेंशन का आइकन → Check Update दबाएँ। तब तक ChatGPT/Gemini के पुराने टैब बंद रखें';
const IS_EXE = /Electron\//.test(navigator.userAgent);
const SEND_PAGE = 'https://kushwahaboys.github.io/ssiro_yt_os/pc-engine/send.html';
const bridgeTabUrl = (target) => target === 'gemini' ? 'https://gemini.google.com/app' : 'https://chatgpt.com/';
// EXE 4.9 and newer: ChatGPT / Gemini open inside the app (03b-exe-ai-panel.js). Older EXE, or when Google refuses the
// sign-in there: the package goes to the normal Chrome, where he is signed in:
// 1) through the PC Engine on this PC (nothing to press), 2) without the engine through the clipboard (one press in Chrome).
async function exeBridgeSend(target, prompt, images = [], opts = {}) {
  images = (images || []).filter(d => typeof d === 'string' && d.startsWith('data:image/')).slice(0, 10);
  const pack = { target, prompt, images, code: opts.code || '', returnImages: Boolean(opts.returnImages) };
  rememberSentRefs(images).catch(() => {});
  if (opts.returnImages) { try { const tl = state.thumbLab; tl.sentFor = thumbTopicKey(tl); tl.sentAt = Date.now(); saveState(); } catch (e) {} }
  if (EXE_AI && !opts.viaChrome) { const r = await exePanelSend(target, prompt, images, opts); if (r.ok) return r; } // v259: inside the app
  const open = (hash) => window.open(`${SEND_PAGE}#${hash}&t=${target}`, '_blank', 'noopener,noreferrer');
  try {
    // the EXE passes /api/ calls on to the engine; an engine that is off or older answers with an error
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 8000);
    const r = await fetch('/api/bridge/put', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(pack), signal: ctl.signal }).finally(() => clearTimeout(t));
    const j = r.ok ? await r.json() : null;
    if (j?.id) { open(`e=${encodeURIComponent(j.id)}`); exeBridgeWatch(j.id); return { ok: true, via: 'engine' }; }
  } catch (e) {}
  try {
    const n = Array.from(crypto.getRandomValues(new Uint8Array(12)), x => x.toString(16).padStart(2, '0')).join('');
    await navigator.clipboard.writeText('SSIRO1:' + JSON.stringify({ n, ...pack }));
    open(`c=${n}`);
    return { ok: true, via: 'clip' };
  } catch (e) {}
  return { ok: false, via: 'none' };
}
// What happened in Chrome (sent or not, and the finished picture) comes back through the engine
async function exeBridgeWatch(id) {
  exeBridgeWatch.id = id;
  let end = Date.now() + 12 * 60000, miss = 0, opened = false;
  const born = Date.now();
  while (Date.now() < end && exeBridgeWatch.id === id && miss < 5) {
    await new Promise(r => setTimeout(r, 2500));
    let j = null;
    try { const r = await fetch('/api/bridge/back?id=' + encodeURIComponent(id)); j = r.ok ? await r.json() : null; } catch (e) {}
    if (!j) { miss++; continue; }
    miss = 0;
    if (!j.seen && !opened && Date.now() - born > 20000) { opened = true; showToast('⚠️ Chrome में पेज नहीं खुला। Chrome खोलकर Send दोबारा दबाएँ', 'error'); }
    for (const it of j.items || []) {
      if (it?.kind === 'result' && it.r) bridgeSendReport(it.r);
      if (it?.kind === 'thumbs' && Array.isArray(it.images)) { receiveReturnedThumbs(it.images); end = Math.min(end, Date.now() + 4 * 60000); }
      if (it?.kind === 'state' && it.state === 'no_bridge') showToast('⚠️ Chrome में SSIRO Bridge एक्सटेंशन नहीं मिला। खुले पेज पर तरीका लिखा है', 'error');
      if (it?.kind === 'state' && it.state === 'handed_old') { showToast(BRIDGE_OLD_TEXT, 'info'); return; }
    }
  }
}
// Text-only sends (SEO, chat). Resolves { ok, via, opened }: opened = the ChatGPT / Gemini tab is taken care of.
async function aiBridgeSend(target, prompt, images = [], opts = {}) {
  if (IS_EXE) { const r = await exeBridgeSend(target, prompt, images, opts); return { ...r, opened: r.ok }; }
  const alive = await bridgeAlive(), v = parseFloat(document.documentElement.dataset.ssiroBridgeVersion || '0');
  if (alive === false) return { ok: false, via: 'none', opened: false };
  const own = v >= 5; // 5.0 opens the right tab itself
  const ok = await sendToChromeBridgeExtension(target, prompt, images, { ...opts, openTab: own });
  return { ok, via: 'ext', opened: ok && own };
}
function bridgeSendToast(target, r, n) {
  const label = target === 'gemini' ? 'Gemini' : 'ChatGPT';
  if (r.via === 'panel') showToast(`${n ? `${n} फ़ोटो + ` : ''}पूरा prompt ${label} में भर रहा है`);
  else if (r.via === 'clip') showToast(`Chrome में खुले पेज पर "${label} में भेजें" दबाएँ${n ? ` · ${n} फ़ोटो + prompt` : ''}`);
  else if (r.via === 'engine') showToast(`${n ? `${n} फ़ोटो + ` : ''}पूरा prompt Chrome को दिया, वहाँ ${label} खुल रहा है`);
}

// v225: the extension reports what really happened in the ChatGPT / Gemini tab (photos attached, prompt length, sent or not)
window.addEventListener('message', (event) => {
  if (event.source !== window || event.data?.type !== 'SSIRO_SEND_RESULT') return;
  bridgeSendReport(event.data || {});
});
function bridgeSendReport(r) {
  const where = r.target === 'gemini' ? 'Gemini' : 'ChatGPT';
  const want = Number(r.files || 0), got = Number(r.attached ?? want);
  if (r.why === 'no_box') { showToast(`⚠️ ${where} का चैट बॉक्स नहीं मिला: वहाँ साइन इन करें, फिर prompt खुद जाएगा`, 'error'); return; }
  const textOk = !r.promptLen || Number(r.inBox || 0) >= Number(r.promptLen) * 0.9;
  if (r.sent && got >= want && textOk) showToast(`✅ ${where}: ${want} फ़ोटो + पूरा prompt (${r.promptLen || ''} अक्षर) भेजा`);
  else showToast(`⚠️ ${where}: ${got}/${want} फ़ोटो लगीं${textOk ? '' : ', prompt अधूरा'}${r.sent ? '' : ', Send नहीं दबा'} — वहीं जाँचें`, 'error');
}

// Listen for thumbnails returned back from the existing SSIRO Chrome Bridge Extension
window.addEventListener('message', (event) => {
  if (event.source !== window || !event.data) return;
  if (event.data.type === 'SSIRO_RETURN_THUMBNAILS' && Array.isArray(event.data.images)) receiveReturnedThumbs(event.data.images);
});
// Finished thumbnails from ChatGPT / Gemini go into the New slots only. A photo we sent as a reference
// (logo, face, topic photo) is thrown away, and nothing is marked Winner until the review or the creator picks one.
async function receiveReturnedThumbs(images, byHand = false) {
  const tl = state.thumbLab;
  // pictures made for an earlier topic (or a send over 2 hours old) are not put into this topic's slots
  if (!byHand && tl.sentFor && (tl.sentFor !== thumbTopicKey(tl) || Date.now() - (tl.sentAt || 0) > 2 * 3600000)) {
    showToast('ये थंबनेल पिछले टॉपिक के हैं — नए टॉपिक में नहीं डाले', 'info');
    return;
  }
  if (!Array.isArray(tl.slots)) tl.slots = [null, null, null];
  const own = await ownRefFps();
  const keep = [];
  let refs = 0;
  for (const img of images.slice(-6)) {
    const safeUrl = sanitizeImageUrl(img);
    if (!safeUrl) continue;
    const fp = await imgFingerprint(safeUrl);
    if (fp && own.some(o => fpNear(o, fp))) { refs++; continue; }
    if (fp && keep.some(k => fpNear(k.fp, fp))) continue;
    keep.push({ safeUrl, fp, code: (String(img?.label || '').match(/_([ABC])(?:_\d+)?\.jpg$/i) || [])[1] || '' });
  }
  // slot A holds the video's current thumbnail; it is filled only when there is none
  const aIsCurrent = Boolean(tl.handoffVideoId && sanitizeImageUrl(tl.slots[0]));
  const order = aIsCurrent ? [1, 2] : [1, 2, 0];
  let accepted = 0; const landed = [];
  // a picture sent again after a failed check replaces the slot that failed (the old one stays in its history)
  const fixFor = tl.refine && tl.refine.topic === thumbTopicKey(tl) ? (tl.refine.target || []).slice() : [];
  const ready = []; // v267: real photos into their plates; a picture that already stands in a slot does not come in once more
  for (const k of keep.slice(-order.length)) { if (await thumbTwinSlot(tl, k.safeUrl, -1)) { refs++; continue; } ready.push({ ...k, tiny: await picTiny(k.safeUrl), safeUrl: await thumbPlatesInto(tl, String(k.code || '').toUpperCase(), k.safeUrl) }); }
  ready.forEach(({ safeUrl, code, tiny }) => {
    let idx = fixFor.length ? fixFor.shift() : order.find(i => !sanitizeImageUrl(tl.slots[i]));
    if (idx === undefined) { idx = order[(tl.nextReturnSlot || 0) % order.length]; tl.nextReturnSlot = ((tl.nextReturnSlot || 0) + 1) % order.length; }
    thumbPutSlot(idx, safeUrl);
    tl.slotTiny = { ...(tl.slotTiny || {}), [idx]: tiny };
    tl.slotCodes = { ...(tl.slotCodes || {}), [idx]: String(code || '').toUpperCase() };
    accepted++;
    landed.push(idx);
  });
  if (accepted) { tl.arenaReview = null; tl.winnerSlot = null; if (tl.refine) tl.refine.target = fixFor; }
  try { saveState(); } catch (e) {}
  if (accepted) showToast(`${accepted} thumbnail(s) received${refs ? ` · ${refs} भेजी गई फ़ोटो छोड़ी` : ''}`);
  else if (refs) showToast(`भेजी गई ${refs} फ़ोटो वापस आई थीं, उन्हें Test में नहीं रखा`, 'info');
  if (accepted && state.activeTab === 'thumbnail') renderAll();
  if (landed.length) thumbAfterLanding(landed); // headline goes on in the real font, then the 100-point check runs by itself
}

// v260, phone: a picture he shared from the ChatGPT / Gemini app into SSIRO (sw.js keeps it) goes into the Test slots like on the PC
async function thumbTakeShared() {
  if (new URLSearchParams(location.search).get('shared') !== '1' || !window.caches) return;
  history.replaceState(null, '', location.pathname);
  const c = await caches.open('ssiro-share'), imgs = [];
  for (const k of await c.keys()) {
    try { imgs.push({ label: '', dataUrl: await thumbSlotDataUrl(await (await c.match(k)).blob()) }); } catch (e) {}
    await c.delete(k);
  }
  state.activeTab = 'thumbnail'; renderAll();
  if (imgs.length) await receiveReturnedThumbs(imgs, true); else showToast('तस्वीर नहीं मिली, दोबारा Share करें', 'error');
}

// ---------------------------------------------------------------------------
// MOBILE SEND SHEET: phones have no Chrome extension -> full prompt to clipboard
// + photos/typography image through the phone's share menu into the ChatGPT / Gemini app
// ---------------------------------------------------------------------------
function dataUrlToFile(dUrl, name) {
  const comma = dUrl.indexOf(',');
  const mime = (dUrl.slice(5, comma).split(';')[0]) || 'image/jpeg';
  if (mime.startsWith('font/')) {
    const bin0 = atob(dUrl.slice(comma + 1)); const a0 = new Uint8Array(bin0.length);
    for (let i = 0; i < bin0.length; i++) a0[i] = bin0.charCodeAt(i);
    return new File([a0], /\.ttf$/i.test(name) ? name : `${name}.ttf`, { type: mime });
  }
  const bin = atob(dUrl.slice(comma + 1));
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new File([arr], `${name}.${mime.includes('png') ? 'png' : 'jpg'}`, { type: mime });
}
// Reference thumbnails are never sent raw to the image AI: only their learned insights go into the prompt text.
function activeRefImage() { return null; }
// Brand font files for ChatGPT (sent as files through the Chrome Bridge on desktop)
function brandFontDataUrlsSync() {
  const bk = getBrandKit();
  if (!bk.enabled || !bk.sendFontFile) return [];
  return [...new Set([bk.hindiFont, bk.englishFont])].map(id => {
    const d = __fontFileCache[id];
    return d ? d.replace('data:font/ttf;base64,', `data:font/ttf;name=${fontMeta(id).file.split('/').pop()};base64,`) : null;
  }).filter(Boolean);
}
function collectThumbSendPack(vr, buildPrompt) {
  const tl = state.thumbLab;
  const fullP = buildPrompt(vr);
  const aiText = thumbTextMode(tl) === 'ai';
  const items = thumbSendDataUrls(tl, vr).map(x => [x.d, x.name]);
  const missingWiki = thumbPhotoUrls(tl).filter(u => !tl.wikiDataUrlCache?.[u]).length;
  return { fullP, aiText, items, missingWiki };
}
// why = what did not work (PC only); on a phone this sheet is the normal way
function openMobileAiSendSheet(target, vr, buildPrompt, why = '') {
  const label = target === 'gemini' ? 'Gemini' : 'ChatGPT';
  const pack = collectThumbSendPack(vr, buildPrompt);
  copyText(pack.fullP, 'पूरा Prompt कॉपी हो गया!');
  const appUrl = target === 'gemini' ? 'https://gemini.google.com/app' : 'https://chatgpt.com/';
  openModal(`${why ? '' : '📱 '}Send to ${label}`, `
    <div class="space-y-3 text-xs">${why ? `
      <div class="p-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-semibold">${escapeHtml(why)}</div>` : ''}
      <div class="p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-semibold">✅ Prompt copied · ${pack.fullP.length} chars</div>
      <div class="p-2.5 rounded-xl bg-[#F7F6F2] border border-warmborder space-y-1.5">
        <div class="font-bold text-ink">Headline text</div>
        <div class="grid grid-cols-2 gap-1.5">
          <button type="button" data-msend-mode="overlay" class="msend-mode-btn py-2 rounded-lg font-bold ${pack.aiText ? 'bg-white border border-warmborder text-ink' : 'bg-ink text-white'}">🔤 Real Font</button>
          <button type="button" data-msend-mode="ai" class="msend-mode-btn py-2 rounded-lg font-bold ${pack.aiText ? 'bg-ink text-white' : 'bg-white border border-warmborder text-ink'}">🤖 AI + Typography</button>
        </div>
        <p class="text-[10px] text-muted leading-snug">${pack.aiText ? '🔤 With typography' : '🔤 Real font in Arena'}</p>
      </div>
      ${why ? infoToggle('<ol><li>Chrome में chrome://extensions खोलें, Developer mode चालू करें</li><li>Load unpacked दबाकर chrome-bridge-extension फ़ोल्डर चुनें (पहले से है तो Reload दबाएँ)</li><li>यह पेज Reload करके Send दोबारा दबाएँ</li></ol>', 'Bridge जोड़ें') : infoToggle(`1. 📤 Share → ${label} ऐप चुनें (${pack.items.length} फ़ोटो)<br>2. Long-press in chat → Paste<br>3. बनी इमेज Arena में + Attach करें`, 'Steps')}
      ${pack.missingWiki > 0 ? `<div class="p-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-800">⚠️ ${pack.missingWiki} photo(s) not downloaded yet — retry or pick another</div>` : ''}
      <div class="grid grid-cols-2 gap-2">
        <button type="button" id="msendShareBtn" class="py-2.5 rounded-xl bg-crimson text-white font-bold ${pack.items.length ? '' : 'opacity-50'}">📤 Share (${pack.items.length})</button>
        <a href="${appUrl}" target="_blank" rel="noopener noreferrer" class="py-2.5 rounded-xl bg-ink text-white font-bold text-center">↗ Open ${label}</a>
        <button type="button" id="msendCopyBtn" class="py-2 rounded-xl bg-stone-100 text-ink font-bold">📋 Copy</button>
        <button type="button" id="msendSaveBtn" class="py-2 rounded-xl bg-stone-100 text-ink font-bold ${pack.items.length ? '' : 'opacity-50'}">⬇ Save Photos</button>
        ${target === 'chatgpt' && getBrandKit().enabled && getBrandKit().sendFontFile && pack.aiText ? `<button type="button" id="msendFontBtn" class="col-span-2 py-2 rounded-xl bg-white border border-warmborder text-ink font-bold">⬇ Font file (.ttf) — attach in ChatGPT</button>` : ''}
      </div>
      ${pack.items.length ? `<div class="grid grid-cols-4 gap-1.5">${pack.items.map(([d, n]) => `<div class="rounded-lg overflow-hidden border border-warmborder bg-stone-100"><img src="${dataUrlToBlobUrl(d)}" class="w-full h-14 object-cover" /><div class="text-[8px] text-muted px-1 truncate">${escapeHtml(n.replace(/^ssiro_\d+_/, '').replace(/_/g, ' '))}</div></div>`).join('')}</div>` : '<p class="text-[11px] text-muted">No photos — prompt only.</p>'}
    </div>
  `);
  document.querySelectorAll('.msend-mode-btn').forEach(b => b.addEventListener('click', () => {
    state.thumbLab.textMode = b.getAttribute('data-msend-mode'); state.thumbLab.textModeSet = true;
    saveState();
    openMobileAiSendSheet(target, vr, buildPrompt, why);
    if (state.activeTab === 'thumbnail') { const y = window.scrollY; renderAll(); window.scrollTo(0, y); }
  }));
  document.getElementById('msendCopyBtn')?.addEventListener('click', () => copyText(pack.fullP, 'Prompt कॉपी हो गया!'));
  document.getElementById('msendFontBtn')?.addEventListener('click', async () => {
    const files = await getBrandFontFiles();
    files.forEach((f, i) => setTimeout(() => { const a = document.createElement('a'); a.href = dataUrlToBlobUrl(f.dataUrl); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); }, i * 400));
    if (!files.length) showToast('Font file not found', 'error');
  });
  document.getElementById('msendShareBtn')?.addEventListener('click', async () => {
    if (!pack.items.length) { showToast('No photos — paste the prompt in the app', 'info'); return; }
    const files = pack.items.map(([d, n]) => dataUrlToFile(d, n));
    try {
      if (!navigator.share || (navigator.canShare && !navigator.canShare({ files }))) throw new Error('nosupport');
      try { navigator.clipboard?.writeText(pack.fullP).catch(() => {}); } catch (e) {}
      const withText = { files, text: pack.fullP, title: 'SSIRO Thumbnail' };
      await navigator.share(!navigator.canShare || navigator.canShare(withText) ? withText : { files, title: 'SSIRO Thumbnail' });
      showToast(`पूरा prompt कॉपी है — ${label} में लंबा दबाकर Paste करें`);
    } catch (e) {
      if (e?.name === 'AbortError') return;
      showToast('Browser cannot share photos — save and attach', 'error');
    }
  });
  document.getElementById('msendSaveBtn')?.addEventListener('click', () => {
    pack.items.forEach(([d, n], i) => setTimeout(() => {
      const a = document.createElement('a');
      a.href = dataUrlToBlobUrl(d); a.download = dataUrlToFile(d, n).name;
      document.body.appendChild(a); a.click(); a.remove();
    }, i * 350));
    showToast(`Saving ${pack.items.length} photos…`);
  });
}

// ============================================================================
// CLEAN ENGINE — "काम पूरा → साफ़": removes OUR work data, never YouTube data
// KEEP: channels, videos & stats, analytics, OAuth, API keys, settings, expression bank, impact history,
//       and the saved work of tools removed in v272 (see RETIRED TOOLS in js/01-state-sync.js)
// CLEAN: thumbnail drafts/slots/photos, SEO drafts, chat & logs, caches
// ============================================================================
function lightThumbUrl(vid) {
  const u = vid?.thumbUrl || '';
  if (String(u).startsWith('data:') && vid.id && !/^(custom|vid_|studio_)/.test(vid.id)) return `https://i.ytimg.com/vi/${vid.id}/hqdefault.jpg`;
  return String(u).length > 300000 ? '' : u;
}
function cleanBytes(o) { try { return new Blob([JSON.stringify(o ?? null)]).size; } catch (e) { return 0; } }
function fmtBytes(b) { return b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
function allVideoLists() { return [state.videos || [], ...(state.savedChannels || []).map(c => c.videos || [])]; }
// Own videos never open on the watch page or play inside the app (own plays can hurt the channel): they open in YouTube Studio.
const isYtId = (id) => /^[\w-]{11}$/.test(String(id || ''));
function isOwnVideoId(id) { return isYtId(id) && allVideoLists().some(l => l.some(v => v && v.id === id)); }
function studioVideoUrl(id) { return isYtId(id) ? `https://studio.youtube.com/video/${encodeURIComponent(id)}/edit` : ''; }
function ytOpenUrl(id, type) { if (!isYtId(id)) return ''; return isOwnVideoId(id) ? studioVideoUrl(id) : (type === 'Short' ? `https://www.youtube.com/shorts/${id}` : `https://www.youtube.com/watch?v=${id}`); }
function ytOpenLabel(id) { return isOwnVideoId(id) ? 'Studio' : 'YouTube'; }
const SEO_WORK_FIELDS = ['optimizedTitle', 'optimizedDescription', 'optimizedTags', 'optimizedHashtags', 'aiSuggestedTitle', 'aiSuggestedDescription', 'titleSet'];
const THUMB_WORK_FIELDS = ['manualTitle', 'docName', 'docText', 'detected', 'researchInsights', 'hooksPreview', 'titleAI', 'customLockedHook', 'concepts', 'variants', 'generatedImages', 'slots', 'slotsRaw', 'slotTiny', 'plates', 'plateBy', 'slotsComposed', 'textSide', 'slotHistory', 'slotFuture', 'slotFrom', 'aiRuns', 'refine', 'sideTried', 'lastSide', 'autoStatus', 'handoffVideoId', 'handoffBanner', 'handoffProgress', 'arenaReview', 'wikiQuery', 'photoSearchStatus', 'wikiImages', 'selectedWikiUrls', 'wikiDataUrlCache', 'opponentPhoto', 'opponentAiPrompt', '_lastPromptCtx', 'deepBrief', 'titleCheck', 'linkSource', 'aiSummary', 'docSig', 'topicCard'];
function hasSeoDraft(v) {
  if (!v) return false;
  const same = (a, b) => String(a || '').trim() === String(b || '').trim();
  const sameArr = (a, b) => JSON.stringify((a || []).map(x => String(x).trim())) === JSON.stringify((b || []).map(x => String(x).trim()));
  return Boolean((v.optimizedTitle && !same(v.optimizedTitle, v.title)) || (v.optimizedDescription && !same(v.optimizedDescription, v.description))
    || (v.optimizedTags?.length && !sameArr(v.optimizedTags, v.tags)) || (v.optimizedHashtags?.length && !sameArr(v.optimizedHashtags, v.hashtags))
    || v.aiSuggestedTitle || v.aiSuggestedDescription);
}
function seoLooksApplied(v) {
  if (!v?.optimizedTitle || !state.fixHistory?.[v.id]?.seoFixed) return false;
  const same = (a, b) => String(a || '').trim() === String(b || '').trim();
  return same(v.optimizedTitle, v.title) && (!v.optimizedDescription || same(v.optimizedDescription, v.description));
}
function measureWork(scope) {
  const tl = state.thumbLab;
  if (scope === 'thumbnail') return cleanBytes(Object.fromEntries(THUMB_WORK_FIELDS.map(f => [f, tl[f]]))) + cleanBytes(state.customThumbPreview) + allVideoLists().flat().reduce((n, v) => n + (String(v.thumbUrl || '').startsWith('data:') ? v.thumbUrl.length : 0), 0);
  if (scope === 'seo') return allVideoLists().flat().reduce((n, v) => n + cleanBytes(SEO_WORK_FIELDS.map(f => v[f])) - 60, 0) + cleanBytes([state.abTitles, state.chapterPinResult, state.playlistClusters, state.seoPushSuccess]);
  return cleanBytes([state.repurposeResult, state.chatMessages, state.logs, state.fullAuditReport, state.clipperLab?.storyboards, state.clipperLab?.customTranscript, state.pcEngine?.jobLogs]);
}
function clearThumbWork({ removeFace = false } = {}) {
  const tl = state.thumbLab;
  const before = measureWork('thumbnail');
  THUMB_WORK_FIELDS.forEach(f => { delete tl[f]; });
  Object.assign(tl, { sense: null, finals: {}, aiSummary: '', autoSetupDone: false, autoSetupKey: '', docAutoKey: '', resultsFor: '', resultsAt: 0, personSceneContext: null, manualTitle: '', docName: '', docText: '', detected: null, researchInsights: null, hooksPreview: [], lockedHookIdx: 'all', hookLocked: false, intentAuto: '', intentLock: false, intent: 'auto', formatLock: false, activeVar: 'A', customLockedHook: '', concepts: [], selectedConceptIdx: 0, regenCount: 0, variants: [], generatedImages: {}, slots: [null, null, null], winnerSlot: null, handoffVideoId: null, handoffBanner: '', arenaReview: null, wikiQuery: '', photoSearchStatus: '', wikiImages: [], selectedWikiUrls: [], wikiDataUrlCache: {}, photoMeta: {}, photoMissing: [], photoSubjects: [], photoTopicKey: '', opponentPhoto: null, opponentAiPrompt: '', deepBrief: null, titleAI: null, linkSource: null, lastWorkAt: 0, doneAt: 0 });
  if (removeFace) tl.hostPhoto = null;
  state.customThumbPreview = null;
  allVideoLists().flat().forEach(v => { if (String(v.thumbUrl || '').startsWith('data:')) v.thumbUrl = lightThumbUrl(v); });
  freeBlobCache();
  return before;
}
const THUMB_RUN = { busy: false }; // true while a Create run is writing new ideas
// Which topic the Thumbnail Lab results belong to (title typed, document, or picked video)
function thumbTopicKey(tl = state.thumbLab) {
  if (tl.inputMode === 'video') return `video:${state.selectedVideoId || ''}`;
  // a document is its own topic: the file decides, never a title left in the box from before
  if (tl.inputMode === 'doc') return `doc:${String(tl.docSig || tl.docName || '').trim()}`;
  return `${tl.inputMode || 'title'}:${String(tl.manualTitle || '').trim() || String(tl.docName || '').trim()}`;
}
function thumbHasResults(tl = state.thumbLab) {
  return Boolean(tl.aiSummary || tl.deepBrief || tl.titleAI || tl.concepts?.length || tl.variants?.length || tl.hooksPreview?.length || (tl.wikiImages || []).length || (tl.photoMissing || []).length || (tl.slots || []).some(Boolean));
}
// New topic = the old topic's results go away. Only what the creator typed / picked now stays
// (title, own brief, document, face, style settings, and own photos added after the last Create).
function dropThumbResults(tl = state.thumbLab) {
  const since = tl.resultsAt || 0;
  const keepOwn = (tl.wikiImages || []).filter(w => w.source === 'My photo' && (w.addedAt || 0) > since);
  const keepUrls = new Set(keepOwn.map(w => w.url));
  const cache = {}; keepUrls.forEach(u => { if (tl.wikiDataUrlCache?.[u]) cache[u] = tl.wikiDataUrlCache[u]; });
  ['slotsRaw', 'slotTiny', 'plates', 'plateBy', 'slotsComposed', 'textSide', 'slotHistory', 'slotFuture', 'slotFrom', 'aiRuns', 'refine', 'sideTried', 'lastSide', 'autoStatus', 'slotCodes', 'handoffVideoId', 'handoffProgress', '_lastPromptCtx'].forEach(f => { delete tl[f]; });
  if (tl.docAutoKey && tl.inputMode !== 'doc') tl.docText = '';
  Object.assign(tl, {
    aiSummary: '', deepBrief: null, titleAI: null, sense: null, finals: {}, linkSource: tl.linkSource && thumbLinkVideoId(tl.manualTitle) === tl.linkSource.id ? tl.linkSource : null,
    detected: null, researchInsights: null, hooksPreview: [], customLockedHook: '', hookLocked: false, lockedHookIdx: 'all',
    concepts: [], selectedConceptIdx: 0, regenCount: 0, variants: [], activeVar: 'A', generatedImages: {}, slots: [null, null, null], winnerSlot: null,
    arenaReview: null, handoffBanner: '', autoSetupDone: false, autoSetupKey: '', docAutoKey: '', intentAuto: '', personSceneContext: null,
    wikiQuery: '', photoSearchStatus: '', wikiImages: keepOwn, selectedWikiUrls: (tl.selectedWikiUrls || []).filter(u => keepUrls.has(u)), wikiDataUrlCache: cache,
    photoMeta: {}, photoMissing: [], photoSubjects: [], photoTopicKey: '', opponentPhoto: null, opponentAiPrompt: '',
    story: null, faceFor: '', pinBy: {}, repickBy: {}, expressionOverride: 'auto', expressionAuto: '', bpPick: {}, bpLocks: null, colorPair: 'auto', resultsFor: '', resultsAt: 0, doneAt: 0, topicCard: null
  });
}
// Called before the Thumbs tab is drawn: finished work (pushed live) or a changed topic starts clean
function thumbFreshCheck(tl = state.thumbLab) {
  // the app no longer writes its own summary into the brief box; clear one left from before
  if (tl.docAutoKey && tl.inputMode !== 'doc') { tl.docText = ''; tl.docAutoKey = ''; }
  if (tl.doneAt) { clearThumbWork(); return true; }
  if (!thumbHasResults(tl)) return false;
  if (!tl.resultsFor) {
    // older saves: results made for another title than the one in the box now
    const typed = String(tl.manualTitle || tl.docName || '').trim();
    if (tl.inputMode !== 'video' && tl.autoSetupKey && tl.autoSetupKey !== typed && !(tl.linkSource && tl.autoSetupKey === tl.linkSource.title)) { dropThumbResults(tl); return true; }
    tl.resultsFor = thumbTopicKey(tl); tl.resultsAt = tl.resultsAt || Date.now();
    return false;
  }
  if (tl.resultsFor !== thumbTopicKey(tl)) { dropThumbResults(tl); return true; }
  return false;
}
function clearSeoWork(mode = 'video', videoId = null) {
  const before = measureWork('seo');
  let n = 0;
  allVideoLists().forEach(list => list.forEach(v => {
    const hit = mode === 'all' || (mode === 'video' && v.id === videoId) || (mode === 'applied' && seoLooksApplied(v));
    if (hit && hasSeoDraft(v)) { SEO_WORK_FIELDS.forEach(f => { delete v[f]; }); n++; }
  }));
  if (mode !== 'applied') { state.abTitles = []; state.chapterPinResult = null; state.seoPushSuccess = null; state.seoToggles = { beforeDesc: false, beforeTags: false, afterDesc: false, afterTags: false }; }
  if (mode === 'all') state.playlistClusters = [];
  return { freed: Math.max(0, before - measureWork('seo')), videos: n };
}
function clearOtherWork() {
  const before = measureWork('other');
  Object.assign(state, { repurposeResult: null, fullAuditReport: null, logs: [] });
  try { __sxStore = {}; localStorage.removeItem(SX_STORE_KEY); } catch (e) {}
  state.chatMessages = (state.chatMessages || []).slice(0, 1);
  if (state.clipperLab) { state.clipperLab.storyboards = {}; state.clipperLab.customTranscript = ''; state.clipperLab.previewRange = null; }
  if (state.pcEngine) state.pcEngine.jobLogs = [];
  const cut = Date.now() - 60 * 86400000;
  Object.keys(state.fixHistory || {}).forEach(k => { const r = state.fixHistory[k]; const t = new Date(r?.fixedAt || r?.date || Date.now()).getTime(); if (t >= cut) return; if (getVideoFixStatus(null, r).verdict === 'improved') { r.dailySnapshots = []; if (r.impact) r.impact.daily = []; r.cycles = []; } else delete state.fixHistory[k]; });
  return before;
}
function freeBlobCache() { try { __blobUrlCache.forEach(u => URL.revokeObjectURL(u)); __blobUrlCache.clear(); } catch (e) {} }
async function purgeOldSwCaches() {
  try { const keep = 'ssiro-yt-os-'; const ks = await caches.keys(); const cur = ks.filter(k => k.startsWith(keep)).sort().pop(); await Promise.all(ks.filter(k => k !== cur).map(k => caches.delete(k))); } catch (e) {}
}
// Auto-sense: runs at start-up and after YouTube sync. Only removes data that is provably finished or stale.
function autoSenseClean({ silent = false } = {}) {
  if (state.autoClean === false) return null;
  let freed = 0; const done = [];
  allVideoLists().flat().forEach(v => { if (String(v.thumbUrl || '').startsWith('data:')) { freed += v.thumbUrl.length; v.thumbUrl = lightThumbUrl(v); } });
  const seo = clearSeoWork('applied');
  if (seo.videos) { freed += seo.freed; done.push(`${seo.videos} applied SEO drafts`); }
  if (state.seoPushSuccess && Date.now() - new Date(state.seoPushSuccess.at || state.seoPushSuccess.time || 0).getTime() > 86400000) state.seoPushSuccess = null;
  const tl = state.thumbLab;
  // only a thumbnail already pushed live is cleared; unfinished work is never wiped for age
  if (tl.doneAt && Date.now() - tl.doneAt > 30 * 60000) { freed += clearThumbWork(); done.push('published thumbnail draft'); }
  const sel = new Set(tl.selectedWikiUrls || []);
  Object.keys(tl.wikiDataUrlCache || {}).forEach(k => { if (!sel.has(k)) { freed += tl.wikiDataUrlCache[k].length; delete tl.wikiDataUrlCache[k]; } });
  state.lastAutoCleanAt = Date.now();
  if (freed > 2048 || done.length) {
    saveState();
    if (!silent && done.length) showToast(`🧹 Auto-clean: ${fmtBytes(freed)} freed`);
    addLog('Clean Engine', `Auto-clean freed ${fmtBytes(freed)}${done.length ? ' — ' + done.join(', ') : ''}`, 'emerald');
  }
  return { freed, done };
}
function openCleanConfirm(scope) {
  const v = getSelectedVideo();
  const cfg = {
    thumbnail: { title: '🧹 Clear thumbnail work', remove: ['Title/document, concepts, A/B/C variants', 'Arena slot images', 'Web photos', 'Saved thumbnail images (YouTube link kept)'], keep: ['Expression bank & font settings', 'YouTube channel, videos, stats', 'API keys & login'], extra: `<label class="flex items-center gap-2 text-[11px] font-semibold"><input type="checkbox" id="cleanFaceCb" class="rounded"> Also remove my face photo (IMAGE #1)</label>` },
    seo: { title: '🧹 Clear SEO work', remove: [`${v ? `"${escapeHtml(String(v.title).slice(0, 40))}"` : 'selected video'} title/description/tag drafts`, 'A/B titles, chapters, push report'], keep: ['Live YouTube title/description/tags', 'Views, CTR, stats', '14-day impact records'], extra: `<label class="flex items-center gap-2 text-[11px] font-semibold"><input type="checkbox" id="cleanSeoAllCb" class="rounded"> Clear SEO drafts of all videos</label>` },
    fresh: { title: '✨ पूरा ऐप फ्रेश करें', remove: ['थंबनेल और सभी वीडियो के SEO ड्राफ़्ट', 'चैट हिस्ट्री, लॉग, Clipper के पुराने लॉग', 'पुराना ऐप cache और 60 दिन से पुराना Impact रिकॉर्ड'], keep: ['YouTube चैनल, सारे वीडियो, आँकड़े, Analytics', 'API keys, लॉगिन, सभी सेटिंग', 'Expression Bank'], extra: '' }
  }[scope];
  openModal(cfg.title, `
    <div class="space-y-3 text-xs">
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div class="p-3 rounded-xl bg-red-50 border border-red-200"><div class="font-extrabold text-crimson mb-1">🗑️ Removed</div><ul class="list-disc pl-4 space-y-0.5 text-ink">${cfg.remove.map(x => `<li>${x}</li>`).join('')}</ul></div>
        <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200"><div class="font-extrabold text-emerald-700 mb-1">🔒 Kept</div><ul class="list-disc pl-4 space-y-0.5 text-ink">${cfg.keep.map(x => `<li>${x}</li>`).join('')}</ul></div>
      </div>
      ${cfg.extra}
      <p class="text-[10px] text-muted">This can't be undone.</p>
      <button type="button" id="cleanGoBtn" class="w-full py-2.5 rounded-xl font-bold text-white bg-gradient-to-r from-emerald-600 to-teal-600">${scope === 'fresh' ? '✨ Fresh start' : '✅ Clear'}</button>
    </div>`);
  document.getElementById('cleanGoBtn')?.addEventListener('click', async () => {
    let freed = 0;
    if (scope === 'thumbnail') freed = clearThumbWork({ removeFace: document.getElementById('cleanFaceCb')?.checked });
    else if (scope === 'seo') freed = clearSeoWork(document.getElementById('cleanSeoAllCb')?.checked ? 'all' : 'video', v?.id).freed;
    else {
      freed = clearThumbWork() + clearSeoWork('all').freed + clearOtherWork();
      freeBlobCache();
      await purgeOldSwCaches();
    }
    saveState();
    closeModal();
    if (scope === 'fresh') { showToast(`✨ ${fmtBytes(freed)} freed — reloading…`); setTimeout(() => location.reload(), 900); return; }
    renderAll();
    showToast(`🧹 Cleaned — ${fmtBytes(freed)} freed`);
  });
}
function renderCleanCard(scope) {
  const bytes = measureWork(scope);
  const v = getSelectedVideo();
  const isThumb = scope === 'thumbnail';
  const done = isThumb ? Boolean(state.thumbLab.doneAt) : Boolean((state.seoPushSuccess && v && state.seoPushSuccess.videoId === v.id) || seoLooksApplied(v));
  const hasWork = isThumb ? Boolean(state.thumbLab.manualTitle || state.thumbLab.concepts?.length || state.thumbLab.slots?.some(Boolean) || bytes > 4096) : Boolean(hasSeoDraft(v) || state.abTitles?.length || state.chapterPinResult);
  return `
    <div class="clean-card flex justify-end">
      <button type="button" data-clean-scope="${scope}" title="${isThumb ? 'Thumbnail' : 'SEO'} drafts · ${fmtBytes(bytes)}" class="clean-open-btn px-4 py-2 rounded-xl text-xs font-bold ${done ? 'bg-emerald-600 text-white' : 'bg-white border border-warmborder text-ink'} active:scale-95 transition ${hasWork ? '' : 'opacity-40 pointer-events-none'}">${done ? '✅' : '🧹'} Clean Up</button>
    </div>`;
}
function renderAppHealthCard() {
  const parts = [['🖼️ Thumbnail', measureWork('thumbnail')], ['🔎 SEO', measureWork('seo')], ['📝 Other · Logs', measureWork('other')]];
  const yt = cleanBytes(state.savedChannels) + cleanBytes(state.videos);
  const work = parts.reduce((n, p) => n + p[1], 0);
  return `
    <div class="bento-card p-3 sm:p-4 flex flex-wrap items-center gap-2">
      <h2 class="text-sm font-bold text-ink mr-auto whitespace-nowrap" title="Drafts ${fmtBytes(work)} · YouTube data ${fmtBytes(yt)}">✨ Health <span class="hidden sm:inline text-[11px] font-semibold text-muted">${fmtBytes(work)}</span></h2>
      <label class="shrink-0 flex items-center gap-1 text-[11px] font-bold text-ink cursor-pointer"><input type="checkbox" id="autoCleanCb" ${state.autoClean !== false ? 'checked' : ''} class="rounded"> Auto</label>
      <button type="button" id="runAutoCleanNowBtn" class="shrink-0 whitespace-nowrap px-2.5 sm:px-3 py-2 rounded-xl text-xs font-bold bg-white border border-warmborder text-ink">🧹 Clean</button>
      <button type="button" data-clean-scope="fresh" class="clean-open-btn shrink-0 whitespace-nowrap px-2.5 sm:px-3 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600">✨ Fresh</button>
    </div>`;
}

const AI_ICONS = {
  claude: '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l1.6 6.2L19.8 6l-4.3 4.7L22 12l-6.5 1.3 4.3 4.7-6.2-2.2L12 22l-1.6-6.2L4.2 18l4.3-4.7L2 12l6.5-1.3L4.2 6l6.2 2.2z"/></svg>',
  chatgpt: '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3.5l7.4 4.25v8.5L12 20.5l-7.4-4.25v-8.5z"/><path d="M12 8v8M8.5 10l7 4M15.5 10l-7 4"/></svg>',
  gemini: '<svg class="w-4 h-4" viewBox="0 0 24 24"><defs><linearGradient id="aiGemG" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop stop-color="#4285F4"/><stop offset=".5" stop-color="#9B72CB"/><stop offset="1" stop-color="#D96570"/></linearGradient></defs><path d="M12 2c0 5.5 4.5 10 10 10-5.5 0-10 4.5-10 10 0-5.5-4.5-10-10-10 5.5 0 10-4.5 10-10z" fill="url(#aiGemG)"/></svg>',
  copy: '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>'
};
// v232: Gemini / ChatGPT buttons are icon-only everywhere (the static sidebar ones get their icon here)
try { const fill = () => document.querySelectorAll('[data-ai-ico]').forEach(b => { if (!b.firstElementChild) b.innerHTML = AI_ICONS[b.getAttribute('data-ai-ico')] || ''; }); if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fill); else fill(); } catch (e) {}
function infoToggle(html, label = 'कैसे इस्तेमाल करें') {
  const key = 'info_' + String(html).replace(/<[^>]+>/g, '').slice(0, 24).replace(/[^\w\u0900-\u097F]+/g, '_');
  return (typeof helpToggle === 'function') ? helpToggle(key, html, label === 'Help' ? 'कैसे इस्तेमाल करें' : label)
    : `<details class="ssiro-help"><summary><span class="ssiro-help-ico">?</span><span>${label}</span></summary><div class="ssiro-help-body">${html}</div></details>`;
}

function launchPaidBridge(target, video = getSelectedVideo(), purpose = 'Full Diagnosis & SEO Fix') {
  // SEO from ChatGPT/Gemini also needs the full transcript: read it first, then he taps again (the browser only opens a tab on a tap)
  if (/SEO/i.test(purpose) && video?.id && !/^(custom|studio_)/.test(video.id) && !window.__seoTr?.[video.id]) {
    showToast('📄 Reading the video transcript first…', 'info');
    ensureSeoTranscript(video, { onStatus: (t) => showToast(t, 'info') }).then(tr => showToast(tr ? '✅ Transcript ready — tap the button again' : '📄 Transcript needed — no captions found. Open Review Fix and tap 📋 to paste it', tr ? 'success' : 'error'));
    return;
  }
  const prompt = buildBridgePrompt(video, purpose);
  aiBridgeSend(target, prompt).then(r => {
    if (r.via !== 'clip') copyText(prompt, r.ok ? 'Full video context sent' : `Full video context copied! Paste into ${target === 'gemini' ? 'Gemini' : 'ChatGPT'}`);
    bridgeSendToast(target, r, 0);
    if (!r.opened) window.open(bridgeTabUrl(target), '_blank', 'noopener,noreferrer');
  });
  addLog('Paid Bridge', `Dispatched context for "${String(video?.title || 'Custom topic').slice(0,28)}..." → ${target === 'gemini' ? 'My Gemini' : 'My ChatGPT'}`, 'ink');
}

function openPasteApplyModal(video = getSelectedVideo()) {
  if (!video) return;
  openModal('Paste AI Output', `
    
    <div class="space-y-3">
      <div>
        <label class="text-xs font-semibold block mb-1">New Optimized Title</label>
        <input id="pasteNewTitle" type="text" value="${escapeHtml(video.optimizedTitle)}" class="w-full px-3 py-2 text-xs border border-warmborder rounded-xl focus:outline-none focus:border-ink" />
      </div>
      <div>
        <label class="text-xs font-semibold block mb-1">New SEO Description &amp; Chapters</label>
        <textarea id="pasteNewDesc" rows="4" class="w-full px-3 py-2 text-xs border border-warmborder rounded-xl focus:outline-none focus:border-ink">${escapeHtml(video.optimizedDescription)}</textarea>
      </div>
      <div>
        <label class="text-xs font-semibold block mb-1">New Tags (comma-separated)</label>
        <input id="pasteNewTags" type="text" value="${escapeHtml((video.optimizedTags || video.tags || []).join(', '))}" class="w-full px-3 py-2 text-xs border border-warmborder rounded-xl focus:outline-none focus:border-ink" />
      </div>
      <div class="flex justify-end gap-2 pt-2">
        <button id="cancelPasteBtn" class="px-3.5 py-2 rounded-xl text-xs font-semibold bg-stone-100 hover:bg-stone-200">Cancel</button>
        <button id="confirmPasteApplyBtn" class="px-4 py-2 rounded-xl text-xs font-semibold bg-crimson text-white hover:bg-red-600">Save &amp; Apply Fix</button>
      </div>
    </div>
  `);
  document.getElementById('cancelPasteBtn').addEventListener('click', closeModal);
  document.getElementById('confirmPasteApplyBtn').addEventListener('click', () => {
    video.optimizedTitle = document.getElementById('pasteNewTitle').value.trim() || video.optimizedTitle;
    video.optimizedDescription = document.getElementById('pasteNewDesc').value.trim() || video.optimizedDescription;
    video.optimizedTags = document.getElementById('pasteNewTags').value.split(',').map(s => s.trim()).filter(Boolean);
    // a background sync can replace the video object while this window is open: push what was pasted here
    const live = state.videos.find(x => x.id === video.id);
    if (live && live !== video) ['optimizedTitle', 'optimizedDescription', 'optimizedTags'].forEach(k => { if (video[k] != null) live[k] = video[k]; });
    applyFixToYouTube(video.id);
    closeModal();
  });
}

// ============================================================================
// REAL YOUTUBE OAUTH UPDATE (WITH SAFE DEMO FALLBACK)
// ============================================================================
// YouTube counts all tags together (max 500 characters; a tag with a space counts 2 more for its quotes, plus a comma).
// v231: a tag is never cut in the middle — a whole tag that does not fit is left out instead.
function trimTagsForYouTube(tags = [], maxTotalChars = 450, maxCount = 15) {
  const cleaned = (typeof deStuffTags === 'function' ? deStuffTags(tags) : tags).map(raw => String(raw || '').replace(/[<>,]/g, ' ').replace(/\s+/g, ' ').trim());
  const out = [], seen = new Set();
  let total = 0;
  for (const t of cleaned) {
    if (!t || t.length > 100 || seen.has(t.toLowerCase())) continue;
    const cost = t.length + (/\s/.test(t) ? 2 : 0) + 1;
    if (total + cost > maxTotalChars) continue; // a shorter tag later may still fit
    out.push(t); seen.add(t.toLowerCase()); total += cost;
    if (out.length >= maxCount) break;
  }
  return out;
}

// v232: one way to put a thumbnail on YouTube (SEO push and Thumbnail Lab both use it)
async function ytSetThumbnail(v, dataUrl) {
  try { if (typeof ensureFreshToken === 'function') await ensureFreshToken(); } catch (e) {}
  const blob = await ytThumbBlob(dataUrl);
  const res = await fetch(`https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${encodeURIComponent(v.id)}&uploadType=media`, {
    method: 'POST', ssiroLane: 'manual',
    headers: { 'Authorization': `Bearer ${state.oauth.accessToken}`, 'Content-Type': blob.type || 'image/png' },
    body: blob
  });
  if (res.status === 401) { state.oauth.connected = false; state.oauth.accessToken = ''; saveState(); throw new Error('OAuth token expired (401) — reconnect Google Auth'); }
  if (!res.ok) { const j = await res.json().catch(() => ({})); throw new Error(j?.error?.message || `Thumbnails API ${res.status}`); }
  SSIRO_THUMB_MEM[v.id] = dataUrl; // Fix reads this to match the SEO to it
  v.thumbUrl = lightThumbUrl({ ...v, thumbUrl: dataUrl });
  state.thumbLab.doneAt = Date.now();
  rescanThumbAfterUpload(v, dataUrl);
  return true;
}
async function applyFixToYouTube(videoId, opts = {}) {
  const v = state.videos.find(x => x.id === videoId);
  if (!v) return false;
  const beforeSnap = {
    title: v.title,
    ctr: v.ctr,
    views: v.views,
    avgRetention: v.avgRetention,
    healthScore: v.healthScore,
    description: v.description || ''
  };
  const safeTitle = seoTrimTitle(String(v.optimizedTitle || v.title || '').replace(/[<>]/g, ''));
  const safeDesc = seoTrimDesc(String(v.optimizedDescription || v.description || '').replace(/[<>]/g, ''), 5000);
  const safeTags = trimTagsForYouTube(v.optimizedTags?.length ? v.optimizedTags : (v.tags || []));
  if (!safeTitle) { showToast('Title cannot be empty!', 'error'); return false; }

  const isRealVideo = Boolean(v.id && !v.id.startsWith('vid_') && !v.id.startsWith('studio_') && !v.id.startsWith('custom'));
  const pushLock = getVideoFixLock(v);
  const stageLeft = fixStageLeft(v);
  const stageOk = (opts.newThumbnailDataUrl && pushLock.st?.inCooldown && !state.fixHistory?.[v.id]?.thumbFixed) || stageLeft === 'seo';
  if (pushLock.locked && !stageOk && !opts.allowLocked) { showToast(stageLeft === 'thumb' ? 'SEO पहले ही लग चुका है — अब नया थंबनेल जोड़ें' : pushLock.reason, 'info'); return false; }
  const isLivePush = Boolean(state.oauth.connected && state.oauth.accessToken && isRealVideo);

  if (!isLivePush) {
    showToast('⚠️ Sign in to YouTube to push changes', 'error');
    openChannelConnectModal();
    return false;
  }

  const prevTagsNorm = JSON.stringify((v.tags || []).map(x => String(x).trim()));
  const nextTagsNorm = JSON.stringify(safeTags.map(x => String(x).trim()));
  const hasSeoChange = safeTitle !== String(v.title || '').trim() || safeDesc !== String(v.description || '').trim() || nextTagsNorm !== prevTagsNorm;
  const hasNewThumb = Boolean(opts.newThumbnailDataUrl && sanitizeImageUrl(opts.newThumbnailDataUrl));
  if (!hasSeoChange && !hasNewThumb && !opts.pinnedComment) {
    showToast('YouTube पर यही title, description और tags पहले से हैं — push की ज़रूरत नहीं', 'info'); // v232: no modal reopen, no new AI run
    return false;
  }

  // same completeness rule as Daily Fix: nothing half-written goes live
  const touchedBefore = Boolean(state.fixHistory?.[v.id]?.seoFixed);
  if (hasSeoChange && typeof seoCompleteness === 'function') {
    const chk = seoCompleteness({ title: safeTitle, description: safeDesc, tags: safeTags, kind: v.type === 'Short' ? 'short' : 'long', prev: touchedBefore ? '' : (v.description || '') });
    if (!chk.ok) { showToast(`⛔ अधूरा — YouTube पर नहीं लगाया: ${chk.missing.join(' · ')}`, 'error'); addLog('SEO check', `${String(v.title).slice(0, 50)}: ${chk.missing.join('; ')}`, 'crimson'); return false; }
  }
  opts.__prevOwn = touchedBefore ? '' : (v.description || '');
  if (hasSeoChange && typeof metaPolicyCheck === 'function') {
    if (typeof deStuffTags === 'function') { const ds = deStuffTags(safeTags); safeTags.length = 0; safeTags.push(...ds); }
    const pc = metaPolicyCheck({ title: safeTitle, description: safeDesc, tags: safeTags, oldTitle: v.title, oldDesc: v.description, transcript: v.transcript || '', otherTitles: (state.videos || []).filter(x => x.id !== v.id).map(x => x.title), chId: state.selectedChannel });
    if (!pc.ok) { showToast(`⛔ YouTube पॉलिसी जाँच में रुका: ${pc.issues[0]}`, 'error'); addLog('Policy check', `${v.title.slice(0, 50)}: ${pc.issues.join('; ')}`, 'crimson'); return false; }
  }
  if (typeof metaLockTake === 'function' && !metaLockTake(v.id, 'SEO')) { showToast('यह वीडियो अभी Upload Autopilot बदल रहा है — थोड़ी देर बाद', 'info'); return false; }
  try { return await applyFixToYouTubeLocked(v, { opts, beforeSnap, safeTitle, safeDesc, safeTags, hasSeoChange, hasNewThumb }); }
  finally { if (typeof metaLockFree === 'function') metaLockFree(v.id); }
}
async function applyFixToYouTubeLocked(v, { opts, beforeSnap, safeTitle, safeDesc, safeTags, hasSeoChange, hasNewThumb }) {
  let ytSnippet = null;
  let seoUpdatedNow = false;
  if (hasSeoChange) {
    try {
      const snippetBody = {
        title: safeTitle,
        description: safeDesc,
        tags: safeTags,
        categoryId: v.categoryId || '27'
      };
      if (v.defaultLanguage) snippetBody.defaultLanguage = v.defaultLanguage;
      if (v.defaultAudioLanguage) snippetBody.defaultAudioLanguage = v.defaultAudioLanguage;
      const res = await fetch('https://www.googleapis.com/youtube/v3/videos?part=snippet', {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${state.oauth.accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: v.id, snippet: snippetBody })
      });
      if (res.status === 401) {
        state.oauth.connected = false;
        state.oauth.accessToken = '';
        saveState();
        throw new Error('OAuth token expired (401) — reconnect Google Auth');
      }
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson?.error?.message || `YouTube API ${res.status}`);
      }
      const ytResp = await res.json().catch(() => ({}));
      ytSnippet = ytResp?.snippet || null;
      seoUpdatedNow = true;
    } catch (err) {
      showToast(`❌ YouTube Update Failed: ${err.message}`, 'error');
      return false;
    }
  }

  let thumbUpdatedNow = false;
  if (hasNewThumb) {
    try {
      thumbUpdatedNow = await ytSetThumbnail(v, opts.newThumbnailDataUrl);
    } catch (terr) {
      showToast(`SEO updated; thumbnail failed: ${terr.message}`, 'error');
    }
  }

  let commentPosted = false;
  if (opts.pinnedComment && String(opts.pinnedComment).trim()) {
    try {
      const cRes = await fetch('https://www.googleapis.com/youtube/v3/commentThreads?part=snippet', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${state.oauth.accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ snippet: { videoId: v.id, topLevelComment: { snippet: { textOriginal: String(opts.pinnedComment).trim() } } } })
      });
      if (cRes.ok) commentPosted = true;
      else showToast(`Updated — comment failed (${cRes.status})`, 'info');
    } catch (ce) {}
  }

  v.title = ytSnippet?.title || safeTitle;
  v.optimizedTitle = v.title;
  v.description = ytSnippet?.description ?? safeDesc;
  v.optimizedDescription = v.description;
  v.tags = Array.isArray(ytSnippet?.tags) ? [...ytSnippet.tags] : [...safeTags];
  v.optimizedTags = [...v.tags];
  v.hashtags = [...(v.optimizedHashtags || [])];
  const seoAuditAfter = auditSeoMetadata(v.title, v.description, v.tags, v.type === 'Short' ? 'short' : 'long');
  v.healthScore = seoAuditAfter.overall; // one SEO score everywhere

  const seoPassed = seoUpdatedNow || seoAuditAfter.overall >= 68;
  const thumbPassed = thumbUpdatedNow || v.thumbAudit?.verdict === 'strong';
  const allFixed = Boolean(seoPassed && thumbPassed);
  const liveChanged = seoUpdatedNow || thumbUpdatedNow;
  if (liveChanged) {
    // Every live change is tracked for 14 days — SEO-only and thumbnail-only too.
    const fixLabel = seoUpdatedNow && thumbUpdatedNow ? 'SEO + Thumbnail' : seoUpdatedNow ? 'SEO' : 'Thumbnail';
    const tracked = recordVideoFixInHistory(v, fixLabel, beforeSnap, { liveVerified: true, seoFixed: seoUpdatedNow, trOk: Boolean(window.__seoTr?.[v.id]), thumbFixed: thumbUpdatedNow || v.thumbAudit?.verdict === 'strong', prevDescription: seoUpdatedNow ? (opts.__prevOwn || '') : (v.description || '') });
    if (!tracked) {
      v.lastEditedAt = new Date().toISOString();
      const miss = state.seoIncomplete?.[v.id]?.missing || [];
      showToast(`✅ ${fixLabel} लगा · Impact Fix में तब जुड़ेगा जब ये पूरे हों: ${miss.join(', ')}`, 'info');
      saveState(); renderAll();
      return true;
    }
    if (!thumbPassed && v.thumbAudit?.verdict === 'weak' && state.fixHistory?.[v.id] && !state.fixHistory[v.id].thumbFixed) state.fixHistory[v.id].thumbPending = true;
    v.applied = true;
    v.status = 'healthy';
    v.lastEditedAt = new Date().toISOString();
    v.issues = [`Live ${fixLabel} ✓`, `SEO ${v.healthScore}/100`];
    showToast(`✅ ${fixLabel} updated — 14-day tracking started${state.fixHistory?.[v.id]?.thumbPending ? ' · थंबनेल बाद में जोड़ें' : ''}`);
    waNotifyChange(`🛠 ${fixLabel} updated live\n🎬 ${v.title.slice(0, 90)}\nSEO ${v.healthScore}/100 · 14-day tracking`);
  }
  state.seoPushSuccess = {
    videoId: v.id,
    videoTitle: v.title,
    liveUpdated: true,
    ytUrl: v.type === 'Short' ? `https://www.youtube.com/shorts/${v.id}` : `https://www.youtube.com/watch?v=${v.id}`,
    message: liveChanged
      ? `✅ Live Fix Verified! SEO${thumbUpdatedNow ? ' + Thumbnail' : ''}${commentPosted ? ' + Comment' : ''} YouTube पर अपडेट होकर 14-दिन मॉनिटरिंग में जुड़ गया।`
      : `✅ Comment posted`,
    time: new Date().toLocaleTimeString(),
    at: Date.now()
  };
  saveState();
  addLog('SEO Surgeon', `Live fix on "${v.title.slice(0, 32)}..." — 14d tracking`, 'emerald');
  renderAll();
  return liveChanged || commentPosted;
}

// SEO is written only after reading what the video really says. Gets the full transcript:
// already saved full text -> own YouTube captions -> PC Engine (subtitles / Whisper) -> Gemini watches the video.
// Returns '' when nothing could be read (then no title/description/tags are written).
window.__seoTr = window.__seoTr || {};
async function ensureSeoTranscript(v, { onStatus = () => {}, force = false, noPc = false, noGemini = false } = {}) {
  if (!v || !v.id) return '';
  const ok = (t) => String(t || '').trim().length >= 300;
  if (!force && window.__seoTr[v.id]) { v.transcript = window.__seoTr[v.id]; return v.transcript; }
  const saved = typeof realTranscript === 'function' ? realTranscript(v) : '';
  // the cloud copy is cut to 1,200 characters: only a longer saved text counts as the full transcript
  if (!force && saved.length > 1200) { window.__seoTr[v.id] = saved; return saved; }
  let tr = '', src = '';
  const real = !/^(custom|studio_batch)/.test(v.id);
  if (real && state.oauth?.accessToken && typeof fetchOwnTimedTranscript === 'function') {
    onStatus('📄 Reading YouTube captions…');
    try { tr = await fetchOwnTimedTranscript(v); src = 'YouTube captions'; } catch (e) { tr = ''; }
  }
  if (!ok(tr) && real && !noPc && typeof fetchLinkTranscriptViaPc === 'function') {
    onStatus('📄 Getting transcript from PC Engine…');
    try { tr = await fetchLinkTranscriptViaPc(`https://www.youtube.com/watch?v=${v.id}`); src = 'PC Engine'; } catch (e) { tr = ''; }
  }
  if (!ok(tr) && real && !noGemini && typeof window.SSIRO_geminiVideoJson === 'function') {
    onStatus('📄 Gemini is watching the video…');
    try {
      const w = await window.SSIRO_geminiVideoJson(`https://www.youtube.com/watch?v=${v.id}`, 'Watch the whole video and return STRICT JSON: {"summaryHindi":"10-14 Hindi sentences in order: the main question, who speaks, every claim and counter-claim with who made it, the texts, inscriptions, places, names and evidence shown","quotes":["5-8 short exact spoken lines with [mm:ss]"]}. Only what is really in the video.');
      if (w?.summaryHindi) { tr = `${w.summaryHindi}\n${(w.quotes || []).join('\n')}`; src = 'Gemini (watched the video)'; }
    } catch (e) { tr = ''; }
  }
  if (!ok(tr) && saved) { tr = saved; src = 'saved part'; }
  if (!ok(tr) && String(tr || '').trim().length < 150) return '';
  v.transcript = String(tr).slice(0, 60000);
  v.transcriptSource = src;
  window.__seoTr[v.id] = v.transcript;
  return v.transcript;
}

async function openFixReviewModal(videoId) {
  const v = state.videos.find(x => x.id === videoId);
  if (!v) return;
  const fixLock = getVideoFixLock(v);
  const stageLeft = fixStageLeft(v); // SEO and thumbnail can be done on different days
  if (fixLock.locked && !stageLeft) { showToast(`${fixLock.reason} — skipped`, 'info'); return; }
  state.selectedVideoId = v.id;
  let pendingThumbDataUrl = null;
  let thumbCtx = null;   // what the final thumbnail says, for the title
  let draftRun = 0;      // a newer draft always wins over a slower, older one
  let forceTr = false;   // 🔄 asks for the transcript again

  const isOAuthLive = Boolean(state.oauth.connected && state.oauth.accessToken);
  const hasAiKeys = getActiveProviders().length > 0;
  const needGenerate = stageLeft !== 'thumb' && ((String(v.optimizedTitle || '').trim() === String(v.title || '').trim())
    || (String(v.optimizedDescription || '').trim() === String(v.description || '').trim())
    || ((v.optimizedTags || []).length < 5));

  const renderThumbGateHtml = () => {
    const aud = v.thumbAudit;
    if (pendingThumbDataUrl) {
      return `<span class="text-[11px] font-bold text-emerald-700">✅ Final thumbnail — goes live on Push</span>`;
    }
    if (stageLeft === 'seo') return `<span class="text-[11px] font-bold text-emerald-700">✅ Thumbnail done — only SEO left</span>`;
    if (!aud) {
      return `<span class="text-[11px] font-bold text-amber-800">⏳ Checking thumbnail…</span>`;
    }
    if (aud.verdict === 'strong') {
      return `<span class="text-[11px] font-bold text-emerald-700">✅ Thumbnail strong (${aud.score}/100)</span>`;
    }
    return `<span class="text-[11px] font-bold text-crimson">⚠️ Weak (${aud.score}/100): ${escapeHtml((aud.weaknesses || [])[0] || 'Low CTR')}</span><div class="text-[10px] text-muted">अभी सिर्फ़ SEO भी लगा सकते हैं, थंबनेल बाद में</div>`;
  };

  openModal(`Review Fix — ${v.title.slice(0, 38)}`, `
    <div class="space-y-3 text-xs">
      <div class="p-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 ${isOAuthLive ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-red-50 border-red-200 text-crimson'}">
        <span class="font-bold">${isOAuthLive ? '🟢 Connected — changes go live on Confirm' : '🔴 Not connected'}</span>
        ${!isOAuthLive ? `<button type="button" id="revConnectOauthBtn" class="px-2.5 py-1 rounded-lg bg-crimson text-white text-[11px] font-bold shrink-0">⚡ Connect OAuth</button>` : ''}
      </div>

      <div id="revAiStatusBar" class="p-2 rounded-xl bg-[#F7F6F2] border border-warmborder flex flex-wrap items-center justify-between gap-2">
        <span id="revAiStatusText" class="text-[11px] font-semibold text-ink">${needGenerate ? (hasAiKeys ? '⏳ Generating drafts…' : '⚠️ No AI key — edit manually') : stageLeft === 'thumb' ? '✅ SEO done — attach the thumbnail' : '✨ Review changes below'}</span>
        <button type="button" id="revRegenFixBtn" class="px-2.5 py-1 rounded-lg bg-ink text-white text-[10px] font-bold shrink-0">✨ AI Generate Fix</button>
      </div>
      ${isOAuthLive && typeof metaPartsRowHtml === 'function' ? metaPartsRowHtml(v.id) : ''}

      <div id="revTrNeed" class="hidden p-2.5 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
        <div class="flex items-center justify-between gap-2">
          <span class="text-[11px] font-bold text-amber-900 min-w-0">📄 Transcript needed</span>
          <div class="flex gap-1.5 shrink-0">
            <button type="button" id="revTrGetBtn" title="Get transcript again" aria-label="Get transcript again" class="w-8 h-8 rounded-lg bg-white border border-amber-300 text-sm">🔄</button>
            <button type="button" id="revTrPasteBtn" title="Paste transcript" aria-label="Paste transcript" class="w-8 h-8 rounded-lg bg-white border border-amber-300 text-sm">📋</button>
          </div>
        </div>
        <div id="revTrPasteBox" class="hidden space-y-1.5">
          <textarea id="revTrPasteIn" rows="4" placeholder="Paste the video transcript…" class="w-full p-2 rounded-lg bg-white border border-warmborder text-xs"></textarea>
          <div class="flex justify-end"><button type="button" id="revTrUseBtn" class="px-3 py-1.5 rounded-lg bg-ink text-white text-[11px] font-bold">✅ Use</button></div>
        </div>
        ${typeof helpToggle === 'function' ? helpToggle('rev_tr', '<ul><li>बिना ट्रांसक्रिप्ट AI कुछ नहीं लिखेगा</li><li>🔄 YouTube कैप्शन, PC Engine या Gemini से फिर लाता है</li><li>📋 खुद ट्रांसक्रिप्ट पेस्ट करें</li></ul>', 'क्यों?') : ''}
      </div>
      <div id="revTrSrc" class="hidden text-[10px] font-semibold text-emerald-700 px-1"></div>

      <!-- THUMBNAIL (optional: never blocks the SEO push) -->
      <div class="p-2.5 rounded-xl bg-[#F7F6F2] border border-warmborder space-y-2">
        <div class="flex items-center justify-between gap-2">
          <span class="text-[11px] font-bold text-ink">1. Thumbnail (optional)</span>
          <div class="flex gap-1.5">
            <button type="button" id="revCheckThumbBtn" class="px-2 py-0.5 rounded-lg bg-white border border-warmborder text-[10px] font-bold hover:border-ink">🔬 Re-Check</button>
            <button type="button" id="revGoThumbLabBtn" class="px-2 py-0.5 rounded-lg bg-ink text-white text-[10px] font-bold">🎨 Thumbnail Lab</button>
          </div>
        </div>
        <div class="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <img id="revThumbPreviewImg" src="${escapeHtml(v.thumbUrl || `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`)}" class="w-28 aspect-video rounded-lg object-cover bg-black border border-warmborder shrink-0" />
          <div class="flex-1 space-y-1.5">
            <div id="revThumbGateText">${renderThumbGateHtml()}</div>
            <label class="inline-flex cursor-pointer items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-warmborder hover:border-crimson text-[10px] font-bold text-ink">
              + Add Thumbnail
              <input id="revThumbUploadIn" type="file" accept="image/*" class="hidden" />
            </label>
          </div>
        </div>
      </div>

      <div class="p-2.5 rounded-xl bg-stone-50 border border-warmborder space-y-1">
        <div class="text-[10px] font-bold uppercase text-muted">Old Title on YouTube</div>
        <div class="text-xs text-muted line-through">${escapeHtml(v.title)}</div>
      </div>

      <div>
        <div class="flex items-center justify-between mb-1">
          <label class="text-[11px] font-bold text-ink">2. New Title Going to YouTube</label>
          <span id="revTitleBadge" class="text-[10px] font-bold text-emerald-700"></span>
        </div>
        <input id="revNewTitleIn" type="text" value="${escapeHtml(v.optimizedTitle || v.title)}" class="w-full px-3 py-2 rounded-xl border border-warmborder text-xs font-bold focus:outline-none focus:border-ink" />
        <div id="revTitleVariants">${typeof seoTitlePickerHtml === 'function' ? seoTitlePickerHtml(v.titleSet, v.optimizedTitle || v.title, '#revNewTitleIn') : ''}</div>
      </div>

      <div>
        <div class="flex items-center justify-between mb-1">
          <label class="text-[11px] font-bold text-ink">3. New Description Going to YouTube</label>
          <span id="revDescBadge" class="text-[10px] font-bold text-emerald-700"></span>
        </div>
        <textarea id="revNewDescIn" rows="4" class="w-full p-2.5 rounded-xl border border-warmborder text-xs leading-relaxed focus:outline-none focus:border-ink">${escapeHtml(v.optimizedDescription || v.description || '')}</textarea>
      </div>

      <div>
        <div class="flex items-center justify-between mb-1">
          <label class="text-[11px] font-bold text-ink">4. New Tags &amp; Live Tag Ranking</label>
          <span id="revTagsStats" class="text-[10px] font-bold text-muted"></span>
        </div>
        <input id="revNewTagsIn" type="text" value="${escapeHtml((v.optimizedTags?.length ? v.optimizedTags : (v.tags || [])).join(', '))}" placeholder="Comma-separated YouTube search tags..." class="w-full px-3 py-2 rounded-xl border border-warmborder text-xs focus:outline-none focus:border-ink" />
        <div id="revRankedTagsGrid" class="flex flex-wrap gap-1.5 mt-2 p-2 rounded-xl bg-[#F7F6F2] border border-warmborder max-h-28 overflow-y-auto"></div>
      </div>

      <div class="p-2.5 rounded-xl bg-[#F7F6F2] border border-warmborder space-y-1.5">
        <label class="flex items-center gap-2 text-[11px] font-bold text-ink cursor-pointer">
          <input id="revIncludeCommentCb" type="checkbox" class="rounded" />
          5. Also Post Engaging Comment on YouTube Video (Optional)
        </label>
        <textarea id="revCommentIn" rows="2" placeholder="Optional engaging question / pinned comment draft..." class="w-full p-2 rounded-lg bg-white border border-warmborder text-xs">${escapeHtml(v.proposedComment || '')}</textarea>
      </div>

      <div id="revChecksRow" class="flex flex-wrap items-center gap-1"></div>
      <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-warmborder">
        <span id="revOverallScoreBadge" class="text-xs font-extrabold text-emerald-700"></span>
        <div class="flex gap-2">
          <button type="button" id="revCancelBtn" class="px-3.5 py-2 rounded-xl text-xs font-semibold bg-stone-100 hover:bg-stone-200">Cancel</button>
          <button type="button" id="revConfirmPushBtn" class="px-4 py-2 rounded-xl text-xs font-bold bg-crimson text-white hover:bg-red-600">✅ Push to YouTube</button>
        </div>
      </div>
    </div>
  `);

  const refreshReviewBadges = () => {
    const tVal = document.getElementById('revNewTitleIn')?.value || '';
    const dVal = document.getElementById('revNewDescIn')?.value || '';
    const tagsArr = (document.getElementById('revNewTagsIn')?.value || '').split(',').map(s => s.trim()).filter(Boolean);
    const aud = auditSeoMetadata(tVal, dVal, tagsArr, v.type === 'Short' ? 'short' : 'long');
    const rc = document.getElementById('revChecksRow');
    if (rc && typeof seoChecksInline === 'function') rc.innerHTML = seoChecksInline(aud);
    const tb = document.getElementById('revTitleBadge');
    const sameT = tVal.trim() === String(v.title || '').trim();
    if (tb) { tb.textContent = sameT ? `⚪ Unchanged · ${aud.titleScore}/100${aud.titleIssues[0] ? ' · ' + aud.titleIssues[0] : ''}` : `${aud.titleVerdict} ${aud.titleScore}/100`; tb.classList.toggle('text-amber-700', sameT); }
    const db = document.getElementById('revDescBadge');
    if (db) db.textContent = aud.descPassed ? `Passed ✓ (${aud.descScore}/100)` : `${aud.descScore}/100 · ${aud.descMissing.length} missing`;
    const ts = document.getElementById('revTagsStats');
    if (ts) ts.textContent = `${aud.tagCount} Tags • ${aud.tagChars}/500 chars`;
    const ob = document.getElementById('revOverallScoreBadge');
    if (ob) ob.textContent = `Overall SEO Score: ${aud.overall}/100`;
    const grid = document.getElementById('revRankedTagsGrid');
    if (grid) {
      grid.innerHTML = aud.rankedTags.length ? aud.rankedTags.map(rt => renderRankedTagPill(rt, true)).join('') : '<span class="text-[11px] text-muted">No tags yet</span>';
      grid.querySelectorAll('.drop-seo-tag-btn').forEach(dbtn => {
        dbtn.addEventListener('click', () => {
          const dropVal = dbtn.getAttribute('data-drop-seo-tag');
          const inp = document.getElementById('revNewTagsIn');
          if (!inp) return;
          inp.value = inp.value.split(',').map(s => s.trim()).filter(x => x && x !== dropVal).join(', ');
          refreshReviewBadges();
        });
      });
    }
  };
  refreshReviewBadges();

  ['revNewTitleIn', 'revNewDescIn', 'revNewTagsIn'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', refreshReviewBadges);
  });
  document.getElementById('revCancelBtn')?.addEventListener('click', closeModal);
  document.getElementById('revConnectOauthBtn')?.addEventListener('click', () => {
    triggerGoogleOAuthConnect({ fastReconnect: false, autoSync: false, keepCurrentTab: true });
  });
  document.getElementById('revGoThumbLabBtn')?.addEventListener('click', () => handoffVideoToThumbnailLab(v));
  document.getElementById('revThumbUploadIn')?.addEventListener('change', e => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = ev => {
      pendingThumbDataUrl = ev.target.result;
      const pImg = document.getElementById('revThumbPreviewImg');
      if (pImg) pImg.src = pendingThumbDataUrl;
      const gateEl = document.getElementById('revThumbGateText');
      if (gateEl) gateEl.innerHTML = renderThumbGateHtml();
      matchSeoToThumb(pendingThumbDataUrl);
    };
    r.readAsDataURL(f);
  });

  const runThumbAuditInModal = async () => {
    await inspectVideoThumbnailWithVision(v);
    const gateEl = document.getElementById('revThumbGateText');
    if (gateEl) gateEl.innerHTML = renderThumbGateHtml();
  };
  document.getElementById('revCheckThumbBtn')?.addEventListener('click', () => {
    const b = document.getElementById('revCheckThumbBtn');
    withButtonLoading(b, 'Checking...', runThumbAuditInModal);
  });
  if (!v.thumbAudit && stageLeft !== 'seo') runThumbAuditInModal();

  // His thumbnail is final: read it once, then write the title (and any weak part) to go with it
  const matchSeoToThumb = async (src) => {
    const run = ++draftRun;
    thumbCtx = null;
    const st = (t) => { const el = document.getElementById('revAiStatusText'); if (el && run === draftRun) el.textContent = t; };
    if (!hasAiKeys) return;
    st('⏳ Reading thumbnail…');
    const ctx = await readThumbForSeo(src);
    if (run !== draftRun || !document.getElementById('revNewTitleIn')) return;
    thumbCtx = ctx;
    if (!ctx) {
      if (needGenerate) { await runAiDraftInModal(); return; }
      st('⚠️ Thumbnail not readable — SEO unchanged');
      return;
    }
    await runAiDraftInModal();
  };

  const runAiDraftInModal = async () => {
    const run = ++draftRun;
    const stTxt = document.getElementById('revAiStatusText');
    if (!getActiveProviders().length) {
      if (stTxt) stTxt.textContent = '⚠️ No AI key — add one in AI Pool or edit manually';
      return;
    }
    // 1. read the video first: no transcript, no SEO
    const trNeed = document.getElementById('revTrNeed'), trSrc = document.getElementById('revTrSrc');
    const tr = await ensureSeoTranscript(v, { force: forceTr, onStatus: (t) => { if (stTxt && run === draftRun) stTxt.textContent = t; } });
    forceTr = false;
    if (run !== draftRun || !document.getElementById('revNewTitleIn')) return;
    if (!tr) {
      trNeed?.classList.remove('hidden'); trSrc?.classList.add('hidden');
      if (stTxt) stTxt.textContent = '⚠️ No transcript — nothing written. Tap 🔄 or 📋';
      return;
    }
    trNeed?.classList.add('hidden');
    if (trSrc) { trSrc.textContent = `📄 Transcript read (${v.transcriptSource || 'saved'}, ${Math.round(tr.length / 100) / 10}k chars)`; trSrc.classList.remove('hidden'); }
    const curT = document.getElementById('revNewTitleIn')?.value || v.title || '';
    const curD = document.getElementById('revNewDescIn')?.value || v.description || '';
    const curTg = (document.getElementById('revNewTagsIn')?.value || '').split(',').map(s => s.trim()).filter(Boolean);
    const tgNow = curTg.length ? curTg : (v.tags || []);
    const { needTitle, needDesc, needTags, allGood, systemPrompt, userPrompt, chaptersOk, durSec } = buildProSeoPrompts(v, curT, curD, tgNow, false, thumbCtx);
    if (allGood) {
      if (stTxt) stTxt.textContent = '✅ All Good — Title, Description & Tags are already strong';
      refreshReviewBadges();
      return;
    }
    const setVal = (id, val) => { const el = document.getElementById(id); if (el && val) el.value = val; };
    // No AI answer: fill a real rule-based fix so nothing goes out unchanged, and say why AI failed
    const useLocal = (why) => {
      const loc = localSeoFallback(v, curT, curD, tgNow, { needTitle, needDesc, needTags });
      if (needTitle && loc.title) { v.titleSet = null; const tvB = document.getElementById('revTitleVariants'); if (tvB) tvB.innerHTML = ''; }
      setVal('revNewTitleIn', loc.title); setVal('revNewDescIn', loc.description); setVal('revNewTagsIn', loc.tags?.join(', ') || (!curTg.length ? tgNow.join(', ') : ''));
      const got = [loc.title && 'Title', loc.description && 'Description', loc.tags && 'Tags'].filter(Boolean);
      if (stTxt) stTxt.textContent = `⚠️ AI नहीं चला${why ? ` (${why})` : ''} — ${got.length ? `नियमों से सुधारा: ${got.join(', ')}। जाँच कर Push करें` : 'खुद बदलें या थोड़ी देर बाद ✨ दबाएँ'}`;
      refreshReviewBadges();
    };
    const failWhy = (res) => {
      const m = String(res?.text || '').match(/•\s*([^\n]+)/);
      const raw = m ? m[1] : String(res?.providerUsed || '');
      return /429|quota|rate|limit/i.test(raw) ? 'free limit पूरी, ' + raw.split(':')[0].slice(0, 24)
        : /too slow|timeout|abort/i.test(raw) ? 'जवाब बहुत धीमा' : /401|403|key|invalid/i.test(raw) ? 'key में दिक्कत: ' + raw.split(':')[0].slice(0, 24)
        : raw.replace(/^API Error\s*/i, '').slice(0, 60);
    };
    if (stTxt) stTxt.textContent = `⏳ Fixing weak fields (${[needTitle && 'Title', needDesc && 'Description', needTags && 'Tags'].filter(Boolean).join(', ')})…`;
    let res = await runMasterAI({ taskType: 'seo', manual: true, systemPrompt, userPrompt, maxTokens: needDesc ? 4000 : 1200, demoFallbackFn: () => '{}' });
    if (run !== draftRun) return;
    if (!aiOk(res) || res.cut) { // second try: a smaller request fits free-tier limits (Groq/GitHub) and slow models
      if (stTxt) stTxt.textContent = '⏳ AI व्यस्त — छोटे सवाल से दोबारा कोशिश…';
      const small = buildProSeoPrompts(v, curT, curD, tgNow, false, thumbCtx, needDesc ? 2000 : 800);
      res = await runMasterAI({ taskType: 'seo', manual: true, fresh: true, systemPrompt: small.systemPrompt, userPrompt: small.userPrompt, maxTokens: needDesc ? 2600 : 900, demoFallbackFn: () => '{}' });
      if (run !== draftRun) return;
    }
    if (!aiOk(res)) { useLocal(failWhy(res)); return; }
    try {
      const r = normalizeSeoAiReply(extractJsonFromAI(res.text), { needTitle, needDesc, needTags, origDesc: v.description || curD, chaptersOk, durSec });
      if (!r.title && !r.description && !r.tags?.length) throw new Error('empty');
      if (r.cut?.length) { // a cut-off part is not used: the rule-based fix fills it, nothing half-written is offered
        const lf = localSeoFallback(v, r.title || curT, curD, tgNow, { needTitle: r.cut.includes('Title'), needDesc: r.cut.includes('Description'), needTags: false });
        if (r.cut.includes('Title') && lf.title) r.title = lf.title;
        if (r.cut.includes('Description') && lf.description) r.description = lf.description;
      }
      // AI sent the old title back (or a weaker one): use the rule-based title instead
      if (needTitle && !r.titleSet && (!r.title || r.title.trim() === curT.trim())) { const lt = localSeoFallback(v, curT, curD, tgNow, { needTitle: true, needDesc: false, needTags: false }).title; if (lt) r.title = lt; }
      if (needTags && !r.tags?.length) { const lg = localSeoFallback(v, r.title || curT, r.description || curD, tgNow, { needTitle: false, needDesc: false, needTags: true }).tags; if (lg?.length) r.tags = lg; }
      setVal('revNewTitleIn', r.title);
      if (needTitle) { // v241: the 3 title variants, AI pick already in the box, one tap for another
        v.titleSet = r.titleSet && !r.cut?.includes('Title') ? r.titleSet : null;
        const tvBox = document.getElementById('revTitleVariants');
        if (tvBox) tvBox.innerHTML = seoTitlePickerHtml(v.titleSet, r.title || curT, '#revNewTitleIn');
      }
      setVal('revNewDescIn', r.description);
      setVal('revNewTagsIn', r.tags?.join(', ') || (!curTg.length ? tgNow.join(', ') : ''));
      setVal('revCommentIn', r.comment);
      if (r.hashtags?.length) v.optimizedHashtags = r.hashtags;
      if (stTxt) stTxt.textContent = thumbCtx ? (titleThumbRepeats(r.title || curT, thumbCtx.text) ? '⚠️ Title repeats the thumbnail — edit or regenerate' : '✅ SEO matched to your thumbnail — review, then Push') : `✅ Draft ready (${res.providerUsed}) — review, then Confirm`;
      refreshReviewBadges();
    } catch (e) {
      useLocal('अधूरा जवाब');
    }
  };

  document.getElementById('revTrGetBtn')?.addEventListener('click', () => {
    forceTr = true;
    withButtonLoading(document.getElementById('revTrGetBtn'), '…', runAiDraftInModal);
  });
  document.getElementById('revTrPasteBtn')?.addEventListener('click', () => {
    document.getElementById('revTrPasteBox')?.classList.toggle('hidden');
    document.getElementById('revTrPasteIn')?.focus();
  });
  document.getElementById('revTrUseBtn')?.addEventListener('click', () => {
    const t = String(document.getElementById('revTrPasteIn')?.value || '').trim();
    if (t.length < 300) { showToast('Transcript is too short — paste the full text', 'info'); return; }
    v.transcript = t.slice(0, 60000); v.transcriptSource = 'pasted'; window.__seoTr[v.id] = v.transcript;
    withButtonLoading(document.getElementById('revTrUseBtn'), 'Writing…', runAiDraftInModal);
  });
  document.getElementById('revRegenFixBtn')?.addEventListener('click', () => {
    const b = document.getElementById('revRegenFixBtn');
    withButtonLoading(b, 'Generating...', runAiDraftInModal);
  });
  if (needGenerate && hasAiKeys) { if (stageLeft === 'seo') matchSeoToThumb(SSIRO_THUMB_MEM[v.id] || v.thumbUrl); else runAiDraftInModal(); }

  document.getElementById('revConfirmPushBtn')?.addEventListener('click', () => {
    const pushBtn = document.getElementById('revConfirmPushBtn');
    withButtonLoading(pushBtn, 'Pushing to YT...', async () => {
      if (stageLeft === 'thumb' && !pendingThumbDataUrl) { showToast('SEO पहले ही लग चुका है — नया थंबनेल जोड़ें', 'info'); return; }
      v.optimizedTitle = (document.getElementById('revNewTitleIn')?.value || '').trim() || v.title;
      v.optimizedDescription = (document.getElementById('revNewDescIn')?.value || '').trim();
      v.optimizedTags = (document.getElementById('revNewTagsIn')?.value || '').split(',').map(s => s.trim()).filter(Boolean);
      const incComment = Boolean(document.getElementById('revIncludeCommentCb')?.checked);
      const commentTxt = incComment ? (document.getElementById('revCommentIn')?.value || '').trim() : '';
      v.proposedComment = document.getElementById('revCommentIn')?.value || '';
      // a background refresh can replace the video object while this window is open: what he sees here is what goes live
      const live = state.videos.find(x => x.id === v.id);
      if (live && live !== v) {
        ['optimizedTitle', 'optimizedDescription', 'optimizedTags', 'optimizedHashtags', 'proposedComment'].forEach(k => { if (v[k] != null) live[k] = v[k]; });
        if (v.thumbAudit && !live.thumbAudit) live.thumbAudit = v.thumbAudit;
      }
      const ok = await applyFixToYouTube(v.id, { pinnedComment: commentTxt, newThumbnailDataUrl: pendingThumbDataUrl });
      if (ok) closeModal();
    });
  });
}

// ============================================================================
// DOWNLOADABLE PC FFMPEG AUTO-CLIPPER GENERATORS
// ============================================================================
function generateAutoClipperPython(video) {
  const keepClips = (video.clips || []).filter(c => c.kind !== 'cut');
  const outDirEsc = (state.clipperLab?.outputDir || 'D:\\SSIRO_Clips').replace(/\\/g, '\\\\');
  const clipLines = keepClips.map((c, idx) =>
    `    {"name": "clip_${idx + 1}_${c.kind}.mp4", "start": "${c.start}", "end": "${c.end}", "vertical_short": ${c.kind === 'short' ? 'True' : 'False'}},`
  ).join('\n');
  return `#!/usr/bin/env python3
"""
SSIRO YT OS — 1-Click Local FFmpeg Auto-Clipper + <90MB Gemini-Safe Compressor
Video: ${video.title}
Output Folder: ${outDirEsc}
Usage:
  1. Cut from Local File: python ssiro_auto_clipper.py "your_video.mp4"
  2. Cut from YouTube URL: python ssiro_auto_clipper.py --url "${(state.clipperLab?.sourceUrl || 'https://www.youtube.com/watch?v=VIDEO_ID').replace(/"/g, '')}"
  3. Clean Drive Folder  : python ssiro_auto_clipper.py --clean
"""
import os, sys, shutil, subprocess, urllib.parse
try:
    import requests
except Exception:
    requests = None

OUT_DIR = r"${outDirEsc}"
TARGET_MAX_MB = 88.0  # Safe margin under Gemini's 100 MB limit
CLIPS = [
${clipLines}
]

def to_sec(ts):
    parts = [int(p) for p in str(ts).split(":")]
    if len(parts) == 3:
        return parts[0]*3600 + parts[1]*60 + parts[2]
    if len(parts) == 2:
        return parts[0]*60 + parts[1]
    return parts[0]

def export_gemini_safe(raw_path, gemini_path, dur_sec, is_vertical):
    # Dynamic bitrate math: keep crisp 96k audio + allocate remaining MB to sharp 720p video
    total_kbps = (TARGET_MAX_MB * 8192.0) / max(dur_sec, 10)
    audio_kbps = 96
    video_kbps = max(240, min(3500, int(total_kbps - audio_kbps)))
    scale_filter = "crop=ih*9/16:ih,scale=720:1280" if is_vertical else "scale=-2:720"
    studio_af = (
        "highpass=f=60,afftdn=nf=-25,"
        "equalizer=f=110:t=q:w=1.1:g=4.0,"
        "equalizer=f=300:t=q:w=1.4:g=-2.5,"
        "equalizer=f=3200:t=q:w=1.2:g=3.0,"
        "equalizer=f=8500:t=q:w=1.4:g=2.2,"
        "acompressor=threshold=-16dB:ratio=2.5:attack=10:release=140:makeup=2,"
        "alimiter=limit=0.92,loudnorm=I=-14:TP=-1.0:LRA=9"
    )
    cmd = [
        "ffmpeg", "-y", "-i", raw_path,
        "-vf", scale_filter,
        "-af", studio_af,
        "-c:v", "libx264", "-preset", "slow",
        "-b:v", f"{video_kbps}k", "-maxrate", f"{int(video_kbps*1.25)}k", "-bufsize", f"{video_kbps*2}k",
        "-c:a", "aac", "-b:a", f"{audio_kbps}k",
        "-movflags", "+faststart",
        gemini_path
    ]
    subprocess.run(cmd, check=True)

def send_telegram_alert(message_text):
    bot_token = (os.getenv("TELEGRAM_BOT_TOKEN") or "").strip()
    chat_id = (os.getenv("TELEGRAM_CHAT_ID") or "").strip()
    if not bot_token or not chat_id: return False
    try:
        r = requests.post(f"https://api.telegram.org/bot{bot_token}/sendMessage",
                          json={"chat_id": chat_id, "text": str(message_text)[:3900], "disable_web_page_preview": True}, timeout=15)
        return r.ok
    except Exception:
        return False

def main():
    if len(sys.argv) >= 2 and sys.argv[1] == "--clean":
        # only the files this script made (listed in _auto_clipper_made.txt); Clip Studio clips and anything else stay
        made = os.path.join(OUT_DIR, "_auto_clipper_made.txt")
        n = 0
        if os.path.exists(made):
            for ln in open(made, encoding="utf-8").read().splitlines():
                f = os.path.join(OUT_DIR, os.path.basename(ln.strip()))
                if ln.strip() and os.path.isfile(f):
                    os.remove(f); n += 1
            os.remove(made)
        print("Removed", n, "files made by this script from:", OUT_DIR)
        return
    if len(sys.argv) < 2:
        print("Usage: python ssiro_auto_clipper.py <video.mp4> | --url <youtube_url> | --clean")
        sys.exit(1)
    os.makedirs(OUT_DIR, exist_ok=True)
    if sys.argv[1] == "--url" and len(sys.argv) >= 3:
        yt_url = sys.argv[2].strip()
        p = urllib.parse.urlparse(yt_url)
        if p.scheme not in ("http", "https") or (p.hostname or "").lower() not in {"youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "music.youtube.com"}:
            print("Invalid YouTube URL")
            sys.exit(1)
        src = os.path.join(OUT_DIR, "_downloaded_source.mp4")
        print("Downloading video via yt-dlp from:", yt_url)
        subprocess.run(["yt-dlp", "-f", "bestvideo[height<=1080][ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best", "-o", src, "--", yt_url], check=True)
    else:
        src = sys.argv[1]
    os.makedirs(OUT_DIR, exist_ok=True)
    for c in CLIPS:
        raw_path = os.path.join(OUT_DIR, c["name"])
        try:
            with open(os.path.join(OUT_DIR, "_auto_clipper_made.txt"), "a", encoding="utf-8") as mf:
                mf.write(c["name"] + chr(10) + c["name"].replace(".mp4", "_gemini_under90MB.mp4") + chr(10))
        except Exception:
            pass
        cmd = ["ffmpeg", "-y", "-ss", c["start"], "-to", c["end"], "-i", src]
        if c["vertical_short"]:
            cmd += ["-vf", "crop=ih*9/16:ih,scale=1080:1920", "-c:v", "libx264", "-preset", "fast", "-c:a", "aac"]
        else:
            cmd += ["-c", "copy"]
        cmd.append(raw_path)
        print("Exporting Master Cut:", raw_path)
        subprocess.run(cmd, check=True)

        size_mb = os.path.getsize(raw_path) / (1024 * 1024)
        dur_sec = max(10, to_sec(c["end"]) - to_sec(c["start"]))
        if size_mb > TARGET_MAX_MB:
            gem_path = raw_path.replace(".mp4", "_gemini_under90MB.mp4")
            print(f"File is {size_mb:.1f} MB (>88 MB). Creating sharp <90MB Gemini-ready copy: {gem_path}")
            export_gemini_safe(raw_path, gem_path, dur_sec, c["vertical_short"])
        else:
            print(f"Already {size_mb:.1f} MB (<90 MB) — ready for Gemini upload!")
    print("Done! All clips saved inside:", OUT_DIR)

if __name__ == "__main__":
    main()
`;
}

function generateCleanupBat(outputDir) {
  const safeDir = (outputDir || 'D:\\SSIRO_Clips').trim();
  return `@echo off
echo Cleaning SSIRO YT OS Exported Clips Folder: "${safeDir}"
if exist "${safeDir}" (
  rmdir /s /q "${safeDir}"
  mkdir "${safeDir}"
  echo Done! Drive folder is neat and clean.
) else (
  echo Folder already clean.
)
pause
`;
}

// ============================================================================
// CHART MANAGER
// ============================================================================
let activeCharts = [];
function destroyCharts() {
  activeCharts.forEach(c => { try { c.destroy(); } catch (e) {} });
  activeCharts = [];
}

function renderRetentionChart(canvasId, video) {
  const ctx = document.getElementById(canvasId);
  if (!ctx) return;
  const parent = ctx.parentElement;
  const oldEmpty = parent?.querySelector('.retention-empty-overlay');
  if (oldEmpty) oldEmpty.remove();

  const curve = Array.isArray(video?.retentionCurve) ? video.retentionCurve : [];
  if (!curve.length) {
    if (parent) {
      const hasToken = Boolean(state.oauth?.connected && state.oauth?.accessToken);
      const isFetching = Boolean(video?._retentionFetching);
      const msg = isFetching
        ? '⏳ Loading retention curve…'
        : hasToken
          ? '📊 Retention data not available yet'
          : '🔒 Sign in to see the retention curve';
      const overlay = document.createElement('div');
      overlay.className = 'retention-empty-overlay absolute inset-0 flex flex-col items-center justify-center text-center p-4 rounded-xl bg-[#F7F6F2] border border-dashed border-warmborder gap-2';
      overlay.innerHTML = `
        <div class="text-xs font-semibold text-ink max-w-xs leading-relaxed">${msg}</div>
        ${hasToken && !isFetching ? `<button type="button" class="retry-retention-btn px-3 py-1.5 rounded-lg text-[11px] font-bold bg-ink text-white hover:bg-zinc-800 transition">Retry YouTube Analytics</button>` : ''}
      `;
      parent.appendChild(overlay);
      const retryBtn = overlay.querySelector('.retry-retention-btn');
      if (retryBtn && video) {
        retryBtn.addEventListener('click', () => {
          video._retentionChecked = false;
          ensureVideoRealRetentionCurve(video, canvasId);
        });
      }
    }
    return;
  }

  if (!window.Chart) { window.ssiroLoadChart(() => renderRetentionChart(canvasId, video)); return; }
  const isDark = document.body.classList.contains('dark-mode');
  const chart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: video.retentionLabels || curve.map((_, i) => `${Math.round((i / Math.max(1, curve.length - 1)) * 100)}%`),
      datasets: [{
        label: 'Audience Retention (%)',
        data: curve,
        borderColor: isDark ? '#F4F4F5' : '#18181B',
        borderWidth: 2.2,
        tension: 0.42,
        fill: true,
        backgroundColor: (context) => {
          const chartArea = context.chart.chartArea;
          if (!chartArea) return 'rgba(16, 185, 129, 0.12)';
          const grad = context.chart.ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
          grad.addColorStop(0, 'rgba(16, 185, 129, 0.28)');
          grad.addColorStop(0.55, 'rgba(245, 158, 11, 0.12)');
          grad.addColorStop(1, 'rgba(230, 57, 70, 0.18)');
          return grad;
        },
        pointRadius: 3,
        pointBackgroundColor: curve.map(v => v >= 60 ? '#10B981' : v <= 35 ? '#E63946' : '#D97706'),
        pointBorderColor: '#FFFFFF',
        pointBorderWidth: 1.5
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#18181B',
          titleFont: { size: 11 },
          bodyFont: { size: 11 },
          callbacks: { label: (c) => `Retention: ${c.raw}%` }
        }
      },
      scales: {
        y: { min: 0, max: Math.max(100, ...curve), grid: { color: '#EFECE5' }, ticks: { font: { size: 10 }, color: '#64625D', callback: v => v + '%' } },
        x: { grid: { display: false }, ticks: { font: { size: 10 }, color: '#64625D', maxTicksLimit: 6 } }
      }
    }
  });
  activeCharts.push(chart);
}

async function fetchRealVideoRetentionCurve(videoId, token, publishedAt = '') {
  if (!videoId || !token || String(videoId).startsWith('vid_')) return null;
  try {
    const endD = new Date().toISOString().slice(0, 10);
    const pubMs = publishedAt ? new Date(publishedAt).getTime() : 0;
    const fallbackStart = new Date(Date.now() - 365 * 86400000).toISOString().slice(0, 10);
    const startD = pubMs && !Number.isNaN(pubMs) ? new Date(pubMs).toISOString().slice(0, 10) : fallbackStart;
    const url = `https://youtubeanalytics.googleapis.com/v2/reports?ids=channel==MINE&startDate=${startD}&endDate=${endD}&metrics=audienceWatchRatio&dimensions=elapsedVideoTimeRatio&filters=video==${encodeURIComponent(videoId)}`;
    const res = await fetch(url, { headers: { 'Authorization': `Bearer ${token}` } });
    if (!res.ok) return null;
    const data = await res.json();
    const rows = (data.rows || []).slice().sort((a, b) => Number(a[0]) - Number(b[0]));
    if (!rows.length) return { retentionCurve: [], retentionLabels: [], retentionCurveReal: false };
    const maxPts = 16;
    let sampled = rows;
    if (rows.length > maxPts) {
      sampled = [];
      for (let i = 0; i < maxPts; i++) {
        const idx = Math.round((i / (maxPts - 1)) * (rows.length - 1));
        sampled.push(rows[idx]);
      }
    }
    const retentionCurve = sampled.map(r => Math.max(0, Math.min(120, Math.round(Number(r[1]) * 1000) / 10)));
    const retentionLabels = sampled.map(r => `${Math.round(Number(r[0]) * 100)}%`);
    return { retentionCurve, retentionLabels, retentionCurveReal: true };
  } catch (e) {
    return null;
  }
}

async function ensureVideoRealRetentionCurve(video, canvasId = '') {
  if (!video || String(video.id || '').startsWith('vid_')) return false;
  if (video.retentionCurveReal || video._retentionFetching || video._retentionChecked) return false;
  const token = state.oauth?.accessToken;
  if (!token) return false;
  video._retentionFetching = true;
  if (canvasId) renderRetentionChart(canvasId, video);
  const res = await fetchRealVideoRetentionCurve(video.id, token, video.publishedAt);
  video._retentionFetching = false;
  video._retentionChecked = true;
  if (res && res.retentionCurveReal && res.retentionCurve.length) {
    video.retentionCurve = res.retentionCurve;
    video.retentionLabels = res.retentionLabels;
    video.retentionCurveReal = true;
    const ch = state.savedChannels.find(x => x.id === state.selectedChannel);
    if (ch && Array.isArray(ch.videos)) {
      const idx = ch.videos.findIndex(x => x.id === video.id);
      if (idx >= 0) ch.videos[idx] = video;
    }
    saveState();
  }
  if (canvasId && document.getElementById(canvasId) && state.selectedVideoId === video.id) {
    destroyCharts();
    renderRetentionChart(canvasId, video);
  }
  return Boolean(video.retentionCurveReal);
}

function renderAuditAnalyticsChart(canvasId, dailyRows = []) {
  const ctx = document.getElementById(canvasId);
  if (!ctx || !dailyRows.length) return;
  if (!window.Chart) { window.ssiroLoadChart(() => renderAuditAnalyticsChart(canvasId, dailyRows)); return; }
  const chart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: dailyRows.map(r => (r.day || '').slice(5)),
      datasets: [{
        label: 'Daily Views',
        data: dailyRows.map(r => r.views || 0),
        borderColor: '#E63946',
        backgroundColor: 'rgba(230, 57, 70, 0.10)',
        borderWidth: 2,
        tension: 0.35,
        fill: true,
        pointRadius: 2.5,
        pointBackgroundColor: '#E63946'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#18181B',
          callbacks: {
            label: (c) => {
              const r = dailyRows[c.dataIndex];
              return `${r.views.toLocaleString()} views • ${Math.round((r.watchMin || 0) / 60)}h watch • +${r.subs || 0} subs`;
            }
          }
        }
      },
      scales: {
        y: { beginAtZero: true, grid: { color: '#EFECE5' }, ticks: { font: { size: 10 }, color: '#64625D' } },
        x: { grid: { display: false }, ticks: { font: { size: 9 }, color: '#64625D', maxTicksLimit: 7 } }
      }
    }
  });
  activeCharts.push(chart);
}

function renderSeoRevenueChart(canvasId, videos, activeVideoId, nicheKey, currency) {
  const ctx = document.getElementById(canvasId);
  if (!ctx || !videos?.length) return;
  if (!window.Chart) { window.ssiroLoadChart(() => renderSeoRevenueChart(canvasId, videos, activeVideoId, nicheKey, currency)); return; }
  const isInr = currency !== 'USD';
  const sym = isInr ? '₹' : '$';
  const sorted = [...videos].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 5);
  const activeV = videos.find(x => x.id === activeVideoId);
  if (activeV && !sorted.some(x => x.id === activeV.id)) sorted[sorted.length - 1] = activeV;
  const labels = sorted.map(x => (x.title || '').slice(0, 16) + ((x.title || '').length > 16 ? '…' : ''));
  const estVals = sorted.map(x => Number(estimateRealisticVideoRevenue(x, nicheKey, currency).midRev.toFixed(isInr ? 0 : 2)));
  const bgColors = sorted.map(x => x.id === activeVideoId ? '#E63946' : (x.type === 'Short' ? '#D97706' : '#10B981'));
  const chart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{ label: `Est. Revenue (${sym})`, data: estVals, backgroundColor: bgColors, borderRadius: 8, maxBarThickness: 32 }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#18181B',
          callbacks: {
            label: (c) => {
              const vid = sorted[c.dataIndex];
              const est = estimateRealisticVideoRevenue(vid, nicheKey, currency);
              return `Est: ${sym}${est.minRev.toFixed(isInr ? 0 : 2)}–${sym}${est.maxRev.toFixed(isInr ? 0 : 2)} (${(vid.views || 0).toLocaleString()} views • ${vid.avgRetention || 42}% Ret)`;
            }
          }
        }
      },
      scales: {
        y: { beginAtZero: true, grid: { color: '#EFECE5' }, ticks: { font: { size: 10 }, color: '#64625D', callback: val => sym + val } },
        x: { grid: { display: false }, ticks: { font: { size: 9 }, color: '#64625D' } }
      }
    }
  });
  activeCharts.push(chart);
}




// ===== API key health: plain-language fix popup (shown only when a key fails) =====
const PROV_LINKS = { openrouter: 'https://openrouter.ai/keys', gemini: 'https://aistudio.google.com/apikey', groq: 'https://console.groq.com/keys', nvidia: 'https://build.nvidia.com', github: 'https://github.com/settings/tokens', openai: 'https://platform.openai.com/api-keys' };
function providerFix(p, err) {
  const st = err?.status ?? 0, msg = String(err?.message || err?.msg || '');
  if (st === 401 || /invalid.*key|api key not valid|user not found/i.test(msg)) return ['Key is wrong or deleted', ['Open the key page and create a NEW key', 'Copy it fully (no spaces) and paste it here', 'Press Save']];
  if (st === 402) return ['No credit on this account', ['Add a small credit on the provider site, or', 'Use a different provider key', 'Then press Save again']];
  if (st === 403) return ['Key blocked or no permission', ['Check the key is enabled and not restricted', 'Create a fresh key and Save it', p.id === 'gemini' ? 'In Google AI Studio make sure the key has Gemini API access' : 'Check your account is not suspended']];
  if (st === 429) return ['Free limit reached for now', ['Wait 1 minute and test again', 'Daily free quota resets automatically', 'Other keys keep working meanwhile']];
  if (st === 404 || st === 410) return ['Model not available', ['Press Save again: the app picks a working model', p.id === 'openrouter' ? 'OpenRouter: open openrouter.ai/settings/privacy and allow free models' : 'If it repeats, create a new key']];
  if (st === 0 || /timeout|network|failed to fetch/i.test(msg)) {
    if (p.id === 'nvidia' && !(state.pcEngine?.connected && state.pcEngine?.pin)) {
      return ['PC Engine not connected', ['NVIDIA NIM blocks direct browser calls (CORS)', 'Go to Live Clipper → Connect PC Engine (http://127.0.0.1:5050) with your PIN, then retest']];
    }
    return ['Could not reach the server', ['Check internet / turn off VPN or ad-blocker', 'Try again in a minute']];
  }
  return ['Unexpected error', [msg ? `Error: ${msg}` : 'Press Save to retest', 'If it repeats, create a new key']];
}
function showProviderFix(p, err) {
  const [title, steps] = providerFix(p, err), link = PROV_LINKS[p.id];
  openModal(p.name + ' · ' + title, `<div class="space-y-2 text-xs text-ink">
    <ol class="list-decimal pl-4 space-y-1">${steps.map(x => '<li>' + escapeHtml(x) + '</li>').join('')}</ol>
    <div class="text-[10px] text-muted break-words">${escapeHtml(String(err?.message || err?.msg || '').replace(/(sk-|AIza|gsk_|nvapi-|ghp_)[\w-]+/g, '•••').slice(0, 140))}</div>
    <div class="flex gap-2 pt-1">${link ? `<a href="${link}" target="_blank" rel="noopener" class="px-3 py-1.5 rounded-lg bg-ink text-white text-[11px] font-bold">Get new key</a>` : ''}<button onclick="closeModal()" class="px-3 py-1.5 rounded-lg bg-white border border-warmborder text-[11px] font-bold">Close</button></div></div>`);
}
// Plain status of one key after a test: what it means and what to do (Hindi / English)
const PROV_STATE_TEXT = {
  ok: { hi: 'चालू', en: 'Working', tone: 'ok' },
  badkey: { hi: 'key गलत / हटाई गई', en: 'Wrong or deleted key', tone: 'bad' },
  nocredit: { hi: 'खाते में क्रेडिट नहीं', en: 'No credit on account', tone: 'bad' },
  blocked: { hi: 'key बंद / अनुमति नहीं', en: 'Key blocked / no permission', tone: 'bad' },
  limit: { hi: 'फ़्री सीमा पूरी — थोड़ी देर बाद', en: 'Free limit hit — try later', tone: 'warn' },
  daylimit: { hi: 'आज की फ़्री सीमा पूरी', en: 'Free limit for today used up', tone: 'warn' },
  retired: { hi: 'GitHub ने यह सेवा बंद कर दी', en: 'Closed by GitHub', tone: 'none' },
  offline: { hi: 'इंटरनेट नहीं', en: 'No internet', tone: 'warn' },
  network: { hi: 'सर्वर तक नहीं पहुँचा', en: 'Could not reach server', tone: 'warn' },
  cors: { hi: 'PC Engine चालू करें', en: 'Start PC Engine', tone: 'warn' },
  nomodel: { hi: 'AI मॉडल बदल गया — Test दबाएँ', en: 'Model not found — test again', tone: 'warn' },
  other: { hi: 'जवाब नहीं मिला', en: 'No answer', tone: 'bad' }
};
function classifyProviderError(p, err) {
  const st = err?.status ?? 0, msg = String(err?.message || err?.msg || '');
  if (!navigator.onLine) return 'offline';
  if (p && p.retired) return 'retired';
  if (err?.daily) return 'daylimit';
  if (st === 401 || /invalid.*key|api key not valid|incorrect api key|user not found|unauthori[sz]ed/i.test(msg)) return 'badkey';
  if (st === 402) return 'nocredit';
  if (st === 403) return 'blocked';
  if (st === 429 || /rate.?limit|quota|resource.?exhausted/i.test(msg)) return 'limit';
  if (st === 404 || st === 410 || /decommission|model.{0,40}not (?:exist|found)/i.test(msg)) return 'nomodel';
  if (/empty ai response|empty reply|cut off|not valid json/i.test(msg)) return 'other';
  if (st === 0 || /timeout|network|failed to fetch/i.test(msg)) return (p.id === 'nvidia' && !(state.pcEngine?.connected && state.pcEngine?.pin)) ? 'cors' : 'network';
  return 'other';
}
// "Gemini: आज की फ़्री सीमा पूरी · Groq: key गलत / हटाई गई"
function aiFailList(fails) { return Object.values(fails || {}).map(f => { const s = PROV_STATE_TEXT[f.code] || PROV_STATE_TEXT.other; return `${f.name}: ${aiTr(s)}`; }); }
function aiFailText(fails) { const l = aiFailList(fails); return aiTr(aiBi('AI ने जवाब नहीं दिया', 'No AI answered')) + (l.length ? `. ${l.join(' · ')}` : ''); }
function providerStateCode(p) {
  if (p.retired) return 'retired';
  if (!p.apiKey && p.id !== 'ollama') return 'nokey';
  if (p.status === 'ok') return 'ok';
  if (p.status === 'warn' || p.status === 'limit' || p.status === 'offline') return p.err?.code || (p.status === 'limit' ? 'limit' : p.status === 'offline' ? 'offline' : 'other');
  return 'untested';
}
// One real test call per key: finds the best free model, sends a tiny prompt (16 tokens) and records the result
async function testOneProvider(p) {
  if (p.retired) return 'retired';
  if (!navigator.onLine) { p.status = 'offline'; p.err = { status: 0, msg: 'offline', code: 'offline' }; p.testedAt = Date.now(); return 'offline'; }
  const t0 = performance.now();
  const ping = () => callSingleProvider(p, 'Reply with OK.', 'Say OK', [], [], { maxTokens: 300, timeoutMs: 25000, temperature: 0 });
  try {
    await autoDiscoverBestFreeModel(p);
    try { await ping(); }
    catch (e1) {
      if (p.id === 'nvidia' && (e1?.status === 404 || e1?.status === 410 || e1?.status === 400 || e1?.status === 422 || /Empty AI response/i.test(String(e1?.message || '')))) {
        const fallbacks = ['nvidia/nemotron-3-ultra-550b-a55b', 'mistralai/mistral-large-4-1t-a52b', 'nvidia/nemotron-3.5-super-vl-120b-a12b', 'moonshotai/kimi-k3.1-pro', 'nvidia/nemotron-3.5-lightning-30b-a3b', 'google/gemma-3-12b-it', 'google/gemma-3-4b-it', 'minimaxai/minimax-m3.1-flash', 'z-ai/glm-5.3-flash'].filter(m => m !== p.model);
        let ok = false;
        for (const m of fallbacks) { p.model = m; try { await ping(); ok = true; break; } catch (e2) { if (e2?.status === 401 || e2?.status === 403 || e2?.status === 429) throw e2; } }
        if (!ok) throw e1;
      } else throw e1;
    }
    p.ms = Math.round(performance.now() - t0); p.status = 'ok'; p.err = null; p.testedAt = Date.now();
    if (PROVIDER_HEALTH[p.id]) { PROVIDER_HEALTH[p.id].coolUntil = 0; PROVIDER_HEALTH[p.id].failAt = 0; }
    return 'ok';
  } catch (e) {
    const code = classifyProviderError(p, e);
    p.status = code === 'limit' || code === 'daylimit' ? 'limit' : code === 'offline' ? 'offline' : 'warn';
    p.err = { status: e.status || 0, msg: String(e.message || '').replace(/(sk-|AIza|gsk_|nvapi-|ghp_|github_pat_)[\w-]+/g, '•••').slice(0, 160), code };
    p.testedAt = Date.now();
    if (code === 'limit' || code === 'daylimit') markProviderResult(p, false, 0, 429);
    return code;
  }
}
async function testAllProviders(opts = {}) {
  const silent = Boolean(opts && opts.silent);
  if (testAllProviders._busy) return testAllProviders._busy;
  testAllProviders._busy = (async () => {
    try { await detectOllamaOnStartup(); } catch (e) {}
    const list = state.providers.filter(p => p.apiKey && p.enabled !== false && !p.retired);
    const res = await Promise.all(list.map(async p => { const code = await testOneProvider(p); return code === 'ok' ? null : [p, p.err || {}]; }));
    try { localStorage.setItem('ssiro_keys_tested_at', String(Date.now())); } catch (e) {}
    saveState(); renderAll();
    if (silent) return;
    const bad = res.filter(Boolean);
    const en = (window.SSIRO_Progress && SSIRO_Progress.lang && SSIRO_Progress.lang() === 'en');
    if (!list.length) { showToast(en ? 'No AI key added yet' : 'अभी कोई AI key नहीं जोड़ी', 'info'); return; }
    if (!bad.length) { showToast(en ? `✓ All ${list.length} keys working` : `✓ सभी ${list.length} keys चालू हैं`); return; }
    openModal(en ? `${bad.length} key(s) need attention` : `${bad.length} key में दिक्कत`, bad.map(([p, e]) => { const [t, st] = providerFix(p, e); const s0 = PROV_STATE_TEXT[e.code] || PROV_STATE_TEXT.other; return `<div class="mb-3 text-xs"><div class="font-bold ${s0.tone === 'warn' ? 'text-amber-700' : 'text-crimson'}">${escapeHtml(p.name)}: ${escapeHtml(en ? s0.en : s0.hi)}</div><div class="text-muted">${escapeHtml(t)}</div><ol class="list-decimal pl-4">${st.map(x => '<li>' + escapeHtml(x) + '</li>').join('')}</ol></div>`; }).join('') + `<button onclick="closeModal()" class="px-3 py-1.5 rounded-lg bg-white border border-warmborder text-[11px] font-bold">${'Close'}</button>`);
  })();
  try { return await testAllProviders._busy; } finally { testAllProviders._busy = null; }
}
