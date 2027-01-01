/* ===== SSIRO 24x7 Runner: all daily background work runs inside the app (no GitHub, no cloud) =====
   One small scheduler for every background job (Upload Autopilot, Channel Worker, playlists, credits, tracking).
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
    ['comments', 'vault'].forEach(id => { delete s.jobs[id]; s.log = s.log.filter(x => x.id !== id); }); // run records of two jobs removed in v272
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
  // logged out / locked app: nothing runs in the background
  function ready() { return Boolean(window.__tabReady) && (typeof VAULT_READY === 'undefined' || VAULT_READY) && !document.documentElement.classList.contains('ssiro-auth-locked'); }
  // v231: across devices (phone + PC) only one runs the jobs. 02h-presence.js sets the gate from a lease in Drive.
  let gate = null;
  function gateState() { try { return gate ? (gate() || { ok: true }) : { ok: true }; } catch (e) { return { ok: true }; } }
  function bgAllowed() { return leader && !S.paused && navigator.onLine !== false && gateState().ok; }
  function nextMidnight() { const d = new Date(); d.setHours(24, 5, 0, 0); return d.getTime(); }

  async function runJob(id, j, manual) {
    const st = js(id), now = Date.now();
    running = id; changed();
    if (!manual) bgDepth++; // a job the owner started himself (Run now) is not background work: no background AI limit
    let msg = '', ok = true;
    const work = Promise.resolve().then(() => j.run({ manual }));
    let slow = false;
    try {
      const r = await Promise.race([
        work,
        new Promise((_, rej) => setTimeout(() => { slow = true; rej(new Error(L() === 'en' ? 'took over 25 min' : '25 मिनट से ज़्यादा लगे')); }, 25 * 60000))
      ]);
      msg = typeof r === 'string' ? r : (r && r.msg) || '';
      if (r && r.ok === false) ok = false;
    } catch (e) { ok = false; msg = String(e && e.message || e).slice(0, 140); }
    // a slow job is not stopped by the timer, so the slot stays taken until it really ends (max 2 h more): no job starts on top of it
    if (slow) { try { await Promise.race([work.catch(() => {}), new Promise(r => setTimeout(r, 120 * 60000))]); } catch (e) {} }
    if (!manual) bgDepth = Math.max(0, bgDepth - 1);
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
    if (!leader) { try { showToast(L() === 'en' ? 'Jobs run in your other open window' : 'काम दूसरी खुली विंडो में चल रहे हैं', 'info'); } catch (e) {} return false; } // never run beside the leader window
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
    const g = gateState();
    const who = S.paused ? ['warn', en ? 'Paused' : 'रुका हुआ']
      : !leader ? ['none', en ? 'Other window' : 'दूसरी विंडो में']
      : !g.ok ? ['none', tr(g.label) || (en ? 'Other device' : 'दूसरे डिवाइस पर')]
      : navigator.onLine === false ? ['bad', en ? 'No internet' : 'इंटरनेट नहीं']
      : ['ok', running ? (en ? 'Working' : 'काम चल रहा') : (en ? 'On' : 'चालू')];
    const u = api.aiUsage();
    const rows = [...jobs.entries()].map(([id, j]) => {
      const st = js(id), isRun = running === id;
      const todayN = S.log.filter(x => x.id === id && !x.skipped).length;
      const dot = isRun ? 'bg-amber-400 animate-pulse' : st.skip ? 'bg-stone-300' : st.ok === false ? 'bg-red-500' : st.last ? 'bg-emerald-500' : 'bg-stone-300';
      const nextTxt = isRun ? (en ? 'running…' : 'चल रहा है…') : (S.paused || !leader || !g.ok) ? '—' : inMin(st.next);
      const every = j.everyMin >= 60 ? (j.everyMin / 60) + (en ? 'h' : ' घंटे') : j.everyMin + (en ? 'm' : ' मि');
      return `<div class="ak-job">
        <span class="w-2 h-2 rounded-full shrink-0 ${dot}"></span>
        <div class="min-w-0 flex-1">
          <div class="ak-key-name leading-snug">${esc(tr(j.label))}</div>
          <div class="ak-key-sub truncate" title="${esc(st.msg || '')}">${en ? 'Next' : 'अगला'} ${esc(nextTxt)} · ${en ? 'every' : 'हर'} ${every} · ${en ? 'today' : 'आज'} ${todayN}${st.ok === false && st.msg ? ` · <span class="text-crimson">${esc(st.msg)}</span>` : ''}</div>
        </div>
        ${j.external ? '' : `<button data-r247-run="${esc(id)}" class="ak-btn ak-btn-sm shrink-0" ${isRun || running ? 'disabled' : ''}>${'Run'}</button>`}
      </div>`;
    }).join('');
    const log = S.log.slice(-8).reverse().map(x => `<li class="flex gap-2"><span class="text-muted shrink-0 w-14">${fmtTime(x.at)}</span><span class="${x.ok ? 'text-ink' : 'text-crimson'} truncate">${esc(tr((jobs.get(x.id) || {}).label || ''))}${x.msg ? ' — ' + esc(x.msg) : ''}</span></li>`).join('');
    const pct = Math.min(100, Math.round(u.calls / u.budget * 100));
    const help = en
      ? '• Runs only while the app is running on some device.\n• PC desktop app: keeps running from the tray after you close it.\n• Phone: runs only while the app is on screen; it stops when you switch apps or lock the phone.\n• Phone and PC both open: only one runs the jobs (PC first), so nothing is done twice. Needs Drive Sync.\n• The AI limit counts only background work; your own clicks are never limited.'
      : '• काम तभी चलता है जब किसी डिवाइस पर ऐप चल रहा हो।\n• PC डेस्कटॉप ऐप: बंद करने पर भी ट्रे में चलता रहता है।\n• फ़ोन: सिर्फ़ तब चलता है जब ऐप स्क्रीन पर खुला हो; दूसरा ऐप खोलते या फ़ोन लॉक करते ही रुकता है।\n• फ़ोन और PC दोनों खुले हों तो काम सिर्फ़ एक पर चलता है (पहले PC), ताकि कुछ दो बार न हो। इसके लिए Drive Sync चालू हो।\n• AI सीमा सिर्फ़ बैकग्राउंड काम की है, आपके अपने काम पर कोई सीमा नहीं।';
    const helpHtml = (typeof helpToggle === 'function') ? helpToggle('ak_247', help.replace(/\n/g, '<br>'), en ? 'How it works' : 'कैसे काम करता है?') : '';
    return `<div id="ssiro247Card" class="bento-card p-4 sm:p-5 space-y-3">
      <div class="ak-head">
        <div class="ak-title">${en ? '24x7 work' : '24x7 काम'} <span class="ak-pill is-${who[0]}"><span></span>${who[1]}</span></div>
        <button id="r247PauseBtn" class="ak-btn shrink-0 ${S.paused ? 'ak-btn-green' : ''}">${S.paused ? ('Resume') : ('Pause')}</button>
      </div>
      <div class="ak-meter">
        <span class="ak-key-sub shrink-0">${en ? 'AI today' : 'आज AI'}</span>
        <div class="ak-meter-bar"><div class="${u.calls >= u.budget ? 'bg-red-500' : 'bg-emerald-500'}" style="width:${pct}%"></div></div>
        <b class="text-[12px] text-ink shrink-0">${u.calls}/</b>
        <select id="r247Budget" class="ak-sel shrink-0" title="${en ? 'Daily limit for background AI calls' : 'बैकग्राउंड AI की रोज़ की सीमा'}">${[40, 80, 150, 300].map(n => `<option value="${n}" ${n === u.budget ? 'selected' : ''}>${n}</option>`).join('')}</select>
      </div>
      <div class="space-y-1.5">${rows || `<div class="ak-sub">${en ? 'Jobs appear in a few seconds.' : 'काम कुछ सेकंड में दिखेंगे।'}</div>`}</div>
      ${log ? `<details class="ak-fold"><summary>${en ? "Today's log" : 'आज क्या हुआ'}</summary><ul class="mt-1.5 space-y-0.5 text-[11px]">${log}</ul></details>` : ''}
      ${helpHtml}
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

  // another device ran these jobs (time per job): don't run them again here before their normal gap
  function adoptRuns(map) {
    let n = 0;
    Object.entries(map || {}).forEach(([id, t]) => {
      const j = jobs.get(id); if (!j || j.external) return; const st = js(id);
      if ((Number(t) || 0) > (st.last || 0)) { st.last = Number(t); st.next = Math.max(st.next || 0, st.last + j.everyMin * 60000); n++; }
    });
    if (n) changed();
  }
  function setGate(fn) { gate = typeof fn === 'function' ? fn : null; paintCard(); }
  window.SSIRO_24x7 = Object.assign(api, { setGate, gateState, adoptRuns, register, note, runNow, setPaused, start, bgAllowed, isLeader: () => leader, paused: () => Boolean(S.paused), running: () => running, cardHtml, paintCard, status: () => ({ leader, paused: Boolean(S.paused), running, jobs: JSON.parse(JSON.stringify(S.jobs)), log: S.log.slice() }) });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
