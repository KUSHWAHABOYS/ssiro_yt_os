// ===== Planner (calendar + pipeline), Idea Bank (Trend Radar), Weekly Report (Full Audit) =====
const PL_STAGES = ['Idea', 'Script', 'Edit', 'Thumb', 'Upload', 'Live'];
const plYmd = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; // local date (IST), not UTC
const plToday = () => plYmd(new Date());
const plAddDays = (d, n) => { const x = new Date(d + 'T00:00:00'); x.setDate(x.getDate() + n); return plYmd(x); };
const plId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const plList = () => (state.planner = Array.isArray(state.planner) ? state.planner : []);
const PL_UI = { day: '', showDone: false };
const ibList = () => (state.ideaBank = Array.isArray(state.ideaBank) ? state.ideaBank : []);

function renderPlannerView() {
  const items = plList().slice().sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const today = plToday();
  const days = Array.from({ length: 14 }, (_, i) => plAddDays(today, i));
  const wd = d => new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short' });
  const open = items.filter(x => x.stage < 5 && (!PL_UI.day || x.date === PL_UI.day));
  const doneItems = items.filter(x => x.stage >= 5).reverse();
  return `
    ${moduleHeader('planner')}
    <div class="bento-card p-4 sm:p-5 space-y-3">
      <h2 class="text-sm font-bold text-ink">📅 Next 14 days</h2>
      <div class="flex gap-1.5 overflow-x-auto pb-1" style="scrollbar-width:none">${days.map(d => {
        const n = items.filter(x => x.date === d && x.stage < 5).length;
        return `<button type="button" data-pl-act="day" data-d="${d}" class="w-12 shrink-0 text-center rounded-xl border ${PL_UI.day === d ? 'border-ink bg-ink/5 ring-1 ring-ink' : d === today ? 'border-crimson bg-red-50' : 'border-warmborder bg-white'} py-1.5">
          <div class="text-[9px] text-muted">${wd(d)}</div><div class="text-sm font-extrabold text-ink">${d.slice(8)}</div>
          <div class="text-[9px] font-bold ${n ? 'text-crimson' : 'text-transparent'}">${n || 0}●</div></button>`;
      }).join('')}</div>
      <input id="plTitle" type="text" placeholder="Video topic" class="w-full px-3 py-2 rounded-xl border border-warmborder text-xs" />
      <div class="flex gap-2">
        <input id="plDate" type="date" value="${PL_UI.day || plAddDays(today, 1)}" class="flex-1 min-w-0 px-3 py-2 rounded-xl border border-warmborder text-xs" />
        <button data-pl-act="add" class="px-4 py-2 rounded-full text-xs font-bold bg-crimson text-white shrink-0">+ Add</button>
      </div>
    </div>
    ${PL_UI.day ? `<div class="flex items-center justify-between px-1 text-[11px] font-bold text-ink"><span>${escapeHtml(PL_UI.day)} · ${open.length}</span><button data-pl-act="day" data-d="" class="px-2.5 py-1 rounded-lg bg-white border border-warmborder">✕ All days</button></div>` : ''}
    <div class="space-y-2">
      ${open.length ? open.map(it => {
        const late = it.date < today && it.stage < 5;
        return `<div class="bento-card p-3.5 space-y-2">
          <div class="flex items-start gap-2">
            <div class="flex-1 min-w-0"><div class="text-xs font-bold text-ink leading-snug">${escapeHtml(it.title)}</div>
              <div class="flex items-center gap-1.5 mt-0.5"><input type="date" data-pl-date="${it.id}" value="${escapeHtml(it.date || '')}" class="px-1.5 py-0.5 rounded-md border ${late ? 'border-crimson text-crimson font-bold' : 'border-warmborder text-muted'} text-[10px] bg-white" />${late ? '<span class="text-[10px] font-bold text-crimson">Overdue</span>' : ''}${it.angle ? `<span class="text-[10px] text-muted truncate">${escapeHtml(it.angle.slice(0, 60))}</span>` : ''}</div></div>
            <button data-pl-act="script" data-id="${it.id}" class="px-2 py-1 rounded-lg text-[10px] font-bold bg-white border border-warmborder text-ink shrink-0">📝 Script</button>
            <button data-pl-act="thumb" data-id="${it.id}" class="px-2 py-1 rounded-lg text-[10px] font-bold bg-white border border-warmborder text-ink shrink-0">🎨 Thumb</button>
            <button data-pl-act="del" data-id="${it.id}" class="text-muted hover:text-crimson text-xs shrink-0">✕</button>
          </div>
          <div class="grid grid-cols-3 sm:grid-cols-6 gap-1">${PL_STAGES.map((s, i) => `<button data-pl-act="stage" data-id="${it.id}" data-stage="${i}" class="py-1 rounded-lg text-[10px] font-bold ${i <= it.stage ? (i === 5 ? 'bg-emerald-600 text-white' : 'bg-crimson text-white') : 'bg-stone-100 text-muted'}">${s}</button>`).join('')}</div>
        </div>`;
      }).join('') : `<div class="bento-card p-5 text-center text-xs text-muted">${PL_UI.day ? 'Nothing on this day' : 'No videos planned'}</div>`}
      ${doneItems.length ? `<button data-pl-act="done-tog" class="w-full py-2 rounded-xl text-[11px] font-bold bg-[#F1F0EC] text-ink">${PL_UI.showDone ? '▾' : '▸'} Done (${doneItems.length})</button>
      ${PL_UI.showDone ? doneItems.slice(0, 30).map(it => `<div class="p-2.5 rounded-xl bg-white border border-warmborder flex items-center gap-2"><span class="text-emerald-600 text-xs">✓</span><div class="flex-1 min-w-0 text-[11px] font-semibold text-ink truncate">${escapeHtml(it.title)}</div><span class="text-[10px] text-muted shrink-0">${escapeHtml(it.date || '')}</span><button data-pl-act="stage" data-id="${it.id}" data-stage="4" class="text-[10px] font-bold text-muted hover:text-ink shrink-0">↺</button><button data-pl-act="del" data-id="${it.id}" class="text-muted hover:text-crimson text-xs shrink-0">✕</button></div>`).join('') : ''}` : ''}
    </div>`;
}

function renderIdeaBankCard() {
  const bank = ibList();
  return `
    <div class="bento-card p-4 sm:p-5 space-y-3">
      <h2 class="text-sm font-bold text-ink">💡 Idea Bank · ${bank.length}</h2>
      <div class="flex gap-2">
        <input id="ibInput" type="text" placeholder="New idea" class="flex-1 min-w-0 px-3 py-2 rounded-xl border border-warmborder text-xs" />
        <button data-pl-act="ib-add" class="px-4 py-2 rounded-full text-xs font-bold bg-ink text-white shrink-0">+ Save</button>
      </div>
      ${bank.map(it => `<div class="p-2.5 rounded-xl bg-[#F7F6F2] border border-warmborder flex items-center gap-2">
        <div class="flex-1 min-w-0"><div class="text-[11px] font-bold text-ink leading-snug">${escapeHtml(it.title)}</div><div class="text-[9px] text-muted">${escapeHtml(it.src || 'manual')}</div></div>
        <button data-pl-act="ib-plan" data-id="${it.id}" class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-crimson text-white shrink-0">→ Planner</button>
        <button data-pl-act="ib-del" data-id="${it.id}" class="text-muted hover:text-crimson text-xs shrink-0">✕</button></div>`).join('')}
    </div>`;
}

function weeklyReportData() {
  const now = Date.now(), wk = 7 * 86400000, vids = state.videos || [];
  const pub = vids.filter(v => v.publishedAt && now - new Date(v.publishedAt).getTime() <= wk);
  const grow = vids.filter(v => v.health?.code === 'growing' && v.a28).sort((a, b) => (b.a28.v28 - b.a28.p28) - (a.a28.v28 - a.a28.p28)).slice(0, 3);
  const fix = vids.filter(v => v.health?.fixable && !v.applied);
  const growAll = vids.filter(v => v.health?.code === 'growing').length;
  const today = plToday(), plan = plList();
  const due = plan.filter(x => x.stage < 5 && x.date >= today && x.date <= plAddDays(today, 7));
  const late = plan.filter(x => x.stage < 5 && x.date < today);
  return { pub, grow, growAll, fix, due, late };
}
function weeklyReportText() {
  const r = weeklyReportData(), L = [];
  L.push(`Weekly report ${plToday()}`, `Published (7d): ${r.pub.length}`, `Growing: ${r.growAll}`, `Need fix: ${r.fix.length}`);
  if (r.grow.length) L.push('Growing: ' + r.grow.map(v => v.title).join(' | '));
  if (r.due.length) L.push('Due this week: ' + r.due.map(x => `${x.title} (${x.date})`).join(' | '));
  if (r.late.length) L.push('Overdue: ' + r.late.map(x => x.title).join(' | '));
  return L.join('\n');
}
function renderWeeklyReportCard() {
  const r = weeklyReportData();
  const tile = (k, v) => `<div class="p-2.5 rounded-xl bg-[#F7F6F2] border border-warmborder text-center"><div class="text-lg font-extrabold text-ink">${v}</div><div class="text-[10px] text-muted">${k}</div></div>`;
  const next = [];
  if (r.late.length) next.push(`Finish overdue: ${escapeHtml(r.late[0].title)}`);
  if (r.fix.length) next.push(`Fix ${Math.min(3, r.fix.length)} weak videos in SEO / Thumbs`);
  if (!r.pub.length && !r.due.length) next.push('Nothing planned — add a video in Planner');
  if (r.grow.length) next.push(`Promote: ${escapeHtml(r.grow[0].title.slice(0, 50))}`);
  return `
    <div class="bento-card p-4 sm:p-5 space-y-3">
      <div class="flex items-center justify-between gap-2"><h2 class="text-sm font-bold text-ink">🗓 Weekly Report</h2>
        <button data-pl-act="wr-copy" class="px-3 py-1.5 rounded-xl text-[11px] font-bold bg-white border border-warmborder text-ink">Copy</button></div>
      <div class="grid grid-cols-4 gap-1.5">${tile('Published', r.pub.length)}${tile('Growing', r.growAll)}${tile('Need fix', r.fix.length)}${tile('Due', r.due.length)}</div>
      ${r.grow.length ? `<div class="space-y-1"><div class="text-[10px] font-bold text-muted">GROWING</div>${r.grow.map(v => `<div class="text-[11px] font-semibold text-ink truncate">↑ ${escapeHtml(v.title)}</div>`).join('')}</div>` : ''}
      ${next.length ? `<div class="space-y-1"><div class="text-[10px] font-bold text-muted">NEXT</div>${next.map(t => `<div class="text-[11px] font-semibold text-ink">→ ${t}</div>`).join('')}</div>` : ''}
    </div>`;
}

if (!window.__plannerBound) {
  window.__plannerBound = true;
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-pl-act]'); if (!b) return;
    const act = b.getAttribute('data-pl-act'), id = b.getAttribute('data-id');
    const done = (msg) => { saveState(); renderAll(); if (msg) showToast(msg); };
    if (act === 'add') {
      const t = (document.getElementById('plTitle')?.value || '').trim();
      if (!t) { showToast('Add a topic', 'error'); return; }
      plList().push({ id: plId(), title: t, date: document.getElementById('plDate')?.value || plAddDays(plToday(), 1), stage: 0 }); done('Added');
    } else if (act === 'stage') { const it = plList().find(x => x.id === id); if (it) { it.stage = Number(b.getAttribute('data-stage')); done(); } }
    else if (act === 'day') { PL_UI.day = PL_UI.day === b.getAttribute('data-d') ? '' : (b.getAttribute('data-d') || ''); renderAll(); }
    else if (act === 'done-tog') { PL_UI.showDone = !PL_UI.showDone; renderAll(); }
    else if (act === 'script') {
      const it = plList().find(x => x.id === id); if (!it) return;
      state.scriptBp = { ...(state.scriptBp || {}), topic: it.title, angle: it.angle || '', refVideoId: null, refTitle: '', refChannel: '', guide: null };
      if (it.stage < 1) it.stage = 1;
      state.activeTab = 'script'; done('Sent to Script Blueprint');
    }
    else if (act === 'thumb') {
      // Planner -> Thumbnail Lab with this topic (the "Thumb" stage had no way to get there)
      const it = plList().find(x => x.id === id); if (!it) return;
      const tl = state.thumbLab;
      tl.inputMode = 'title'; tl.manualTitle = it.title; tl.linkSource = null;
      tl.docText = it.angle || ''; tl.docAutoKey = ''; // never carry the previous topic's material into this one
      tl.autoSetupDone = false;
      if (it.stage < 3) it.stage = 3;
      state.activeTab = 'thumbnail'; done('Thumbnail Lab में खुला — Create दबाएँ');
    }
    else if (act === 'del') { state.planner = plList().filter(x => x.id !== id); done(); }
    else if (act === 'ib-add') {
      const t = (document.getElementById('ibInput')?.value || '').trim(); if (!t) return;
      ibList().unshift({ id: plId(), title: t, src: 'manual' }); done('Saved');
    } else if (act === 'ib-del') { state.ideaBank = ibList().filter(x => x.id !== id); done(); }
    else if (act === 'ib-plan') {
      const it = ibList().find(x => x.id === id); if (!it) return;
      plList().push({ id: plId(), title: it.title, angle: it.angle || '', date: plAddDays(plToday(), 2), stage: 1 });
      state.ideaBank = ibList().filter(x => x.id !== id); done('Moved to Planner');
    } else if (act === 'ib-save') {
      const it = (state.radarResults || [])[Number(b.getAttribute('data-i'))]; if (!it) return;
      const title = String(it.topic || '').trim();
      if (!title || ibList().some(x => x.title === title)) { showToast('Already saved', 'info'); return; }
      ibList().unshift({ id: plId(), title, angle: it.angle || '', src: 'radar' }); done('Saved to Idea Bank');
    } else if (act === 'wr-copy') { try { navigator.clipboard.writeText(weeklyReportText()); showToast('Copied'); } catch (err) {} }
  });
  document.addEventListener('change', (e) => {
    const inp = e.target.closest?.('[data-pl-date]'); if (!inp || !inp.value) return;
    const it = plList().find(x => x.id === inp.getAttribute('data-pl-date')); if (!it) return;
    it.date = inp.value; saveState(); renderAll(); showToast('Date changed');
  });
}
