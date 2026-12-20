// ===== Planner (video/live calendar), Idea Bank (Trend Radar), Weekly Report (Full Audit) =====
// Saved items keep the old numeric stage (0 Idea,1 Script,2 Edit,3 Thumb,4 Upload,5 Live) so nothing
// saved earlier is lost; the screen groups them into 4 plain steps (PL_GROUPS).
const PL_STAGES = ['Idea', 'Script', 'Edit', 'Thumb', 'Upload', 'Live'];
const PL_GROUPS = [
  { stage: 0, icon: '💡', hi: 'सोचा है', en: 'Idea' },
  { stage: 1, icon: '✍️', hi: 'तैयारी चल रही', en: 'Preparing' },
  { stage: 4, icon: '⬆️', hi: 'अपलोड / शेड्यूल', en: 'Upload / Schedule' },
  { stage: 5, icon: '✅', hi: 'हो गया', en: 'Done' },
];
const PL_KINDS = { video: { hi: 'वीडियो', en: 'Video', icon: '🎬' }, live: { hi: 'लाइव', en: 'Live', icon: '🔴' }, short: { hi: 'Short', en: 'Short', icon: '📱' } };
const plStage = (it) => { const s = Number(it && it.stage); return Number.isFinite(s) ? Math.max(0, Math.min(5, s)) : 0; };
const plGroupOf = (s) => (s <= 0 ? 0 : s <= 3 ? 1 : s === 4 ? 2 : 3);
const plHi = () => !(window.SSIRO_Progress && typeof SSIRO_Progress.lang === 'function' && SSIRO_Progress.lang() === 'en');
const plT = (hi, en) => (window.ssiroPick ? window.ssiroPick(hi, en) : (plHi() ? hi : en));
const PL_HELP_KEY = 'ssiro_planner_help_hidden';
const plHelpHidden = () => { try { return localStorage.getItem(PL_HELP_KEY) === '1'; } catch (e) { return false; } };
const plYmd = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; // local date (IST), not UTC
const plToday = () => plYmd(new Date());
const plAddDays = (d, n) => { const x = new Date(d + 'T00:00:00'); x.setDate(x.getDate() + n); return plYmd(x); };
const plId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const plList = () => (state.planner = Array.isArray(state.planner) ? state.planner : []);
const PL_UI = { day: '', showDone: false, view: 'week', kind: 'video' };
const ibList = () => (state.ideaBank = Array.isArray(state.ideaBank) ? state.ideaBank : []);

function plFmtDate(d) {
  if (!d) return '';
  const today = plToday();
  if (d === today) return plT('आज', 'Today');
  if (d === plAddDays(today, 1)) return plT('कल', 'Tomorrow');
  try { return new Date(d + 'T00:00:00').toLocaleDateString(plHi() ? 'hi-IN' : 'en-IN', { weekday: 'short', day: 'numeric', month: 'short' }); } catch (e) { return d; }
}

function plItemCard(it, today) {
  const st = plStage(it), g = plGroupOf(st);
  const late = it.date && it.date < today;
  const k = PL_KINDS[it.kind] || PL_KINDS.video;
  const btn = 'px-2.5 py-1 rounded-lg text-[10px] font-bold bg-white border border-warmborder text-ink';
  return `<div class="bento-card p-3.5 space-y-2.5">
    <div class="flex items-start gap-2">
      <div class="flex-1 min-w-0">
        <div class="text-xs font-bold text-ink leading-snug"><span class="text-[10px] font-bold text-muted mr-1">${k.icon} ${plT(k.hi, k.en)}</span>${escapeHtml(it.title)}</div>
        <div class="flex flex-wrap items-center gap-1.5 mt-1">
          <label class="text-[10px] text-muted">📅 ${plT('तारीख़', 'Date')}:</label>
          <input type="date" data-pl-date="${it.id}" value="${escapeHtml(it.date || '')}" title="${plT('तारीख़ बदलने के लिए क्लिक करें', 'Click to change the date')}" class="px-1.5 py-0.5 rounded-md border ${late ? 'border-crimson text-crimson font-bold' : 'border-warmborder text-muted'} text-[10px] bg-white" />
          ${late ? `<span class="text-[10px] font-bold text-crimson">${plT('तारीख़ निकल गई', 'Overdue')}</span>` : `<span class="text-[10px] text-muted">${escapeHtml(plFmtDate(it.date))}</span>`}
        </div>
        ${it.angle ? `<div class="text-[10px] text-muted truncate mt-0.5">${escapeHtml(it.angle.slice(0, 80))}</div>` : ''}
      </div>
      <button data-pl-act="del" data-id="${it.id}" title="${plT('हटाएँ', 'Delete')}" class="text-muted hover:text-crimson text-xs shrink-0 px-1">✕</button>
    </div>
    <div>
      <div class="text-[10px] font-bold text-muted mb-1">${plT('अभी किस हालत में है? (दबाकर बदलें)', 'Where is it now? (tap to change)')}</div>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-1">${PL_GROUPS.map((G, i) => `<button data-pl-act="stage" data-id="${it.id}" data-stage="${G.stage}" class="py-1.5 rounded-lg text-[10px] font-bold ${i === g ? (i === 3 ? 'bg-emerald-600 text-white' : 'bg-crimson text-white') : i < g ? 'bg-red-50 text-crimson' : 'bg-stone-100 text-muted'}">${G.icon} ${plT(G.hi, G.en)}</button>`).join('')}</div>
    </div>
    <div class="flex flex-wrap gap-1.5">
      <button data-pl-act="script" data-id="${it.id}" class="${btn}">📝 ${plT('इसकी स्क्रिप्ट लिखें', 'Write its script')}</button>
      <button data-pl-act="thumb" data-id="${it.id}" class="${btn}">🎨 ${plT('इसका थंबनेल बनाएँ', 'Make its thumbnail')}</button>
    </div>
  </div>`;
}

function renderPlannerView() {
  const items = plList().slice().sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const today = plToday(), weekEnd = plAddDays(today, 6);
  const days = Array.from({ length: 14 }, (_, i) => plAddDays(today, i));
  const wd = d => new Date(d + 'T00:00:00').toLocaleDateString(plHi() ? 'hi-IN' : 'en-IN', { weekday: 'short' });
  const openAll = items.filter(x => plStage(x) < 5);
  const late = openAll.filter(x => x.date && x.date < today);
  const view = PL_UI.view;
  let shown;
  if (view === 'today') shown = openAll.filter(x => x.date === today);
  else if (view === 'week') shown = openAll.filter(x => x.date >= today && x.date <= weekEnd);
  else if (view === 'days') shown = openAll.filter(x => PL_UI.day ? x.date === PL_UI.day : (x.date >= today && x.date <= days[13]));
  else shown = openAll.filter(x => !(x.date && x.date < today)); // 'all': everything upcoming (overdue shown separately)
  const doneItems = items.filter(x => plStage(x) >= 5).reverse();
  const cntToday = openAll.filter(x => x.date === today).length;
  const cntWeek = openAll.filter(x => x.date >= today && x.date <= weekEnd).length;
  const tab = (id, label) => `<button data-pl-act="view" data-v="${id}" class="px-3 py-1.5 rounded-full text-[11px] font-bold ${view === id ? 'bg-ink text-white' : 'bg-white border border-warmborder text-ink'}">${label}</button>`;
  const helpHidden = plHelpHidden();
  const emptyMsg = view === 'today' ? plT('आज के लिए कुछ प्लान नहीं है।', 'Nothing planned for today.')
    : view === 'week' ? plT('इस हफ़्ते के लिए कुछ प्लान नहीं है।', 'Nothing planned this week.')
    : (view === 'days' && PL_UI.day) ? plT('इस दिन कुछ प्लान नहीं है।', 'Nothing on this day.')
    : plT('अभी कुछ प्लान नहीं है।', 'Nothing planned yet.');
  return `
    ${moduleHeader('planner')}
    <div class="bento-card p-4 sm:p-5 space-y-2" style="background:#FFFBF5">
      <div class="flex items-start gap-2">
        <div class="flex-1 text-xs text-ink leading-relaxed"><b>${plT('यह क्या है?', 'What is this?')}</b> ${plT('आपके आने वाले वीडियो, Shorts और लाइव की लिस्ट — क्या बनाना है, किस दिन, और काम कहाँ तक पहुँचा। ताकि कुछ भूलें नहीं।', 'A list of your upcoming videos, Shorts and lives — what to make, on which day, and how far the work has got. So nothing is forgotten.')}</div>
        ${helpHidden ? `<button data-pl-act="help" class="text-[10px] font-bold text-muted underline shrink-0">${plT('कैसे इस्तेमाल करें?', 'How to use?')}</button>` : ''}
      </div>
      ${helpHidden ? '' : `<div class="rounded-xl bg-white border border-warmborder p-3 space-y-1.5">
        <div class="flex items-center justify-between"><div class="text-[11px] font-bold text-ink">${plT('कैसे इस्तेमाल करें — 3 आसान कदम', 'How to use — 3 easy steps')}</div>
          <button data-pl-act="help" class="text-[10px] font-bold text-muted hover:text-ink">${plT('समझ गया, छिपाएँ ✕', 'Got it, hide ✕')}</button></div>
        <div class="text-[11px] text-ink">1️⃣ ${plT('नीचे वीडियो/लाइव का विषय लिखें', 'Type the topic of the video/live below')}</div>
        <div class="text-[11px] text-ink">2️⃣ ${plT('तारीख़ चुनें — किस दिन अपलोड या लाइव करना है', 'Pick the date — the day to upload or go live')}</div>
        <div class="text-[11px] text-ink">3️⃣ ${plT('काम आगे बढ़े तो हालत बदलें: सोचा है → तैयारी → अपलोड → हो गया', 'As work moves, change its status: Idea → Preparing → Upload → Done')}</div>
      </div>`}
    </div>
    <div class="bento-card p-4 sm:p-5 space-y-2.5">
      <h2 class="text-sm font-bold text-ink">➕ ${plT('नया वीडियो / लाइव जोड़ें', 'Add a new video / live')}</h2>
      <div class="flex gap-1.5">${Object.keys(PL_KINDS).map(k => `<button data-pl-act="kind" data-k="${k}" class="px-3 py-1 rounded-full text-[11px] font-bold ${PL_UI.kind === k ? 'bg-crimson text-white' : 'bg-white border border-warmborder text-ink'}">${PL_KINDS[k].icon} ${plT(PL_KINDS[k].hi, PL_KINDS[k].en)}</button>`).join('')}</div>
      <input id="plTitle" type="text" placeholder="${plT('विषय लिखें — जैसे: अशोक के शिलालेख में धम्म', 'Topic — e.g. Dhamma in the Ashoka edicts')}" class="w-full px-3 py-2 rounded-xl border border-warmborder text-xs" />
      <div class="flex flex-wrap items-center gap-2">
        <label class="text-[11px] font-bold text-muted">📅 ${plT('किस दिन?', 'Which day?')}</label>
        <input id="plDate" type="date" value="${PL_UI.day || plAddDays(today, 1)}" class="flex-1 min-w-[8rem] px-3 py-2 rounded-xl border border-warmborder text-xs" />
        <button data-pl-act="quick-date" data-n="0" class="px-2.5 py-1.5 rounded-lg text-[10px] font-bold bg-white border border-warmborder text-ink">${plT('आज', 'Today')}</button>
        <button data-pl-act="quick-date" data-n="1" class="px-2.5 py-1.5 rounded-lg text-[10px] font-bold bg-white border border-warmborder text-ink">${plT('कल', 'Tomorrow')}</button>
      </div>
      <button data-pl-act="add" class="w-full py-2.5 rounded-full text-xs font-bold bg-crimson text-white">+ ${plT('लिस्ट में जोड़ें', 'Add to list')}</button>
    </div>
    <div class="flex flex-wrap gap-1.5 px-0.5">
      ${tab('today', `${plT('आज', 'Today')} (${cntToday})`)}${tab('week', `${plT('इस हफ़्ते', 'This week')} (${cntWeek})`)}${tab('days', plT('14 दिन का कैलेंडर', '14-day calendar'))}${tab('all', plT('सब आने वाले', 'All upcoming'))}
    </div>
    ${view === 'days' ? `<div class="bento-card p-3 space-y-2">
      <div class="flex gap-1.5 overflow-x-auto pb-1" style="scrollbar-width:none">${days.map(d => {
        const n = openAll.filter(x => x.date === d).length;
        return `<button type="button" data-pl-act="day" data-d="${d}" class="w-12 shrink-0 text-center rounded-xl border ${PL_UI.day === d ? 'border-ink bg-ink/5 ring-1 ring-ink' : d === today ? 'border-crimson bg-red-50' : 'border-warmborder bg-white'} py-1.5">
          <div class="text-[9px] text-muted">${wd(d)}</div><div class="text-sm font-extrabold text-ink">${d.slice(8)}</div>
          <div class="text-[9px] font-bold ${n ? 'text-crimson' : 'text-transparent'}">${n || 0}●</div></button>`;
      }).join('')}</div>
      <div class="flex items-center justify-between text-[10px] text-muted"><span>${PL_UI.day ? escapeHtml(plFmtDate(PL_UI.day)) + ' · ' + shown.length : plT('किसी दिन पर दबाएँ — उस दिन का काम दिखेगा', 'Tap a day to see its work')}</span>${PL_UI.day ? `<button data-pl-act="day" data-d="" class="px-2 py-0.5 rounded-lg bg-white border border-warmborder font-bold text-ink">✕ ${plT('सभी दिन', 'All days')}</button>` : ''}</div>
    </div>` : ''}
    <div class="space-y-2">
      ${late.length && view !== 'days' ? `<div class="text-[11px] font-bold text-crimson px-1">⚠️ ${plT('तारीख़ निकल गई, काम बाकी', 'Past the date, still pending')} (${late.length})</div>${late.map(it => plItemCard(it, today)).join('')}` : ''}
      ${shown.length ? shown.map(it => plItemCard(it, today)).join('') : `<div class="bento-card p-5 text-center space-y-1.5">
        <div class="text-2xl">🗓️</div>
        <div class="text-xs font-bold text-ink">${emptyMsg}</div>
        <div class="text-[11px] text-muted leading-relaxed">${openAll.length ? plT('दूसरे दिनों का काम देखने के लिए ऊपर "सब आने वाले" दबाएँ।', 'Tap "All upcoming" above to see other days.') : plT('ऊपर अपने अगले वीडियो या आज के लाइव का विषय लिखें, तारीख़ चुनें और "लिस्ट में जोड़ें" दबाएँ। Trend Radar के Idea Bank से भी विषय यहाँ भेज सकते हैं।', 'Type the topic of your next video or today\'s live above, pick a date and press "Add to list". You can also send topics here from the Trend Radar Idea Bank.')}</div>
      </div>`}
      ${doneItems.length ? `<button data-pl-act="done-tog" class="w-full py-2 rounded-xl text-[11px] font-bold bg-[#F1F0EC] text-ink">${PL_UI.showDone ? '▾' : '▸'} ✅ ${plT('पूरे हो चुके', 'Completed')} (${doneItems.length})</button>
      ${PL_UI.showDone ? doneItems.slice(0, 30).map(it => `<div class="p-2.5 rounded-xl bg-white border border-warmborder flex items-center gap-2"><span class="text-emerald-600 text-xs">✓</span><div class="flex-1 min-w-0 text-[11px] font-semibold text-ink truncate">${escapeHtml(it.title)}</div><span class="text-[10px] text-muted shrink-0">${escapeHtml(it.date || '')}</span><button data-pl-act="stage" data-id="${it.id}" data-stage="4" title="${plT('वापस बाकी काम में डालें', 'Move back to pending')}" class="text-[10px] font-bold text-muted hover:text-ink shrink-0">↺ ${plT('वापस', 'Undo')}</button><button data-pl-act="del" data-id="${it.id}" title="${plT('हटाएँ', 'Delete')}" class="text-muted hover:text-crimson text-xs shrink-0">✕</button></div>`).join('') : ''}` : ''}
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
  const due = plan.filter(x => plStage(x) < 5 && x.date >= today && x.date <= plAddDays(today, 7));
  const late = plan.filter(x => plStage(x) < 5 && x.date < today);
  return { pub, grow, growAll, fix, due, late };
}
// Last 7 days vs the 7 days before, from YouTube Analytics daily rows (trailing empty days = Analytics delay, skipped)
function weeklyCompare(ra) {
  const rows = (ra?.dailyRows || []).slice();
  while (rows.length && !rows[rows.length - 1].views && !rows[rows.length - 1].watchMin) rows.pop();
  if (rows.length < 7) return null;
  const cur = rows.slice(-7), prev = rows.length >= 14 ? rows.slice(-14, -7) : null;
  const tot = (a, k) => a.reduce((s, r) => s + (Number(r[k]) || 0), 0);
  const mk = (k, div = 1) => { const c = tot(cur, k) / div, p = prev ? tot(prev, k) / div : null; return { cur: c, prev: p, pct: p ? Math.round((c - p) / p * 100) : null }; };
  return { from: cur[0].day, to: cur[cur.length - 1].day, views: mk('views'), watch: mk('watchMin', 60), subs: mk('subs') };
}
function weeklyReportText(ra) {
  const r = weeklyReportData(), w = weeklyCompare(ra), L = [];
  L.push(`Weekly report ${plToday()}`);
  if (w) L.push(`${w.from} → ${w.to}`, `Views: ${Math.round(w.views.cur)}${w.views.pct != null ? ` (${w.views.pct >= 0 ? '+' : ''}${w.views.pct}%)` : ''}`, `Watch hours: ${Math.round(w.watch.cur)}${w.watch.pct != null ? ` (${w.watch.pct >= 0 ? '+' : ''}${w.watch.pct}%)` : ''}`, `New subscribers: ${Math.round(w.subs.cur)}${w.subs.pct != null ? ` (${w.subs.pct >= 0 ? '+' : ''}${w.subs.pct}%)` : ''}`);
  L.push(`Published (7d): ${r.pub.length}`, `Growing: ${r.growAll}`, `Need fix: ${r.fix.length}`);
  if (r.grow.length) L.push('Growing: ' + r.grow.map(v => v.title).join(' | '));
  if (r.due.length) L.push('Due this week: ' + r.due.map(x => `${x.title} (${x.date})`).join(' | '));
  if (r.late.length) L.push('Overdue: ' + r.late.map(x => x.title).join(' | '));
  return L.join('\n');
}
function renderWeeklyReportCard(ra) {
  if (ra === undefined) { const ch = (state.savedChannels || []).find(x => x.id === state.selectedChannel); ra = ch?.realAnalytics; }
  const r = weeklyReportData(), w = weeklyCompare(ra);
  const fd = (d) => { try { return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }); } catch (e) { return d; } };
  const big = (label, m, unit = '') => `<div class="fa-kpi"><div class="fa-kpi-l">${label}</div><div class="fa-kpi-v">${fmtCount(Math.round(m.cur))}${unit}</div>${faPct(m.pct)}</div>`;
  const small = (label, val, attr = '', cls = '') => `<${attr ? 'button type="button"' : 'div'} ${attr} class="fa-tile ${attr ? 'fa-tile-btn' : ''} ${cls}"><div class="fa-tile-v">${val}</div><div class="fa-tile-l">${label}</div></${attr ? 'button' : 'div'}>`;
  const next = [];
  if (r.late.length) next.push(`Finish overdue: ${escapeHtml(r.late[0].title)}`);
  if (r.fix.length) next.push(`Fix ${Math.min(3, r.fix.length)} weak videos (Channel Doctor)`);
  if (!r.pub.length && !r.due.length) next.push('Nothing planned — add a video in Planner');
  if (r.grow.length) next.push(`Promote: ${escapeHtml(String(r.grow[0].title || '').slice(0, 60))}`);
  return `
    <div class="bento-card p-4 sm:p-5 space-y-3">
      <div class="flex items-center justify-between gap-2">
        <div class="min-w-0"><h2 class="text-sm font-bold text-ink">Weekly Report</h2>
          <div class="text-[10px] text-muted">${w ? `${escapeHtml(fd(w.from))} – ${escapeHtml(fd(w.to))} · vs previous 7 days` : 'Last 7 days'}</div></div>
        <button data-pl-act="wr-copy" class="px-3 py-1.5 rounded-xl text-[11px] font-bold bg-white border border-warmborder text-ink shrink-0">Copy</button>
      </div>
      ${w ? `<div class="grid grid-cols-3 gap-2">${big('Views', w.views)}${big('Watch hours', w.watch)}${big('New subs', w.subs)}</div>`
        : `<div class="fa-empty"><span>हफ़्ते के नंबर के लिए Google लॉगिन करके ↻ Refresh दबाएँ</span></div>`}
      <div class="grid grid-cols-4 gap-1.5">
        ${small('Published', r.pub.length)}
        ${small('Growing', r.growAll, 'data-audit-doc="Growing"')}
        ${small('Need fix', r.fix.length, 'data-audit-doc="FixQueue"')}
        ${small(r.late.length ? 'Overdue' : 'Planned', r.late.length || r.due.length, 'data-quick-go="planner"', 'quick-go-btn')}
      </div>
      ${r.grow.length ? `<div class="space-y-1"><div class="fa-sub">Top growing</div>${r.grow.map(v => `<div class="text-[11px] font-semibold text-ink truncate">↑ ${escapeHtml(v.title)}</div>`).join('')}</div>` : ''}
      ${next.length ? `<div class="space-y-1"><div class="fa-sub">Next steps</div>${next.map(t => `<div class="text-[11px] font-semibold text-ink">→ ${t}</div>`).join('')}</div>` : ''}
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
      if (!t) { showToast(plT('पहले वीडियो/लाइव का विषय लिखें', 'Type a topic first'), 'error'); document.getElementById('plTitle')?.focus(); return; }
      const date = document.getElementById('plDate')?.value || plAddDays(plToday(), 1);
      plList().push({ id: plId(), title: t, date, stage: 0, kind: PL_KINDS[PL_UI.kind] ? PL_UI.kind : 'video' });
      // make sure the new item is visible in the current view
      const today = plToday();
      if (PL_UI.view === 'today' && date !== today) PL_UI.view = date <= plAddDays(today, 6) ? 'week' : 'all';
      else if (PL_UI.view === 'week' && date > plAddDays(today, 6)) PL_UI.view = 'all';
      else if (PL_UI.view === 'days' && PL_UI.day && PL_UI.day !== date) PL_UI.day = '';
      done(plT('लिस्ट में जुड़ गया — ' + plFmtDate(date), 'Added — ' + plFmtDate(date)));
    } else if (act === 'stage') {
      const it = plList().find(x => x.id === id); if (!it) return;
      const ns = Number(b.getAttribute('data-stage'));
      // "Preparing" covers old Script/Edit/Thumb (1-3): keep the finer old value if already inside it
      if (!(ns === 1 && plGroupOf(plStage(it)) === 1)) it.stage = ns;
      done(ns >= 5 ? plT('बढ़िया! पूरा हुआ ✅', 'Great! Done ✅') : '');
    }
    else if (act === 'view') { PL_UI.view = b.getAttribute('data-v') || 'week'; if (PL_UI.view !== 'days') PL_UI.day = ''; renderAll(); }
    else if (act === 'kind') { PL_UI.kind = b.getAttribute('data-k') || 'video'; const keep = document.getElementById('plTitle')?.value || ''; renderAll(); const el = document.getElementById('plTitle'); if (el) el.value = keep; }
    else if (act === 'quick-date') { const el = document.getElementById('plDate'); if (el) el.value = plAddDays(plToday(), Number(b.getAttribute('data-n')) || 0); }
    else if (act === 'help') { try { localStorage.setItem(PL_HELP_KEY, plHelpHidden() ? '0' : '1'); } catch (err) {} renderAll(); }
    else if (act === 'day') { PL_UI.day = PL_UI.day === b.getAttribute('data-d') ? '' : (b.getAttribute('data-d') || ''); renderAll(); }
    else if (act === 'done-tog') { PL_UI.showDone = !PL_UI.showDone; renderAll(); }
    else if (act === 'script') {
      const it = plList().find(x => x.id === id); if (!it) return;
      state.scriptBp = { ...(state.scriptBp || {}), topic: it.title, angle: it.angle || '', refVideoId: null, refTitle: '', refChannel: '', guide: null };
      if (it.stage < 1) it.stage = 1;
      state.activeTab = 'script'; done(plT('स्क्रिप्ट सेक्शन में खुला — विषय भर दिया गया', 'Opened in Script — topic filled in'));
    }
    else if (act === 'thumb') {
      // Planner -> Thumbnail Lab with this topic (the "Thumb" stage had no way to get there)
      const it = plList().find(x => x.id === id); if (!it) return;
      const tl = state.thumbLab;
      tl.inputMode = 'title'; tl.manualTitle = it.title; tl.linkSource = null;
      tl.docText = it.angle || ''; tl.docAutoKey = ''; // never carry the previous topic's material into this one
      tl.autoSetupDone = false;
      if (it.stage < 3) it.stage = 3;
      state.activeTab = 'thumbnail'; done(plT('Thumbnail Lab में खुला — Create दबाएँ', 'Opened in Thumbnail Lab — press Create'));
    }
    else if (act === 'del') {
      const it = plList().find(x => x.id === id); if (!it) return;
      if (!confirm(plT('इसे लिस्ट से हटाएँ?\n', 'Remove this from the list?\n') + (it.title || ''))) return;
      state.planner = plList().filter(x => x.id !== id); done(plT('हटा दिया', 'Removed'));
    }
    else if (act === 'ib-add') {
      const t = (document.getElementById('ibInput')?.value || '').trim(); if (!t) return;
      ibList().unshift({ id: plId(), title: t, src: 'manual' }); done('Saved');
    } else if (act === 'ib-del') { state.ideaBank = ibList().filter(x => x.id !== id); done(); }
    else if (act === 'ib-plan') {
      const it = ibList().find(x => x.id === id); if (!it) return;
      plList().push({ id: plId(), title: it.title, angle: it.angle || '', date: plAddDays(plToday(), 2), stage: 1 });
      state.ideaBank = ibList().filter(x => x.id !== id); done(plT('Planner में भेजा (परसों की तारीख़) — वहाँ तारीख़ बदल सकते हैं', 'Sent to Planner (day after tomorrow) — change the date there'));
    } else if (act === 'ib-save') {
      const it = (state.radarResults || [])[Number(b.getAttribute('data-i'))]; if (!it) return;
      const title = String(it.topic || '').trim();
      if (!title || ibList().some(x => x.title === title)) { showToast('Already saved', 'info'); return; }
      ibList().unshift({ id: plId(), title, angle: it.angle || '', src: 'radar' }); done('Saved to Idea Bank');
    } else if (act === 'wr-copy') { try { navigator.clipboard.writeText(weeklyReportText((state.savedChannels || []).find(x => x.id === state.selectedChannel)?.realAnalytics)); showToast('Copied'); } catch (err) {} }
  });
  document.addEventListener('change', (e) => {
    const inp = e.target.closest?.('[data-pl-date]'); if (!inp || !inp.value) return;
    const it = plList().find(x => x.id === inp.getAttribute('data-pl-date')); if (!it) return;
    it.date = inp.value; saveState(); renderAll(); showToast(plT('तारीख़ बदली — ' + plFmtDate(inp.value), 'Date changed — ' + plFmtDate(inp.value)));
  });
}
