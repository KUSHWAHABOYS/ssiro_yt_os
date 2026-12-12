// ===== Research: Evidence Vault (own-channel evidence) + Debate Prep + Fact-check =====
const RS = { tab: 'vault', q: '', topic: '', script: '', busy: false, debate: null, facts: null, auto: null, autoTried: false };
const rsScanned = () => (state.evidenceScanned = Array.isArray(state.evidenceScanned) ? state.evidenceScanned : []);
const RS_MAX = 3000; // whole Vault, ~0.6 KB per entry → about 2 MB at most
const rsKb = () => Math.round(new Blob([JSON.stringify(rsList())]).size / 1024);
const rsVidTitle = (e) => e.videoTitle || (state.videos || []).find(v => v.id === e.videoId)?.title || 'Video';
const rsSecs = (d) => String(d || '').split(':').reduce((a, n) => a * 60 + (parseInt(n, 10) || 0), 0);
// Own long videos and lives that haven't been read yet, newest first (Shorts skipped)
const rsAutoQueue = () => { const done = new Set(rsScanned()); return (state.videos || []).filter(v => /^[\w-]{11}$/.test(v.id || '') && !done.has(v.id) && v.type !== 'Short' && rsSecs(v.duration) >= 300)
  .sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0)); };
const rsList = () => (state.evidence = Array.isArray(state.evidence) ? state.evidence : []);
const rsId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const RS_STOP = new Set(['और', 'का', 'की', 'के', 'में', 'है', 'हैं', 'से', 'को', 'यह', 'वह', 'पर', 'ही', 'भी', 'the', 'and', 'for', 'was', 'are', 'that', 'this', 'with', 'from']);
const rsTok = (t) => (String(t).toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || []).filter(w => w.length >= 3 && !RS_STOP.has(w));
function rsMatch(text, limit = 3) {
  const a = new Set(rsTok(text)); if (!a.size) return [];
  return rsList().map(e => { const b = rsTok(`${e.title} ${e.source} ${e.note || ''}`); const hit = b.filter(w => a.has(w)).length; return { e, s: hit }; })
    .filter(x => x.s >= 2).sort((x, y) => y.s - x.s).slice(0, limit).map(x => x.e);
}
const rsVidUrl = (e) => `https://www.youtube.com/watch?v=${encodeURIComponent(e.videoId)}${e.t > 0 ? '&t=' + Math.round(e.t) + 's' : ''}`;
const rsCite = (e) => `${e.title} — ${e.source}${e.ref ? ', ' + e.ref : ''}${e.videoId ? ' · ' + rsVidUrl(e) : ''}`;

async function rsAutoFill(max = 10, quiet = false) {
  if (RS.auto?.running) return;
  if (rsList().length >= RS_MAX) { if (!quiet) showToast(`Vault is full (${RS_MAX})`, 'error'); return; }
  const queue = rsAutoQueue().slice(0, max);
  if (!queue.length) { if (!quiet) showToast('All videos already read', 'info'); return; }
  if (typeof window.csEnsureEngine !== 'function' || !(await window.csEnsureEngine())) { if (!quiet) showToast('Start PC Engine to read transcripts', 'error'); return; }
  const run = RS.auto = { running: true, i: 0, n: queue.length, added: 0, cur: '' };
  const rerender = () => { if (state.activeTab === 'research') renderAll(); };
  rerender();
  for (const v of queue) {
    if (RS.auto !== run || !run.running) break;
    run.i++; run.cur = v.title || v.id; rerender();
    let tr;
    try { tr = await window.csPc('/api/yt_transcript', { url: 'https://www.youtube.com/watch?v=' + v.id, groq_key: '', start_sec: 0, end_sec: 0 }, 180000); }
    catch (e) { if (e.status === 404 || e.status === 400) { rsScanned().push(v.id); saveState(); continue; } run.err = String(e.message || e).slice(0, 120); break; }
    if (!tr?.items?.length) { rsScanned().push(v.id); saveState(); continue; }
    let lines = tr.items.map(x => `[${x.tc}] ${x.text}`), text = lines.join('\n');
    if (text.length > 60000) { const step = Math.ceil(text.length / 60000); text = lines.filter((_, i) => i % step === 0).join('\n'); }
    let items = null;
    try {
      const res = await runMasterAI({ taskType: 'reasoning', json: true, maxTokens: 3000, demoFallbackFn: () => '',
        systemPrompt: 'You read the timestamped transcript of a Hindi history video by the channel owner. List the pieces of evidence he cites: a claim together with a concrete named source (inscription, text/book with chapter or page, archaeological site/report, scholar, museum object). Skip anything without a named source. Never invent sources, pages or dates. Return STRICT JSON: {"items":[{"claim":"the claim in short Hindi","source":"source as named","ref":"page/line/verse/location if said, else empty","tc":"timestamp from the transcript where it is said"}]}. At most 8 items, the strongest ones. Keep each claim under 25 words.',
        userPrompt: `VIDEO: ${v.title || ''}\nTRANSCRIPT:\n${text}` });
      if (!res.text || /^Demo Mode/i.test(res.providerUsed || '')) { run.err = 'Add an AI key in 24/7 Kit'; break; }
      items = extractJsonFromAI(res.text)?.items;
    } catch (e) { run.err = String(e.message || e).slice(0, 120); break; }
    if (!Array.isArray(items)) { run.err = 'AI reply could not be read'; break; }
    const have = new Set(rsList().filter(x => x.videoId === v.id).map(x => x.title));
    for (const it of items.slice(0, 8)) {
      if (rsList().length >= RS_MAX) { run.err = `Vault is full (${RS_MAX})`; break; }
      const title = String(it.claim || '').trim().slice(0, 300), source = String(it.source || '').trim().slice(0, 150);
      if (!title || !source || have.has(title)) continue;
      const ref = String(it.ref || '').trim().slice(0, 100), e = { id: rsId(), title, source, videoId: v.id, auto: true }, t = rsSecs(it.tc);
      if (ref) e.ref = ref; if (t > 0) e.t = t;
      rsList().push(e);
      have.add(title); run.added++;
    }
    rsScanned().push(v.id); saveState(); rerender();
    if (run.err) break;
  }
  run.running = false; run.cur = '';
  if (!quiet || run.added) showToast(run.err ? run.err : `Vault: ${run.added} new entries`, run.err ? 'error' : 'success');
  rerender();
}
// New uploads are read on their own once per session, when PC Engine is on
setInterval(() => { try {
  if (RS.autoTried || RS.auto?.running || !state.pcEngine?.connected) return;
  RS.autoTried = true;
  const fresh = rsAutoQueue().filter(v => Date.now() - new Date(v.publishedAt || 0).getTime() < 30 * 86400000);
  if (fresh.length) rsAutoFill(3, true);
} catch (e) {} }, 60000);

function renderResearchView() {
  const tabs = [['vault', '🗄 Vault'], ['debate', '⚔ Debate'], ['fact', '✔ Fact-check']];
  const inp = 'w-full px-3 py-2 rounded-xl border border-warmborder text-xs';
  let body = '';
  if (RS.tab === 'vault') {
    const q = rsTok(RS.q), list = rsList().filter(e => !q.length || q.every(w => rsTok(`${e.title} ${e.source} ${e.ref || ''} ${e.note || ''}`).includes(w)));
    const vids = (state.videos || []).slice(0, 200);
    const au = RS.auto, left = rsAutoQueue().length, autoN = rsList().filter(e => e.auto).length;
    body = `
      <div class="bento-card p-4 sm:p-5 space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="text-sm font-bold text-ink">⚡ Auto-fill from my videos</h2>
          ${au?.running ? `<button data-rs="autostop" class="px-3 py-1.5 rounded-full text-[11px] font-bold bg-white border border-warmborder text-crimson">■ Stop</button>`
            : left ? `<button data-rs="auto" class="px-3 py-1.5 rounded-full text-[11px] font-bold bg-crimson text-white">⚡ Read ${Math.min(10, left)} videos</button>` : ''}
        </div>
        <div class="grid grid-cols-3 gap-1.5 text-center">
          <div class="p-2 rounded-xl bg-[#F7F6F2] border border-warmborder"><div class="text-base font-extrabold text-ink">${rsScanned().length}</div><div class="text-[10px] text-muted">Read</div></div>
          <div class="p-2 rounded-xl bg-[#F7F6F2] border border-warmborder"><div class="text-base font-extrabold text-ink">${left}</div><div class="text-[10px] text-muted">Left</div></div>
          <div class="p-2 rounded-xl bg-[#F7F6F2] border border-warmborder"><div class="text-base font-extrabold text-ink">${autoN}</div><div class="text-[10px] text-muted">Auto entries</div></div>
        </div>
        <div class="text-[10px] text-muted text-right">${rsList().length} / ${RS_MAX} entries · ${rsKb()} KB</div>
        ${au?.running ? `<div class="flex items-center gap-2 text-[11px] text-ink p-2 rounded-xl bg-amber-50"><span class="w-3 h-3 rounded-full border-2 border-amber-500 border-t-transparent animate-spin shrink-0"></span><span class="truncate">${au.i}/${au.n} · ${escapeHtml(au.cur)} · +${au.added}</span></div>` : ''}
        ${au && !au.running && au.err ? `<div class="text-[11px] p-2 rounded-xl bg-red-50 text-crimson">${escapeHtml(au.err)}</div>` : ''}
      </div>
      <div class="bento-card p-4 sm:p-5 space-y-2">
        <h2 class="text-sm font-bold text-ink">+ New evidence</h2>
        <input id="rsTitle" class="${inp}" placeholder="Claim / finding" />
        <input id="rsSource" class="${inp}" placeholder="Source (book, inscription, site)" />
        <input id="rsRef" class="${inp}" placeholder="Page / line / location" />
        <select id="rsVid" class="${inp} bg-white"><option value="">Video (own channel) — optional</option>${vids.map(v => `<option value="${v.id}">${escapeHtml(v.title)}</option>`).join('')}</select>
        <textarea id="rsNote" rows="2" class="${inp}" placeholder="Note"></textarea>
        <button data-rs="add" class="w-full py-2 rounded-full text-xs font-bold bg-crimson text-white">Save</button>
      </div>
      <input data-rs-f="q" value="${escapeHtml(RS.q)}" class="${inp}" placeholder="Search ${rsList().length} entries" />
      ${list.map(e => `<div class="bento-card p-3.5 space-y-1.5">
        <div class="flex items-start gap-2"><div class="flex-1 min-w-0 text-xs font-bold text-ink leading-snug">${e.auto ? '<span class="mr-1 px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-700 text-[9px] font-bold align-middle">AUTO</span>' : ''}${escapeHtml(e.title)}</div>
          <button data-rs="copy" data-id="${e.id}" class="px-2 py-1 rounded-lg text-[10px] font-bold bg-white border border-warmborder shrink-0">Copy</button>
          <button data-rs="del" data-id="${e.id}" class="text-muted hover:text-crimson text-xs shrink-0">✕</button></div>
        <div class="text-[11px] text-ink/80">${escapeHtml(e.source)}${e.ref ? ' · ' + escapeHtml(e.ref) : ''}</div>
        ${e.note ? `<div class="text-[11px] text-muted">${escapeHtml(e.note)}</div>` : ''}
        ${e.videoId ? `<a href="${escapeHtml(rsVidUrl(e))}" target="_blank" rel="noopener noreferrer" class="text-[10px] text-crimson font-semibold">▶ ${escapeHtml(rsVidTitle(e))}${e.t > 0 ? ' · ' + Math.floor(e.t / 60) + ':' + String(Math.round(e.t % 60)).padStart(2, '0') : ''}</a>` : ''}
      </div>`).join('') || '<div class="bento-card p-5 text-center text-xs text-muted">Empty</div>'}`;
  } else if (RS.tab === 'debate') {
    const d = RS.debate, ev = RS.topic ? rsMatch(RS.topic, 5) : [];
    body = `
      <div class="bento-card p-4 sm:p-5 space-y-2">
        <textarea data-rs-f="topic" rows="3" class="${inp}" placeholder="Debate topic / opponent's claim">${escapeHtml(RS.topic)}</textarea>
        <button data-rs="debate" class="w-full py-2 rounded-full text-xs font-bold bg-crimson text-white">${RS.busy ? 'Working…' : '⚔ Prepare'}</button>
      </div>
      ${ev.length ? `<div class="bento-card p-4 space-y-1.5"><div class="text-[10px] font-bold text-muted">YOUR EVIDENCE</div>${ev.map(e => `<div class="text-[11px] font-semibold text-ink">• ${escapeHtml(rsCite(e))}</div>`).join('')}</div>` : ''}
      ${d ? `<div class="bento-card p-4 space-y-3">${(d.questions || []).length ? `<div class="flex items-center justify-between"><div class="text-[10px] font-bold text-muted">${d.questions.length} QUESTIONS</div><button data-rs="copydebate" class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-white border border-warmborder">📋 Copy</button></div>` : ''}${(d.questions || []).map(x => `<div class="space-y-1"><div class="text-xs font-bold text-ink">Q. ${escapeHtml(x.q || '')}</div><div class="text-[11px] text-ink/80">${escapeHtml(x.answer || '')}</div>${x.gap ? `<div class="text-[10px] font-bold text-crimson">Need: ${escapeHtml(x.gap)}</div>` : ''}</div>`).join('')}
        ${(d.weak || []).length ? `<div class="text-[10px] font-bold text-muted pt-1">WEAK POINTS</div>${d.weak.map(w => `<div class="text-[11px] text-ink">⚠ ${escapeHtml(w)}</div>`).join('')}` : ''}</div>` : ''}`;
  } else {
    const f = RS.facts;
    body = `
      <div class="bento-card p-4 sm:p-5 space-y-2">
        <textarea data-rs-f="script" rows="6" class="${inp}" placeholder="Paste script">${escapeHtml(RS.script)}</textarea>
        <button data-rs="fact" class="w-full py-2 rounded-full text-xs font-bold bg-crimson text-white">${RS.busy ? 'Working…' : '✔ Check'}</button>
      </div>
      ${f ? `<div class="space-y-2">${f.length ? `<div class="bento-card p-3 flex items-center justify-between text-[11px] font-bold"><span class="text-ink">${f.filter(c => c.match.length).length} of ${f.length} claims sourced</span>${f.some(c => !c.match.length) ? `<span class="text-crimson">${f.filter(c => !c.match.length).length} need a source</span>` : '<span class="text-emerald-700">All sourced</span>'}</div>` : ''}${f.map(c => `<div class="bento-card p-3.5 space-y-1">
        <div class="text-xs font-semibold text-ink leading-snug">${escapeHtml(c.text)}</div>
        ${c.match.length ? `<div class="text-[10px] font-bold text-emerald-700">✓ ${c.match.length} source${c.match.length > 1 ? 's' : ''}</div>${c.match.map(e => `<div class="text-[10px] text-muted">${escapeHtml(rsCite(e))}</div>`).join('')}` : '<div class="text-[10px] font-bold text-crimson">✗ No source in Vault</div>'}
        ${c.why ? `<div class="text-[10px] text-muted">${escapeHtml(c.why)}</div>` : ''}</div>`).join('')}</div>` : ''}`;
  }
  return `
    ${moduleHeader('research')}
    <div class="grid grid-cols-3 gap-1 p-1 rounded-full bg-[#F1F0EC]">${tabs.map(([k, l]) => `<button data-rs="tab" data-k="${k}" class="py-1.5 rounded-full text-[11px] font-bold text-ink ${RS.tab === k ? 'bg-white shadow-xs' : ''}">${l}</button>`).join('')}</div>
    ${body}`;
}

async function rsDebate() {
  const topic = RS.topic.trim(); if (!topic) { showToast('Add a topic', 'error'); return; }
  if (RS.busy) return; // a second click used to start a second, parallel AI call
  RS.busy = true; renderAll();
  const ev = rsMatch(topic, 8);
  try {
    const res = await runMasterAI({ taskType: 'reasoning', json: true, maxTokens: 2500, demoFallbackFn: () => '{}',
      systemPrompt: 'You prepare a Hindi history researcher for a live debate. Use ONLY the evidence list given; never invent sources. Return STRICT JSON: {"questions":[{"q":"likely hard question from opponent (Hindi)","answer":"short evidence-based reply (Hindi) citing the given evidence","gap":"evidence still needed, or empty"}],"weak":["weak points in my position"]}. 5 to 6 questions.',
      userPrompt: `Topic/claim: ${topic}\nMy evidence:\n${ev.map((e, i) => `${i + 1}. ${rsCite(e)} ${e.note || ''}`).join('\n') || '(none)'}` });
    RS.debate = aiOk(res) ? (extractJsonFromAI(res.text) || { questions: [], weak: [] }) : { questions: [], weak: ['AI अभी जवाब नहीं दे पाया — 1 मिनट बाद फिर दबाएँ'] };
  } catch (e) { RS.debate = { questions: [], weak: [e.message] }; }
  RS.busy = false; renderAll();
}
async function rsFact() {
  const script = RS.script.trim(); if (!script) { showToast('Paste script', 'error'); return; }
  if (RS.busy) return;
  RS.busy = true; renderAll();
  let claims = [];
  try {
    const res = await runMasterAI({ taskType: 'reasoning', json: true, maxTokens: 3000, demoFallbackFn: () => '{}',
      systemPrompt: 'Extract the checkable factual claims (dates, names, quotes, inscriptions, texts, numbers) from a Hindi history script. Return STRICT JSON: {"claims":[{"text":"claim as written","why":"what must be sourced"}]}. Max 25.',
      userPrompt: script.slice(0, 9000) });
    claims = (extractJsonFromAI(res.text)?.claims || []).slice(0, 25);
  } catch (e) {}
  if (!claims.length) claims = script.split(/[।!?\n]+|(?<=[a-z]{3})\.\s+/).map(s => s.trim()).filter(s => s.length > 15 && /\d|शिलालेख|ग्रंथ|ई\.?\s?पू|BCE|CE|inscription|manuscript/i.test(s)).slice(0, 25).map(text => ({ text, why: '' }));
  RS.facts = claims.map(c => ({ text: c.text || '', why: c.why || '', match: rsMatch(c.text || '', 3) }));
  RS.busy = false; renderAll();
}
if (!window.__rsBound) {
  window.__rsBound = true;
  document.addEventListener('input', (e) => { const f = e.target.getAttribute?.('data-rs-f'); if (!f) return; RS[f] = e.target.value; if (f === 'q') { renderAll(); const el = document.querySelector('[data-rs-f="q"]'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } } });
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-rs]'); if (!b) return; const a = b.getAttribute('data-rs'), id = b.getAttribute('data-id');
    if (a === 'tab') { RS.tab = b.getAttribute('data-k'); renderAll(); }
    else if (a === 'add') {
      const g = (i) => (document.getElementById(i)?.value || '').trim(), title = g('rsTitle'), source = g('rsSource');
      if (!title || !source) { showToast('Claim + source needed', 'error'); return; }
      if (rsList().length >= RS_MAX) { showToast(`Vault is full (${RS_MAX})`, 'error'); return; }
      const videoId = g('rsVid'), v = (state.videos || []).find(x => x.id === videoId);
      rsList().unshift({ id: rsId(), title, source, ref: g('rsRef'), note: g('rsNote'), videoId, videoTitle: v?.title || '' });
      saveState(); renderAll(); showToast('Saved');
    } else if (a === 'del') { state.evidence = rsList().filter(x => x.id !== id); saveState(); renderAll(); }
    else if (a === 'copy') { const x = rsList().find(y => y.id === id); if (x) { try { navigator.clipboard.writeText(rsCite(x)); showToast('Copied'); } catch (err) {} } }
    else if (a === 'auto') rsAutoFill(10);
    else if (a === 'autostop') { if (RS.auto) RS.auto.running = false; RS.auto = { ...(RS.auto || {}), running: false }; renderAll(); }
    else if (a === 'copydebate') { const d = RS.debate || {}; const t = (d.questions || []).map((x, i) => `Q${i + 1}. ${x.q || ''}\n${x.answer || ''}${x.gap ? '\nNeed: ' + x.gap : ''}`).join('\n\n') + ((d.weak || []).length ? '\n\nWeak points:\n' + d.weak.map(w => '- ' + w).join('\n') : ''); try { navigator.clipboard.writeText(t); showToast('Copied'); } catch (err) {} }
    else if (a === 'debate') rsDebate();
    else if (a === 'fact') rsFact();
  });
}

// Fact Bot (SSIRO Smart) reads facts from the Vault: best matches for the viewer message, else newest entries.
function rsFactsForBot(msg) {
  const hits = rsMatch(msg || '', 6), pick = hits.length ? hits : rsList().slice(0, 6);
  return pick.map(rsCite).join(' | ').slice(0, 900);
}
// One-time migration of the old free-text "Channel facts" into the Vault.
function rsMigrateLegacyFacts() {
  const t = (state.ssiroSmart?.channelKnowledge || '').trim();
  if (!t || state.evidenceMigrated) return;
  rsList().push({ id: rsId(), title: t.slice(0, 600), source: 'Imported from Fact Bot notes', ref: '', note: '', videoId: '', videoTitle: '' });
  state.ssiroSmart.channelKnowledge = ''; state.evidenceMigrated = true; saveState();
}
setTimeout(() => { try { rsMigrateLegacyFacts(); } catch (e) {} }, 3000);
