/* ===== SSIRO AI Progress: one slim live card for every AI job =====
   Shows what the AI is doing right now (step by step), a thin progress ring with %, which AI is
   answering, elapsed time, and a soft success / error state. Fades away when the job is done.
   Language follows the app setting (Hindi / English): SSIRO_Progress.setLang('hi' | 'en').

   Any text can be a plain string or { hi: '…', en: '…' }.
     const job = SSIRO_Progress.begin({ hi: 'थंबनेल बना रहा है', en: 'Creating thumbnail' });
     job.step({ hi: 'टॉपिक समझ रहा है', en: 'Understanding the topic' }, 0, 30); // text, from %, to %
     job.done({ hi: '6 कॉन्सेप्ट तैयार', en: '6 concepts ready' });             // or job.fail(text)
   or:  await SSIRO_Progress.run(label, async (job) => { … });
   runMasterAI() hooks in by itself: inside an open job it reports the AI name / switches on that job;
   with no job open it shows a small job of its own. Nothing here throws. */
(function () {
  const LS_LANG = 'ssiro_ui_lang';
  const jobs = new Map();
  const open = []; // jobs from begin()/run() still working (newest last)
  let seq = 0, tick = null, root = null, styled = false;
  let lang = 'hi';
  try { const l = localStorage.getItem(LS_LANG); if (l === 'en' || l === 'hi') lang = l; } catch (e) {}

  const tr = (x) => (x && typeof x === 'object') ? (x[lang] || x.hi || x.en || '') : String(x ?? '');
  const short = (name) => String(name || '').split(' (')[0].split(' ')[0];
  const secs = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return s < 60 ? s + 's' : Math.floor(s / 60) + 'm ' + String(s % 60).padStart(2, '0') + 's'; };
  const UI = {
    start: { hi: 'शुरू कर रहा है…', en: 'Starting…' },
    done: { hi: 'पूरा हुआ', en: 'Done' },
    failed: { hi: 'काम पूरा नहीं हुआ', en: 'Could not finish' },
    stepNo: (n) => (lang === 'en' ? `Step ${n}` : `चरण ${n}`)
  };

  function injectStyle() {
    if (styled) return; styled = true;
    const css = `
#ssiroAiProgress{position:fixed;z-index:9998;display:flex;flex-direction:column;gap:8px;pointer-events:none;
  left:16px;bottom:calc(env(safe-area-inset-bottom,0px) + 16px);width:min(360px,calc(100vw - 32px))}
@media (max-width:1023px){#ssiroAiProgress{left:50%;bottom:auto;top:calc(env(safe-area-inset-top,0px) + 8px);transform:translateX(-50%);width:min(380px,calc(100vw - 20px))}}
.ssp-card{--ssp-c:#E63946;position:relative;display:flex;align-items:center;gap:10px;padding:8px 12px 8px 8px;border-radius:999px;
  background:rgba(255,255,255,.80);border:1px solid rgba(231,229,223,.95);color:#18181B;
  -webkit-backdrop-filter:blur(14px) saturate(1.4);backdrop-filter:blur(14px) saturate(1.4);
  box-shadow:0 10px 30px -10px rgba(24,24,27,.28),0 1px 0 rgba(255,255,255,.7) inset;
  font:500 12px/1.3 'Poppins',system-ui,sans-serif;overflow:hidden;
  animation:ssp-in .45s cubic-bezier(.2,.9,.3,1.2) both;transition:opacity .45s ease,transform .45s ease,border-color .3s}
body.dark-mode .ssp-card{background:rgba(20,24,36,.82);border-color:rgba(39,46,66,.95);color:#F4F4F5;box-shadow:0 12px 32px -10px rgba(0,0,0,.6),0 1px 0 rgba(255,255,255,.05) inset}
.ssp-card.ok{--ssp-c:#10B981;border-color:rgba(16,185,129,.45)}
.ssp-card.err{--ssp-c:#EF4444;border-color:rgba(239,68,68,.45)}
.ssp-card.out{opacity:0;transform:translateY(8px) scale(.97)}
.ssp-card::after{content:'';position:absolute;inset:0;pointer-events:none;border-radius:inherit;
  background:linear-gradient(100deg,transparent 30%,rgba(230,57,70,.07) 50%,transparent 70%);background-size:220% 100%;animation:ssp-sheen 2.6s linear infinite}
.ssp-card.ok::after,.ssp-card.err::after{display:none}
.ssp-ring{position:relative;width:34px;height:34px;flex-shrink:0}
.ssp-ring svg{width:34px;height:34px;transform:rotate(-90deg)}
.ssp-ring .trk{fill:none;stroke:rgba(120,113,108,.18);stroke-width:2.6}
.ssp-ring .bar{fill:none;stroke:var(--ssp-c);stroke-width:2.6;stroke-linecap:round;transition:stroke-dashoffset .6s ease,stroke .3s}
.ssp-ring .spin{position:absolute;inset:0;border-radius:50%;border:2px solid transparent;border-top-color:var(--ssp-c);opacity:.35;animation:ssp-spin 1.1s linear infinite}
.ssp-card.ok .spin,.ssp-card.err .spin{display:none}
.ssp-ring b{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:700 9.5px/1 'Poppins',system-ui,sans-serif;font-variant-numeric:tabular-nums}
.ssp-body{min-width:0;flex:1}
.ssp-top{display:flex;align-items:center;gap:6px;min-width:0}
.ssp-title{font-weight:700;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.ssp-ai{flex-shrink:0;font:600 9.5px/1 'Poppins',system-ui,sans-serif;padding:3px 7px;border-radius:999px;background:rgba(16,185,129,.12);color:#047857;letter-spacing:.2px}
body.dark-mode .ssp-ai{background:rgba(16,185,129,.18);color:#6EE7B7}
.ssp-time{flex-shrink:0;margin-left:auto;font-size:10.5px;opacity:.55;font-variant-numeric:tabular-nums}
.ssp-step{position:relative;height:16px;overflow:hidden;margin-top:1px}
.ssp-step span{position:absolute;left:0;right:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:11.5px;opacity:.78}
.ssp-step span.in{animation:ssp-up-in .35s ease both}
.ssp-step span.gone{animation:ssp-up-out .35s ease both}
.ssp-note{font-size:10.5px;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#B45309}
body.dark-mode .ssp-note{color:#FCD34D}
.ssp-note.err{color:#DC2626}body.dark-mode .ssp-note.err{color:#FCA5A5}
.ssp-note:empty{display:none}
.ssp-lang{pointer-events:auto;cursor:pointer;flex-shrink:0;align-self:flex-start;border:1px solid rgba(120,113,108,.25);background:transparent;color:inherit;
  border-radius:999px;font:700 9px/1 'Poppins',system-ui,sans-serif;padding:3px 6px;opacity:.6;margin-top:2px}
.ssp-lang:hover{opacity:1}
@keyframes ssp-in{from{opacity:0;transform:translateY(10px) scale(.96)}to{opacity:1;transform:none}}
@keyframes ssp-spin{to{transform:rotate(360deg)}}
@keyframes ssp-sheen{from{background-position:120% 0}to{background-position:-120% 0}}
@keyframes ssp-up-in{from{opacity:0;transform:translateY(9px)}to{opacity:.78;transform:none}}
@keyframes ssp-up-out{from{opacity:.78;transform:none}to{opacity:0;transform:translateY(-9px)}}
@media (prefers-reduced-motion:reduce){.ssp-card,.ssp-card::after,.ssp-ring .spin,.ssp-step span{animation:none!important}}`;
    try { const st = document.createElement('style'); st.id = 'ssiroAiProgressCss'; st.textContent = css; document.head.appendChild(st); } catch (e) {}
  }

  function ensureRoot() {
    if (root && document.body.contains(root)) return root;
    injectStyle();
    root = document.createElement('div');
    root.id = 'ssiroAiProgress';
    root.setAttribute('role', 'status');
    root.setAttribute('aria-live', 'polite');
    document.body.appendChild(root);
    return root;
  }

  const R = 15, C = 2 * Math.PI * R;
  function buildCard(j) {
    const el = document.createElement('div');
    el.className = 'ssp-card';
    el.innerHTML = `<div class="ssp-ring"><svg viewBox="0 0 34 34"><circle class="trk" cx="17" cy="17" r="${R}"/><circle class="bar" cx="17" cy="17" r="${R}" stroke-dasharray="${C.toFixed(2)}" stroke-dashoffset="${C.toFixed(2)}"/></svg><i class="spin"></i><b>0%</b></div>
      <div class="ssp-body"><div class="ssp-top"><span class="ssp-title"></span><span class="ssp-ai" hidden></span><span class="ssp-time"></span></div>
      <div class="ssp-step"></div><div class="ssp-note"></div></div>
      <button type="button" class="ssp-lang" title="Hindi / English">${lang === 'en' ? 'हि' : 'EN'}</button>`;
    el.querySelector('.ssp-lang').addEventListener('click', (e) => { e.stopPropagation(); api.setLang(lang === 'en' ? 'hi' : 'en'); });
    j.el = el; j.shown = { title: null, step: null, ai: null, note: null, cls: null };
    return el;
  }

  function pctOf(j, now) {
    if (j.state === 'ok') return 100;
    if (j.state !== 'busy') return j.pct;
    // creep from "from" toward "to" during the expected time of the current step, never reaching it
    const span = Math.max(0, j.to - j.from);
    const t = (now - j.stepAt) / Math.max(4000, j.expectMs || 20000);
    return Math.min(j.to - 0.5, j.from + span * (1 - Math.exp(-2.2 * t)));
  }

  function update(j, now) {
    if (!j.el) buildCard(j);
    const el = j.el, s = j.shown;
    j.pct = Math.max(j.pct || 0, Math.round(pctOf(j, now)));
    el.querySelector('.bar').setAttribute('stroke-dashoffset', (C * (1 - j.pct / 100)).toFixed(2));
    el.querySelector('.ssp-ring b').textContent = j.state === 'ok' ? '✓' : j.state === 'err' ? '!' : j.pct + '%';
    el.querySelector('.ssp-time').textContent = secs((j.endAt || now) - j.startAt);
    const cls = 'ssp-card' + (j.state === 'ok' ? ' ok' : j.state === 'err' ? ' err' : '') + (j.fading ? ' out' : '');
    if (s.cls !== cls) { el.className = cls; s.cls = cls; }
    const title = tr(j.label);
    if (s.title !== title) { el.querySelector('.ssp-title').textContent = title; s.title = title; }
    const ai = j.ai || '';
    if (s.ai !== ai) { const b = el.querySelector('.ssp-ai'); b.textContent = ai; b.hidden = !ai; s.ai = ai; }
    const step = tr(j.stepText);
    if (s.step !== step) {
      const box = el.querySelector('.ssp-step');
      box.querySelectorAll('span').forEach(o => { if (o.classList.contains('gone')) o.remove(); else { o.classList.remove('in'); o.classList.add('gone'); setTimeout(() => o.remove(), 360); } });
      const n = document.createElement('span'); n.className = s.step === null ? '' : 'in'; n.textContent = step; box.appendChild(n);
      s.step = step;
    }
    const note = tr(j.note);
    if (s.note !== note + j.noteTone) { const nEl = el.querySelector('.ssp-note'); nEl.textContent = note; nEl.className = 'ssp-note' + (j.noteTone === 'err' ? ' err' : ''); s.note = note + j.noteTone; }
    const lb = el.querySelector('.ssp-lang'); const want = lang === 'en' ? 'हि' : 'EN'; if (lb.textContent !== want) lb.textContent = want;
  }

  function paint() {
    try {
      const now = Date.now();
      const list = [...jobs.values()].sort((a, b) => a.startAt - b.startAt).slice(-3);
      if (!jobs.size) { if (root) root.textContent = ''; clearInterval(tick); tick = null; return; }
      const r = ensureRoot();
      [...r.children].forEach(c => { if (!list.some(j => j.el === c)) c.remove(); });
      list.forEach(j => { update(j, now); if (j.el.parentNode !== r) r.appendChild(j.el); });
    } catch (e) {}
  }
  function schedule() { if (!tick) tick = setInterval(paint, 400); paint(); }

  function finish(j, state, msg) {
    if (!jobs.has(j.id) || j.state !== 'busy') return;
    j.state = state; j.endAt = Date.now();
    if (state === 'ok') j.pct = 100;
    if (msg) j.stepText = msg;
    const i = open.indexOf(j); if (i >= 0) open.splice(i, 1);
    paint();
    setTimeout(() => { j.fading = true; paint(); }, state === 'err' ? 7000 : 2600);
    setTimeout(() => { jobs.delete(j.id); if (j.el) j.el.remove(); paint(); }, state === 'err' ? 7500 : 3100);
  }

  function make(label, opts = {}) {
    const j = {
      id: ++seq, label: label || { hi: 'AI काम कर रहा है', en: 'AI is working' }, stepText: opts.step || UI.start, state: 'busy',
      startAt: Date.now(), stepAt: Date.now(), from: 0, to: opts.to || 90, pct: 0, expectMs: opts.expectMs || 20000,
      ai: '', note: '', noteTone: '', stepNo: 0, auto: Boolean(opts.auto), el: null
    };
    j.step = (text, from, to) => {
      if (j.state !== 'busy') return j;
      j.stepText = text || ''; j.stepNo++;
      j.from = Number.isFinite(from) ? Math.max(j.pct || 0, from) : (j.pct || 0);
      j.to = Number.isFinite(to) ? Math.max(j.from + 1, to) : Math.max(j.from + 1, j.from + (100 - j.from) * 0.5);
      j.stepAt = Date.now(); j.note = ''; j.noteTone = '';
      paint(); return j;
    };
    j.setAI = (name) => { j.ai = short(name); paint(); return j; };
    j.setNote = (text, tone = '') => { j.note = text || ''; j.noteTone = tone; paint(); return j; };
    j.expect = (ms) => { if (ms > 0) j.expectMs = ms; return j; };
    j.done = (msg) => { finish(j, 'ok', msg || UI.done); return j; };
    j.fail = (msg) => { finish(j, 'err', msg || UI.failed); return j; };
    jobs.set(j.id, j);
    schedule();
    return j;
  }

  const api = {
    begin(label, opts = {}) { const j = make(label, opts); open.push(j); return j; },
    // a job for one AI call made outside any begin()/run() (used by runMasterAI)
    auto(label, opts = {}) { return make(label, { ...opts, auto: true }); },
    current() { for (let i = open.length - 1; i >= 0; i--) if (open[i].state === 'busy') return open[i]; return null; },
    async run(label, fn, opts = {}) {
      const j = api.begin(label, opts);
      try { const out = await fn(j); if (j.state === 'busy') j.done(opts.doneText); return out; }
      catch (e) { j.fail('⚠️ ' + String(e && e.message || e).slice(0, 90)); throw e; }
    },
    lang() { return lang; },
    setLang(l) {
      lang = l === 'en' ? 'en' : 'hi';
      try { localStorage.setItem(LS_LANG, lang); } catch (e) {}
      try { if (typeof state !== 'undefined' && state) state.uiLang = lang; } catch (e) {}
      paint();
    },
    t: tr,
    list() { return [...jobs.values()].map(j => ({ id: j.id, label: tr(j.label), step: tr(j.stepText), pct: j.pct, ai: j.ai, state: j.state, note: tr(j.note) })); }
  };
  window.SSIRO_Progress = api;
  // v232: his rule for the whole app: feature names, buttons and labels in English; explanations in Hindi.
  // In Hindi mode a short English label (up to 5 words, not a sentence) is shown as is; longer text stays Hindi.
  // English mode shows everything in English.
  const isLabel = (en) => {
    const t = String(en ?? '').replace(/<[^>]*>/g, '').trim();
    if (!t || t.length > 30 || t.split(/\s+/).length > 5) return false;
    if (/[.!?।]\s|[.!?।]$/.test(t) || /[\u0900-\u097F]/.test(t)) return false;
    return true;
  };
  window.ssiroPick = (hi, en) => (lang === 'en' ? en : (en != null && isLabel(en) ? en : hi));
})();
