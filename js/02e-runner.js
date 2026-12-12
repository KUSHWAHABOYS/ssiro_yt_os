/* ===== SSIRO 24x7 Runner: all daily background work runs inside the app (no GitHub, no cloud) =====
   One small scheduler for every background job (Upload Autopilot, comments, Evidence Vault, tracking).
   - Only ONE open tab/window runs the jobs (Web Locks leader; localStorage heartbeat as fallback),
     so two windows never edit the same video or spend quota/tokens twice.
   - One job at a time, never overlapping. Each job has its own gap; failures back off (x2, max 3 h).
   - Remembers last/next run per job in localStorage: after a restart or sleep, a missed job runs once
     (not many times), then goes back to its normal gap.
   - Saves free AI tokens: background AI calls have a daily budget; when every AI key is rate-limited
     the AI jobs wait instead of burning retries. Manual work (your clicks) is never limited by this.
   - Shows today's runs, next run per job and who is running them (window.SSIRO_24x7.cardHtml()).
   API:
     SSIRO_24x7.register(id, { label:{hi,en}, everyMin, firstDelayMin, ai, when(), run() })
       when() → true, or a short reason string to skip for now; run() → message string (optional)
     SSIRO_24x7.register(id, { label, everyMin, external:true })  // job runs elsewhere, reports with note()
     SSIRO_24x7.note(id, msg, ok)  ·  runNow(id)  ·  bgAllowed()  ·  isLeader()  ·  setPaused(bool) */
(function () {
  const LS = 'ssiro_24x7_v1', LS_HB = 'ssiro_24x7_hb';
  const TAB = Math.random().toString(36).slice(2, 9);
  const jobs = new Map();
  let leader = false, running = '', started = false, timer = null;
  const L = () => (window.SSIRO_Progress && SSIRO_Progress.lang && SSIRO_Progress.lang() === 'en') ? 'en' : 'hi';
  const tr = (x) => (x && typeof x === 'object') ? (x[L()] || x.hi || x.en || '') : String(x ?? '');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

  function load() {
    let s = {};
    try { s = JSON.parse(localStorage.getItem(LS) || '{}') || {}; } catch (e) {}
    s.jobs = s.jobs || {}; s.log = Array.isArray(s.log) ? s.log : [];
    s.ai = s.ai || { day: dayKey(), calls: 0 };
    if (s.ai.day !== dayKey()) s.ai = { day: dayKey(), calls: 0 };
    if (!Number(s.aiBudget)) s.aiBudget = 80;
    s.log = s.log.filter(x => dayKey(x.at) === dayKey()).slice(-80);
    return s;
  }
  let S = load();
  function save() { try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) {} }
  function js(id) { return S.jobs[id] || (S.jobs[id] = { last: 0, next: 0, fails: 0, msg: '', ok: true, runs: 0 }); }
  function changed() { save(); try { window.dispatchEvent(new CustomEvent('ssiro24x7')); } catch (e) {} paintCard(); }
  function addLog(id, msg, ok, skipped) {
    if (S.ai.day !== dayKey()) { S.ai = { day: dayKey(), calls: 0 }; S.log = []; }
    S.log.push({ id, at: Date.now(), msg: String(msg || '').slice(0, 140), ok: ok !== false, skipped: Boolean(skipped) });
    if (S.log.length > 80) S.log = S.log.slice(-80);
  }

  // ---------- leader: one window runs the jobs ----------
  function takeLeadByHeartbeat() {
    try {
      const hb = JSON.parse(localStorage.getItem(LS_HB) || 'null');
      if (!hb || hb.tab === TAB || Date.now() - hb.at > 90000) { localStorage.setItem(LS_HB, JSON.stringify({ tab: TAB, at: Date.now() })); leader = true; }
      else leader = false;
    } catch (e) { leader = true; }
  }
  function electLeader() {
    if (navigator.locks && navigator.locks.request) {
      // Held for the life of this tab; the next open tab takes over by itself when this one closes
      navigator.locks.request('ssiro-24x7-leader', () => { leader = true; changed(); setTimeout(tick, 1500); return new Promise(() => {}); }).catch(() => { takeLeadByHeartbeat(); });
    } else {
      takeLeadByHeartbeat();
      setInterval(takeLeadByHeartbeat, 30000);
      window.addEventListener('beforeunload', () => { try { const hb = JSON.parse(localStorage.getItem(LS_HB) || 'null'); if (hb && hb.tab === TAB) localStorage.removeItem(LS_HB); } catch (e) {} });
    }
  }

  // ---------- AI token budget for background work ----------
  let bgDepth = 0;
  const api = {
    inBackground: () => bgDepth > 0,
    aiAllowed() { if (S.ai.day !== dayKey()) { S.ai = { day: dayKey(), calls: 0 }; save(); } return S.ai.calls < S.aiBudget; },
    countAi() { if (bgDepth <= 0) return; if (S.ai.day !== dayKey()) S.ai = { day: dayKey(), calls: 0 }; S.ai.calls++; save(); },
    aiUsage: () => ({ calls: S.ai.day === dayKey() ? S.ai.calls : 0, budget: S.aiBudget }),
    async wrapBg(fn) { bgDepth++; try { return await fn(); } finally { bgDepth = Math.max(0, bgDepth - 1); } },
    setAiBudget(n) { S.aiBudget = Math.max(10, Math.min(500, Math.round(Number(n) || 80))); changed(); }
  };
  function aiAllCooling() {
    try {
      if (typeof getActiveProviders !== 'function' || typeof providerIsCooling !== 'function') return false;
      const act = getActiveProviders();
      return act.length > 0 && act.every(p => providerIsCooling(p));
    } catch (e) { return false; }
  }
  function aiNone() { try { return typeof getActiveProviders === 'function' && getActiveProviders().length === 0; } catch (e) { return false; } }

  // ---------- scheduler ----------
  function ready() { return Boolean(window.__tabReady) && (typeof VAULT_READY === 'undefined' || VAULT_READY); }
  function bgAllowed() { return leader && !S.paused && navigator.onLine !== false; }
  function nextMidnight() { const d = new Date(); d.setHours(24, 5, 0, 0); return d.getTime(); }

  async function runJob(id, j, manual) {
    const st = js(id), now = Date.now();
    running = id; changed();
    bgDepth++;
    let msg = '', ok = true;
    try {
      const r = await Promise.race([
        Promise.resolve().then(() => j.run({ manual })),
        new Promise((_, rej) => setTimeout(() => rej(new Error(L() === 'en' ? 'took too long (25 min), stopped' : 'बहुत देर लगी (25 मिनट), रोका')), 25 * 60000))
      ]);
      msg = typeof r === 'string' ? r : (r && r.msg) || '';
      if (r && r.ok === false) ok = false;
    } catch (e) { ok = false; msg = String(e && e.message || e).slice(0, 140); }
    finally { bgDepth = Math.max(0, bgDepth - 1); }
    st.last = Date.now(); st.runs = (st.runs || 0) + 1; st.ok = ok; st.msg = msg || (ok ? (L() === 'en' ? 'Done' : 'पूरा') : '');
    if (ok) { st.fails = 0; st.next = st.last + j.everyMin * 60000 + Math.round(Math.random() * 45000); }
    else { st.fails = Math.min(6, (st.fails || 0) + 1); st.next = st.last + Math.min(180, j.everyMin * Math.pow(2, st.fails)) * 60000; }
    addLog(id, st.msg, ok);
    running = '';
    changed();
    return ok;
  }

  async function tick() {
    if (!started || running || !ready() || !bgAllowed()) { paintCard(); return; }
    const now = Date.now();
    const due = [...jobs.entries()].filter(([id, j]) => !j.external && js(id).next <= now)
      .sort((a, b) => js(a[0]).next - js(b[0]).next);
    for (const [id, j] of due) {
      const st = js(id);
      let why = '';
      try { const w = j.when ? j.when() : true; if (w !== true && w) why = String(w); } catch (e) { why = String(e.message || e); }
      if (!why && j.ai) {
        if (aiNone()) why = L() === 'en' ? 'No AI key working' : 'कोई AI key चालू नहीं';
        else if (!api.aiAllowed()) { st.next = nextMidnight(); st.msg = L() === 'en' ? `Today's background AI limit (${S.aiBudget}) used — resumes tomorrow` : `आज की बैकग्राउंड AI सीमा (${S.aiBudget}) पूरी — कल फिर चलेगा`; addLog(id, st.msg, true, true); changed(); continue; }
        else if (aiAllCooling()) { st.next = now + 10 * 60000; st.msg = L() === 'en' ? 'All AI keys busy (rate limit) — retry in 10 min' : 'सारी AI keys अभी व्यस्त (rate limit) — 10 मिनट बाद'; changed(); continue; }
      }
      if (why) { st.next = now + Math.min(j.everyMin, 15) * 60000; if (st.msg !== why) { st.msg = why; } st.skip = true; changed(); continue; }
      st.skip = false;
      await runJob(id, j, false);
      break; // one job per tick: spreads the work and the quota
    }
  }

  function register(id, j) {
    const job = Object.assign({ everyMin: 60, firstDelayMin: 1, ai: false, external: false, label: id }, j || {});
    jobs.set(id, job);
    const st = js(id);
    // first run ever (or job gap changed a lot): start a little after load, staggered so jobs don't pile up
    if (!st.next || st.next - Date.now() > job.everyMin * 60000 * 2) st.next = Date.now() + (job.firstDelayMin * 60000) + jobs.size * 20000;
    save();
    return job;
  }
  function note(id, msg, ok = true) {
    const st = js(id), j = jobs.get(id);
    st.last = Date.now(); st.runs = (st.runs || 0) + 1; st.ok = ok; st.msg = String(msg || '').slice(0, 140);
    if (j) st.next = st.last + j.everyMin * 60000;
    addLog(id, st.msg, ok);
    changed();
  }
  async function runNow(id) {
    const j = jobs.get(id); if (!j || j.external) return false;
    if (running) { try { showToast(L() === 'en' ? 'Another job is running, wait a moment' : 'दूसरा काम चल रहा है, थोड़ा रुकें', 'info'); } catch (e) {} return false; }
    let why = ''; try { const w = j.when ? j.when() : true; if (w !== true && w) why = String(w); } catch (e) {}
    if (why) { try { showToast(why, 'info'); } catch (e) {} return false; }
    return runJob(id, j, true);
  }
  function setPaused(v) { S.paused = Boolean(v); addLog('_', S.paused ? (L() === 'en' ? 'All background work paused' : 'सारा बैकग्राउंड काम रोका') : (L() === 'en' ? 'Background work resumed' : 'बैकग्राउंड काम फिर चालू'), true, true); changed(); if (!S.paused) setTimeout(tick, 800); }

  function start() {
    if (started) return; started = true;
    electLeader();
    timer = setInterval(tick, 30000);
    setTimeout(tick, 20000);
    window.addEventListener('online', () => setTimeout(tick, 3000));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(tick, 2000); });
    // other tabs update the card when the leader writes
    window.addEventListener('storage', (e) => { if (e.key === LS) { S = load(); paintCard(); } });
  }

  // ---------- status card ----------
  const fmtTime = (t) => { if (!t) return '—'; const d = new Date(t), today = dayKey(t) === dayKey(); const hm = d.toLocaleTimeString(L() === 'en' ? 'en-IN' : 'hi-IN', { hour: 'numeric', minute: '2-digit' }); return today ? hm : `${d.toLocaleDateString(L() === 'en' ? 'en-IN' : 'hi-IN', { day: 'numeric', month: 'short' })} ${hm}`; };
  const inMin = (t) => { const m = Math.round((t - Date.now()) / 60000); if (m <= 0) return L() === 'en' ? 'now' : 'अभी'; if (m < 60) return L() === 'en' ? `in ${m} min` : `${m} मिनट में`; const h = Math.floor(m / 60), r = m % 60; return L() === 'en' ? `in ${h}h ${r}m` : `${h} घं ${r} मि में`; };
  function cardHtml() {
    const en = L() === 'en';
    const who = S.paused ? ['bg-amber-50 text-amber-800 border-amber-200', en ? 'Paused' : 'रुका हुआ']
      : !leader ? ['bg-stone-100 text-muted border-warmborder', en ? 'Running in another window' : 'दूसरी विंडो में चल रहा है']
      : navigator.onLine === false ? ['bg-red-50 text-crimson border-red-200', en ? 'No internet — waiting' : 'इंटरनेट नहीं — रुका है']
      : ['bg-emerald-50 text-emerald-700 border-emerald-200', running ? (en ? 'Working now' : 'अभी काम कर रहा है') : (en ? 'On — this window runs it' : 'चालू — यही विंडो चला रही है')];
    const u = api.aiUsage();
    const rows = [...jobs.entries()].map(([id, j]) => {
      const st = js(id), isRun = running === id;
      const todayN = S.log.filter(x => x.id === id && !x.skipped).length;
      const dot = isRun ? 'bg-amber-400 animate-pulse' : st.skip ? 'bg-stone-300' : st.ok === false ? 'bg-red-500' : st.last ? 'bg-emerald-500' : 'bg-stone-300';
      const nextTxt = isRun ? (en ? 'running…' : 'चल रहा है…') : (S.paused || !leader) ? '—' : `${fmtTime(st.next)} · ${inMin(st.next)}`;
      return `<div class="p-2.5 rounded-xl bg-[#F7F6F2] border border-warmborder">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0"><span class="w-2 h-2 rounded-full shrink-0 ${dot}"></span><span class="text-xs font-bold text-ink truncate">${esc(tr(j.label))}</span></div>
          ${j.external ? '' : `<button data-r247-run="${esc(id)}" class="shrink-0 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-white border border-warmborder text-ink" ${isRun || running ? 'disabled' : ''}>${en ? 'Run now' : 'अभी चलाएँ'}</button>`}
        </div>
        <div class="mt-1 grid grid-cols-1 sm:grid-cols-3 gap-1 text-[10.5px] text-muted">
          <span>${en ? 'Last' : 'पिछला'}: <b class="text-ink">${fmtTime(st.last)}</b></span>
          <span>${en ? 'Next' : 'अगला'}: <b class="text-ink">${esc(nextTxt)}</b></span>
          <span>${en ? 'Today' : 'आज'}: <b class="text-ink">${todayN}</b> · ${en ? 'every' : 'हर'} ${j.everyMin >= 60 ? (j.everyMin / 60) + (en ? ' h' : ' घंटे') : j.everyMin + (en ? ' min' : ' मिनट')}</span>
        </div>
        ${st.msg ? `<div class="mt-1 text-[10.5px] ${st.ok === false ? 'text-crimson' : 'text-muted'} truncate" title="${esc(st.msg)}">${esc(st.msg)}</div>` : ''}
      </div>`;
    }).join('');
    const log = S.log.slice(-8).reverse().map(x => `<li class="flex gap-2"><span class="text-muted shrink-0 w-14">${fmtTime(x.at)}</span><span class="${x.ok ? 'text-ink' : 'text-crimson'} truncate">${esc(tr((jobs.get(x.id) || {}).label || ''))}${x.msg ? ' — ' + esc(x.msg) : ''}</span></li>`).join('');
    return `<div id="ssiro247Card" class="bento-card p-5 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="min-w-0">
          <h2 class="text-sm font-bold text-ink">${en ? '24x7 work (inside the app)' : '24x7 काम (इसी ऐप में)'}</h2>
          <p class="text-[11px] text-muted">${en ? 'Runs on its own while the app is open — minimized is fine. On PC use the desktop app: it keeps running from the tray.' : 'ऐप खुला रहे तो अपने-आप चलता है, छोटा (minimize) करके भी। PC पर डेस्कटॉप ऐप इस्तेमाल करें: बंद करने पर भी नीचे ट्रे में चलता रहता है।'}</p>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <span class="px-2 py-0.5 rounded-full border text-[10px] font-bold ${who[0]}">${who[1]}</span>
          <button id="r247PauseBtn" class="px-2.5 py-1 rounded-lg text-[10px] font-bold ${S.paused ? 'bg-emeraldpro text-white' : 'bg-white border border-warmborder text-ink'}">${S.paused ? (en ? 'Resume' : 'फिर चालू करें') : (en ? 'Pause all' : 'सब रोकें')}</button>
        </div>
      </div>
      <div class="flex flex-wrap items-center gap-2 text-[11px]">
        <span class="text-muted">${en ? 'Background AI calls today' : 'आज बैकग्राउंड AI कॉल'}:</span>
        <span class="font-bold text-ink">${u.calls} / ${u.budget}</span>
        <div class="flex-1 min-w-[80px] h-1.5 rounded-full bg-stone-200 overflow-hidden"><div class="h-full ${u.calls >= u.budget ? 'bg-red-500' : 'bg-emerald-500'}" style="width:${Math.min(100, Math.round(u.calls / u.budget * 100))}%"></div></div>
        <select id="r247Budget" class="px-1.5 py-0.5 rounded-lg border border-warmborder bg-white text-[10px]" title="${en ? 'Daily limit for background AI calls (your own clicks are not limited)' : 'बैकग्राउंड AI की रोज़ की सीमा (आपके अपने काम पर कोई सीमा नहीं)'}">${[40, 80, 150, 300].map(n => `<option value="${n}" ${n === u.budget ? 'selected' : ''}>${n}</option>`).join('')}</select>
      </div>
      <div class="space-y-1.5">${rows || `<div class="text-[11px] text-muted">${en ? 'Jobs load a few seconds after the app opens.' : 'ऐप खुलने के कुछ सेकंड बाद काम दिखेंगे।'}</div>`}</div>
      ${log ? `<details class="text-[11px]"><summary class="cursor-pointer font-semibold text-ink">${en ? "Today's log" : 'आज क्या-क्या हुआ'}</summary><ul class="mt-1.5 space-y-0.5">${log}</ul></details>` : ''}
    </div>`;
  }
  function paintCard() {
    const el = document.getElementById('ssiro247Card');
    if (!el) return;
    const wrap = document.createElement('div'); wrap.innerHTML = cardHtml();
    el.replaceWith(wrap.firstElementChild);
  }
  // one delegated listener: the card is re-painted often
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-r247-run]');
    if (b) { runNow(b.getAttribute('data-r247-run')); return; }
    if (e.target.closest && e.target.closest('#r247PauseBtn')) setPaused(!S.paused);
  });
  document.addEventListener('change', (e) => { if (e.target && e.target.id === 'r247Budget') api.setAiBudget(e.target.value); });
  setInterval(paintCard, 30000);

  window.SSIRO_24x7 = Object.assign(api, { register, note, runNow, setPaused, start, bgAllowed, isLeader: () => leader, paused: () => Boolean(S.paused), running: () => running, cardHtml, paintCard, status: () => ({ leader, paused: Boolean(S.paused), running, jobs: JSON.parse(JSON.stringify(S.jobs)), log: S.log.slice() }) });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
