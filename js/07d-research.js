// ===== Research: Evidence Vault (own-channel evidence) + Debate Prep + Fact-check =====
const RS = { tab: 'vault', q: '', topic: '', script: '', busy: false, debate: null, facts: null, err: '', auto: null, autoTried: false };
const rsT = (hi, en) => (window.SSIRO_Progress && SSIRO_Progress.lang && SSIRO_Progress.lang() === 'en') ? en : hi;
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
const RS_STOP = new Set(['और', 'का', 'की', 'के', 'में', 'है', 'हैं', 'से', 'को', 'यह', 'वह', 'पर', 'ही', 'भी', 'था', 'थे', 'थी', 'लिए', 'नहीं', 'क्या', 'किया', 'कहा', 'the', 'and', 'for', 'was', 'are', 'that', 'this', 'with', 'from']);
const rsTok = (t) => (String(t).toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || []).filter(w => w.length >= 3 && !RS_STOP.has(w));
// Best Vault entries for a text. minHit 2 = strict (bots, comments); 1 = loose (script / debate / fact-check context).
function rsMatch(text, limit = 3, minHit = 2) {
  const a = new Set(rsTok(text)); if (!a.size) return [];
  return rsList().map(e => {
    const tt = rsTok(e.title), rest = rsTok(`${e.source} ${e.ref || ''} ${e.note || ''}`);
    const hit = new Set([...tt, ...rest].filter(w => a.has(w))).size;
    return { e, hit, s: hit * 2 + tt.filter(w => a.has(w)).length };
  }).filter(x => x.hit >= minHit).sort((x, y) => y.s - x.s).slice(0, limit).map(x => x.e);
}
const rsVidUrl = (e) => `https://www.youtube.com/watch?v=${encodeURIComponent(e.videoId)}${e.t > 0 ? '&t=' + Math.round(e.t) + 's' : ''}`;
const rsOpenUrl = (e) => (typeof isOwnVideoId === 'function' && isOwnVideoId(e.videoId)) ? studioVideoUrl(e.videoId) : rsVidUrl(e);
const rsCite = (e) => `${e.title} — ${e.source}${e.ref ? ', ' + e.ref : ''}${e.videoId ? ' · ' + rsVidUrl(e) : ''}`;
// Vault entries as a numbered list for the AI (V1, V2 …) and the way back from "V3" to the entry
const rsAiList = (list) => list.map((e, i) => `V${i + 1}. ${e.title} — ${e.source}${e.ref ? ', ' + e.ref : ''}${e.note ? ' (' + String(e.note).slice(0, 120) + ')' : ''}`).join('\n');
const rsPick = (ids, list) => [...new Set((Array.isArray(ids) ? ids : [ids]).map(x => String(x || '').match(/V\s*(\d+)/i)?.[1]).filter(Boolean))].map(n => list[Number(n) - 1]).filter(Boolean);
const rsCiteHtml = (e) => `<div class="text-[10px] text-ink/80 leading-snug">📌 ${escapeHtml(e.title)} — <b>${escapeHtml(e.source)}</b>${e.ref ? ', ' + escapeHtml(e.ref) : ''}${e.videoId ? ` <a href="${escapeHtml(rsOpenUrl(e))}" target="_blank" rel="noopener noreferrer" class="text-crimson font-semibold">▶ ${rsT('वीडियो', 'video')}${e.t > 0 ? ' ' + Math.floor(e.t / 60) + ':' + String(Math.round(e.t % 60)).padStart(2, '0') : ''}</a>` : ''}</div>`;
const rsSafeJson = (t) => { try { return extractJsonFromAI(t); } catch (e) { return null; } };
const rsRender = () => { if (state.activeTab === 'research') renderAll(); };

async function rsAutoFill(max = 10, quiet = false) {
  if (RS.auto?.running) return;
  if (rsList().length >= RS_MAX) { if (!quiet) showToast(rsT(`Vault भर गया (${RS_MAX})`, `Vault is full (${RS_MAX})`), 'error'); return; }
  const queue = rsAutoQueue().slice(0, max);
  if (!queue.length) { if (!quiet) showToast(rsT('सारे वीडियो पढ़े जा चुके हैं', 'All videos already read'), 'info'); return; }
  const prev = RS.auto, run = RS.auto = { running: true, i: 0, n: queue.length, added: 0, cur: '', fails: 0 }; // set before the first await so a double tap can't start a second scan
  if (typeof window.csEnsureEngine !== 'function' || !(await window.csEnsureEngine())) { if (RS.auto === run) RS.auto = prev; if (!quiet) showToast(rsT('ट्रांसक्रिप्ट पढ़ने के लिए PC Engine चालू करें', 'Start PC Engine to read transcripts'), 'error'); return; }
  rsRender();
  for (const v of queue) {
    if (RS.auto !== run || !run.running) break;
    run.i++; run.cur = v.title || v.id; rsRender();
    let tr;
    try { tr = await window.csPc('/api/yt_transcript', { url: 'https://www.youtube.com/watch?v=' + v.id, groq_key: '', start_sec: 0, end_sec: 0 }, 180000); }
    catch (e) { if (e.status === 404 || e.status === 400) { rsScanned().push(v.id); saveState(); continue; } run.err = String(e.message || e).slice(0, 120); break; }
    if (!tr?.items?.length) { rsScanned().push(v.id); saveState(); continue; }
    let lines = tr.items.map(x => `[${x.tc}] ${x.text}`), text = lines.join('\n');
    if (text.length > 60000) { const step = Math.ceil(text.length / 60000); text = lines.filter((_, i) => i % step === 0).join('\n'); }
    let items = null;
    try {
      const res = await runMasterAI({ taskType: 'transcript', json: true, maxTokens: 3000, quiet: true, demoFallbackFn: () => '',
        systemPrompt: 'You read the timestamped transcript of a Hindi history video by the channel owner. List the pieces of evidence he cites: a claim together with a concrete named source (inscription, text/book with chapter or page, archaeological site/report, scholar, museum object). Skip anything without a named source. Never invent sources, pages or dates. Return STRICT JSON: {"items":[{"claim":"the claim in short Hindi","source":"source as named","ref":"page/line/verse/location if said, else empty","tc":"timestamp from the transcript where it is said"}]}. At most 8 items, the strongest ones. Keep each claim under 25 words.',
        userPrompt: `VIDEO: ${v.title || ''}\nTRANSCRIPT:\n${text}` });
      if (!aiOk(res)) { run.err = rsT('AI जवाब नहीं दे पाया — 24/7 Kit में AI key देखें', 'AI did not answer — check the AI key in 24/7 Kit'); break; }
      items = rsSafeJson(res.text)?.items;
    } catch (e) { run.err = String(e.message || e).slice(0, 120); break; }
    // An unreadable reply skips this video (it stays in the queue for next time); two in a row stop the run.
    if (!Array.isArray(items)) { if (++run.fails >= 2) { run.err = rsT('AI का जवाब पढ़ा नहीं जा सका — थोड़ी देर बाद फिर चलाएँ', 'AI reply could not be read — try again later'); break; } continue; }
    if (RS.auto !== run || !run.running) break; // stopped/restarted while the AI was reading — don't add stale items
    run.fails = 0;
    const have = new Set(rsList().filter(x => x.videoId === v.id).map(x => x.title));
    for (const it of items.slice(0, 8)) {
      if (rsList().length >= RS_MAX) { run.err = rsT(`Vault भर गया (${RS_MAX})`, `Vault is full (${RS_MAX})`); break; }
      const title = String(it.claim || '').trim().slice(0, 300), source = String(it.source || '').trim().slice(0, 150);
      if (!title || !source || have.has(title)) continue;
      const ref = String(it.ref || '').trim().slice(0, 100), e = { id: rsId(), title, source, videoId: v.id, videoTitle: v.title || '', auto: true }, t = rsSecs(it.tc);
      if (ref) e.ref = ref; if (t > 0) e.t = t;
      rsList().push(e);
      have.add(title); run.added++;
    }
    rsScanned().push(v.id); saveState(); rsRender();
    if (run.err) break;
  }
  run.running = false; run.cur = '';
  if (!quiet || run.added) showToast(run.err ? run.err : rsT(`Vault: ${run.added} नए प्रमाण`, `Vault: ${run.added} new entries`), run.err ? 'error' : 'success');
  rsRender();
}
// New uploads are read on their own (every 6 h, 3 videos at a time) when PC Engine is on — via the app's 24x7 runner
const rsFreshQueue = () => rsAutoQueue().filter(v => Date.now() - new Date(v.publishedAt || 0).getTime() < 30 * 86400000);
if (window.SSIRO_24x7) {
  SSIRO_24x7.register('vault', {
    label: { hi: 'Evidence Vault (नए वीडियो से प्रमाण)', en: 'Evidence Vault (proofs from new videos)' },
    everyMin: 360, firstDelayMin: 3, ai: true,
    when: () => !state.pcEngine?.connected ? rsT('PC Engine बंद है', 'PC Engine is off') : RS.auto?.running ? rsT('पहले से चल रहा है', 'Already running') : rsFreshQueue().length ? true : rsT('पढ़ने को कोई नया वीडियो नहीं', 'No new video to read'),
    run: async () => { await rsAutoFill(3, true); const r = RS.auto || {}; return r.err ? { ok: false, msg: r.err } : rsT(`${r.added || 0} नए प्रमाण जुड़े`, `${r.added || 0} new entries`); }
  });
} else {
  setInterval(() => { try {
    if (RS.autoTried || RS.auto?.running || !state.pcEngine?.connected) return;
    RS.autoTried = true;
    if (rsFreshQueue().length) rsAutoFill(3, true);
  } catch (e) {} }, 60000);
}

const RS_FACT_BADGE = {
  vault: ['bg-emerald-50 text-emerald-700 border-emerald-200', '✓', { hi: 'Vault में स्रोत', en: 'Source in Vault' }],
  known: ['bg-sky-50 text-sky-700 border-sky-200', '◎', { hi: 'प्रसिद्ध तथ्य — मूल स्रोत लगाएँ', en: 'Well known — add primary source' }],
  doubt: ['bg-amber-50 text-amber-800 border-amber-200', '⚠', { hi: 'संदिग्ध — दोबारा जाँचें', en: 'Doubtful — re-check' }],
  missing: ['bg-red-50 text-crimson border-red-200', '✗', { hi: 'स्रोत नहीं मिला', en: 'No source found' }]
};
const rsBadgeTxt = (b) => rsT(b[2].hi, b[2].en);

function renderResearchView() {
  const tabs = [['vault', rsT('🗄 प्रमाण Vault', '🗄 Vault')], ['debate', rsT('⚔ डिबेट तैयारी', '⚔ Debate')], ['fact', rsT('✔ फ़ैक्ट-चेक', '✔ Fact-check')]];
  const inp = 'w-full px-3 py-2 rounded-xl border border-warmborder text-xs';
  const errCard = RS.err ? `<div class="bento-card p-3 text-[11px] font-semibold bg-red-50 border border-red-200 text-crimson flex items-start gap-2"><span class="flex-1">⚠️ ${escapeHtml(RS.err)}</span><button data-rs="clearerr" class="font-bold shrink-0">✕</button></div>` : '';
  const busyBtn = (label) => RS.busy ? `<span class="inline-flex items-center gap-1.5"><span class="w-3 h-3 rounded-full border-2 border-white border-t-transparent animate-spin"></span>${rsT('काम चल रहा है…', 'Working…')}</span>` : label;
  let body = '';
  if (RS.tab === 'vault') {
    const q = rsTok(RS.q), list = rsList().filter(e => !q.length || q.every(w => rsTok(`${e.title} ${e.source} ${e.ref || ''} ${e.note || ''}`).some(t => t.includes(w))));
    const vids = (state.videos || []).slice(0, 200);
    const au = RS.auto, left = rsAutoQueue().length, autoN = rsList().filter(e => e.auto).length;
    const shown = list.slice(0, 120);
    body = `
      <div class="bento-card pc-only p-4 sm:p-5 space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="text-sm font-bold text-ink">⚡ ${rsT('मेरे वीडियो से प्रमाण अपने-आप भरें', 'Auto-fill from my videos')}</h2>
          ${au?.running ? `<button data-rs="autostop" class="px-3 py-1.5 rounded-full text-[11px] font-bold bg-white border border-warmborder text-crimson">■ ${rsT('रोकें', 'Stop')}</button>`
            : left ? `<button data-rs="auto" class="px-3 py-1.5 rounded-full text-[11px] font-bold bg-crimson text-white">⚡ ${rsT(`${Math.min(10, left)} वीडियो पढ़ें`, `Read ${Math.min(10, left)} videos`)}</button>` : ''}
        </div>
        <div class="text-[10px] text-muted leading-relaxed">${rsT('PC Engine आपके लंबे वीडियो/लाइव की ट्रांसक्रिप्ट पढ़ता है और AI उनमें बताए गए नामित स्रोत (शिलालेख, ग्रंथ, रिपोर्ट) यहाँ जोड़ता है। हर प्रविष्टि वीडियो के उसी पल से जुड़ी रहती है।', 'PC Engine reads the transcripts of your long videos/lives and AI adds the named sources you cited (inscriptions, texts, reports). Each entry links to that moment in the video.')}</div>
        <div class="grid grid-cols-3 gap-1.5 text-center">
          <div class="p-2 rounded-xl bg-[#F7F6F2] border border-warmborder"><div class="text-base font-extrabold text-ink">${rsScanned().length}</div><div class="text-[10px] text-muted">${rsT('पढ़े गए', 'Read')}</div></div>
          <div class="p-2 rounded-xl bg-[#F7F6F2] border border-warmborder"><div class="text-base font-extrabold text-ink">${left}</div><div class="text-[10px] text-muted">${rsT('बाकी', 'Left')}</div></div>
          <div class="p-2 rounded-xl bg-[#F7F6F2] border border-warmborder"><div class="text-base font-extrabold text-ink">${autoN}</div><div class="text-[10px] text-muted">${rsT('ऑटो प्रविष्टियाँ', 'Auto entries')}</div></div>
        </div>
        <div class="text-[10px] text-muted text-right">${rsList().length} / ${RS_MAX} · ${rsKb()} KB</div>
        ${au?.running ? `<div class="flex items-center gap-2 text-[11px] text-ink p-2 rounded-xl bg-amber-50"><span class="w-3 h-3 rounded-full border-2 border-amber-500 border-t-transparent animate-spin shrink-0"></span><span class="truncate">${au.i}/${au.n} · ${escapeHtml(au.cur)} · +${au.added}</span></div>` : ''}
        ${au && !au.running && au.err ? `<div class="text-[11px] p-2 rounded-xl bg-red-50 text-crimson">${escapeHtml(au.err)}</div>` : ''}
      </div>
      <div class="bento-card p-4 sm:p-5 space-y-2">
        <h2 class="text-sm font-bold text-ink">+ ${rsT('नया प्रमाण जोड़ें', 'Add evidence')}</h2>
        <input id="rsTitle" class="${inp}" placeholder="${rsT('दावा / निष्कर्ष (जैसे: हाथीगुम्फा शिलालेख में …)', 'Claim / finding')}" />
        <input id="rsSource" class="${inp}" placeholder="${rsT('स्रोत (ग्रंथ, शिलालेख, उत्खनन रिपोर्ट, विद्वान)', 'Source (book, inscription, report, scholar)')}" />
        <input id="rsRef" class="${inp}" placeholder="${rsT('पृष्ठ / पंक्ति / श्लोक / स्थान', 'Page / line / verse / location')}" />
        <select id="rsVid" class="${inp} bg-white"><option value="">${rsT('अपना वीडियो — वैकल्पिक', 'Own video — optional')}</option>${vids.map(v => `<option value="${escapeHtml(v.id)}">${escapeHtml(v.title)}</option>`).join('')}</select>
        <textarea id="rsNote" rows="2" class="${inp}" placeholder="${rsT('नोट (वैकल्पिक)', 'Note (optional)')}"></textarea>
        <button data-rs="add" class="w-full py-2 rounded-full text-xs font-bold bg-crimson text-white">${rsT('सेव करें', 'Save')}</button>
      </div>
      <input data-rs-f="q" value="${escapeHtml(RS.q)}" class="${inp}" placeholder="${rsT(`${rsList().length} प्रमाणों में खोजें`, `Search ${rsList().length} entries`)}" />
      ${RS.q && list.length ? `<div class="text-[10px] text-muted px-1">${list.length} ${rsT('मिले', 'found')}${list.length > shown.length ? ` · ${rsT('पहले', 'first')} ${shown.length}` : ''}</div>` : ''}
      ${shown.map(e => `<div class="bento-card p-3.5 space-y-1.5">
        <div class="flex items-start gap-2"><div class="flex-1 min-w-0 text-xs font-bold text-ink leading-snug">${e.auto ? '<span class="mr-1 px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-700 text-[9px] font-bold align-middle">AUTO</span>' : ''}${escapeHtml(e.title)}</div>
          <button data-rs="toscript" data-id="${e.id}" title="${rsT('Script Architect के नोट्स में जोड़ें', 'Add to Script Architect notes')}" class="px-2 py-1 rounded-lg text-[10px] font-bold bg-white border border-warmborder shrink-0">📝</button>
          <button data-rs="copy" data-id="${e.id}" class="px-2 py-1 rounded-lg text-[10px] font-bold bg-white border border-warmborder shrink-0">${rsT('कॉपी', 'Copy')}</button>
          <button data-rs="del" data-id="${e.id}" class="text-muted hover:text-crimson text-xs shrink-0">✕</button></div>
        <div class="text-[11px] text-ink/80">${escapeHtml(e.source)}${e.ref ? ' · ' + escapeHtml(e.ref) : ''}</div>
        ${e.note ? `<div class="text-[11px] text-muted">${escapeHtml(e.note)}</div>` : ''}
        ${e.videoId ? `<a href="${escapeHtml(rsOpenUrl(e))}" target="_blank" rel="noopener noreferrer" class="text-[10px] text-crimson font-semibold">▶ ${escapeHtml(rsVidTitle(e))}${e.t > 0 ? ' · ' + Math.floor(e.t / 60) + ':' + String(Math.round(e.t % 60)).padStart(2, '0') : ''}</a>` : ''}
      </div>`).join('') || `<div class="bento-card p-5 text-center space-y-1.5"><div class="text-2xl">🗄</div><div class="text-xs font-bold text-ink">${RS.q ? rsT('इस खोज से कोई प्रमाण नहीं मिला', 'Nothing matches this search') : rsT('Vault अभी खाली है', 'The Vault is empty')}</div><div class="text-[11px] text-muted leading-relaxed">${RS.q ? rsT('दूसरा शब्द आज़माएँ (जैसे स्थान, राजा या ग्रंथ का नाम)।', 'Try another word (a place, king or text).') : rsT('ऊपर "वीडियो पढ़ें" दबाएँ या हाथ से प्रमाण जोड़ें। डिबेट तैयारी, फ़ैक्ट-चेक और Script Architect इन्हीं प्रमाणों से स्रोत लगाते हैं।', 'Press "Read videos" above or add evidence by hand. Debate prep, fact-check and Script Architect cite from these entries.')}</div></div>`}`;
  } else if (RS.tab === 'debate') {
    const d = RS.debate, ev = RS.topic.trim() ? rsMatch(RS.topic, 6, 1) : [];
    const list = d?._ev || [];
    const cites = (ids) => rsPick(ids, list).map(rsCiteHtml).join('');
    body = `
      <div class="bento-card p-4 sm:p-5 space-y-2">
        <textarea data-rs-f="topic" rows="3" class="${inp}" placeholder="${rsT('डिबेट का विषय या सामने वाले का दावा लिखें (जैसे: "रामायण दशरथ जातक की नकल है")', 'Debate topic or the opponent\'s claim')}">${escapeHtml(RS.topic)}</textarea>
        <button data-rs="debate" class="w-full py-2 rounded-full text-xs font-bold bg-crimson text-white" ${RS.busy ? 'disabled' : ''}>${busyBtn(rsT('⚔ तैयारी करें', '⚔ Prepare'))}</button>
        <div class="text-[10px] text-muted">${ev.length ? rsT(`आपके Vault के ${ev.length} मिलते-जुलते प्रमाण साथ भेजे जाएँगे।`, `${ev.length} matching Vault entries will be used.`) : rsT('Vault में इस विषय का प्रमाण नहीं मिला — AI सिर्फ़ जाँचने लायक मूल स्रोत सुझाएगा।', 'No matching Vault entry — AI will only suggest primary sources to check.')}</div>
      </div>
      ${errCard}
      ${d ? `<div class="bento-card p-4 space-y-3">
        <div class="flex items-center justify-between gap-2"><div class="text-[10px] font-bold text-muted">${escapeHtml(d._provider || '')}</div><button data-rs="copydebate" class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-white border border-warmborder">📋 ${rsT('कॉपी', 'Copy')}</button></div>
        ${d.position ? `<div class="p-2.5 rounded-xl bg-[#F7F6F2] border border-warmborder"><div class="text-[10px] font-bold text-muted mb-0.5">${rsT('मेरा पक्ष', 'MY POSITION')}</div><div class="text-xs text-ink">${escapeHtml(d.position)}</div></div>` : ''}
        ${d.opening ? `<div><div class="text-[10px] font-bold text-muted mb-0.5">${rsT('शुरुआती 30 सेकंड', 'OPENING 30 SEC')}</div><div class="text-xs text-ink leading-relaxed">${escapeHtml(d.opening)}</div></div>` : ''}
        ${(d.questions || []).length ? `<div class="text-[10px] font-bold text-muted pt-1">${rsT('संभावित कठिन सवाल', 'LIKELY HARD QUESTIONS')} · ${d.questions.length}</div>` : ''}
        ${(d.questions || []).map((x, i) => `<div class="space-y-1 p-2.5 rounded-xl border border-warmborder"><div class="text-xs font-bold text-ink">${i + 1}. ${escapeHtml(x.q || '')}</div><div class="text-[11px] text-ink/85 leading-relaxed">${escapeHtml(x.answer || '')}</div>${cites(x.cites)}${x.check ? `<div class="text-[10px] text-sky-700">🔎 ${rsT('जाँचें', 'Check')}: ${escapeHtml(x.check)}</div>` : ''}${x.gap ? `<div class="text-[10px] font-bold text-crimson">${rsT('अभी चाहिए', 'Still needed')}: ${escapeHtml(x.gap)}</div>` : ''}</div>`).join('')}
        ${(d.counters || []).length ? `<div class="text-[10px] font-bold text-muted pt-1">${rsT('उनके दावे → मेरा जवाब', 'THEIR CLAIMS → MY REPLY')}</div>${d.counters.map(c => `<div class="space-y-0.5"><div class="text-[11px] font-semibold text-ink">“${escapeHtml(c.claim || '')}”</div><div class="text-[11px] text-ink/85">→ ${escapeHtml(c.rebuttal || '')}</div>${cites(c.cites)}</div>`).join('')}` : ''}
        ${(d.weak || []).length ? `<div class="text-[10px] font-bold text-muted pt-1">${rsT('मेरे कमज़ोर बिंदु (पहले से तैयार रहें)', 'MY WEAK POINTS')}</div>${d.weak.map(w => `<div class="text-[11px] text-ink">⚠ ${escapeHtml(w)}</div>`).join('')}` : ''}
        ${infoToggle(rsT('📌 वाले स्रोत आपके Vault से हैं। 🔎 वाले स्रोत AI के सुझाव हैं — इस्तेमाल से पहले मूल ग्रंथ/रिपोर्ट में ख़ुद जाँचें।', '📌 sources come from your Vault. 🔎 ones are AI suggestions — verify them in the original before use.'), 'Note')}
      </div>` : (RS.err ? '' : `<div class="bento-card p-5 text-center text-[11px] text-muted leading-relaxed">${rsT('विषय लिखकर "तैयारी करें" दबाएँ — आपको संभावित सवाल, Vault के स्रोतों के साथ जवाब, सामने वाले के दावों के जवाब और अपने कमज़ोर बिंदु मिलेंगे।', 'Write a topic and press Prepare — you get likely questions, sourced answers, rebuttals and your weak points.')}</div>`)}`;
  } else {
    const f = RS.facts, canPull = Boolean((state.scriptBp?.outlineText || '').trim());
    const counts = f ? Object.keys(RS_FACT_BADGE).map(k => [k, f.claims.filter(c => c.status === k).length]).filter(x => x[1]) : [];
    body = `
      <div class="bento-card p-4 sm:p-5 space-y-2">
        <textarea data-rs-f="script" rows="7" class="${inp}" placeholder="${rsT('स्क्रिप्ट यहाँ पेस्ट करें — हर तथ्यात्मक दावा (तारीख़, नाम, शिलालेख, उद्धरण, संख्या) जाँचा जाएगा', 'Paste the script — every factual claim (dates, names, inscriptions, quotes, numbers) is checked')}">${escapeHtml(RS.script)}</textarea>
        <div class="flex gap-2">
          ${canPull ? `<button data-rs="pullscript" class="px-3 py-2 rounded-full text-[11px] font-bold bg-white border border-warmborder text-ink shrink-0">📝 ${rsT('Script Architect से लाएँ', 'From Script Architect')}</button>` : ''}
          <button data-rs="fact" class="flex-1 py-2 rounded-full text-xs font-bold bg-crimson text-white" ${RS.busy ? 'disabled' : ''}>${busyBtn(rsT('✔ जाँचें', '✔ Check'))}</button>
        </div>
      </div>
      ${errCard}
      ${f ? `<div class="space-y-2">
        <div class="bento-card p-3 space-y-2">
          <div class="flex items-center justify-between gap-2"><span class="text-[11px] font-bold text-ink">${f.claims.length} ${rsT('दावे जाँचे', 'claims checked')}</span><button data-rs="copyfact" class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-white border border-warmborder">📋 ${rsT('रिपोर्ट कॉपी', 'Copy report')}</button></div>
          <div class="flex flex-wrap gap-1.5">${counts.map(([k, n]) => `<span class="px-2 py-0.5 rounded-md border text-[10px] font-bold ${RS_FACT_BADGE[k][0]}">${RS_FACT_BADGE[k][1]} ${n} · ${rsBadgeTxt(RS_FACT_BADGE[k])}</span>`).join('')}</div>
          ${f.note ? `<div class="text-[10px] text-amber-800">${escapeHtml(f.note)}</div>` : ''}
        </div>
        ${f.claims.map(c => { const b = RS_FACT_BADGE[c.status] || RS_FACT_BADGE.missing; return `<div class="bento-card p-3.5 space-y-1">
          <div class="text-xs font-semibold text-ink leading-snug">${escapeHtml(c.text)}</div>
          <span class="inline-block px-2 py-0.5 rounded-md border text-[10px] font-bold ${b[0]}">${b[1]} ${rsBadgeTxt(b)}</span>
          ${c.match.map(rsCiteHtml).join('')}
          ${c.suggest ? `<div class="text-[10px] text-sky-700">🔎 ${escapeHtml(c.suggest)}</div>` : ''}
          ${c.why ? `<div class="text-[10px] text-muted">${escapeHtml(c.why)}</div>` : ''}</div>`; }).join('')}
        ${f.claims.length ? '' : `<div class="bento-card p-5 text-center text-[11px] text-muted">${rsT('इस स्क्रिप्ट में जाँचने लायक कोई तथ्यात्मक दावा नहीं मिला।', 'No checkable factual claim found in this script.')}</div>`}
      </div>` : (RS.err ? '' : `<div class="bento-card p-5 text-center text-[11px] text-muted leading-relaxed">${rsT('स्क्रिप्ट पेस्ट करके "जाँचें" दबाएँ — हर दावे पर बताया जाएगा कि Vault में उसका स्रोत है, वह प्रसिद्ध तथ्य है, या संदिग्ध है।', 'Paste a script and press Check — each claim is marked sourced in Vault, well known, or doubtful.')}</div>`)}`;
  }
  return `
    ${moduleHeader('research')}
    <div class="grid grid-cols-3 gap-1 p-1 rounded-full bg-[#F1F0EC]">${tabs.map(([k, l]) => `<button data-rs="tab" data-k="${k}" class="py-1.5 rounded-full text-[11px] font-bold text-ink ${RS.tab === k ? 'bg-white shadow-xs' : ''}">${l}</button>`).join('')}</div>
    ${body}`;
}

async function rsDebate() {
  const topic = RS.topic.trim(); if (!topic) { showToast(rsT('पहले विषय लिखें', 'Add a topic'), 'error'); return; }
  if (RS.busy) return; // a second click used to start a second, parallel AI call
  RS.busy = true; RS.err = ''; renderAll();
  const ev = rsMatch(topic, 10, 1);
  try {
    const res = await runMasterAI({ taskType: 'reasoning', json: true, maxTokens: 3500, demoFallbackFn: () => '',
      progressLabel: { hi: 'डिबेट की तैयारी', en: 'Preparing the debate' },
      systemPrompt: `You prepare a Hindi researcher of ancient Indian history and archaeology for a live debate. Write all text in simple spoken Hindi (Devanagari).
Evidence rules: cite the creator's own evidence ONLY by its id (V1, V2 …) from the list given. Never invent page numbers, quotes, dates or inscriptions. If you think a well-known primary source would help (a named inscription, text, excavation report, scholar), put it in "check" so the creator verifies it — never present it as already proven.
Tone: firm but respectful; answer claims, never insult people or communities.
Return STRICT JSON only:
{"position":"my core position in 2 lines","opening":"a 30-second spoken opening statement","questions":[{"q":"a hard question the opponent is likely to ask","answer":"short evidence-based reply","cites":["V1"],"check":"primary source to verify, or empty","gap":"evidence still missing, or empty"}],"counters":[{"claim":"a claim the opponent will likely make","rebuttal":"my reply","cites":["V2"]}],"weak":["honest weak points in my position"]}
5 to 7 questions, 2 to 4 counters, 2 to 4 weak points.`,
      userPrompt: `Debate topic / opponent's claim: ${topic}\n\nMy evidence (Vault):\n${rsAiList(ev) || '(none in my Vault for this topic)'}` });
    if (!aiOk(res)) throw new Error(rsT('AI अभी जवाब नहीं दे पाया — 24/7 Kit में AI key देखें या 1 मिनट बाद फिर दबाएँ', 'AI did not answer — check the AI key in 24/7 Kit or retry in a minute'));
    const j = rsSafeJson(res.text);
    if (!j || !(Array.isArray(j.questions) && j.questions.length)) throw new Error(rsT('AI का जवाब अधूरा था — फिर से दबाएँ', 'The AI reply was incomplete — press again'));
    RS.debate = { position: String(j.position || ''), opening: String(j.opening || ''), questions: j.questions.slice(0, 8), counters: (Array.isArray(j.counters) ? j.counters : []).slice(0, 5), weak: (Array.isArray(j.weak) ? j.weak : []).map(String).slice(0, 5), _ev: ev, _provider: res.providerUsed || '' };
  } catch (e) { RS.err = String(e.message || e).slice(0, 200); }
  RS.busy = false; renderAll();
}
function rsDebateText() {
  const d = RS.debate || {}, list = d._ev || [];
  const c = (ids) => rsPick(ids, list).map(e => `   [स्रोत: ${rsCite(e)}]`).join('\n');
  return [`डिबेट तैयारी: ${RS.topic.trim()}`, d.position ? `\nमेरा पक्ष: ${d.position}` : '', d.opening ? `\nशुरुआती 30 सेकंड:\n${d.opening}` : '',
    (d.questions || []).length ? '\nसंभावित सवाल:\n' + d.questions.map((x, i) => `Q${i + 1}. ${x.q || ''}\n${x.answer || ''}${c(x.cites) ? '\n' + c(x.cites) : ''}${x.check ? '\n   [जाँचें: ' + x.check + ']' : ''}${x.gap ? '\n   अभी चाहिए: ' + x.gap : ''}`).join('\n\n') : '',
    (d.counters || []).length ? '\nउनके दावे → मेरा जवाब:\n' + d.counters.map(x => `• “${x.claim || ''}” → ${x.rebuttal || ''}${c(x.cites) ? '\n' + c(x.cites) : ''}`).join('\n') : '',
    (d.weak || []).length ? '\nमेरे कमज़ोर बिंदु:\n' + d.weak.map(w => '- ' + w).join('\n') : ''].filter(Boolean).join('\n');
}
// Local fallback when no AI answers: sentences with dates/inscriptions/texts, matched against the Vault.
function rsLocalClaims(script) {
  return script.split(/[।!?\n]+|(?<=[a-z]{3})\.\s+/).map(s => s.trim()).filter(s => s.length > 15 && /\d|शिलालेख|अभिलेख|ग्रंथ|ई\.?\s?पू|ईसा|शताब्दी|सदी|उत्खनन|BCE|CE|inscription|manuscript/i.test(s)).slice(0, 25);
}
async function rsFact() {
  const script = RS.script.trim(); if (!script) { showToast(rsT('पहले स्क्रिप्ट पेस्ट करें', 'Paste a script first'), 'error'); return; }
  if (RS.busy) return;
  RS.busy = true; RS.err = ''; renderAll();
  const ev = rsMatch(script, 40, 1);
  let out = null;
  try {
    const res = await runMasterAI({ taskType: 'reasoning', json: true, maxTokens: 4000, demoFallbackFn: () => '',
      progressLabel: { hi: 'स्क्रिप्ट के तथ्य जाँच रहा है', en: 'Fact-checking the script' },
      systemPrompt: `You fact-check a Hindi script about ancient Indian history, archaeology and inscriptions. Extract every checkable factual claim (dates, names, places, quotes, inscriptions, texts, numbers) and judge each one.
status: "vault" = supported by an entry of the creator's Vault list (give its ids in "vault"); "known" = well-established scholarship but no Vault entry (say in "suggest" which primary source to cite); "doubt" = likely wrong, exaggerated, disputed or misattributed (explain in "why"); "missing" = cannot judge without a source.
Never invent sources, page numbers or quotes. Write "why" and "suggest" in short Hindi.
Return STRICT JSON only: {"claims":[{"text":"claim as written in the script","status":"vault|known|doubt|missing","vault":["V1"],"suggest":"","why":""}]}. At most 25 claims, in script order.`,
      userPrompt: `Vault (creator's own sourced evidence):\n${rsAiList(ev) || '(empty)'}\n\nSCRIPT:\n${script.slice(0, 12000)}` });
    if (aiOk(res)) {
      const claims = rsSafeJson(res.text)?.claims;
      if (Array.isArray(claims)) out = { claims: claims.slice(0, 25).filter(c => c && c.text).map(c => {
        const match = rsPick(c.vault, ev);
        let status = RS_FACT_BADGE[c.status] ? c.status : 'missing';
        if (status === 'vault' && !match.length) status = 'missing'; // the AI named no real Vault entry
        if (match.length && status === 'missing') status = 'vault';
        return { text: String(c.text), status, match, suggest: String(c.suggest || ''), why: String(c.why || '') };
      }), provider: res.providerUsed };
    }
  } catch (e) {}
  if (!out) {
    out = { claims: rsLocalClaims(script).map(text => { const match = rsMatch(text, 3); return { text, status: match.length ? 'vault' : 'missing', match, suggest: '', why: '' }; }),
      note: rsT('AI उपलब्ध नहीं था — सिर्फ़ आपके Vault से शब्द-मिलान किया गया। पूरी जाँच के लिए बाद में फिर दबाएँ।', 'AI was unavailable — only a word match against your Vault was done. Press again later for a full check.') };
  }
  RS.facts = out;
  RS.busy = false; renderAll();
}
function rsFactText() {
  const f = RS.facts; if (!f) return '';
  return f.claims.map((c, i) => { const b = RS_FACT_BADGE[c.status] || RS_FACT_BADGE.missing; return `${i + 1}. ${c.text}\n   ${b[1]} ${b[2].hi}${c.match.map(e => `\n   [स्रोत: ${rsCite(e)}]`).join('')}${c.suggest ? `\n   [जाँचें: ${c.suggest}]` : ''}${c.why ? `\n   ${c.why}` : ''}`; }).join('\n\n');
}
if (!window.__rsBound) {
  window.__rsBound = true;
  let rsQTimer = 0;
  document.addEventListener('input', (e) => {
    const f = e.target.getAttribute?.('data-rs-f'); if (!f) return; RS[f] = e.target.value;
    if (f !== 'q' || e.isComposing) return; // Hindi IME: wait until the word is composed
    clearTimeout(rsQTimer);
    rsQTimer = setTimeout(() => {
      const cur = document.querySelector('[data-rs-f="q"]'), had = cur && document.activeElement === cur, pos = had ? cur.selectionStart : null;
      if (cur) RS.q = cur.value;
      renderAll();
      const el = document.querySelector('[data-rs-f="q"]');
      if (el && had) { el.focus(); const p = Math.min(pos ?? el.value.length, el.value.length); el.setSelectionRange(p, p); }
    }, 300);
  });
  document.addEventListener('compositionend', (e) => { if (e.target.getAttribute?.('data-rs-f') === 'q') e.target.dispatchEvent(new Event('input', { bubbles: true })); });
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-rs]'); if (!b) return; const a = b.getAttribute('data-rs'), id = b.getAttribute('data-id');
    if (a === 'tab') { RS.tab = b.getAttribute('data-k'); RS.err = ''; renderAll(); }
    else if (a === 'clearerr') { RS.err = ''; renderAll(); }
    else if (a === 'add') {
      const g = (i) => (document.getElementById(i)?.value || '').trim(), title = g('rsTitle'), source = g('rsSource');
      if (!title || !source) { showToast(rsT('दावा और स्रोत दोनों ज़रूरी हैं', 'Claim + source needed'), 'error'); return; }
      if (rsList().length >= RS_MAX) { showToast(rsT(`Vault भर गया (${RS_MAX})`, `Vault is full (${RS_MAX})`), 'error'); return; }
      const videoId = g('rsVid'), v = (state.videos || []).find(x => x.id === videoId);
      rsList().unshift({ id: rsId(), title, source, ref: g('rsRef'), note: g('rsNote'), videoId, videoTitle: v?.title || '' });
      saveState(); renderAll(); showToast(rsT('सेव हो गया', 'Saved'));
    } else if (a === 'del') { state.evidence = rsList().filter(x => x.id !== id); saveState(); renderAll(); }
    else if (a === 'copy') { const x = rsList().find(y => y.id === id); if (x) copyText(rsCite(x), rsT('कॉपी हो गया', 'Copied')); }
    else if (a === 'toscript') {
      const x = rsList().find(y => y.id === id); if (!x) return;
      const bp = state.scriptBp = state.scriptBp || {}, line = '• ' + rsCite(x);
      if (String(bp.notes || '').includes(line)) { showToast(rsT('यह पहले से स्क्रिप्ट नोट्स में है', 'Already in script notes'), 'info'); return; }
      bp.notes = (bp.notes ? bp.notes.trimEnd() + '\n' : '') + line; saveState();
      showToast(rsT('Script Architect के नोट्स में जुड़ गया', 'Added to Script Architect notes'));
    }
    else if (a === 'auto') rsAutoFill(10);
    else if (a === 'autostop') { if (RS.auto) RS.auto.running = false; RS.auto = { ...(RS.auto || {}), running: false }; renderAll(); }
    else if (a === 'copydebate') copyText(rsDebateText(), rsT('कॉपी हो गया', 'Copied'));
    else if (a === 'copyfact') copyText(rsFactText(), rsT('रिपोर्ट कॉपी हो गई', 'Report copied'));
    else if (a === 'pullscript') { RS.script = String(state.scriptBp?.outlineText || ''); renderAll(); }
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
