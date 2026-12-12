/* ===== SSIRO AI Progress: one small live panel for every AI job =====
   Shows: what the AI is doing (plain Hindi step), a % bar, which AI is answering, elapsed time,
   and a clear line when an AI fails and another one takes over.

   Use from any module:
     const job = SSIRO_Progress.begin('थंबनेल बना रहा है');
     job.step('टॉपिक समझ रहा है', 0, 30);       // text, from %, to % (bar creeps toward "to" while AI works)
     job.step('कॉन्सेप्ट बना रहा है', 30, 95);
     job.done('6 कॉन्सेप्ट तैयार');              // or job.fail('...')
   or:  await SSIRO_Progress.run('रिसर्च कर रहा है', async (job) => { ... });
   runMasterAI() hooks in by itself: inside a job it reports the AI name / switches on that job;
   with no job open it shows its own small job. Nothing here throws. */
(function () {
  const jobs = new Map();
  const open = []; // jobs started with begin()/run() that are still working (newest last)
  let seq = 0, tick = null, root = null;

  const TONE = { busy: '#f59e0b', ok: '#10b981', err: '#ef4444', warn: '#f59e0b' };
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const short = (name) => String(name || '').split(' (')[0].split(' ')[0];
  const secs = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return s < 60 ? s + 's' : Math.floor(s / 60) + 'm ' + String(s % 60).padStart(2, '0') + 's'; };

  function ensureRoot() {
    if (root && document.body.contains(root)) return root;
    root = document.createElement('div');
    root.id = 'ssiroAiProgress';
    root.setAttribute('role', 'status');
    root.setAttribute('aria-live', 'polite');
    const mobile = window.matchMedia && window.matchMedia('(max-width: 1023px)').matches;
    root.style.cssText = 'position:fixed;z-index:9998;display:flex;flex-direction:column;gap:6px;pointer-events:none;'
      + (mobile ? 'top:calc(env(safe-area-inset-top,0px) + 8px);left:50%;transform:translateX(-50%);width:min(340px,94vw);'
                : 'left:14px;bottom:calc(env(safe-area-inset-bottom,0px) + 14px);width:330px;');
    document.body.appendChild(root);
    return root;
  }

  function pctOf(j, now) {
    if (j.state !== 'busy') return j.state === 'ok' ? 100 : j.pct;
    // creep from "from" toward "to" during the expected time of the current AI call, never reaching it
    const span = Math.max(0, j.to - j.from);
    const t = (now - j.stepAt) / Math.max(4000, j.expectMs || 20000);
    return Math.min(j.to - 0.5, j.from + span * (1 - Math.exp(-2.2 * t)));
  }

  function card(j, now) {
    const pct = Math.round(pctOf(j, now));
    j.pct = Math.max(j.pct || 0, pct);
    const color = TONE[j.state] || TONE.busy;
    const icon = j.state === 'ok' ? '✓' : j.state === 'err' ? '⚠️' : '🤖';
    return `<div style="background:#111827;color:#f9fafb;border-radius:14px;padding:9px 11px;box-shadow:0 8px 22px rgba(0,0,0,.25);font:600 11px/1.35 system-ui,sans-serif;opacity:${j.fading ? 0 : 1};transition:opacity .4s">
      <div style="display:flex;justify-content:space-between;gap:8px;align-items:center">
        <span style="font-weight:800;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${icon} ${esc(j.label)}</span>
        <span style="color:#9ca3af;font-variant-numeric:tabular-nums;flex-shrink:0">${j.pct}% · ${secs((j.endAt || now) - j.startAt)}</span>
      </div>
      <div style="margin-top:3px;color:#e5e7eb;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(j.stepText || '')}</div>
      <div style="margin-top:6px;height:5px;border-radius:99px;background:#374151;overflow:hidden"><div style="height:100%;width:${j.pct}%;background:${color};border-radius:99px;transition:width .5s"></div></div>
      ${(j.ai || j.note) ? `<div style="margin-top:5px;display:flex;justify-content:space-between;gap:8px;color:#9ca3af;font-size:10.5px">
        <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:${j.noteTone === 'err' ? '#fca5a5' : j.noteTone === 'warn' ? '#fde68a' : '#9ca3af'}">${esc(j.note || '')}</span>
        ${j.ai ? `<span style="flex-shrink:0;color:#a7f3d0">AI: ${esc(j.ai)}</span>` : ''}</div>` : ''}
    </div>`;
  }

  function paint() {
    try {
      const now = Date.now();
      const list = [...jobs.values()].sort((a, b) => a.startAt - b.startAt).slice(-3);
      if (!list.length) { if (root) root.innerHTML = ''; clearInterval(tick); tick = null; return; }
      ensureRoot().innerHTML = list.map(j => card(j, now)).join('');
    } catch (e) {}
  }
  function schedule() { if (!tick) tick = setInterval(paint, 500); paint(); }

  function finish(j, state, msg) {
    if (!jobs.has(j.id) || j.state !== 'busy') return;
    j.state = state; j.endAt = Date.now();
    if (state === 'ok') j.pct = 100;
    if (msg) j.stepText = msg;
    const i = open.indexOf(j); if (i >= 0) open.splice(i, 1);
    paint();
    setTimeout(() => { j.fading = true; paint(); }, state === 'err' ? 7000 : 3000);
    setTimeout(() => { jobs.delete(j.id); paint(); }, state === 'err' ? 7500 : 3500);
  }

  function make(label, opts = {}) {
    const j = {
      id: ++seq, label: String(label || 'AI काम कर रहा है'), stepText: opts.step || 'शुरू कर रहा है…', state: 'busy',
      startAt: Date.now(), stepAt: Date.now(), from: 0, to: opts.to || 90, pct: 0, expectMs: opts.expectMs || 20000,
      ai: '', note: '', noteTone: '', auto: Boolean(opts.auto)
    };
    j.step = (text, from, to) => {
      if (j.state !== 'busy') return j;
      j.stepText = String(text || '');
      if (Number.isFinite(from)) j.from = Math.max(j.pct || 0, from); else j.from = j.pct || 0;
      j.to = Number.isFinite(to) ? Math.max(j.from + 1, to) : Math.max(j.from + 1, j.from + (100 - j.from) * 0.5);
      j.stepAt = Date.now(); j.note = ''; j.noteTone = '';
      paint(); return j;
    };
    j.setAI = (name) => { j.ai = short(name); paint(); return j; };
    j.setNote = (text, tone = '') => { j.note = String(text || ''); j.noteTone = tone; paint(); return j; };
    j.expect = (ms) => { if (ms > 0) { j.expectMs = ms; } return j; };
    j.done = (msg) => { finish(j, 'ok', msg); return j; };
    j.fail = (msg) => { finish(j, 'err', msg || 'काम पूरा नहीं हुआ'); return j; };
    jobs.set(j.id, j);
    schedule();
    return j;
  }

  const api = {
    begin(label, opts = {}) { const j = make(label, opts); open.push(j); return j; },
    // auto job for one AI call made outside any begin()/run() (used by runMasterAI)
    auto(label, opts = {}) { return make(label, { ...opts, auto: true }); },
    current() { for (let i = open.length - 1; i >= 0; i--) if (open[i].state === 'busy') return open[i]; return null; },
    async run(label, fn, opts = {}) {
      const j = api.begin(label, opts);
      try { const out = await fn(j); if (j.state === 'busy') j.done(opts.doneText || 'पूरा हुआ'); return out; }
      catch (e) { j.fail('⚠️ ' + String(e && e.message || e).slice(0, 90)); throw e; }
    },
    list() { return [...jobs.values()].map(j => ({ id: j.id, label: j.label, step: j.stepText, pct: j.pct, ai: j.ai, state: j.state })); }
  };
  window.SSIRO_Progress = api;
})();
