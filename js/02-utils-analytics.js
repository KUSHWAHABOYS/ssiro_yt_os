// ============================================================================
// UTILITY HELPERS (TOAST, MODAL, CLIPBOARD, DOWNLOAD, LOGGING)
// ============================================================================
// Chart.js (200 KB) loads only when a chart is first drawn, so start-up stays light on phones.
window.ssiroLoadChart = function (then) {
  if (window.Chart) { if (then) try { then(); } catch (e) {} return; }
  const q = window.ssiroLoadChart.q || (window.ssiroLoadChart.q = []);
  if (then) q.push(then);
  if (window.ssiroLoadChart.started) return;
  window.ssiroLoadChart.started = true;
  const s = document.createElement('script'); s.src = './vendor/chart.umd.min.js'; s.async = true;
  s.onload = () => { const list = q.splice(0); list.forEach(f => { try { f(); } catch (e) {} }); };
  s.onerror = () => { window.ssiroLoadChart.started = false; q.length = 0; };
  document.head.appendChild(s);
};
function showToast(msg, type = 'success') {
  const c = document.getElementById('toastContainer');
  const el = document.createElement('div');
  const styles = {
    success: 'bg-ink text-white border-zinc-800',
    error: 'bg-crimson text-white border-red-600',
    info: 'bg-white text-ink border-warmborder shadow-lg'
  };
  el.className = `pointer-events-auto px-4 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 shadow-lg fade-in ${styles[type] || styles.success}`;
  const span = document.createElement('span');
  span.textContent = String(msg || '');
  el.appendChild(span);
  c.appendChild(el);
  // v231: on the sign-in screen the message also shows inside the card (errors stay until the next try)
  try { const gb = document.getElementById('gateErrBox'); if (gb && document.documentElement.classList.contains('ssiro-auth-locked') && type === 'error') gb.textContent = String(msg || ''); } catch (e) {}
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity 0.25s'; setTimeout(() => el.remove(), 260); }, type === 'error' ? 5000 : 3200);
}

function copyText(text, label = 'Copied to clipboard!') {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => showToast(label)).catch(() => fallbackCopy(text, label));
  } else {
    fallbackCopy(text, label);
  }
}

function fallbackCopy(text, label) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); showToast(label); } catch (e) { showToast('Copy manually from box', 'info'); }
  document.body.removeChild(ta);
}

function downloadFile(filename, content, mime = 'text/plain') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast(`Downloaded ${filename}`);
}

function addLog(agent, msg, tone = 'emerald') {
  const now = new Date();
  const time = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  state.logs.unshift({ time, agent, msg, tone });
  if (state.logs.length > 30) state.logs.pop();
  renderLiveLog();
}

function closeSsiroSelectPortal() {
  const portal = document.getElementById('ssiroSelectPortal');
  if (portal) portal.classList.add('hidden');
}

function upgradeNativeSelectsToPremium(scopeRoot = document) {
  if (!scopeRoot || !scopeRoot.querySelectorAll) return;
  const portal = document.getElementById('ssiroSelectPortal');
  const card = document.getElementById('ssiroSelectCard');
  if (!portal || !card) return;
  if (!portal.dataset.bound) {
    portal.dataset.bound = '1';
    document.getElementById('ssiroSelectBackdrop')?.addEventListener('click', closeSsiroSelectPortal);
    window.addEventListener('keydown', e => { if (e.key === 'Escape') closeSsiroSelectPortal(); });
    let lastW = window.innerWidth;
    window.addEventListener('resize', () => { if (Math.abs(window.innerWidth - lastW) > 40) { lastW = window.innerWidth; closeSsiroSelectPortal(); } });
  }

  scopeRoot.querySelectorAll('select').forEach(sel => {
    if (sel.dataset.noPremium === '1') return;
    sel.classList.add('hidden');
    if (sel.nextElementSibling && sel.nextElementSibling.classList.contains('ssiro-select-btn')) {
      sel.nextElementSibling.remove();
    }
    const selOpt = sel.options[sel.selectedIndex] || sel.options[0];
    const btn = document.createElement('button');
    btn.type = 'button';
    const layoutClasses = (sel.className || '')
      .split(/\s+/)
      .filter(c => /^(ssiro-|w-|sm:w-|md:w-|lg:w-|flex-|sm:flex-|lg:flex-|max-w-|sm:max-w-|lg:max-w-|min-w-|mt-|mb-)/.test(c))
      .join(' ');
    btn.className = `ssiro-select-btn ${layoutClasses} inline-flex items-center justify-between gap-2 text-left bg-white border border-warmborder hover:border-ink rounded-xl px-3 py-1.5 text-xs font-semibold text-ink transition min-w-0 shadow-2xs`;
    const labelSpan = document.createElement('span');
    labelSpan.className = 'truncate flex-1';
    labelSpan.textContent = selOpt ? selOpt.textContent.trim() : 'Select';
    btn.appendChild(labelSpan);
    btn.insertAdjacentHTML('beforeend', `<svg class="w-3.5 h-3.5 text-muted shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>`);
    sel.insertAdjacentElement('afterend', btn);

    btn.addEventListener('click', e => {
      e.stopPropagation();
      const opts = Array.from(sel.options).map((o, idx) => ({ value: o.value, label: o.textContent.trim(), selected: idx === sel.selectedIndex }));
      const isMob = window.innerWidth < 640;
      const showSearch = opts.length > 12 && !isMob;
      const renderItems = (q = '') => {
        const ql = q.trim().toLowerCase();
        const filtered = ql ? opts.filter(o => o.label.toLowerCase().includes(ql)) : opts;
        return filtered.length ? filtered.map(o => `
          <button type="button" data-p-val="${escapeHtml(o.value)}" class="ssiro-portal-opt w-full flex items-center justify-between gap-2.5 text-left px-3 py-2.5 rounded-xl text-xs transition ${o.selected ? 'bg-stone-100 font-bold text-ink' : 'text-ink hover:bg-[#F7F6F2]'}">
            <span class="leading-snug break-words">${escapeHtml(o.label)}</span>
            ${o.selected ? '<span class="text-crimson font-extrabold shrink-0">✓</span>' : ''}
          </button>
        `).join('') : `<div class="text-xs text-muted text-center py-4">No options</div>`;
      };

      card.className = isMob
        ? 'fixed inset-x-3 bottom-3 max-h-[72vh] bg-white border border-warmborder rounded-3xl shadow-2xl overflow-hidden flex flex-col fade-in'
        : 'fixed bg-white border border-warmborder rounded-2xl shadow-2xl overflow-hidden flex flex-col fade-in';

      card.innerHTML = `
        <div class="px-3.5 py-2.5 border-b border-warmborder flex items-center justify-between gap-2 bg-[#F7F6F2]">
          <span class="text-[11px] font-bold uppercase tracking-wider text-muted truncate">${escapeHtml(sel.getAttribute('aria-label') || 'Choose Option')}</span>
          <button type="button" id="ssiroPortalClose" class="p-1 rounded-lg hover:bg-stone-200 text-muted text-xs font-bold">✕</button>
        </div>
        ${showSearch ? `
          <div class="p-2 border-b border-warmborder">
            <input id="ssiroPortalSearch" type="text" placeholder="Search..." class="w-full px-3 py-1.5 rounded-xl border border-warmborder text-xs bg-[#F7F6F2] focus:outline-none focus:border-ink" />
          </div>
        ` : ''}
        <div id="ssiroPortalList" class="p-1.5 space-y-0.5 overflow-y-auto scrollbar-thin ${isMob ? 'max-h-[55vh]' : 'max-h-64'}">
          ${renderItems('')}
        </div>
      `;

      if (!isMob) {
        const rect = btn.getBoundingClientRect();
        const w = Math.min(Math.max(rect.width, 230), 340);
        const left = Math.max(12, Math.min(rect.left, window.innerWidth - w - 12));
        const spaceBelow = window.innerHeight - rect.bottom - 12;
        card.style.width = `${w}px`;
        card.style.left = `${left}px`;
        card.style.right = 'auto';
        card.style.bottom = 'auto';
        if (spaceBelow >= 220 || spaceBelow >= rect.top) {
          card.style.top = `${rect.bottom + 6}px`;
        } else {
          card.style.top = 'auto';
          card.style.bottom = `${window.innerHeight - rect.top + 6}px`;
        }
      } else {
        card.style.width = '';
        card.style.left = '';
        card.style.top = '';
        card.style.right = ''; // left over from a wide-screen open (tablet rotated): would hide the bottom sheet
        card.style.bottom = '';
      }

      portal.classList.remove('hidden');

      const bindOpts = () => {
        card.querySelectorAll('.ssiro-portal-opt').forEach(optBtn => {
          optBtn.addEventListener('click', () => {
            const val = optBtn.getAttribute('data-p-val');
            sel.value = val;
            labelSpan.textContent = optBtn.querySelector('span')?.textContent || val;
            closeSsiroSelectPortal();
            sel.dispatchEvent(new Event('change', { bubbles: true }));
          });
        });
      };
      bindOpts();
      document.getElementById('ssiroPortalClose')?.addEventListener('click', closeSsiroSelectPortal);
      const srch = document.getElementById('ssiroPortalSearch');
      if (srch) {
        srch.addEventListener('input', () => {
          document.getElementById('ssiroPortalList').innerHTML = renderItems(srch.value);
          bindOpts();
        });
        setTimeout(() => srch.focus(), 40);
      }
    });
  });
}

function openModal(title, htmlContent) {
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalBody').innerHTML = htmlContent;
  const mb = document.getElementById('modalBackdrop');
  mb.classList.remove('hidden');
  mb.classList.add('flex');
  if (window.lucide) lucide.createIcons();
}

function closeModal() {
  const mb = document.getElementById('modalBackdrop');
  mb.classList.add('hidden');
  mb.classList.remove('flex');
}

function getActiveProviders() {
  return state.providers.filter(p => {
    if (!p.enabled) return false;
    if (p.id === 'ollama') return Boolean(window.__SSIRO_OLLAMA_LIVE);
    return Boolean(p.apiKey && p.apiKey.trim().length > 6);
  });
}

const FIX_COOLDOWN_DAYS = 14;      // YouTube's own title/thumbnail test runs up to 14 days: no new change inside this window
const FIX_LOWDATA_DAYS = 28;       // too few impressions after 14 days: keep watching up to 28 days
const FIX_REST_DAYS = 60;          // 2 fixes with no gain, or too little traffic to measure: leave the video for 60 days
const FIX_WORKED_DAYS = 90;        // a fix that worked is not touched for 90 days ("don't change what's working")
const FIX_MIN_IMPR = 1000;         // fewer impressions than this after the fix = not enough to judge
const FIX_MIN_VIEWS = 100;         // same, when impressions are not available
const FIX_NEW_VIDEO_DAYS = 21;     // younger than this at the fix: the before-days hold the launch spike, no fair compare

function computeVideoPerformanceScore(v = {}) {
  const ctr = !v.ctrEstimated ? Number(v.ctr || 0) : 0;
  const ret = v.retentionReal ? Number(v.avgRetention || 0) : Number(v.avgRetention || 0);
  const health = Number(v.healthScore || 0);
  const views = Number(v.views || 0);
  const viewPts = views <= 0 ? 0 : Math.min(25, Math.round(Math.log10(views + 1) * 5));
  const ctrPts = ctr > 0 ? Math.min(30, Math.round(ctr * 3.8)) : 12;
  const retPts = ret > 0 ? Math.min(25, Math.round((ret / 65) * 25)) : 12;
  const healthPts = Math.min(20, Math.round((health / 100) * 20));
  return Math.max(0, Math.min(100, viewPts + ctrPts + retPts + healthPts));
}

function recordVideoFixInHistory(v, fixType = 'SEO Fix', beforeSnap = null, opts = {}) {
  if (!v || !v.id) return null;
  if (!state.fixHistory || typeof state.fixHistory !== 'object') state.fixHistory = {};
  // Impact Fix only tracks videos whose title, description, tags and 3 hashtags are complete (v217 rule)
  if (opts.liveVerified === true && !opts.skipCheck) {
    const chk = seoCompleteness({ title: v.title, description: v.description, tags: v.tags || [], kind: v.type === 'Short' ? 'short' : 'long', prev: opts.prevDescription || '' });
    if (!state.seoIncomplete || typeof state.seoIncomplete !== 'object') state.seoIncomplete = {};
    if (!chk.ok) {
      state.seoIncomplete[v.id] = { at: Date.now(), missing: chk.missing.slice(0, 5), title: String(v.title || '').slice(0, 90) };
      if (state.fixHistory[v.id] && !state.fixHistory[v.id].reset217) { state.fixHistory[v.id].archived = true; state.fixHistory[v.id].reset217 = Date.now(); }
      return null;
    }
    delete state.seoIncomplete[v.id];
  }
  let existing = state.fixHistory[v.id] || null;
  if (existing?.reset217) existing = null; // taken out of Impact Fix as incomplete: a complete fix starts a fresh 14 days
  const nowIso = new Date().toISOString();
  const cycles = Array.isArray(existing?.cycles) ? existing.cycles.slice(-4) : [];
  // A finished 14-day cycle is closed; a new live change starts a fresh experiment.
  if (existing && opts.liveVerified === true) {
    const prevSt = getVideoFixStatus(v, existing);
    if (!prevSt.inCooldown) {
      cycles.push({ fixType: existing.fixType, from: existing.cycleStartAt || existing.fixedAt, verdict: prevSt.verdict, code: existing.judged?.code || '', label: prevSt.verdictLabel, before: existing.impact?.before || null, after: existing.impact?.after || null });
      existing = null;
    }
  }
  const snap = beforeSnap || v;
  const realId = !/^(vid_|studio_|custom)/.test(v.id);
  const seoOk = Boolean(opts.seoFixed || existing?.seoFixed);
  const thumbOk = Boolean(opts.thumbFixed || existing?.thumbFixed);
  const baseViews = existing?.beforeViews ?? Number(snap.views || 0);
  const baseRet = existing?.beforeRetention ?? Number(snap.avgRetention || 0);
  const baseHealth = existing?.beforeHealth ?? Number(snap.healthScore || 0);
  const baseCtr = existing?.beforeCtr ?? Number(snap.ctr || 0);
  const todayStr = nowIso.slice(0, 10);
  const snaps = Array.isArray(existing?.dailySnapshots) ? [...existing.dailySnapshots] : [];
  if (!snaps.some(s => s.date === todayStr)) snaps.push({ date: todayStr, views: Number(v.views || 0), likes: Number(v.likes || 0) });
  const entry = {
    videoId: v.id,
    channelId: v.channelId || state.selectedChannel || 'live',
    publishedAt: v.publishedAt || existing?.publishedAt || '',
    videoType: v.type || existing?.videoType || '',
    videoTitle: existing?.videoTitle || snap.title || v.title || 'Untitled Video',
    afterTitle: String(v.title || ''),
    thumbUrl: realId ? `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg` : lightThumbUrl(v),
    fixType: existing ? (existing.fixType.includes(fixType) ? existing.fixType : `${existing.fixType} + ${fixType}`) : fixType,
    liveVerified: opts.liveVerified === true || existing?.liveVerified === true,
    seoFixed: seoOk,
    trOk: opts.seoFixed ? Boolean(opts.trOk) : Boolean(existing?.trOk), // SEO written after reading the transcript (v208 rule)
    thumbFixed: thumbOk,
    allFixed: seoOk && thumbOk,
    cycleStartAt: existing?.cycleStartAt || nowIso,
    fixedAt: nowIso,
    firstFixedAt: existing?.firstFixedAt || nowIso,
    cooldownDays: FIX_COOLDOWN_DAYS,
    changes: [...(existing?.changes || []), { at: nowIso, type: fixType }].slice(-6),
    beforeCtr: baseCtr,
    beforeCtrEstimated: existing?.beforeCtrEstimated ?? Boolean(snap.ctrEstimated ?? v.ctrEstimated),
    beforeViews: baseViews,
    beforeLikes: existing?.beforeLikes ?? Number(snap.likes ?? v.likes ?? 0),
    beforeRetention: baseRet,
    beforeHealth: baseHealth,
    beforeScore: existing?.beforeScore ?? computeVideoPerformanceScore({ ctr: baseCtr, views: baseViews, avgRetention: baseRet, healthScore: baseHealth }),
    afterViews: Number(v.views || 0),
    afterLikes: Number(v.likes || 0),
    impact: existing?.impact?.before ? { ...existing.impact, after: null, daily: [], checkedAt: '' } : null,
    dailySnapshots: snaps.slice(-20),
    cycles,
    lastCheckedAt: nowIso,
    forceRecheck: false,
    archived: false,
    reset217: 0,
    aiAnalysis: ''
  };
  state.fixHistory[v.id] = entry;
  return entry;
}

// ============================================================================
// REAL ANALYTICS ENGINE — per-video tracking (before vs after) + video status
// ============================================================================
const IMPACT_LAG_DAYS = 2;        // YouTube Analytics data usually lags 2-3 days
const IMPACT_BASE_DAYS = 14;      // baseline = 14 days before the fix
const dayStr = (ms) => new Date(ms).toISOString().slice(0, 10);
const dayMs = (s) => new Date(`${s}T00:00:00Z`).getTime();
const addDays = (s, n) => dayStr(dayMs(s) + n * 86400000);
function medianOf(arr) {
  const a = (arr || []).filter(x => Number.isFinite(x)).sort((x, y) => x - y);
  if (!a.length) return null;
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}
function analyticsTokenReady() {
  return Boolean(state.oauth?.connected && state.oauth?.accessToken && (!state.oauth.tokenExpiresAt || state.oauth.tokenExpiresAt > Date.now() + 60000));
}
async function ytAnalyticsQuery(params) {
  const qs = new URLSearchParams({ ids: 'channel==MINE', ...params }).toString();
  const res = await fetchWithTimeout(`https://youtubeanalytics.googleapis.com/v2/reports?${qs}`, { headers: { Authorization: `Bearer ${state.oauth.accessToken}` }, cache: 'no-store' }, 20000);
  if (res.status === 401) { state.oauth.connected = false; throw new Error('auth'); }
  if (!res.ok) { const j = await res.json().catch(() => ({})); throw new Error(j?.error?.message || `Analytics ${res.status}`); }
  const j = await res.json();
  const cols = (j.columnHeaders || []).map(c => c.name);
  return (j.rows || []).map(r => Object.fromEntries(cols.map((c, i) => [c, r[i]])));
}
const AN_BASE = 'views,estimatedMinutesWatched,averageViewPercentage,subscribersGained';
const AN_IMPR = 'videoThumbnailImpressions,videoThumbnailImpressionsClickRate';
// Impressions + real CTR when YouTube allows it for the report, otherwise the base metrics.
async function ytAnalyticsWithImpr(params) {
  try {
    const rows = await ytAnalyticsQuery({ ...params, metrics: `${AN_BASE},${AN_IMPR}` });
    normCtrValues(rows); state.imprError = '';
    return { rows, impr: true };
  } catch (e) {
    if (e.message === 'auth') throw e;
    state.imprError = String(e.message || e).slice(0, 120);
  }
  const rows = await ytAnalyticsQuery({ ...params, metrics: AN_BASE });
  rows.forEach(r => { r._ctr = null; });
  return { rows, impr: false };
}
// Per-video report beyond the top 200: dead videos are exactly the ones outside the top 200 by views.
async function ytAnalyticsVideoPages(params, { withImpr = true, pages = 5 } = {}) {
  const first = withImpr ? await ytAnalyticsWithImpr({ ...params, maxResults: 200 }) : { rows: await ytAnalyticsQuery({ ...params, maxResults: 200 }), impr: false };
  const rows = [...first.rows];
  const pct = first.impr && !ctrIsFraction(rows.map(r => Number(r.videoThumbnailImpressionsClickRate)).filter(x => x > 0)); // same unit on every page
  let last = first.rows.length, start = 201;
  while (last === 200 && start <= 200 * pages) {
    const more = await ytAnalyticsQuery({ ...params, maxResults: 200, startIndex: start, ...(withImpr ? { metrics: first.impr ? `${AN_BASE},${AN_IMPR}` : AN_BASE } : {}) }).catch(() => []);
    more.forEach(r => { const c = Number(r.videoThumbnailImpressionsClickRate || 0); r._ctr = first.impr && Number(r.videoThumbnailImpressions || 0) > 0 ? (pct ? c : c * 100) : null; });
    rows.push(...more); last = more.length; start += 200;
  }
  return { rows, impr: first.impr, complete: last < 200 };
}
// Single source for channel Avg CTR: impression-weighted from 28d stats, else mean of real per-video CTR.
function channelAvgCtr(videos = state.videos) {
  const vs = videos || [], imp = vs.filter(v => v.a28 && v.a28.ctr28 != null && v.a28.imp28 > 0);
  const tot = imp.reduce((s, v) => s + v.a28.imp28, 0);
  if (tot) return +(imp.reduce((s, v) => s + v.a28.imp28 * v.a28.ctr28, 0) / tot).toFixed(1);
  const real = vs.filter(v => !v.ctrEstimated && v.ctr > 0);
  return real.length ? +(real.reduce((s, v) => s + v.ctr, 0) / real.length).toFixed(1) : null;
}
// CTR comes as a percent (e.g. 4.2) or, rarely, as a fraction (0.042). Real CTRs under 1% exist, so "all <= 1" is not enough:
// fraction only when the max is <= 0.3 and no value > 1 was ever seen (state.ctrIsPct remembers that).
function ctrIsFraction(vals) {
  const mx = vals.length ? Math.max(...vals) : 0;
  if (mx > 1) state.ctrIsPct = true;
  return vals.length > 0 && !state.ctrIsPct && mx <= 0.3;
}
function normCtrValues(rows) {
  const vals = rows.map(r => Number(r.videoThumbnailImpressionsClickRate)).filter(x => x > 0);
  const isFraction = ctrIsFraction(vals);
  rows.forEach(r => {
    const c = Number(r.videoThumbnailImpressionsClickRate || 0);
    r._ctr = Number(r.videoThumbnailImpressions || 0) > 0 ? (isFraction ? c * 100 : c) : null;
  });
}
function summarizeAnalyticsWindow(rows, from, to) {
  const days = Math.max(0, Math.round((dayMs(to) - dayMs(from)) / 86400000) + 1);
  let views = 0, mins = 0, subs = 0, impr = 0, clicks = 0, avpW = 0;
  rows.filter(r => r.day >= from && r.day <= to).forEach(r => {
    const vv = Number(r.views || 0);
    views += vv; mins += Number(r.estimatedMinutesWatched || 0); subs += Number(r.subscribersGained || 0);
    const im = Number(r.videoThumbnailImpressions || 0);
    if (im && r._ctr != null) { impr += im; clicks += im * r._ctr / 100; }
    avpW += Number(r.averageViewPercentage || 0) * vv;
  });
  const d = Math.max(1, days);
  return {
    from, to, days, views, subs,
    viewsPerDay: +(views / d).toFixed(1),
    watchMinPerDay: +(mins / d).toFixed(1),
    imprPerDay: impr ? +(impr / d).toFixed(1) : null,
    ctr: impr ? +(clicks / impr * 100).toFixed(2) : null,
    avp: views ? +(avpW / views).toFixed(1) : null
  };
}

// Pull daily Analytics for one fixed video: 14 days before the fix vs the days after it.
async function trackFixImpact(rec, video) {
  const lastChange = dayStr(new Date(rec.fixedAt).getTime());
  const cycleStart = dayStr(new Date(rec.cycleStartAt || rec.fixedAt).getTime());
  const pubIso = video?.publishedAt || rec.publishedAt;
  const pub = pubIso ? dayStr(new Date(pubIso).getTime()) : null;
  let baseFrom = addDays(cycleStart, -IMPACT_BASE_DAYS);
  if (pub && baseFrom < pub) baseFrom = pub;
  const baseTo = addDays(cycleStart, -1);
  const postFrom = addDays(lastChange, 1);
  const dataEnd = dayStr(Date.now() - IMPACT_LAG_DAYS * 86400000);
  const capEnd = addDays(lastChange, FIX_LOWDATA_DAYS); // the verdict is frozen at 14 days unless traffic was too low
  const postTo = dataEnd < capEnd ? dataEnd : capEnd;
  const hasBase = baseFrom <= baseTo;
  const hasPost = postFrom <= postTo;
  if (!hasBase && !hasPost) return null;
  const { rows, impr } = await ytAnalyticsWithImpr({
    startDate: hasBase ? baseFrom : postFrom,
    endDate: hasPost ? postTo : baseTo,
    dimensions: 'day', sort: 'day', filters: `video==${rec.videoId}`
  });
  rec.impact = {
    source: 'analytics',
    hasImpr: impr,
    before: hasBase ? summarizeAnalyticsWindow(rows, baseFrom, baseTo) : null,
    after: hasPost ? summarizeAnalyticsWindow(rows, postFrom, postTo) : null,
    checkedAt: new Date().toISOString(),
    daily: rows.slice(-34).map(r => ({ d: String(r.day).slice(5), v: Number(r.views || 0), c: r._ctr != null ? +r._ctr.toFixed(1) : null, post: r.day >= postFrom }))
  };
  rec.impactError = '';
  return rec.impact;
}

// Verdict by YouTube's own yardsticks: watch time first (its A/B test picks the winner by watch time),
// then views, impressions and CTR. CTR up while viewers leave sooner is clickbait, not a win.
function computeImpactVerdict(rec) {
  const b = rec.impact?.before, a = rec.impact?.after;
  if (!a || a.days < 3) return { code: 'pending', label: a ? 'Data आ रहा है' : 'YouTube data 2-3 दिन में', reasons: [], approx: false };
  const pubMs = new Date(rec.publishedAt || 0).getTime();
  const ageAtFix = pubMs ? (new Date(rec.cycleStartAt || rec.fixedAt).getTime() - pubMs) / 86400000 : 999;
  if (!b || b.days < 7 || ageAtFix < FIX_NEW_VIDEO_DAYS) return { code: 'no_base', label: '🆕 New video — no fair compare', reasons: ['बदलाव से पहले के दिनों में launch वाली भीड़ थी, तुलना ठीक नहीं'], approx: false };
  const pct = (x, y) => (x > 0 ? Math.round((y - x) / x * 100) : (y > 0 ? 100 : 0));
  const vGain = +(a.viewsPerDay - b.viewsPerDay).toFixed(1);
  const vPct = pct(b.viewsPerDay, a.viewsPerDay);
  const minAbs = Math.max(1, b.viewsPerDay * 0.1);
  const wPct = pct(b.watchMinPerDay, a.watchMinPerDay);
  const wGain = +(a.watchMinPerDay - b.watchMinPerDay).toFixed(1);
  const minW = Math.max(2, b.watchMinPerDay * 0.1);
  const ctrD = a.ctr != null && b.ctr != null ? +(a.ctr - b.ctr).toFixed(2) : null;
  const imPct = a.imprPerDay != null && b.imprPerDay ? pct(b.imprPerDay, a.imprPerDay) : null;
  const avpPct = a.avp != null && b.avp ? pct(b.avp, a.avp) : null;
  const imprTotal = a.imprPerDay != null ? Math.round(a.imprPerDay * a.days) : null;
  const enough = imprTotal != null ? imprTotal >= FIX_MIN_IMPR : a.views >= FIX_MIN_VIEWS;
  const reasons = [];
  let up = false;
  if (wPct >= 15 && wGain >= minW) { up = true; reasons.push(`Watch time/day ${b.watchMinPerDay} → ${a.watchMinPerDay} min (+${wPct}%)`); }
  if (vPct >= 20 && vGain >= minAbs && wPct > -10) { up = true; reasons.push(`Views/day ${b.viewsPerDay} → ${a.viewsPerDay} (+${vPct}%)`); }
  if (ctrD != null && ctrD >= 0.5 && (imPct == null || imPct > -20) && wPct >= 0 && (avpPct == null || avpPct > -10)) { up = true; reasons.push(`CTR ${b.ctr}% → ${a.ctr}%`); }
  if (imPct != null && imPct >= 25 && (ctrD == null || ctrD > -0.5) && wPct >= 0) { up = true; reasons.push(`Impressions/day +${imPct}%`); }
  const clickbait = ctrD != null && ctrD >= 0.5 && avpPct != null && avpPct <= -15 && wPct <= 0;
  const down = (wPct <= -20 && -wGain >= minW) || (vPct <= -20 && -vGain >= minAbs && wPct <= 0);
  const base = { vPct, vGain, wPct, ctrD, imPct, avpPct, imprTotal, enough, approx: false };
  if (clickbait) return { code: 'declined', label: '⚠️ CTR up, watch down', reasons: [`CTR ${b.ctr}% → ${a.ctr}% पर Avg viewed ${b.avp}% → ${a.avp}%`], ...base };
  if (up && !down) return { code: 'improved', label: '🚀 Worked', reasons, ...base };
  if (!enough) return { code: 'low_data', label: '💤 Too little traffic', reasons: [`${imprTotal != null ? `${imprTotal} impressions` : `${a.views} views`} — फ़ैसले के लिए कम`], ...base };
  if (down && !up) return { code: 'declined', label: '📉 Dropped', reasons: [`Watch time/day ${b.watchMinPerDay} → ${a.watchMinPerDay} min · Views/day ${b.viewsPerDay} → ${a.viewsPerDay}`], ...base };
  return { code: 'no_change', label: '➖ No real gain', reasons: [`Watch time/day ${b.watchMinPerDay} → ${a.watchMinPerDay} min · Views/day ${b.viewsPerDay} → ${a.viewsPerDay}${ctrD != null ? ` · CTR ${b.ctr}% → ${a.ctr}%` : ''}`], ...base };
}
// Fallback when Analytics is unavailable: Data API view snapshots vs lifetime average (approximate).
function computeApproxImpactVerdict(rec, v) {
  const snaps = (rec.dailySnapshots || []).filter(s => s.date >= String(rec.fixedAt).slice(0, 10));
  if (snaps.length < 2) return { code: 'pending', label: 'Snapshots कम', reasons: [], approx: true };
  const first = snaps[0], last = snaps[snaps.length - 1];
  const days = (dayMs(last.date) - dayMs(first.date)) / 86400000;
  if (days < 5) return { code: 'pending', label: 'Snapshots कम', reasons: [], approx: true };
  const postVpd = +((last.views - first.views) / days).toFixed(1);
  const pubMs = new Date(rec.publishedAt || v?.publishedAt || 0).getTime();
  const ageAtFix = pubMs ? Math.max(1, (new Date(rec.cycleStartAt || rec.fixedAt).getTime() - pubMs) / 86400000) : 365;
  const lifeVpd = +(Number(rec.beforeViews || 0) / ageAtFix).toFixed(1);
  const reasons = [`Views/day ~${lifeVpd} (lifetime avg) → ${postVpd} (after fix)`];
  // Lifetime average overstates an old video's current rate, so only a clear jump counts as a win.
  if (postVpd >= lifeVpd * 1.2 && postVpd - lifeVpd >= 1) return { code: 'improved', label: '🚀 Worked (approx)', reasons, approx: true };
  return { code: 'no_change', label: '➖ No clear gain (approx)', reasons, approx: true };
}

function getVideoFixStatus(v, fixEntry = null) {
  const rec = fixEntry || (state.fixHistory && v?.id ? state.fixHistory[v.id] : null);
  const curViews = Number(v?.views ?? rec?.afterViews ?? 0);
  const curRet = Number(v?.avgRetention ?? rec?.beforeRetention ?? 0);
  if (!rec) {
    return { isFixed: false, inCooldown: false, daysSinceFix: 999, daysLeft: 0, cooldownDays: FIX_COOLDOWN_DAYS, verdict: 'unfixed', verdictLabel: 'Not fixed', verdictTone: 'amber', needsRecheck: false, impact: null, viewsDelta: 0, curViews, curCtr: Number(v?.ctr || 0), curRet, retDelta: 0, scoreDelta: 0, ctrDelta: 0, beforeScore: v ? computeVideoPerformanceScore(v) : 0, afterScore: v ? computeVideoPerformanceScore(v) : 0 };
  }
  const cooldownDays = Number(rec.cooldownDays || FIX_COOLDOWN_DAYS);
  const daysSinceFix = Math.max(0, (Date.now() - new Date(rec.fixedAt || Date.now()).getTime()) / 86400000);
  const lag = typeof IMPACT_LAG_DAYS === 'number' ? IMPACT_LAG_DAYS : 2;
  const judgeAt = cooldownDays + lag, lowAt = FIX_LOWDATA_DAYS + lag; // 14 days of data + YouTube's 2-day delay
  const iv = rec.impact?.source === 'analytics' ? computeImpactVerdict(rec) : computeApproxImpactVerdict(rec, v);
  // the verdict is given once, after the full window, and then kept (more days later must not flip it)
  let judged = rec.judged && rec.judged.at >= new Date(rec.fixedAt || 0).getTime() ? rec.judged : null;
  if (!judged && !rec.forceRecheck && daysSinceFix >= judgeAt && iv.code !== 'pending' && !(iv.code === 'low_data' && daysSinceFix < lowAt)) {
    judged = rec.judged = { code: iv.code, label: iv.label, reasons: iv.reasons || [], at: Date.now() };
  }
  const waitDays = !judged && iv.code === 'low_data' && daysSinceFix >= judgeAt ? FIX_LOWDATA_DAYS : cooldownDays;
  const inCooldown = !judged && !rec.forceRecheck && daysSinceFix < (waitDays === cooldownDays ? judgeAt : lowAt);
  const daysLeft = inCooldown ? Math.max(1, Math.ceil((waitDays === cooldownDays ? judgeAt : lowAt) - daysSinceFix)) : 0;
  const lastCycle = (rec.cycles || []).slice(-1)[0];
  const code = judged?.code || iv.code;
  let verdict, verdictLabel, verdictTone = 'amber', needsRecheck = false, restore = false, freeAt = 0;
  const dayOf = (n) => new Date(new Date(rec.fixedAt).getTime() + n * 86400000).getTime();
  if (inCooldown) { verdict = 'waiting'; verdictLabel = waitDays === cooldownDays ? `⏳ Tracking ${Math.min(cooldownDays, Math.floor(daysSinceFix))}/${cooldownDays}d` : `⏳ Low traffic — tracking ${Math.min(FIX_LOWDATA_DAYS, Math.floor(daysSinceFix))}/${FIX_LOWDATA_DAYS}d`; }
  else if (rec.forceRecheck) { verdict = 'needs_recheck'; verdictLabel = '🔁 Re-fix'; verdictTone = 'crimson'; needsRecheck = true; }
  else if (code === 'improved') { verdict = 'improved'; verdictLabel = judged?.label || iv.label; verdictTone = 'emerald'; freeAt = dayOf(FIX_WORKED_DAYS); }
  else if (code === 'pending') { verdict = 'pending_data'; verdictLabel = '⏳ Data pending'; }
  else if (code === 'no_base') { verdict = 'no_base'; verdictLabel = '🆕 New video — no compare'; freeAt = dayOf(FIX_LOWDATA_DAYS); }
  else if (code === 'low_data') { verdict = 'rested'; verdictLabel = '💤 Too little traffic — rest 60d'; freeAt = dayOf(FIX_REST_DAYS); }
  else if (code === 'declined') { verdict = 'needs_recheck'; verdictLabel = `${judged?.label || iv.label} — restore old title`; verdictTone = 'crimson'; needsRecheck = true; restore = true; }
  else if (lastCycle?.code === 'no_change') { verdict = 'rested'; verdictLabel = '💤 2× no gain — rest 60d'; freeAt = dayOf(FIX_REST_DAYS); }
  else { verdict = 'needs_recheck'; verdictLabel = '➖ No gain — re-fix'; verdictTone = 'crimson'; needsRecheck = true; }
  const afterScore = v ? computeVideoPerformanceScore(v) : Number(rec.beforeScore || 0);
  return {
    isFixed: true, inCooldown, daysSinceFix, daysLeft, cooldownDays: waitDays,
    verdict, verdictLabel, verdictTone, needsRecheck, restore, freeAt, impact: iv, judged,
    curViews, curCtr: Number(v?.ctr || 0), curRet,
    viewsDelta: curViews - Number(rec.beforeViews || 0),
    retDelta: Math.round(curRet - Number(rec.beforeRetention || 0)),
    beforeScore: Number(rec.beforeScore || 0), afterScore,
    scoreDelta: afterScore - Number(rec.beforeScore || 0), ctrDelta: 0
  };
}

// Lock rule: tracking (14d) → locked; worked → never touch again; no gain / dropped → back to queue.
function getVideoFixLock(v) {
  const rec = state.fixHistory?.[v?.id];
  if (!rec || rec.liveVerified !== true || rec.reset217) return { locked: false, refix: false }; // taken out of Impact Fix: checked again
  const st = getVideoFixStatus(v, rec);
  if (st.inCooldown) return { locked: true, refix: false, st, reason: `🔒 Tracking — ${st.daysLeft}d left` };
  if (st.verdict === 'pending_data') return { locked: true, refix: false, st, reason: 'Waiting for YouTube data' };
  // worked (90 days), new video (28 days), too little traffic or 2× no gain (60 days): left alone, then back to the normal check
  if (['improved', 'no_base', 'rested'].includes(st.verdict)) {
    if (Date.now() < st.freeAt) return { locked: true, refix: false, st, reason: st.verdict === 'improved' ? 'Fix worked — leave it' : st.verdictLabel };
    return { locked: false, refix: false, st };
  }
  return { locked: false, refix: true, restore: Boolean(st.restore), st, reason: st.verdictLabel };
}

// Which half of a fix is still open while the video is being tracked: 'thumb' (SEO done, thumbnail not), 'seo' (the reverse), '' (nothing).
function fixStageLeft(v) {
  const rec = state.fixHistory?.[v?.id];
  if (!rec || rec.liveVerified !== true || rec.reset217 || !getVideoFixStatus(v, rec).inCooldown) return '';
  if (rec.seoFixed && !rec.thumbFixed) return 'thumb';
  if (rec.thumbFixed && !rec.seoFixed) return 'seo';
  return '';
}
// Videos whose second half he still has to do (shown on Home so they are not forgotten)
function fixPendingVideos(videos = state.videos) {
  return (videos || []).filter(v => {
    const left = fixStageLeft(v);
    if (left === 'seo') return true;
    return left === 'thumb' && v.type !== 'Short' && (v.thumbAudit?.verdict === 'weak' || Boolean(state.fixHistory[v.id].thumbPending));
  });
}

function hydrateVideosWithFixHistory(videos = []) {
  const hist = state.fixHistory || {};
  const out = (videos || []).map(v => {
    const rec = hist[v.id];
    if (!rec || rec.liveVerified !== true) return { ...v, applied: false };
    rec.afterViews = Number(v.views || rec.afterViews || 0);
    rec.afterLikes = Number(v.likes || rec.afterLikes || 0);
    rec.afterTitle = v.title || rec.afterTitle;
    if (!rec.publishedAt && v.publishedAt) rec.publishedAt = v.publishedAt;
    const lock = getVideoFixLock(v);
    return { ...v, applied: lock.locked, lastEditedAt: rec.fixedAt };
  });
  return applyVideoStatsAndHealth(out);
}

// ---------------- Video Status engine (28d vs previous 28d, real Analytics) ----------------
const HEALTH_META = {
  growing: { label: 'Growing', tone: 'emerald' },
  stable: { label: 'Stable', tone: 'blue' },
  slowing: { label: 'Slowing', tone: 'amber' },
  dead: { label: 'Dead', tone: 'crimson' },
  new: { label: 'New', tone: 'muted' }
};
function videoSeoScore(v) {
  const k = `${(v.title || '').length}|${(v.description || '').length}|${(v.tags || []).length}|${(v.title || '').slice(0, 12)}`;
  if (v._seoK !== k) {
    try { v._seo = auditSeoMetadata(v.title, v.description, v.tags || [], v.type === 'Short' ? 'short' : 'long').overall; } catch (e) { v._seo = Number(v.healthScore || 50); }
    v._seoK = k;
  }
  return v._seo;
}
// Shorts, lives and normal videos are judged against their own kind (a 2-hour live is not compared with a 10-min video).
function healthGroup(v) { return v.type === 'Short' ? 'short' : v.type === 'Live' ? 'live' : 'long'; }
function buildHealthContext(videos) {
  const ctx = {};
  ['short', 'live', 'long'].forEach(g => {
    const list = (videos || []).filter(v => healthGroup(v) === g);
    const withA = list.filter(v => v.a28);
    ctx[g] = {
      n: list.length,
      v28: medianOf(withA.map(v => v.a28.v28)),
      imp: medianOf(withA.map(v => v.a28.imp28).filter(x => x != null && x > 0)),
      ctr: medianOf(withA.map(v => v.a28.ctr28).filter(x => x != null && x > 0)),
      avp: medianOf(withA.map(v => v.a28.avp28).filter(x => x != null && x > 0)),
      lifeVpd: medianOf(list.map(v => (v.views || 0) / Math.max(1, (Date.now() - new Date(v.publishedAt || Date.now()).getTime()) / 86400000)))
    };
  });
  return ctx;
}
function classifyVideoHealth(v, ctx) {
  let g = healthGroup(v);
  if (g === 'live' && (ctx?.live?.n || 0) < 5) g = 'long'; // too few lives for a fair baseline
  const c = ctx?.[g] || {};
  const ageDays = v.publishedAt ? (Date.now() - new Date(v.publishedAt).getTime()) / 86400000 : 999;
  const seo = videoSeoScore(v);
  const a = v.a28 || null;
  const real = Boolean(a);
  const meta = (code) => HEALTH_META[code];
  if (ageDays < 7) return { code: 'new', ...meta('new'), reasons: [`${Math.max(0, Math.floor(ageDays))} दिन पुराना — YouTube अभी test कर रहा है`], tags: [], levers: [], fixable: false, seo, real };
  let code;
  if (a) {
    const med = Math.max(1, c.v28 || 1);
    if (a.v28 === 0 || (a.v28 < med * 0.15 && a.v28 < 30)) code = 'dead';
    else if (a.p28 >= 20 && a.v28 < a.p28 * 0.6) code = 'slowing';
    else if (a.v28 >= Math.max(a.p28 * 1.25, 10) && a.v28 >= med * 0.5) code = 'growing';
    else if (a.v28 < med * 0.35) code = 'slowing';
    else code = 'stable';
  } else {
    const lifeVpd = (v.views || 0) / Math.max(1, ageDays);
    const med = Math.max(0.1, c.lifeVpd || 0.1);
    code = lifeVpd < med * 0.2 ? 'dead' : lifeVpd < med * 0.5 ? 'slowing' : lifeVpd > med * 1.5 ? 'growing' : 'stable';
  }
  const reasons = [], tags = [], levers = [];
  const weak = code === 'dead' || code === 'slowing';
  if (weak && a) {
    if (a.imp28 != null && c.imp && a.imp28 < c.imp * 0.35) { reasons.push(`Low reach — ${fmtCount(a.imp28)} impressions in 28d (channel median ${fmtCount(Math.round(c.imp))})`); tags.push('Low Impressions'); levers.push('discovery'); }
    if (a.ctr28 != null && (a.imp28 || 0) >= 100 && ((c.ctr && a.ctr28 < c.ctr * 0.7) || a.ctr28 < 2.5)) { reasons.push(`Low clicks — CTR ${a.ctr28}% (median ${c.ctr != null ? c.ctr.toFixed(1) : '-'}%)`); tags.push('Low CTR'); levers.push('packaging'); }
  }
  const avp = a?.avp28 ?? (v.retentionReal ? Number(v.avgRetention || 0) : null);
  if (weak && avp != null && avp > 0 && ((c.avp && avp < c.avp * 0.75) || avp < 25)) { reasons.push(`Viewers leave early — ${avp}% watched (median ${c.avp != null ? c.avp.toFixed(0) : '-'}%)`); tags.push('Low Retention'); levers.push('retention'); }
  if (weak && seo < 60) { reasons.push(`Weak metadata — SEO ${seo}/100`); tags.push('Weak SEO'); levers.push('metadata'); }
  if (weak && v.thumbAudit?.verdict === 'weak') { reasons.push('Weak thumbnail (vision audit)'); tags.push('Weak Thumbnail'); levers.push('packaging'); }
  if (weak && !reasons.length) reasons.push(a ? 'Packaging is fine — low topic demand or older video' : 'Views/day far below channel median (approx)');
  if (weak && a) reasons.unshift(`28d views ${fmtCount(a.v28)} (prev ${fmtCount(a.p28)})`);
  if (code === 'growing' && a) reasons.push(`28d views ${fmtCount(a.v28)} vs prev ${fmtCount(a.p28)} — leave it`);
  if (code === 'stable') reasons.push('Doing fine — no change needed');
  const fixable = weak && levers.some(l => l === 'discovery' || l === 'packaging' || l === 'metadata');
  return { code, ...meta(code), reasons, tags, levers, fixable, contentOnly: weak && !fixable && levers.includes('retention'), seo, real };
}
function applyVideoStatsAndHealth(videos = state.videos) {
  const list = videos || [];
  list.forEach(v => {
    const s = state.videoStats?.[v.channelId]?.map?.[v.id];
    if (s) {
      v.a28 = s;
      if (s.ctr28 != null && s.ctr28 > 0) { v.ctr = s.ctr28; v.ctrEstimated = false; }
    }
  });
  const ctx = buildHealthContext(list);
  list.forEach(v => {
    v.health = classifyVideoHealth(v, ctx);
    if (!v.applied) {
      v.status = v.health.fixable ? 'critical' : 'healthy';
      v.issues = v.health.tags.length ? [...v.health.tags] : ['Healthy Metadata'];
    }
  });
  return list;
}
// ---------------------------------------------------------------------------
// vidIQ-style video numbers, from the app's own data (one place for every tab):
// Outlier = this video's views ÷ the typical views of the channel's same-kind videos of a similar age
// (vidIQ bands: under 2x normal, 2-5x good, 5-10x great, 10x+ breakout). VPH = views per hour
// (new videos: since upload; older: last 28 days). Engagement = (likes + comments) ÷ views.
// ---------------------------------------------------------------------------
function videoPerfStats(v, list = state.videos) {
  if (!v) return null;
  const age = (x) => x.publishedAt ? Math.max(0.05, (Date.now() - new Date(x.publishedAt).getTime()) / 86400000) : null;
  const myAge = age(v);
  const g = healthGroup(v);
  const same = (list || []).filter(x => x && x.id !== v.id && healthGroup(x) === g && age(x) != null && Number(x.views) >= 0);
  let peers = myAge != null ? same.filter(x => { const a = age(x); return a >= myAge * 0.5 && a <= myAge * 2; }) : [];
  if (peers.length < 5) peers = myAge != null && myAge < 14 ? [] : same; // a new video is never compared with old ones' lifetime views
  const med = peers.length >= 3 ? medianOf(peers.map(x => Number(x.views || 0))) : null;
  const views = Number(v.views || 0);
  const outlier = med && med > 0 ? Math.round((views / med) * 10) / 10 : null;
  const band = outlier == null ? null : outlier >= 10 ? { label: 'Breakout', tone: 'emerald' } : outlier >= 5 ? { label: 'Great', tone: 'emerald' } : outlier >= 2 ? { label: 'Good', tone: 'blue' } : outlier >= 0.5 ? { label: 'Normal', tone: 'muted' } : { label: 'Below', tone: 'amber' };
  let vph = null, vphBasis = '';
  if (myAge != null && myAge <= 7) { vph = views / Math.max(1, myAge * 24); vphBasis = 'since upload'; }
  else if (v.a28?.v28 != null) { vph = v.a28.v28 / (28 * 24); vphBasis = '28d'; }
  const likes = Number(v.likes || 0), comments = Number(v.commentCount || 0);
  const eng = views >= 50 ? Math.round(((likes + comments) / views) * 1000) / 10 : null;
  return { outlier, band, peers: peers.length, vph: vph == null ? null : (vph >= 10 ? Math.round(vph) : Math.round(vph * 10) / 10), vphBasis, eng };
}
window.videoPerfStats = videoPerfStats;
let __healthRefreshRunning = false;
async function refreshVideoHealthAnalytics({ force = false } = {}) {
  if (__healthRefreshRunning) return false;
  if (!analyticsTokenReady()) { state.imprError = 'Google login expired — reconnect'; return false; }
  if (!state.videos?.length) { state.imprError = 'no videos synced'; return false; }
  const chId = state.selectedChannel;
  const prev = state.videoStats?.[chId];
  if (!force && prev?.at && Date.now() - prev.at < 12 * 3600000) return false;
  __healthRefreshRunning = true;
  try {
    const end = dayStr(Date.now() - IMPACT_LAG_DAYS * 86400000);
    const curFrom = addDays(end, -27), prevTo = addDays(end, -28), prevFrom = addDays(end, -55);
    const cur = await ytAnalyticsVideoPages({ startDate: curFrom, endDate: end, dimensions: 'video', sort: '-views' });
    const prevRows = await ytAnalyticsVideoPages({ startDate: prevFrom, endDate: prevTo, dimensions: 'video', sort: '-views', metrics: 'views' }, { withImpr: false }).then(x => x.rows).catch(() => []);
    if (state.selectedChannel !== chId) return false; // channel switched while waiting: never give these numbers to the other channel
    const complete = cur.complete;
    const curMap = Object.fromEntries(cur.rows.map(r => [r.video, r]));
    const prevMap = Object.fromEntries(prevRows.map(r => [r.video, Number(r.views || 0)]));
    const map = {};
    state.videos.forEach(v => {
      const r = curMap[v.id];
      if (!r && !complete) return; // outside top-200 — unknown, not zero
      map[v.id] = {
        v28: Number(r?.views || 0),
        p28: Number(prevMap[v.id] || 0),
        wm28: Math.round(Number(r?.estimatedMinutesWatched || 0)),
        avp28: r?.averageViewPercentage != null && Number(r.views || 0) > 0 ? +Number(r.averageViewPercentage).toFixed(1) : null,
        imp28: cur.impr && r ? Number(r.videoThumbnailImpressions || 0) : null,
        ctr28: cur.impr && r && r._ctr != null ? +r._ctr.toFixed(1) : null
      };
    });
    state.videoStats = { ...(state.videoStats || {}), [chId]: { at: Date.now(), from: curFrom, to: end, impr: cur.impr, map } };
    applyVideoStatsAndHealth(state.videos);
    const ch = state.savedChannels.find(x => x.id === chId);
    if (ch) ch.videos = state.videos;
    saveState();
    return true;
  } catch (e) {
    console.warn('health analytics', e);
    state.imprError = e.message === 'auth' ? 'Google login expired — reconnect' : String(e.message || e).slice(0, 120);
    return false;
  } finally { __healthRefreshRunning = false; }
}

let __impactTrackRunning = false;
// Tracks real numbers only. state.impactTrackLog records exactly what the last run did (so the screen never shows a fake "running" state).
async function autoTrackFixImpacts({ force = false } = {}) {
  if (__impactTrackRunning) return { ran: false, busy: true };
  const recs = Object.values(state.fixHistory || {}).filter(r => r?.liveVerified === true && r.videoId && !/^(vid_|studio_|custom)/.test(r.videoId));
  const active = recs.filter(r => {
    const d = (Date.now() - new Date(r.fixedAt).getTime()) / 86400000;
    const wantDays = Math.min(FIX_LOWDATA_DAYS, Math.floor(d - IMPACT_LAG_DAYS));
    if (r.archived || (r.judged && r.judged.at >= new Date(r.fixedAt).getTime())) return false; // verdict given: nothing more to fetch
    return d <= FIX_LOWDATA_DAYS + IMPACT_LAG_DAYS + 2 || (r.impact?.after?.days || 0) < wantDays;
  });
  if (!active.length) return { ran: false, count: 0 };
  if (!force && state.lastImpactTrackAt && Date.now() - state.lastImpactTrackAt < 20 * 3600000) return { ran: false };
  if (!state.oauth?.accessToken && !state.oauth?.ytApiKey && !state.oauth?.refreshToken) return { ran: false, noAuth: true };
  __impactTrackRunning = true;
  let tracked = 0, errors = 0, snapOk = 0, lastError = '';
  try {
    // An expired Google token is renewed first, so Analytics is not skipped silently.
    if (!analyticsTokenReady() && state.oauth?.refreshToken && typeof ensureFreshToken === 'function') { try { await ensureFreshToken(); } catch (e) {} }
    // 1) Cumulative views/likes snapshot (Data API — cheap, works without Analytics)
    const ids = active.map(r => r.videoId);
    const today = dayStr(Date.now());
    for (let i = 0; i < ids.length; i += 50) {
      try {
        const data = await ytApiGet('videos', { part: 'statistics', id: ids.slice(i, i + 50).join(',') });
        (data.items || []).forEach(it => {
          const rec = state.fixHistory[it.id];
          if (!rec) return;
          const views = parseInt(it.statistics?.viewCount || '0', 10), likes = parseInt(it.statistics?.likeCount || '0', 10);
          rec.afterViews = views; rec.afterLikes = likes;
          const snaps = Array.isArray(rec.dailySnapshots) ? rec.dailySnapshots : [];
          const idx = snaps.findIndex(s => s.date === today);
          if (idx >= 0) snaps[idx] = { date: today, views, likes }; else snaps.push({ date: today, views, likes });
          rec.dailySnapshots = snaps.slice(-20);
          rec.lastCheckedAt = new Date().toISOString();
          snapOk++;
          const lv = state.videos.find(x => x.id === it.id);
          if (lv) { lv.views = views; lv.likes = likes; }
        });
      } catch (e) { errors++; lastError = String(e.message || e).slice(0, 140); }
    }
    // 2) Real per-day Analytics: before vs after
    const useAnalytics = analyticsTokenReady();
    if (useAnalytics) {
      for (const r of active) {
        // Analytics uses the open channel's login: other channels' fixes are tracked when that channel is open
        if (r.channelId && r.channelId !== 'live' && r.channelId !== state.selectedChannel) continue;
        try { const got = await trackFixImpact(r, state.videos.find(x => x.id === r.videoId)); if (got) tracked++; }
        catch (e) {
          if (e.message === 'auth') { errors++; lastError = 'Google login expired — दोबारा login करें'; break; }
          r.impactError = String(e.message || e).slice(0, 140); lastError = r.impactError; errors++;
        }
      }
    }
    state.impactTrackLog = { at: Date.now(), mode: useAnalytics && tracked ? 'analytics' : 'snapshot', checked: active.length, tracked, snapOk, errors, lastError };
    if (snapOk || tracked) state.lastImpactTrackAt = Date.now(); // only a run that really got numbers counts as "updated"
    state.videos = hydrateVideosWithFixHistory(state.videos);
    saveState();
  } finally { __impactTrackRunning = false; }
  return { ran: true, count: active.length, tracked, snapOk, errors, lastError };
}
// Background: once a day after the token is ready — never blocks the UI.
async function runBackgroundTracking({ force = false } = {}) {
  if (!state.videos?.length) return;
  if (state.videos.some(v => !v.health)) applyVideoStatsAndHealth(state.videos);
  try {
    const [h, im] = await Promise.all([refreshVideoHealthAnalytics({ force }), autoTrackFixImpacts({ force })]);
    if ((h || im?.ran) && ['dashboard', 'impact', 'doctor', 'full_audit'].includes(state.activeTab) && document.getElementById('modalBackdrop')?.classList.contains('hidden') !== false) renderAll();
  } catch (e) { console.warn('tracking', e); }
}

function getAutoFixQueueVideos(videos = state.videos) {
  const avgViews = Math.max(200, Math.round((videos || []).reduce((s, x) => s + (x.views || 0), 0) / Math.max(1, (videos || []).length)));
  return (videos || []).filter(v => {
    if (/^(vid_|studio_|custom)/.test(String(v.id || ''))) return false;
    const lock = getVideoFixLock(v);
    if (lock.locked) return false;
    // Daily Fix read the transcript and found title/description/tags already good: not "fix ready" unless the thumbnail is weak
    const upc = state.uploadPilot?.channels;
    if (upc && v.thumbAudit?.verdict !== 'weak' && Object.values(upc).some(c => c?.okMarks?.[v.id] && c?.trRecheck?.[v.id] && Date.now() - c.okMarks[v.id] < 60 * 86400000)) return false;
    const h = v.health;
    if (lock.refix) return !(h && (h.code === 'growing'));
    if (h) {
      if (h.code === 'new') return false;
      return h.fixable;
    }
    const win = evaluateVideoActionWindow(v, avgViews);
    if (win.code === 'cooldown' || win.code === 'winner' || win.code === 'testing') return false;
    return v.status === 'critical' || (v.healthScore || 0) < 60 || v.thumbAudit?.verdict === 'weak';
  });
}

function getCooldownWaitingSummary(videos = state.videos) {
  const waiting = [];
  for (const v of (videos || [])) {
    const rec = state.fixHistory?.[v.id];
    if (!rec) continue;
    const st = getVideoFixStatus(v, rec);
    if (st.inCooldown) waiting.push({ video: v, rec, status: st });
  }
  waiting.sort((a, b) => a.status.daysLeft - b.status.daysLeft);
  return { count: waiting.length, minDaysLeft: waiting[0]?.status.daysLeft || 0, items: waiting };
}

function evaluateVideoActionWindow(v, avgViews = 2000) {
  const pubMs = v.publishedAt ? new Date(v.publishedAt).getTime() : (Date.now() - 10 * 86400000);
  const ageHrs = Math.max(1, (Date.now() - pubMs) / 3600000);
  const ageDays = ageHrs / 24;
  const rec = state.fixHistory?.[v.id];
  const lastEdMs = rec?.fixedAt ? new Date(rec.fixedAt).getTime() : (v.lastEditedAt ? new Date(v.lastEditedAt).getTime() : 0);
  const daysSinceEdit = lastEdMs ? (Date.now() - lastEdMs) / 86400000 : 999;

  if (daysSinceEdit < FIX_COOLDOWN_DAYS && !rec?.forceRecheck) {
    const left = Math.ceil(FIX_COOLDOWN_DAYS - daysSinceEdit);
    return { code: 'cooldown', badge: `🔒 Cooldown (${left}d left)`, tone: 'muted', shouldEdit: false, reason: `Recently fixed — waiting ${left} more day(s) of ${FIX_COOLDOWN_DAYS}-day algorithm rule before evaluating CTR & performance.` };
  }
  // v231: one verdict everywhere — an older video goes by the same health check as Channel Doctor (Growing/Stable/Slowing/Dead)
  const h = v.health;
  if (h && h.code && h.code !== 'new') {
    const why = (h.reasons || []).slice(0, 2).join(' · ');
    if (h.code === 'growing') return { code: 'winner', badge: '🟢 Growing — leave it', tone: 'emerald', shouldEdit: false, reason: why || 'Growing well. Editing a winner can hurt reach.' };
    if (h.code === 'stable') return { code: 'stable', badge: '🟢 Stable — leave it', tone: 'emerald', shouldEdit: false, reason: why || 'Doing fine — no change needed.' };
    if (h.fixable) return { code: 'revival', badge: `♻️ ${h.label} · ${Math.round(ageDays)}d old`, tone: 'crimson', shouldEdit: true, reason: why || 'Below its usual views. A better title, thumbnail or tags can bring it back.' };
    return { code: 'content', badge: `${h.label} · packaging OK`, tone: 'amber', shouldEdit: false, reason: why || 'Title, thumbnail and tags look fine — low topic demand. A new video on this topic works better than editing.' };
  }
  const hasRealCtr = !v.ctrEstimated && v.ctr > 0;
  const isStrong = (v.views >= avgViews * 1.15 && (!hasRealCtr || v.ctr >= 5.5)) || (v.healthScore >= 85 && v.views >= avgViews);
  if (isStrong) {
    return { code: 'winner', badge: '🟢 Performing — leave it', tone: 'emerald', shouldEdit: false, reason: 'Growing well. Editing a winner can hurt reach.' };
  }
  if (ageHrs < 24) {
    const waitH = Math.max(1, Math.ceil(24 - ageHrs));
    const ageRounded = Math.round(ageHrs);
    const pct = Math.min(95, Math.max(8, Math.round((ageHrs / 24) * 100)));
    return { code: 'testing', badge: `⏳ Testing · wait ${waitH}h`, ageHrs: ageRounded, waitH, progressPct: pct, tone: 'amber', shouldEdit: false, reason: 'Under 24h old — YouTube is still testing it. Wait before editing.' };
  }
  if (ageHrs <= 72) {
    return { code: 'rescue', badge: `🔥 Rescue window · ${Math.round(ageHrs)}h`, tone: 'crimson', shouldEdit: true, reason: 'Below channel average. Update title or thumbnail now.' };
  }
  return { code: 'revival', badge: `♻️ Revival · ${Math.round(ageDays)}d old`, tone: 'crimson', shouldEdit: true, reason: `Stalled with weak SEO. A better title and tags can bring it back.` };
}

// ---------- Title, thumbnail and chapter checks shared by SEO Surgeon, Fix and Upload Autopilot ----------
const SEO_STOP_WORDS = new Set('the and for with this that from in of to is are a an ka ki ke hai aur mein का की के को में से पर और या है हैं था थी थे कि जो तो ने एक यह ये वह इस उस भी ही नहीं क्या क्यों कैसे कब कौन पूरा पूरी'.split(' '));
const SEO_CLICHE_RE = /(रहस्य|असली सच|पूरा सच|बड़ा सच|सच्चाई|चौंकाने|सनसनी|होश उड़|secret|truth|shocking)/i;
function seoWords(t) {
  return String(t || '').toLowerCase().split(/[^a-z0-9\u0900-\u0963\u0966-\u097f]+/).filter(w => w.length >= 2 && !SEO_STOP_WORDS.has(w));
}
// Words used again after their second use, or several words used twice ("रहस्य रहस्य सच सच"). One natural repeat is free.
function seoExtraRepeats(title) {
  const n = {};
  String(title || '').toLowerCase().split(/[^a-z0-9\u0900-\u0963\u0966-\u097f]+/).filter(w => w.length >= 2 && !/^(the|of|in|to|and|का|की|के|को|में|से|पर|और|या|है|हैं|था|थी|थे|ने|कि|जो|तो)$/.test(w)).forEach(w => { n[w] = (n[w] || 0) + 1; });
  return Math.max(0, Object.values(n).reduce((s, x) => s + x - 1, 0) - 1);
}
// Meaningful words the thumbnail repeats from the title. The two should share the work, not say the same thing.
function titleThumbOverlap(title, thumbText) {
  const t = new Set(seoWords(title));
  return [...new Set(seoWords(thumbText))].filter(w => t.has(w));
}
const titleThumbRepeats = (title, thumbText) => {
  const all = new Set(seoWords(thumbText)).size;
  const hit = titleThumbOverlap(title, thumbText).length;
  return all > 0 && (hit >= 2 || hit === all);
};
const CHAPTER_LINE_RE = /^\s*(\d{1,2}:)?\d{1,2}:\d{2}\s+\S/;
// YouTube's own rule: first 00:00, at least 3, ascending, each at least 10 seconds
function chaptersValid(text, dur = 0) {
  const ts = String(text || '').split('\n').filter(l => CHAPTER_LINE_RE.test(l)).map(l => l.trim().split(/\s+/)[0].split(':').map(Number).reduce((a, b) => a * 60 + b, 0));
  return ts.length >= 3 && ts[0] === 0 && ts.every((t, i) => i === 0 || t - ts[i - 1] >= 10) && (!dur || dur - ts[ts.length - 1] >= 10);
}
// Keeps a valid chapter block; drops one that YouTube would ignore or that has no real timestamps behind it
function cleanSeoChapters(text, { dur = 0, allow = true } = {}) {
  if (allow && chaptersValid(text, dur)) return text;
  return String(text || '').split('\n').filter(l => !CHAPTER_LINE_RE.test(l) && !/^\s*(⏱️?|⏱)?\s*chapters?:?\s*$/i.test(l)).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
const durTextToSec = (d) => String(d || '').split(':').map(Number).reduce((a, b) => a * 60 + (b || 0), 0) || 0;
// Reads a finished thumbnail once, so the title can be written to go with it
const SSIRO_THUMB_MEM = {}; // the image he uploaded this session (YouTube's copy updates late)
async function readThumbForSeo(src) {
  try {
    const img = await resolveThumbForVision(src, 'Final thumbnail');
    if (!img.pixelReadable) return null;
    const res = await runMasterAI({
      taskType: 'vision', json: true, maxTokens: 250, temperature: 0.1, images: [img],
      systemPrompt: 'Return STRICT JSON only. Report only what is visible in the image.',
      userPrompt: 'This is the final thumbnail of a Hindi YouTube video. Return {"text":"every word of the headline exactly as written, empty if none","shows":"one short English line: who or what is shown and the emotion"}',
      demoFallbackFn: () => '{}'
    });
    if (!aiOk(res)) return null;
    const p = extractJsonFromAI(res.text) || {};
    const out = { text: String(p.text || '').trim().slice(0, 120), shows: String(p.shows || '').trim().slice(0, 200) };
    return out.text || out.shows ? out : null;
  } catch (e) { return null; }
}
// Hook rules used wherever the app writes an opening line
const HOOK_GUIDE = 'HOOK SHAPES (pick the one the material really supports): a concrete number or date + its consequence; a common belief, then the evidence against it; the proof shown first, explained after; the exact question a viewer would search; two named options, one winner; a claim that sounds impossible, proved within 20 seconds. One idea only, confirm what the title promises, never start with a greeting or an introduction of the host, never invent a number or source.';

// Where viewers leave, from the real retention curve, with the words spoken there when a timed transcript exists
function retentionLeaks(v) {
  const c = Array.isArray(v?.retentionCurve) ? v.retentionCurve : [];
  const dur = Number(v?.durationSec) || durTextToSec(v?.duration);
  if (!v?.retentionCurveReal || c.length < 6 || dur < 60) return null;
  const at = (i) => Math.round(i / (c.length - 1) * dur);
  let k = -1, drop = 0;
  for (let i = 2; i < c.length; i++) { const d = c[i - 1] - c[i]; if (d > drop) { drop = d; k = i; } }
  const cues = [...String(v.transcript || '').matchAll(/\[((?:\d{1,2}:)?\d{1,2}:\d{2})\]\s*([^\n\[]+)/g)].map(m => ({ s: durTextToSec(m[1]), t: m[2].trim() }));
  const said = (a, b) => cues.filter(x => x.s >= a && x.s < b).map(x => x.t).join(' ').slice(0, 140);
  return {
    open: { to: at(1), lost: Math.max(0, Math.round(c[0] - c[1])) },
    cliff: k > 0 && drop >= 2 ? { from: at(k - 1), to: at(k), lost: Math.round(drop), said: said(at(k - 1), at(k)) } : null
  };
}

// ---------------------------------------------------------------------------
// ONE thumbnail judgement for every scan (Video Status scan, Upload Autopilot check).
// Checklist = what vidIQ's study of 500 breakout thumbnails found most of them share, plus TubeBuddy's analyzer
// factors: face, short text, contrast, one focal point, adds to the title. Pass mark is the same everywhere.
// ---------------------------------------------------------------------------
const THUMB_GOOD_SCORE = 75;
const THUMB_CHECKLIST_PROMPT = `Fill a fixed checklist (what breakout thumbnails share in vidIQ's public study and TubeBuddy's analyzer): a clear human face with a real expression that fits the topic; overlay text of at most 5 words; high contrast so the subject stands out on a phone; ONE clear focal point (not clutter); the image adds something the title does not already say.
Only say whether a face is visible and how clear it is; never name or identify any person.
JSON field: "checks": { "face": true|false, "textWords": number (0 if no text), "contrast": true|false, "oneFocus": true|false, "addsToTitle": true|false }`;
function thumbJudge(rawScore, rawChecks) {
  let score = Math.max(0, Math.min(100, Math.round(Number(rawScore) || 0)));
  const ck = rawChecks && typeof rawChecks === 'object' ? rawChecks : null;
  const checks = ck ? { face: ck.face === true, textWords: Math.max(0, Math.round(Number(ck.textWords) || 0)), contrast: ck.contrast === true, oneFocus: ck.oneFocus === true, addsToTitle: ck.addsToTitle === true } : null;
  if (checks) { // hard limits: nearly all breakouts have a face or high contrast (89%); text stays short; one focus
    if (!checks.face && !checks.contrast) score = Math.min(score, 70);
    if (checks.textWords > 7) score = Math.min(score, 72);
    if (!checks.oneFocus) score = Math.min(score, 72);
  }
  return { score, checks, good: score >= THUMB_GOOD_SCORE };
}
window.thumbJudge = thumbJudge;

// ---------------------------------------------------------------------------
// v231: ONE set of SEO numbers for every writer (SEO Surgeon, Review Fix, Upload Autopilot, Daily Fix, A/B titles,
// paid bridge, chat) and for every check. Change a number here and every prompt and check follows.
// ---------------------------------------------------------------------------
const SEO_RULES = {
  title: { min: 40, max: 70, hardMin: 20, hardMax: 100 }, shortTitle: { min: 25, max: 60, hardMin: 15 },
  kwWithin: 45,          // main keyword inside the first N characters of the title
  descHook: 200,         // main keyword inside the first N characters of the description
  tags: { min: 12, max: 15, checkMin: 8, checkMax: 20 }, shortTags: { min: 8, max: 12, checkMin: 5 },
  tagChars: 450,         // all tags together (YouTube's limit is 500)
  hashtags: 3
};
function seoRuleText(kind = 'long') {
  const sh = kind === 'short' || kind === 'Short', t = sh ? SEO_RULES.shortTitle : SEO_RULES.title, tg = sh ? SEO_RULES.shortTags : SEO_RULES.tags;
  return `NUMBERS (one rule for the whole app): title ${t.min}-${t.max} characters with the main search keyword inside the first ${SEO_RULES.kwWithin} characters; the same keyword in the first ${SEO_RULES.descHook} characters of the description and as the first tag; ${tg.min}-${tg.max} tags, all together under ${SEO_RULES.tagChars} characters; exactly ${SEO_RULES.hashtags} hashtags.`;
}
// ---------------------------------------------------------------------------
// v241: ONE language rule for every title / description / tag / hashtag writer (Upload Autopilot, Review Fix
// from Channel Doctor, Impact & Fixed and Full Audit, SEO Surgeon, A/B Title Lab, Dashboard, paid bridge).
// Every title writer returns 3 variants (Hindi, Hinglish, Hindi + English keywords) and the AI marks the best one.
// ---------------------------------------------------------------------------
const SEO_TITLE_STYLES = [
  { id: 'hindi', en: 'Hindi', hi: 'पूरा टाइटल हिंदी (देवनागरी) में' },
  { id: 'hinglish', en: 'Hinglish', hi: 'रोमन अक्षरों में हिंदी-English' },
  { id: 'mix', en: 'Hindi + EN', hi: 'हिंदी वाक्य, सर्च कीवर्ड English में' }
];
// v253: what every channel of his is about. Used by the playlist planner and by every title/description/tag writer.
const SSIRO_IDENTITY = 'CHANNEL IDENTITY (hard rule): the work is history, archaeology and authentic Sanatan culture, from evidence. Ramayana, Mahabharata, Vedas, Puranas, deities and temples are never called mythology, mythological, myth, legend, folklore or मिथक / पौराणिक कथा; say Itihasa, scripture, tradition, history or Sanatan culture. Only when the video itself answers someone who calls it a myth may that claim be mentioned, as his claim.';
const NO_MYTH_RE = /\bmyth(?:s|ic|ical|olog(?:y|ies|ical))?\b|\blegends?\b|\bfolk ?lore\b|\bfolk ?tales?\b|\bfairy ?tales?\b|मिथक|मिथ(?:्या)? ?कथा|माइथ|मायथ|पौराणिक (?:कथा|कहानी)|दंतकथा|काल्पनिक कथा/i;
window.NO_MYTH_RE = NO_MYTH_RE; window.SSIRO_IDENTITY = SSIRO_IDENTITY;
const SEO_LANG_RULES = `${SSIRO_IDENTITY}
LANGUAGE (one rule for the whole app):
- TITLES: whenever a title is asked, write exactly 3 variants of the same title (same facts, same main search keyword), one in each style:
  1. "hindi": natural Hindi in Devanagari only.
  2. "hinglish": Hindi written in Roman (English) letters, with the English words people really type.
  3. "mix": a Hindi (Devanagari) sentence whose searchable keywords (topic, text, place, person, "Debate", "History", "Proof"…) are written in English letters, e.g. "Sanskrit vs Pali: कौन सी भाषा पुरानी है?".
  Each variant follows every title rule (length, keyword in front, honest, complete). Then decide which ONE of the 3 will get the most search traffic and clicks for THIS video and this channel's audience (judge by the channel's best titles) and give its index (0, 1 or 2) as "best", with a short Hindi reason (max 80 characters) as "why".
- DESCRIPTION: Hindi text, but every searchable keyword phrase (the main keyword, topics, names of texts, places, people, dynasties, inscriptions) is written in English letters, e.g. "Ashoka Inscriptions", "Sanskrit vs Pali".
- TAGS: search phrases in English letters only (English, plus a few Hinglish phrases people really type). No Devanagari tags.
- HASHTAGS: English letters only, no spaces, e.g. #SanskritVsPali.`;
// JSON shape every title writer asks for (the parser below also takes a plain "title" or a list of strings)
const SEO_TITLES_JSON = '"titles": [{"style":"hindi","title":"..."},{"style":"hinglish","title":"..."},{"style":"mix","title":"..."}], "best": 0, "why": "short Hindi reason"';
// The style is read from the letters, not from the AI's label: a mislabelled variant still shows under the right name
function seoTitleStyleOf(t) {
  const s = String(t || '');
  const dev = (s.match(/[\u0900-\u097F]/g) || []).length;
  if (!dev) return 'hinglish';
  return (s.match(/[A-Za-z]{3,}/g) || []).length ? 'mix' : 'hindi';
}
// AI reply -> { variants: [{style, title}] in Hindi / Hinglish / Hindi+EN order, best, why } or null
function seoTitleSetFrom(p, { kind = 'long', clean = (x) => x, why = '' } = {}) {
  if (!p || typeof p !== 'object') return null;
  const raw = Array.isArray(p.titles) && p.titles.length ? p.titles : (p.title ? [p.title] : []);
  const texts = raw.map(x => {
    const txt = typeof x === 'string' ? x : (x?.title || x?.text || '');
    return seoTrimTitle(clean(String(txt).replace(/\*+/g, '').replace(/^["'“”]+|["'“”]+$/g, '').replace(/\s+/g, ' ').trim()), 98);
  });
  const bestRaw = Number.isInteger(Number(p.best)) && texts[Number(p.best)] ? texts[Number(p.best)] : texts[0];
  const seen = new Set(), list = [];
  texts.forEach(t => {
    if (!t || !seoTitleComplete(t, kind) || seen.has(t.toLowerCase())) return;
    seen.add(t.toLowerCase());
    list.push({ style: seoTitleStyleOf(t), title: t });
  });
  if (!list.length) return null;
  const order = SEO_TITLE_STYLES.map(s => s.id);
  list.sort((a, b) => order.indexOf(a.style) - order.indexOf(b.style));
  let best = list.findIndex(x => x.title === bestRaw);
  if (best < 0) best = Math.max(0, list.findIndex(x => x.style === 'mix'));
  return { variants: list.slice(0, 3), best: Math.min(best, Math.min(list.length, 3) - 1), why: String(p.why || why || '').replace(/\*+/g, '').trim().slice(0, 100), at: Date.now() };
}
const seoTitleSetBest = (set) => (set && set.variants && set.variants[set.best]) ? set.variants[set.best].title : '';
// The 3 variants as tap-to-use rows. target = CSS selector of the title box it fills.
function seoTitlePickerHtml(set, current, target) {
  if (!set || !Array.isArray(set.variants) || set.variants.length < 2) return '';
  const cur = String(current || '').trim();
  const esc = typeof escapeHtml === 'function' ? escapeHtml : (x) => String(x);
  const lbl = (id) => SEO_TITLE_STYLES.find(s => s.id === id)?.en || id;
  return `<div class="seo-tv" role="group" aria-label="Title options">${set.variants.map((x, i) => `
    <button type="button" class="seo-tv-opt${x.title === cur ? ' is-on' : ''}${i === set.best ? ' is-best' : ''}" data-seo-tv="${esc(x.title)}" data-seo-tv-for="${esc(target)}" title="${esc(SEO_TITLE_STYLES.find(s => s.id === x.style)?.hi || '')}">
      <span class="seo-tv-head"><span class="seo-tv-tag">${esc(lbl(x.style))}</span>${i === set.best ? '<span class="seo-tv-best" title="AI की पसंद">★ AI</span>' : ''}<span class="seo-tv-len">${x.title.length}</span></span>
      <span class="seo-tv-txt">${esc(x.title)}</span>
    </button>`).join('')}${set.why ? `<div class="seo-tv-why">★ ${esc(set.why)}</div>` : ''}</div>`;
}
// Title-only writer (Dashboard, SEO Surgeon ✨ titles): the same 3-variant rule, one small AI call
async function seoGenTitleSet(v, tr) {
  const short = v?.type === 'Short';
  const t = short ? SEO_RULES.shortTitle : SEO_RULES.title;
  const res = await runMasterAI({
    taskType: 'seo', json: true, maxTokens: 900,
    systemPrompt: `You write YouTube titles for a Hindi history / archaeology channel. Every title: ${t.min}-${t.max} characters, main search keyword within the first ${SEO_RULES.kwWithin} characters, honest to the video, no clickbait words, no ALL CAPS, emoji at most one and usually none. Use only facts from the input. Match the voice of the channel's best titles.
${SEO_LANG_RULES}
Return STRICT JSON only: {${SEO_TITLES_JSON}}`,
    userPrompt: `Channel's best titles:\n${(typeof topChannelTitles === 'function' && topChannelTitles(v.id, 5)) || '-'}\n\nCurrent title: ${v.title}\nDescription: ${String(v.description || '').slice(0, 600)}\n\nVideo transcript (every title must say what the video really says):\n${typeof uapFitTranscript === 'function' ? uapFitTranscript(tr, 6000) : String(tr || '').slice(0, 6000)}`,
    demoFallbackFn: () => ''
  });
  if (!aiOk(res)) throw Object.assign(new Error('AI unavailable'), { code: 'ai' });
  const set = res.cut ? null : seoTitleSetFrom(extractJsonFromAI(res.text), { kind: short ? 'short' : 'long' });
  if (!set) throw Object.assign(new Error('Incomplete AI reply — retry'), { code: 'cut' });
  set.by = res.providerUsed || '';
  return set;
}
// One tap handler for every picker in the app: fills the title box and lets that box's own listeners save it
if (!window.__seoTvBound) {
  window.__seoTvBound = true;
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-seo-tv]');
    if (!b) return;
    e.preventDefault();
    const t = b.getAttribute('data-seo-tv') || '';
    let box = null;
    try { box = document.querySelector(b.getAttribute('data-seo-tv-for') || ''); } catch (er) {}
    if (!box || !t) return;
    box.value = t;
    box.dispatchEvent(new Event('input', { bubbles: true }));
    box.dispatchEvent(new Event('change', { bubbles: true }));
    b.parentElement?.querySelectorAll('.seo-tv-opt').forEach(o => o.classList.toggle('is-on', o === b));
  });
}
// ---------------------------------------------------------------------------
// Target keyword checks, the way vidIQ (SEO scorecard) and TubeBuddy (SEO Studio) score a video:
// one main search phrase that sits in the first SEO_RULES.kwWithin characters of the title, in the first 200 characters
// of the description and in the tags ("triple keyword"). The app picks that phrase itself from the tags.
// ---------------------------------------------------------------------------
const SEO_KW_STOP = new Set(['the', 'and', 'for', 'with', 'this', 'that', 'from', 'in', 'of', 'to', 'a', 'an', 'is', 'on', 'vs', 'ka', 'ki', 'ke', 'hai', 'aur', 'mein', 'का', 'की', 'के', 'है', 'और', 'में', 'से', 'को', 'पर', 'ने', 'या', 'भी', 'तो', 'एक', 'इस', 'उस', 'क्या', 'कौन', 'क्यों', 'कैसे']);
function seoKwWords(s) {
  return String(s || '').toLowerCase().replace(/#[^\s#]+/g, ' ').split(/[^a-z0-9\u0900-\u097f]+/).filter(w => w.length >= 2 && !SEO_KW_STOP.has(w));
}
// Main search phrase: the 2-4 word tag that matches the title best (first tags win a tie); else the title's first words
function seoTargetKeyword(title = '', tags = []) {
  const tw = new Set(seoKwWords(title));
  let best = '', bestSc = 0;
  (tags || []).slice(0, 12).forEach((tag, i) => {
    const w = seoKwWords(tag);
    if (!w.length || w.length > 5) return;
    const hit = w.filter(x => tw.has(x)).length;
    if (!hit) return;
    const sc = (hit / w.length) * 10 + Math.min(hit, 3) * 2 + (w.length >= 2 ? 2 : 0) - i * 0.15;
    if (sc > bestSc) { bestSc = sc; best = String(tag).trim(); }
  });
  if (best) return best;
  return seoKwWords(title).slice(0, 3).join(' ');
}
// ---------- Thumbnail headline: ONE rule for every place that writes words on a thumbnail ----------
// vidIQ's breakout study: median 5 words on the picture; YouTube: the thumbnail must match the video (no misleading packaging)
// ---------- Hindi text out of PDF / Word files: clean it, and tell when it is still broken ----------
// PDFs made from Word/LibreOffice keep many Hindi conjuncts and matras only as hidden "ActualText", which the
// browser PDF reader does not read: those letters come out as control codes or boxes. Such text is caught here.
const DEVA_CONS = '[\\u0915-\\u0939\\u0958-\\u095F\\u0978-\\u097F]';
const DEVA_JUNK = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\uFFFD\uE000-\uF8FF]/g;
function ssiroDevaClean(t) {
  let s = String(t || '').normalize('NFC').replace(DEVA_JUNK, '').replace(/[\u200B\u00AD\uFEFF]/g, '');
  // ि written before its letter (visual order): move it after the letter or conjunct
  s = s.replace(new RegExp(`(^|[\\s"'“‘(\\[—–-])\\u093F\\s?(${DEVA_CONS}(?:\\u094D${DEVA_CONS})*\\u093C?)`, 'gm'), '$1$2\u093F');
  // a space never comes before a matra, halant or anusvara
  s = s.replace(/([\u0900-\u097F]) +(?=[\u093E-\u094D\u0901-\u0903\u0962\u0963])/g, '$1');
  return s;
}
// 0 = clean Hindi, 1 = unreadable. Above 0.15 the text is not used as it is.
function ssiroDevaGarble(t) {
  const s = String(t || '');
  const dev = (s.match(/[\u0900-\u097F]/g) || []).length;
  if (dev < 30) return 0;
  const bad = (s.match(DEVA_JUNK) || []).length;
  const orphan = (s.match(/(^|\s)[\u093E-\u094D\u0962\u0963]/gm) || []).length;
  const words = s.split(/\s+/).filter(w => /[\u0900-\u097F]/.test(w));
  const tiny = words.filter(w => w.replace(/[^\u0900-\u0963\u0966-\u097F]/g, '').length <= 1).length / Math.max(1, words.length);
  return Math.min(1, ((bad + orphan) / dev) * 8 + Math.max(0, tiny - 0.3) * 2);
}
// Old Hindi fonts (Kruti Dev, Chanakya, DevLys…) store Hindi as English letters
function ssiroLegacyHindiFont(xmlOrText = '') { return /Kruti\s*Dev|Chanakya|DevLys|Walkman-Chanakya|Agra|Shusha/i.test(String(xmlOrText).slice(0, 400000)); }
window.ssiroDevaClean = ssiroDevaClean; window.ssiroDevaGarble = ssiroDevaGarble; window.ssiroLegacyHindiFont = ssiroLegacyHindiFont;
// Headline text: drawn in a real font by default (spec 8.3: image AI makes the picture, text is set by a real text engine)
function thumbTextMode(tl) { const t = tl || (typeof state !== 'undefined' ? state.thumbLab : null) || {}; return t.textMode === 'overlay' ? 'overlay' : 'ai'; }
window.thumbTextMode = thumbTextMode;
// Output frame for the chosen size; 'custom' uses his own width and height
const THUMB_FRAMES = { '16:9': [1280, 720], '9:16': [1080, 1920], '4:5': [1080, 1350], '1:1': [1080, 1080], '3:2': [1280, 853], '4:3': [1280, 960] };
function thumbFrame(tl) {
  const t = tl || (typeof state !== 'undefined' ? state.thumbLab : null) || {};
  if (t.sizeRatio === 'custom') {
    const cl = (v, d) => Math.max(320, Math.min(3840, Math.round(Number(v) || d)));
    return [cl(t.customW, 1280), cl(t.customH, 720)];
  }
  return THUMB_FRAMES[t.sizeRatio] || THUMB_FRAMES['16:9'];
}
window.thumbFrame = thumbFrame;
const THUMB_HEADLINE_MAX_WORDS = 5;
const THUMB_DRAMA_RE = /(खुलासा|रहस्य|सनसनी|चौंका|हैरान|होश उड़|बवाल|धमाका|तहलका|शॉकिंग|shocking|exposed|बेनकाब|सबसे बड़ा|कोई नहीं जानता|किसी को नहीं पता|99%|असली सच|पूरा सच|पूरी पड़ताल|सबूत क्या|प्रमाण देखिए|स्रोत बोलते|पूरा विश्लेषण|अंतिम निष्कर्ष|बोलती बंद|मुँह तोड़|मुंहतोड़|धज्जि|हिला दिया|उड़ा दी|!!|\?\?)/i;
const THUMB_HEADLINE_RULE = `THUMBNAIL HEADLINE (the words written on the picture — YouTube Mobile Standard): 2-4 punchy words in total (max 5 words, at most 2 ultra-short lines, <=15 characters per line so it stays HUGE on a phone screen). Plain spoken Hindi (or exact topic English terms when appropriate), crisp and 100% locked to THIS video's core subject after understanding the full topic. It must name or point directly to the exact core subject/claim/number of this video so any viewer understands the topic in 0.5 seconds. ZERO random, tangential, or off-topic words ("दाएं-बाएं कुछ भी नहीं"), ZERO generic clickbait hype (खुलासा, रहस्य, सनसनी, हैरान, बवाल, धमाका, बेनकाब, सबसे बड़ा, कोई नहीं जानता, 99%, बोलती बंद), no "!!", and no invented numbers.`;
// generic words that do not tie a headline to a topic on their own
const THUMB_GENERIC_WORDS = new Set('प्रमाण सबूत दावा सवाल जवाब सच झूठ इतिहास कहानी लेख वीडियो video देखो देखिए साल सदी पुराना पुरानी असली नकली गलत सही बात लोग सब कुछ बड़ा बड़ी proof truth history claim'.split(' '));
const thumbDigits = (t) => String(t || '').replace(/[०-९]/g, d => '०१२३४५६७८९'.indexOf(d)).replace(/,/g, '');
// letters as the eye counts them (पु, त्व = one each), so Hindi lines are not judged longer than they look
const __thumbSeg = (typeof Intl !== 'undefined' && Intl.Segmenter) ? new Intl.Segmenter('hi', { granularity: 'grapheme' }) : null;
function thumbVisLen(x) { const t = String(x || ''); try { return __thumbSeg ? [...__thumbSeg.segment(t)].length : [...t].length; } catch (e) { return [...t].length; } }
function thumbHeadlineWords(t) {
  return String(t || '').replace(/[|।!?.,"“”'‘’:;()–—-]/g, ' ').split(/\s+/).filter(Boolean);
}
// ok=false with why: empty | long | drama | number | off_topic. material = title + description/facts + topic subject
function thumbHeadlineCheck(text, material = '') {
  const t = String(text || '').replace(/\*+/g, '').replace(/\s+/g, ' ').trim();
  if (!t) return { ok: false, why: 'empty', words: 0 };
  const words = thumbHeadlineWords(t);
  // v232: the same numbers the prompt asks for: at most 2 lines of about 15 characters (a little slack, never 36 on one line)
  const lines = t.split(/\s*\|\s*/).filter(Boolean);
  const len = thumbVisLen;
  if (words.length > THUMB_HEADLINE_MAX_WORDS || lines.length > 2 || len(lines.join(' ')) > 32 || lines.some(l => len(l) > 18)) return { ok: false, why: 'long', words: words.length };
  if (THUMB_DRAMA_RE.test(t)) return { ok: false, why: 'drama', words: words.length };
  const mat = String(material || '').toLowerCase();
  if (mat.trim().length < 8) return { ok: true, words: words.length };
  const matNum = thumbDigits(mat);
  if ((thumbDigits(t).match(/\d+/g) || []).some(n => !matNum.includes(n))) return { ok: false, why: 'number', words: words.length };
  const anchors = seoWords(t).filter(w => !THUMB_GENERIC_WORDS.has(w));
  const tied = anchors.some(w => {
    const ch = [...w];
    const stem = ch.length > 4 ? ch.slice(0, ch.length - 2).join('') : w; // सभ्यता / सभ्यताओं
    return mat.includes(stem);
  }) || (thumbDigits(t).match(/\d{2,}/g) || []).length > 0;
  return tied ? { ok: true, words: words.length } : { ok: false, why: 'off_topic', words: words.length };
}
// v229: a headline word that is a near-miss of a word in the title or material is copied from there (बोध -> बौद्ध)
const THUMB_SPELL_SKIP = new Set(['पर', 'या', 'का', 'की', 'के', 'है', 'हैं', 'सच', 'झूठ', 'और', 'में', 'से', 'को', 'क्या', 'कौन', 'कब', 'कहाँ', 'क्यों', 'कैसे', 'नहीं', 'सही', 'गलत']);
function thumbSpellSkel(w) { return String(w || '').replace(/[\u0900-\u0903\u093A-\u094F\u0951-\u0957\u0962\u0963]/g, ''); }
function thumbEditDist(a, b) {
  a = [...a]; b = [...b]; const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
function thumbHeadlineSpellFix(text, material = '') {
  const t = String(text || '');
  const mat = [...new Set(String(material || '').replace(/[|।!?.,"“”'‘’:;()–—\-\[\]]/g, ' ').split(/\s+/).filter(w => /[\u0900-\u097F]/.test(w)))];
  if (!t || !mat.length) return t;
  const has = new Set(mat);
  return t.replace(/[\u0900-\u097F]+/g, (w) => {
    if (has.has(w) || THUMB_SPELL_SKIP.has(w) || [...w].length < 3) return w;
    const sk = thumbSpellSkel(w);
    if ([...sk].length < 2) return w;
    const near = mat.filter(m => m[0] === w[0] && [...m].length >= 3 && thumbEditDist(thumbSpellSkel(m), sk) <= 1 && thumbEditDist(m, w) <= 3 && Math.abs([...m].length - [...w].length) <= 2
      && !(sk.length <= 3 && thumbSpellSkel(m).length === sk.length && thumbSpellSkel(m) !== sk)); // v265: "देखो" is no misspelt "दावे": a short word with another consonant is another word
    // closest spelling first; on a tie, the one with the same vowel sounds (ो/ौ, ि/ी, ु/ू, े/ै), then the one nearer the start (the title)
    const fam = (x) => [...x].map(ch => ({ 'ो': 'o', 'ौ': 'o', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'े': 'e', 'ै': 'e', 'ा': 'a' })[ch]).filter(Boolean);
    const wf = fam(w);
    const score = (m) => thumbEditDist(m, w) * 10 - fam(m).filter(f => wf.includes(f)).length * 3;
    const best = [...new Set(near)].sort((a, b) => score(a) - score(b) || mat.indexOf(a) - mat.indexOf(b));
    if (!best.length || (best[1] && score(best[1]) === score(best[0]) && thumbSpellSkel(best[1]) !== thumbSpellSkel(best[0]))) return w;
    return best[0];
  });
}
// Plain topic-tied headlines used when every AI headline fails the check
function thumbHeadlineFallbacks(title = '', subject = '', debate = false) {
  const subjW = seoKwWords(subject).length ? seoKwWords(subject) : seoKwWords(seoTargetKeyword(title, []));
  const tails = debate ? ['कौन सही?', 'दावा या प्रमाण?', 'प्रमाण क्या?', 'जवाब प्रमाण से', 'स्रोत क्या कहते?', 'कब और कहाँ?']
    : ['प्रमाण क्या?', 'दावा या प्रमाण?', 'कब और कहाँ?', 'किसने और कब?', 'स्रोत क्या कहते?', 'पुरातत्व क्या कहता?'];
  // v232: the order turns with the title, so B and C do not show the same two lines on every video;
  // the subject part is cut to fit one line of about 15 characters
  const seed = [...String(title || subject)].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const turned = tails.map((_, i) => tails[(i + seed) % tails.length]);
  return turned.map(tail => {
    const n = Math.max(1, Math.min(3, THUMB_HEADLINE_MAX_WORDS - tail.split(' ').length));
    let hw = subjW.slice(0, n);
    while (hw.length > 1 && thumbVisLen(hw.join(' ')) > 15) hw = hw.slice(0, -1);
    const head = hw.join(' ');
    return head && thumbVisLen(head) <= 18 ? `${head} | ${tail}` : tail;
  });
}
if (typeof window !== 'undefined') Object.assign(window, { thumbHeadlineCheck, thumbHeadlineFallbacks, thumbHeadlineSpellFix });
function seoKeywordChecks(title = '', desc = '', tagList = [], kind = 'long') {
  const kw = seoTargetKeyword(title, tagList);
  const kwW = seoKwWords(kw);
  const has = (txt) => { const set = new Set(seoKwWords(txt)); return kwW.length ? kwW.filter(w => set.has(w)).length / kwW.length : 0; };
  const t = String(title || '');
  const d = String(desc || '');
  const tagsLow = tagList.map(x => String(x).toLowerCase().trim());
  const kwInTitle = has(t);
  const inFront = has(t.slice(0, SEO_RULES.kwWithin)) >= 0.8;
  const inDesc200 = has(d.slice(0, SEO_RULES.descHook)) >= 0.8;
  const inTags = tagsLow.some(x => x === kw.toLowerCase()) || tagsLow.some(x => has(x) >= 0.8);
  const hashN = seoHashtagsOf(d).length;
  const tagChars = tagList.join(', ').length;
  const short = kind === 'short' || kind === 'Short';
  const checks = [
    { id: 'kw_title', ok: kwInTitle >= 0.8, label: 'Keyword in title', hi: 'मुख्य कीवर्ड के 80%+ शब्द टाइटल में' },
    { id: 'kw_front', ok: inFront, label: `Keyword in first ${SEO_RULES.kwWithin} chars`, hi: `कीवर्ड टाइटल के पहले ${SEO_RULES.kwWithin} अक्षरों में (सर्च में कटे नहीं)` },
    { id: 'kw_desc', ok: inDesc200, label: 'Keyword in first 200 chars', hi: 'कीवर्ड डिस्क्रिप्शन के पहले 200 अक्षरों में' },
    { id: 'kw_triple', ok: kwInTitle >= 0.8 && inDesc200 && inTags, label: 'Triple keyword', hi: 'एक ही कीवर्ड टाइटल + डिस्क्रिप्शन + टैग तीनों में' },
    { id: 'tags_n', ok: tagList.length >= (short ? SEO_RULES.shortTags.checkMin : SEO_RULES.tags.checkMin) && tagList.length <= SEO_RULES.tags.checkMax, label: `Tags ${short ? SEO_RULES.shortTags.checkMin : SEO_RULES.tags.checkMin}+`, hi: 'काफ़ी टैग, पर ठूँसे हुए नहीं' },
    { id: 'tags_len', ok: tagChars >= (short ? 80 : 200) && tagChars <= 500, label: 'Tag length', hi: 'टैग कुल 200-500 अक्षर (500 YouTube की सीमा)' },
    { id: 'hashtags', ok: hashN === SEO_RULES.hashtags, label: `${SEO_RULES.hashtags} hashtags`, hi: 'ठीक 3 हैशटैग (ऊपर यही 3 दिखते हैं; 15+ पर YouTube सब हटा देता)' },
    { id: 'desc_len', ok: d.length >= (short ? 100 : 300), label: short ? 'Description 100+' : 'Description 300+', hi: 'डिस्क्रिप्शन काफ़ी लंबा' }
  ];
  const passed = checks.filter(c => c.ok).length;
  return { keyword: kw, kwPct: Math.round(kwInTitle * 100), checks, passed, total: checks.length, score: Math.round(passed / checks.length * 100) };
}

function auditSeoMetadata(title = '', desc = '', tags = [], kind = 'long') {
  const t = String(title || '').trim();
  const d = String(desc || '').trim();
  const tagList = (Array.isArray(tags) ? tags : String(tags || '').split(',')).map(x => String(x).trim()).filter(Boolean);

  // Genuine, strict VidIQ-style Title Score (0-100)
  const stopW = new Set(['the', 'and', 'for', 'with', 'this', 'that', 'from', 'in', 'of', 'to', 'ka', 'ki', 'ke', 'hai', 'aur', 'mein']);
  const tWords = t.split(/\s+/).filter(w => w.length >= 2);
  const firstHalfLow = t.slice(0, 38).toLowerCase();
  const descLow = d.toLowerCase();
  const frontKwHits = tWords.filter(w => !stopW.has(w.toLowerCase()) && firstHalfLow.includes(w.toLowerCase()) && descLow.includes(w.toLowerCase())).length;
  const hasHook = /(\?|\||:|\d|[०-९]|क्यों|कैसे|प्रमाण|बनाम|proof|\bvs\b)/i.test(t);
  const cliche = SEO_CLICHE_RE.test(t);
  const repeats = seoExtraRepeats(t);
  const sweetLen = t.length >= 45 && t.length <= 74;
  const okLen = t.length >= 30 && t.length <= 92;
  const upperLetters = (t.match(/[A-Z]/g) || []).length;
  const capsOk = upperLetters <= Math.max(8, t.length * 0.42);
  let titleScore = 0;
  titleScore += sweetLen ? 25 : (okLen ? 15 : 5);
  titleScore += hasHook ? 20 : cliche ? 8 : /!/.test(t) ? 12 : 4;
  titleScore += (tWords.length >= 5 && tWords.length <= 12) ? 20 : (tWords.length >= 3 ? 10 : 4);
  titleScore += frontKwHits >= 2 ? 20 : (frontKwHits === 1 ? 12 : 4);
  titleScore += (capsOk && t.length > 0) ? 15 : 4;
  titleScore -= Math.min(30, repeats * 10);
  titleScore = Math.min(98, Math.max(8, titleScore));

  const titleIssues = [];
  if (!sweetLen) titleIssues.push(t.length < 45 ? 'Too short (45–74 chars)' : 'Too long (keep under 74)');
  if (!hasHook) titleIssues.push('Add a number, name or question');
  if (repeats) titleIssues.push('Words repeat');
  if (frontKwHits < 1 && d.length > 30) titleIssues.push('Put keyword first');
  const kwc = seoKeywordChecks(t, d, tagList, kind);
  if (!kwc.checks[1].ok && t.length > SEO_RULES.kwWithin && !titleIssues.includes('Put keyword first')) titleIssues.push(`Keyword in first ${SEO_RULES.kwWithin} chars`);
  if (titleIssues.length && titleScore >= 80) titleScore = 79; // a title with a known problem is never 'Strong'
  const titleVerdict = titleScore >= 80 ? '🟢 Strong' : titleScore >= 56 ? '🟡 Average' : '🔴 Weak';

  // Genuine Description Score (0-100) — full professional format audit
  const firstLine = d.split(/\r?\n/).slice(0, 2).join(' ').toLowerCase();
  const kwMatchesInDesc = tWords.filter(w => w.length >= 3 && !stopW.has(w.toLowerCase()) && firstLine.includes(w.toLowerCase())).length;
  const chapOk = chaptersValid(d);
  const hashCount = (d.match(/#[\w\u0900-\u097F]+/g) || []).length;
  const hasSources = /(source|sources|reference|references|citation|book|inscription|स्रोत|संदर्भ|ग्रंथ|पुस्तक|अभिलेख|प्रमाण)/i.test(d);
  const hasLinks = /(https?:\/\/|instagram\.com|twitter\.com|x\.com|facebook\.com|t\.me|whatsapp|youtube\.com\/@|अन्य चैनल|other channel|connect|follow)/i.test(d);
  const hasDisclaimer = /(disclaimer|fair use|section 107|copyright|educational purpose|अस्वीकरण)/i.test(d);
  const descScore = Math.min(100,
    (kwMatchesInDesc >= 1 && firstLine.length >= 60 ? 25 : firstLine.length >= 35 ? 12 : 0)
    + (d.length >= 600 ? 25 : d.length >= 350 ? 18 : d.length >= 150 ? 8 : 0)
    + (hasLinks ? 15 : 0)
    + (hasDisclaimer ? 15 : 0)
    + (hashCount >= 3 && hashCount <= 6 ? 10 : hashCount >= 1 ? 5 : 0)
    + (chapOk ? 5 : 0) // bonus only — chapters need real timestamps
    + (hasSources ? 5 : 0)
  );
  const descMissing = [];
  if (!(kwMatchesInDesc >= 1 && firstLine.length >= 60)) descMissing.push('Hook');
  if (d.length < 400) descMissing.push('Detail');
  if (!hasLinks) descMissing.push('Links');
  if (!hasDisclaimer) descMissing.push('Disclaimer');
  if (hashCount < 3) descMissing.push('#Tags');
  const descPassed = descScore >= 80 && descMissing.length === 0;
  const descVerdict = descPassed ? '🟢 Passed' : descScore >= 52 ? '🟡 Average' : '🔴 Weak';

  // Tags & Character Ratio
  const tagChars = tagList.join(', ').length;
  const rankedTags = rankSeoTags(tagList, t, d);
  const avgTagScore = rankedTags.length ? Math.round(rankedTags.reduce((s, x) => s + x.score, 0) / rankedTags.length) : 0;
  const tagsScore = Math.min(100, Math.round((Math.min(tagList.length, 10) / 10) * 45 + (avgTagScore * 0.55)));

  return {
    titleScore, titleVerdict, titleIssues,
    descScore, descVerdict, descMissing, descPassed,
    tagsScore, tagCount: tagList.length, tagChars, rankedTags,
    keyword: kwc.keyword, kwPct: kwc.kwPct, checks: kwc.checks, checksPassed: kwc.passed, checksTotal: kwc.total, kwScore: kwc.score,
    // vidIQ/TubeBuddy style: keyword placement checklist counts with title and description; tags stay a weak signal (YouTube)
    overall: Math.round(titleScore * 0.38 + descScore * 0.32 + tagsScore * 0.10 + kwc.score * 0.20)
  };
}

// ---------------------------------------------------------------------------
// ONE completeness rule for every place that writes or pushes title / description / tags / hashtags.
// A cut-off AI reply looks finished after JSON repair; this check catches it before YouTube or Impact Fix sees it.
// ---------------------------------------------------------------------------
const SEO_DANGLING_RE = /(?:^|\s)(और|का|की|के|में|से|को|पर|ने|या|व|तथा|एवं|लेकिन|कि|जो|बनाम|तो|भी|इस|उस|ये|वो|सबसे|and|or|vs\.?|of|the|to|in|on|with|for|a|an|by|from|is|are|but)$/i;
const SEO_BAD_END_RE = /[|:\-–—,&(\/+=#@'"“‘«]$/;
// Written into every SEO prompt so all tools follow the same formula
const SEO_COMPLETE_RULES = `COMPLETENESS (hard rule, checked by code before anything goes live):
- Title: one finished phrase of ${SEO_RULES.title.min}-${SEO_RULES.title.max} characters (Shorts ${SEO_RULES.shortTitle.min}-${SEO_RULES.shortTitle.max}), never ends with a connector word (और, का, की, के, में, से, vs, and, of…) or with | : - , and every bracket or quote it opens is closed.
- Description: every sentence is finished and ends with । ? ! or . — keep the main text to about 600-1500 characters so it is never cut off.
- Tags: ${SEO_RULES.tags.min}-${SEO_RULES.tags.max} (Shorts ${SEO_RULES.shortTags.min}-${SEO_RULES.shortTags.max}) real search phrases, all together under ${SEO_RULES.tagChars} characters. Hashtags: exactly ${SEO_RULES.hashtags}.
Write shorter rather than leave anything half-written.
KEYWORD PLACEMENT (how vidIQ and TubeBuddy score SEO): pick ONE main search phrase (2-4 words people really type for this topic).
- Put it inside the first ${SEO_RULES.kwWithin} characters of the title (search results cut the rest).
- Put it naturally in the first ${SEO_RULES.descHook} characters (first 2 lines) of the description.
- Make it the FIRST tag, so title + description + tags all carry it ("triple keyword"). Other tags are close variations, no unrelated or misleading tags (YouTube spam policy).
${SEO_LANG_RULES}`;
function seoTrimTitle(t, max = 100) {
  let s = String(t || '').replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s.replace(/[\s|:\-–—,&\/+]+$/, '').trim();
  s = s.slice(0, max + 1);
  const cut = s.lastIndexOf(' ');
  s = (cut > max * 0.6 ? s.slice(0, cut) : s.slice(0, max)).trim();
  for (let i = 0; i < 4; i++) { // drop a dangling separator or connector left at the end by the cut
    const before = s;
    s = s.replace(/[\s|:\-–—,&\/+]+$/, '').trim();
    if (SEO_DANGLING_RE.test(s) && s.split(' ').length > 3) s = s.replace(SEO_DANGLING_RE, '').trim();
    if (s === before) break;
  }
  return s;
}
// Cuts a long description at a line break, never in the middle of a sentence
function seoTrimDesc(d, max = 4900) {
  const s = String(d || '').trim();
  if (s.length <= max) return s;
  const part = s.slice(0, max);
  const nl = part.lastIndexOf('\n');
  return (nl > max * 0.6 ? part.slice(0, nl) : part.replace(/\s+\S*$/, '')).trim();
}
function seoHashtagsOf(desc) {
  return [...new Set((String(desc || '').match(/(^|\s)#[\w\u0900-\u097F]+/g) || []).map(h => h.trim().toLowerCase()))];
}
// The main text of a description: everything before chapters / sources / related / links / disclaimer / hashtag lines
function seoMainText(desc) {
  const tail = /^\s*(⏱️?\s*Chapters:|\d{1,2}:\d{2}|📚|📌|📣|📺|🌐|🤝|⚖️|🎬|🔗|📘|📸|𝕏|✈️|💬|Disclaimer|Copyright|अस्वीकरण|#[^\s#]+)/i;
  const lines = String(desc || '').replace(/\r\n/g, '\n').split('\n');
  const i = lines.findIndex((l, k) => k > 0 && tail.test(l));
  return (i < 0 ? lines : lines.slice(0, i)).join('\n').trim();
}
const seoLineFinished = (l) => {
  const s = String(l || '').trim();
  if (!s) return true;
  if (/^([•\-*✅👉▶➡️🔹🔸⭐📍]|\d+[.)])\s*/u.test(s) && s.length < 160) return !SEO_DANGLING_RE.test(s) && !SEO_BAD_END_RE.test(s); // bullet line
  if (s.length < 40) return !SEO_DANGLING_RE.test(s) && !/[,&(\-–—]$/.test(s); // short line / heading
  return /[।॥.!?…)\]"”'»:]$|[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]$/u.test(s) && !SEO_DANGLING_RE.test(s.replace(/[.।]$/, ''));
};
const seoBalanced = (s) => {
  const n = (re) => (s.match(re) || []).length;
  return n(/\(/g) === n(/\)/g) && n(/\[/g) === n(/\]/g) && n(/“/g) === n(/”/g) && n(/"/g) % 2 === 0;
};
// title, description (full text as it will go live), tags, kind 'short'|'long' -> { ok, missing: [Hindi reasons] }
// prev = the description that was already live: his own lines from it are never called "cut"
function seoCompleteness({ title = '', description = '', tags = [], kind = 'long', body = null, prev = '' } = {}) {
  const short = kind === 'short' || kind === 'Short';
  const t = String(title || '').replace(/\s+/g, ' ').trim();
  const d = String(description || '').trim();
  const tagList = (Array.isArray(tags) ? tags : String(tags || '').split(',')).map(x => String(x).trim()).filter(Boolean);
  const missing = [];
  if (t.length < (short ? 15 : 20)) missing.push('टाइटल बहुत छोटा');
  else if (t.length > 100) missing.push('टाइटल 100 अक्षर से लंबा');
  if (t && (SEO_BAD_END_RE.test(t) || SEO_DANGLING_RE.test(t) || !seoBalanced(t))) missing.push('टाइटल अधूरा (बीच में कटा)');
  const main = body != null ? String(body).trim() : seoMainText(d);
  if (d.length < (short ? 60 : 250) || main.length < (short ? 40 : 150)) missing.push('डिस्क्रिप्शन बहुत छोटा');
  const had = String(prev || '');
  const prose = main.split('\n').map(x => x.trim()).filter(x => x && !/^\d{1,2}:\d{2}/.test(x) && !/^#/.test(x) && !(had && had.includes(x)));
  if ((prose.length && !seoLineFinished(prose[prose.length - 1])) || prose.some(l => l.length >= 40 && SEO_DANGLING_RE.test(l))) missing.push('डिस्क्रिप्शन अधूरा (वाक्य बीच में कटा)');
  if (main && !seoBalanced(main.replace(/'/g, ''))) missing.push('डिस्क्रिप्शन में खुला ब्रैकेट/कोट');
  if (tagList.length < (short ? 5 : 8)) missing.push(`टैग कम (${tagList.length})`);
  if (seoHashtagsOf(d).length < 3) missing.push('3 हैशटैग नहीं');
  return { ok: missing.length === 0, missing };
}
window.seoCompleteness = seoCompleteness;
const seoTitleComplete = (t, kind = 'long') => { const s = String(t || '').trim(); return s.length >= ((kind === 'short' || kind === 'Short') ? 15 : 20) && s.length <= 100 && !SEO_BAD_END_RE.test(s) && !SEO_DANGLING_RE.test(s) && seoBalanced(s); };

const DEFAULT_CHANNEL_DISCLAIMER = 'Disclaimer: यह वीडियो केवल शैक्षिक, ऐतिहासिक और शोधपरक उद्देश्य से बनाया गया है। इसमें प्रस्तुत तथ्य उपलब्ध ग्रंथों, अभिलेखों और संदर्भों पर आधारित हैं। Copyright Disclaimer under Section 107 of the Copyright Act 1976: allowance is made for fair use for purposes such as criticism, comment, news reporting, scholarship, and research.';

function canonicalizeUrlKey(rawUrl = '') {
  try {
    let u = String(rawUrl || '').trim();
    if (!u) return '';
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    const parsed = new URL(u);
    let host = parsed.hostname.toLowerCase().replace(/^(www\.|m\.|mobile\.)+/, '');
    if (host === 'twitter.com') host = 'x.com';
    if (host === 'fb.com') host = 'facebook.com';
    let path = parsed.pathname.replace(/\/+$/, '').toLowerCase();
    return `${host}${path}`;
  } catch (e) {
    return String(rawUrl || '').trim().toLowerCase().replace(/^https?:\/\/(www\.|m\.|mobile\.)?/, '').replace(/\/+$/, '').split('?')[0];
  }
}

function formatChannelLinkLine(rawLine = '', kind = 'social') {
  const m = String(rawLine || '').match(/https?:\/\/[^\s)>\]]+/i);
  if (!m) return null;
  const url = m[0].replace(/[.,;!?]+$/, '');
  const key = canonicalizeUrlKey(url);
  if (!key) return null;

  let prefix = String(rawLine || '').slice(0, m.index).replace(/^[\s\-•*🔗📘📸🐦𝕏✈️💬🧵💼❤️📺▶]+/, '').replace(/[:\-\s]+$/, '').trim();
  const low = url.toLowerCase();

  if (kind === 'channel') {
    if (/youtube\.com\/@([^/?#]+)/i.test(url) && !prefix) {
      prefix = url.match(/youtube\.com\/@([^/?#]+)/i)[1];
    }
    const label = (prefix && !/^(channel|youtube|other channel|second channel)$/i.test(prefix)) ? prefix : 'Channel';
    return { key, url, line: `📺 ${label}: ${url}` };
  }

  let icon = '🔗';
  let label = prefix || 'Link';
  if (/facebook\.com|fb\.com/i.test(low)) { icon = '📘'; label = 'Facebook'; }
  else if (/instagram\.com/i.test(low)) { icon = '📸'; label = 'Instagram'; }
  else if (/x\.com|twitter\.com/i.test(low)) { icon = '𝕏'; label = 'X (Twitter)'; }
  else if (/t\.me|telegram\./i.test(low)) { icon = '✈️'; label = 'Telegram'; }
  else if (/whatsapp\.com|wa\.me/i.test(low)) { icon = '💬'; label = 'WhatsApp'; }
  else if (/threads\.net/i.test(low)) { icon = '🧵'; label = 'Threads'; }
  else if (/linkedin\.com/i.test(low)) { icon = '💼'; label = 'LinkedIn'; }
  else if (/patreon\.com/i.test(low)) { icon = '❤️'; label = 'Patreon'; }

  return { key, url, line: `${icon} ${label}: ${url}` };
}

function normalizeKitBlock(rawText = '', kind = 'social', maxItems = 8) {
  const seen = new Set();
  const lines = [];
  String(rawText || '').split(/\r?\n/).forEach(raw => {
    const item = formatChannelLinkLine(raw, kind);
    if (!item || seen.has(item.key)) return;
    seen.add(item.key);
    lines.push(item.line);
  });
  return lines.slice(0, maxItems).join('\n');
}

// Each channel's kit holds only links that channel itself publishes: its About text and links that
// repeat across its own videos (a guest's link in one video is not the channel's). Nothing is guessed.
function discoverChannelKit(chId = state.selectedChannel) {
  const ch = (state.savedChannels || []).find(c => c.id === chId) || null;
  const vids = (chId === state.selectedChannel && state.videos?.length) ? state.videos : (ch?.videos || []);
  const descs = vids.map(v => String(v.description || '')).filter(d => /https?:\/\//.test(d));
  const about = String(ch?.about || '');
  const counts = new Map(); // key -> { line, kind, n, inAbout }
  const scan = (txt, fromAbout) => {
    const seenHere = new Set();
    String(txt || '').split(/\r?\n/).forEach(raw => {
      const ln = raw.trim();
      const m = ln.match(/https?:\/\/[^\s)>\]]+/i);
      if (!m) return;
      const url = m[0];
      let kind = '';
      if (SUPPORT_LINK_RE.test(url) || SOCIAL_HOST_RE.test(url)) kind = 'social';
      else if (/(youtube\.com|youtu\.be)/i.test(url)) return; // other YouTube links are never auto-added
      else if (/website|official site|वेबसाइट|blog|ब्लॉग/i.test(ln) || fromAbout) kind = 'social';
      else return;
      const item = formatChannelLinkLine(/website|वेबसाइट/i.test(ln) && !SOCIAL_HOST_RE.test(url) ? `Website: ${url}` : ln, kind);
      if (!item || seenHere.has(item.key)) return;
      seenHere.add(item.key);
      const e = counts.get(item.key) || { line: item.line, n: 0, inAbout: false };
      if (fromAbout) e.inAbout = true; else e.n++;
      counts.set(item.key, e);
    });
  };
  scan(about, true);
  descs.forEach(d => scan(d, false));
  const minN = Math.max(2, Math.ceil(descs.length * 0.15));
  const ocK = otherChannelLinkKeys(chId);
  const social = [...counts.values()].filter(e => !ocK.has((e.line.match(/https?:\/\/[^\s)>\]]+/i) || [''])[0]))
    .filter(e => e.inAbout || e.n >= minN).sort((a, b) => (b.inAbout - a.inAbout) || (b.n - a.n)).slice(0, 8).map(e => e.line);
  let disclaimer = '';
  const dc = new Map();
  descs.forEach(d => { const m = d.match(/(^|\n)((⚖️\s*)?(Disclaimer|Copyright Disclaimer|अस्वीकरण)[\s\S]{20,900}?)(\n\s*\n|\n#|$)/i); if (m) { const k = m[2].trim(); dc.set(k, (dc.get(k) || 0) + 1); } });
  const topD = [...dc.entries()].sort((a, b) => b[1] - a[1])[0];
  if (topD && topD[1] >= 2) disclaimer = topD[0];
  const handle = String(ch?.handle || '').replace(/^\/?/, '');
  const self = ch ? `${ch.title}: https://www.youtube.com/${handle ? (handle.startsWith('@') ? handle : '@' + handle) : 'channel/' + ch.id}` : '';
  return { socialLinks: social.join('\n'), otherChannels: self, disclaimer: disclaimer || DEFAULT_DESC_DISCLAIMER, confirmed: false, auto: true };
}
function channelKitFor(chId = state.selectedChannel) {
  if (!state.channelKits || typeof state.channelKits !== 'object') state.channelKits = {};
  const saved = state.channelKits[chId];
  if (saved && saved.confirmed) return saved;
  return discoverChannelKit(chId);
}
// Weekly: a link that newly shows up on the channel itself (About, or repeated in its own videos) is added to
// the saved kit, so later footers carry it. Links he deleted are never added back. Returns the lines added.
function refreshChannelKitLinks(chId, { force = false } = {}) {
  const saved = state.channelKits?.[chId];
  if (!saved || !saved.confirmed) return [];
  if (!force && saved.checkedAt && Date.now() - saved.checkedAt < 7 * 86400000) return [];
  saved.checkedAt = Date.now();
  const keyOf = (l) => formatChannelLinkLine(l, 'social')?.key;
  const have = new Set(String(saved.socialLinks || '').split('\n').map(keyOf).filter(Boolean));
  const removed = new Set(saved.removedKeys || []);
  const ocR = otherChannelLinkKeys(chId);
  const fresh = String(discoverChannelKit(chId).socialLinks || '').split('\n').filter(l => { const k = keyOf(l); const u = (l.match(/https?:\/\/[^\s)>\]]+/i) || [''])[0]; return k && !have.has(k) && !removed.has(k) && !ocR.has(u); });
  if (!fresh.length) return [];
  saved.socialLinks = normalizeKitBlock([saved.socialLinks, ...fresh].filter(Boolean).join('\n'), 'social', 10);
  saved.added = [...(saved.added || []).filter(a => Date.now() - a.at < 30 * 86400000), ...fresh.map(line => ({ line, at: Date.now() }))].slice(-10);
  if (typeof addLog === 'function') addLog('Channel Kit', `नया लिंक जुड़ा: ${fresh.join(', ').slice(0, 120)}`, 'emerald');
  return fresh;
}

// Kept for older callers: the selected channel's kit.
function extractChannelDescriptionKit(chId = state.selectedChannel) { return channelKitFor(chId); }

// One lock for every tool that edits a video's title/description/tags (SEO Surgeon, Doctor fix, Upload Autopilot),
// so two tools never write the same video at the same time.
const META_LOCKS = {};
function metaLockTake(videoId, by) {
  const l = META_LOCKS[videoId];
  if (l && l.by !== by && Date.now() - l.at < 180000) return false;
  META_LOCKS[videoId] = { by, at: Date.now() };
  return true;
}
function metaLockFree(videoId) { delete META_LOCKS[videoId]; }

// Policy check before any title/description/tags write (YouTube spam, deceptive practices and metadata policy).
// Returns { ok, issues }. A write that fails is not sent.
const POLICY_STOP = new Set(['the', 'and', 'for', 'with', 'this', 'that', 'from', 'you', 'your', 'what', 'why', 'how', 'who', 'are', 'was', 'full', 'video', 'part', 'live', 'debate', 'truth', 'real', 'big', 'new', 'हैं', 'है', 'का', 'की', 'के', 'में', 'से', 'को', 'पर', 'और', 'यह', 'वह', 'ये', 'वो', 'नहीं', 'क्या', 'कैसे', 'क्यों', 'कौन', 'किस', 'इस', 'उस', 'एक', 'भी', 'तो', 'था', 'थे', 'थी', 'सच', 'पूरा', 'पूरी', 'सबसे', 'बड़ा', 'बड़ी', 'असली', 'नकली', 'बहस', 'डिबेट', 'लाइव', 'वीडियो', 'जवाब', 'सवाल', 'खुलासा', 'होगा', 'गया', 'गई', 'दिया', 'किया', 'करो', 'देखो', 'अब', 'आज']);
// AI output that is really the prompt / JSON template / a placeholder must never reach YouTube.
const META_ECHO_RE = /(same language|language\s*\/\s*style|max\.?\s*\d+\s*(chars?|characters|words)|or empty if|empty if no|if no fix (is )?needed|strict json|return (only )?json|json only|corrected best title|your (new )?title here|title goes here|write the title|lorem ipsum|as an ai\b|i cannot|i can't help|\{\s*"(best|fixed|why|title|titles|description|tags|hashtags)"\s*:|^\s*"?(best|fixed|why|titles?|description|tags|hashtags)"?\s*:\s|^\s*title\s*\(|<\s*\/?\s*(title|description)\s*>|\[(title|description|keyword)\]|\{\{.*\}\}|यहाँ (टाइटल|डिस्क्रिप्शन) लिखें)/i;
const META_PLACEHOLDER_TITLES = /^\s*(title|new title|untitled|new video|video title|best title|fixed|none|null|undefined|n\/a|empty|-+|\.+)\s*$/i;
function metaEchoIssues(title = '', description = '') {
  const issues = [];
  const t = String(title || '').trim();
  if (t && (META_PLACEHOLDER_TITLES.test(t) || t.replace(/[^\p{L}\p{N}]/gu, '').length < 6)) issues.push('टाइटल खाली या नकली (placeholder) है');
  if (META_ECHO_RE.test(t)) issues.push('टाइटल में AI का निर्देश लिखा है, असली टाइटल नहीं');
  const d = String(description || '');
  if (d && META_ECHO_RE.test(d.slice(0, 1500).split('\n').filter(l => !/https?:\/\//.test(l)).join('\n'))) issues.push('डिस्क्रिप्शन में AI का निर्देश लिखा है');
  return issues;
}
// Links that belong to ANOTHER saved channel (its saved kit, its About, or a URL with its name/handle).
// Channels stay independent: these never go into this channel's footer or description.
const vowelFold = (x) => String(x || '').replace(/aa/g, 'a').replace(/ee/g, 'i').replace(/oo/g, 'u');
function otherChannelLinkKeys(chId = state.selectedChannel) {
  const me = (state.savedChannels || []).find(c => c.id === chId);
  const own = new Set();
  const myKit = state.channelKits?.[chId];
  const keyOf = (u) => canonicalizeUrlKey(String(u).replace(/[.,;!?]+$/, ''));
  const urls = (txt) => String(txt || '').match(/https?:\/\/[^\s)>\]]+/gi) || [];
  if (myKit?.confirmed) [myKit.socialLinks, myKit.otherChannels, myKit.promoText].forEach(x => urls(x).forEach(u => own.add(keyOf(u))));
  urls(me?.about).forEach(u => own.add(keyOf(u)));
  const keys = new Set(), names = [];
  (state.savedChannels || []).filter(c => c.id !== chId).forEach(c => {
    const k = state.channelKits?.[c.id];
    if (k?.confirmed) [k.socialLinks, k.otherChannels, k.promoText].forEach(x => urls(x).forEach(u => keys.add(keyOf(u))));
    urls(c.about).forEach(u => keys.add(keyOf(u)));
    keys.add(`youtube.com/channel/${String(c.id).toLowerCase()}`);
    const nm = vowelFold(String(c.title || '').toLowerCase().replace(/[^a-z0-9]/g, ''));
    if (nm.length >= 6) names.push(nm);
    const h = vowelFold(String(c.handle || '').toLowerCase().replace(/^@/, '').replace(/[^a-z0-9]/g, ''));
    if (h.length >= 5) names.push(h);
  });
  const meName = vowelFold(String(me?.title || '').toLowerCase().replace(/[^a-z0-9]/g, ''));
  const nameHit = (k) => names.some(n => vowelFold(k.replace(/[^a-z0-9]/g, '')).includes(n) && !(meName && meName.includes(n)));
  return { has: (u) => { const k = keyOf(u); if (!k) return false; if (nameHit(k)) return true; return keys.has(k) && !own.has(k); } };
}
function stripOtherChannelLinks(text, chId = state.selectedChannel) {
  const oc = otherChannelLinkKeys(chId);
  return String(text || '').split('\n').filter(l => { const us = l.match(/https?:\/\/[^\s)>\]]+/gi) || []; return !us.some(u => oc.has(u)); }).join('\n').replace(/\n{3,}/g, '\n\n');
}
// Tag stuffing guard: no word may sit in more than 3 tags. An extra tag that repeats it keeps only its other words
// ("संस्कृत शिलालेख" -> "शिलालेख"), so the list stays varied and passes the check below and YouTube's spam policy.
function deStuffTags(tags = [], cap = 3) {
  const words = (x) => [...new Set(String(x || '').toLowerCase().match(/[\p{L}\p{M}\p{N}]{3,}/gu) || [])].filter(w => !POLICY_STOP.has(w));
  const cnt = new Map(), out = [], seen = new Set();
  const take = (t) => { const k = t.toLowerCase(); if (seen.has(k)) return; seen.add(k); out.push(t); words(t).forEach(w => cnt.set(w, (cnt.get(w) || 0) + 1)); };
  for (const raw of tags) {
    const t = String(raw || '').replace(/\s+/g, ' ').trim();
    if (!t) continue;
    if (!words(t).some(w => (cnt.get(w) || 0) >= cap)) { take(t); continue; }
    const rest = t.split(' ').filter(p => !words(p).some(w => (cnt.get(w) || 0) >= cap)).join(' ')
      .replace(/^(\s*(vs\.?|v\/s|and|or|of|the|in|का|की|के|में|से|और|या|बनाम)\s+)+|(\s+(vs\.?|v\/s|and|or|of|the|in|का|की|के|में|से|और|या|बनाम)\s*)+$/gi, '').trim();
    const single = !rest.includes(' ');
    if (rest.length >= 3 && words(rest).length && !(single && /^[a-z0-9]+$/i.test(rest)) && !words(rest).some(w => (cnt.get(w) || 0) >= cap)) take(rest);
  }
  return out;
}
function metaPolicyCheck({ title = '', description = '', tags = [], oldTitle = '', oldDesc = '', transcript = '', otherTitles = [], chId = '' } = {}) {
  const issues = [...metaEchoIssues(title, description)];
  if (chId) {
    const oc = otherChannelLinkKeys(chId);
    const bad = (String(description || '').match(/https?:\/\/[^\s)>\]]+/gi) || []).filter(u => oc.has(u));
    if (bad.length) issues.push(`डिस्क्रिप्शन में दूसरे चैनल के लिंक: ${bad.slice(0, 2).join(', ')}`);
  }
  const t = String(title || '').trim();
  const words = (x) => String(x || '').toLowerCase().match(/[\p{L}\p{M}\p{N}]{3,}/gu) || [];
  if (!t) issues.push('टाइटल खाली है');
  if (t.length > 100) issues.push('टाइटल 100 अक्षर से लंबा');
  const latin = t.replace(/[^A-Za-z]/g, '');
  if (latin.length >= 12 && latin.replace(/[^A-Z]/g, '').length / latin.length > 0.7) issues.push('टाइटल में ज़्यादातर CAPITAL अक्षर (क्लिकबेट जैसा)');
  if (/[!?]{3,}/.test(t)) issues.push('टाइटल में !!! या ??? जैसे निशान');
  if ((t.match(/\p{Extended_Pictographic}/gu) || []).length > 2) issues.push('टाइटल में बहुत इमोजी');
  const src = new Set(words(`${oldTitle} ${oldDesc} ${transcript}`));
  if (src.size > 25) {
    const isLat = (w) => /^[a-z0-9]+$/.test(w);
    const latN = [...src].filter(isLat).length, devN = src.size - latN;
    // compare only words in a script the source itself uses (a Hindi transcript can't confirm an English word)
    const tw = [...new Set(words(t))].filter(w => !POLICY_STOP.has(w) && !/^\d+$/.test(w) && (isLat(w) ? latN >= 15 : devN >= 15));
    const miss = tw.filter(w => ![...src].some(s => s === w || (w.length >= 5 && (s.startsWith(w.slice(0, -1)) || w.startsWith(s.slice(0, -1)) && s.length >= 4))));
    if (tw.length >= 3 && miss.length / tw.length > 0.6) issues.push(`टाइटल की बातें वीडियो में नहीं मिलीं (भ्रामक हो सकता है): ${miss.slice(0, 4).join(', ')}`);
  }
  const norm = (x) => String(x || '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
  if (t && norm(t) !== norm(oldTitle) && (otherTitles || []).some(x => norm(x) === norm(t))) issues.push('यही टाइटल चैनल के दूसरे वीडियो पर भी है');
  const tg = (tags || []).map(x => String(x || '').trim()).filter(Boolean);
  const tagLen = tg.reduce((a, x) => a + x.length + (x.includes(' ') ? 2 : 0), 0) + Math.max(0, tg.length - 1);
  if (tagLen > 500) issues.push('टैग 500 अक्षर से ज़्यादा');
  if (new Set(tg.map(x => x.toLowerCase())).size < tg.length) issues.push('एक ही टैग दो बार');
  if (tg.length >= 8) {
    const wc = new Map(); tg.forEach(x => new Set(words(x)).forEach(w => { if (!POLICY_STOP.has(w)) wc.set(w, (wc.get(w) || 0) + 1); }));
    const top = Math.max(0, ...wc.values());
    if (top >= 8 && top / tg.length > 0.75) issues.push('लगभग हर टैग में एक ही शब्द (टैग स्टफ़िंग)');
  }
  const d = String(description || '');
  if (d.length > 5000) issues.push('डिस्क्रिप्शन 5000 अक्षर से लंबा');
  const hashCount = (d.match(/(^|\s)#[\p{L}\p{M}\p{N}_]+/gu) || []).length;
  if (hashCount > 15) issues.push(`डिस्क्रिप्शन में ${hashCount} हैशटैग (15 से ज़्यादा हों तो YouTube सब हटा देता है)`);
  const lineSeen = new Map();
  d.split('\n').map(l => l.trim()).filter(l => l.length >= 25 && !/https?:\/\//.test(l)).forEach(l => lineSeen.set(l, (lineSeen.get(l) || 0) + 1));
  if ([...lineSeen.values()].some(n => n >= 2)) issues.push('डिस्क्रिप्शन में एक ही लाइन दोहराई गई');
  if (d.split('\n').some(l => (l.match(/,/g) || []).length >= 15 && l.length < 400)) issues.push('डिस्क्रिप्शन में कीवर्ड की लंबी सूची (कीवर्ड भराव)');
  const dw = words(d).filter(w => !POLICY_STOP.has(w));
  if (dw.length > 60) { const c = new Map(); dw.forEach(w => c.set(w, (c.get(w) || 0) + 1)); const [w, n] = [...c.entries()].sort((a, b) => b[1] - a[1])[0]; if (n > 18 && n / dw.length > 0.07) issues.push(`डिस्क्रिप्शन में "${w}" ${n} बार (कीवर्ड भराव)`); }
  return { ok: !issues.length, issues };
}

// One Channel Kit editor for every screen (SEO, Upload Autopilot): saves per channel.
function channelKitEditorHtml(chId = state.selectedChannel) {
  const kit = channelKitFor(chId);
  const ch = (state.savedChannels || []).find(c => c.id === chId);
  const e = (x) => escapeHtml(String(x || ''));
  return `<div class="p-3 rounded-xl bg-[#F7F6F2] border border-warmborder space-y-2 text-xs" data-kit-box="${e(chId)}">
    <div class="text-[11px] font-bold text-ink">${e(ch?.title || '')} — डिस्क्रिप्शन के लिंक</div>
    ${kit.confirmed ? '<div class="text-[10px] text-emerald-700 font-semibold">✓ आपने जाँचकर सेव किया</div>' : '<div class="text-[10px] text-amber-800 font-semibold">ये लिंक इस चैनल के About और उसकी अपनी कई वीडियो में मिले। जाँचकर "सेव" दबाएँ; जो लिंक नहीं है उसे मिटा दें।</div>'}
    <div><label class="text-[10px] font-bold uppercase text-muted block mb-1">चैनल (Subscribe)</label>
      <textarea data-kit-field="otherChannels" rows="2" placeholder="Channel name: https://www.youtube.com/@handle" class="w-full p-2 rounded-lg border border-warmborder bg-white text-[11px]">${e(kit.otherChannels)}</textarea>
      <div class="text-[10px] text-muted">सिर्फ़ यही चैनल दिखेंगे। कोई और चैनल दिखाना हो तो एक लाइन में नाम: लिंक लिखें।</div></div>
    <div><label class="text-[10px] font-bold uppercase text-muted block mb-1">वेबसाइट, सोशल, सपोर्ट</label>
      <textarea data-kit-field="socialLinks" rows="3" placeholder="Instagram: https://...&#10;Website: https://..." class="w-full p-2 rounded-lg border border-warmborder bg-white text-[11px]">${e(kit.socialLinks)}</textarea></div>
    ${(kit.added || []).filter(a => Date.now() - a.at < 14 * 86400000).length ? `<div class="text-[10px] text-emerald-800 font-semibold">🆕 चैनल पर नया लिंक मिला और जोड़ा: ${kit.added.filter(a => Date.now() - a.at < 14 * 86400000).map(a => e(a.line)).join(' · ')} (ग़लत हो तो मिटाकर सेव करें)</div>` : ''}
    <div><label class="text-[10px] font-bold uppercase text-muted block mb-1">प्रमोशन (वैकल्पिक)</label>
      <textarea data-kit-field="promoText" rows="2" placeholder="जैसे: हमारा नया चैनल देखें — Name: https://www.youtube.com/@handle" class="w-full p-2 rounded-lg border border-warmborder bg-white text-[11px]">${e(kit.promoText)}</textarea>
      <label class="flex items-center gap-1.5 text-[10px] mt-1"><input type="checkbox" data-kit-field="promoOn" ${kit.promoOn ? 'checked' : ''}> हर वीडियो में जोड़ें <span class="text-muted">(बंद हो तो सिर्फ़ उन वीडियो में जहाँ आप टिक करें)</span></label></div>
    <div><label class="text-[10px] font-bold uppercase text-muted block mb-1">Disclaimer</label>
      <textarea data-kit-field="disclaimer" rows="2" class="w-full p-2 rounded-lg border border-warmborder bg-white text-[11px]">${e(kit.disclaimer)}</textarea></div>
    <div class="flex gap-1.5"><button type="button" data-kit-save="${e(chId)}" class="px-3.5 py-1.5 rounded-full bg-crimson text-white text-[11px] font-bold">Save</button>
    ${kit.confirmed ? `<button type="button" data-kit-rescan="${e(chId)}" class="px-3 py-1.5 rounded-full bg-white border border-warmborder text-[11px] font-bold">Search channel again</button>` : ''}</div>
  </div>`;
}
if (typeof document !== 'undefined' && !window.__kitBound) {
  window.__kitBound = true;
  document.addEventListener('click', (ev) => {
    const sv = ev.target.closest?.('[data-kit-save]'), rs = ev.target.closest?.('[data-kit-rescan]');
    if (rs) { if (state.channelKits) delete state.channelKits[rs.getAttribute('data-kit-rescan')]; saveState(); renderAll(); showToast('चैनल के अपने लिंक फिर से ढूँढे — जाँचकर सेव करें', 'info'); return; }
    if (!sv) return;
    const chId = sv.getAttribute('data-kit-save'), box = sv.closest('[data-kit-box]');
    const val = (k) => box?.querySelector(`[data-kit-field="${k}"]`)?.value || '';
    if (!state.channelKits || typeof state.channelKits !== 'object') state.channelKits = {};
    const prev = state.channelKits[chId] || {};
    const socialLinks = normalizeKitBlock(val('socialLinks'), 'social', 10);
    // links found on the channel that he deleted stay out of the weekly re-check
    const keyOf = (l) => formatChannelLinkLine(l, 'social')?.key;
    const keep = new Set(socialLinks.split('\n').map(keyOf).filter(Boolean));
    const removed = new Set(prev.removedKeys || []);
    String(discoverChannelKit(chId).socialLinks || '').split('\n').map(keyOf).filter(k => k && !keep.has(k)).forEach(k => removed.add(k));
    keep.forEach(k => removed.delete(k));
    state.channelKits[chId] = { socialLinks, otherChannels: normalizeKitBlock(val('otherChannels'), 'channel', 6), disclaimer: val('disclaimer').trim(),
      promoText: val('promoText').trim().slice(0, 600), promoOn: Boolean(box?.querySelector('[data-kit-field="promoOn"]')?.checked),
      removedKeys: [...removed].slice(0, 40), checkedAt: Date.now(), confirmed: true, at: Date.now() };
    saveState(); renderAll(); showToast('✅ इस चैनल के लिंक सेव हुए');
  });
}

// Channel link blocks used in every description: the channel's own kit (confirmed by him, else found on the channel).
const DEFAULT_DESC_DISCLAIMER = `⚖️ Disclaimer:
यह वीडियो केवल शैक्षिक, ऐतिहासिक और शोधपरक उद्देश्य से बनाया गया है। इसमें प्रस्तुत तथ्य उपलब्ध प्राचीन ग्रंथों, अभिलेखों और ऐतिहासिक संदर्भों पर आधारित हैं।
Copyright Disclaimer under Section 107 of the Copyright Act 1976: Allowance is made for "fair use" for purposes such as criticism, comment, news reporting, scholarship, and research. Fair use is a use permitted by copyright statute that might otherwise be infringing.`;
const SUPPORT_LINK_RE = /paypal\.(me|com)|ko-fi\.com|buymeacoffee\.com|razorpay\.(me|com)|instamojo\.com|upi:\/\//i;
const SOCIAL_HOST_RE = /(instagram\.com|facebook\.com|fb\.com|x\.com|twitter\.com|t\.me|telegram\.|whatsapp\.com|wa\.me|threads\.net|linkedin\.com|patreon\.com)/i;

function getChannelLinkBlocks(chId = state.selectedChannel, { promo } = {}) {
  const kit = channelKitFor(chId);
  const seen = new Set();
  const take = (rawLines, kind) => {
    const out = [];
    rawLines.forEach(raw => {
      const item = formatChannelLinkLine(raw, kind);
      if (!item || seen.has(item.key)) return;
      seen.add(item.key);
      out.push({ key: item.key, url: item.url, line: '• ' + item.line.replace(/^[^\wऀ-ॿ(]+\s*/u, '') });
    });
    return out;
  };
  const lines = (txt) => String(txt || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const ocB = otherChannelLinkKeys(chId);
  const notOther = (l) => !(l.match(/https?:\/\/[^\s)>\]]+/gi) || []).some(u => ocB.has(u));
  const userSocial = lines(kit.socialLinks).filter(notOther), userChan = lines(kit.otherChannels).filter(notOther);
  const support = take(userSocial.filter(l => SUPPORT_LINK_RE.test(l)), 'social');
  const channels = take(userChan, 'channel');
  const socials = take(userSocial.filter(l => !SUPPORT_LINK_RE.test(l)), 'social');
  const disclaimer = String(kit.disclaimer || '').trim() || DEFAULT_DESC_DISCLAIMER;
  const hasSite = socials.some(x => !SOCIAL_HOST_RE.test(x.url));
  const promoOn = (promo === undefined || promo === null) ? Boolean(kit.promoOn) : Boolean(promo);
  const promoText = promoOn ? String(kit.promoText || '').trim() : '';
  if (promoText) (promoText.match(/https?:\/\/[^\s)>\]]+/gi) || []).forEach(u => seen.add(canonicalizeUrlKey(u.replace(/[.,;!?]+$/, ''))));
  const blocks = [
    promoText && `📣 Also Watch:\n${promoText}`,
    channels.length && `📺 Subscribe to Our Official Channel${channels.length > 1 ? 's' : ''}:\n${channels.map(x => x.line).join('\n')}`,
    socials.length && `🌐 ${hasSite ? 'Official Website & Social Media' : 'Social Media'}:\n${socials.map(x => x.line).join('\n')}`,
    support.length && `🤝 Support Our Independent Research:\n${support.map(x => x.line).join('\n')}`
  ].filter(Boolean);
  return { channels, socials, support, disclaimer, keys: seen, text: blocks.join('\n\n') };
}

// Puts the channel link blocks in exactly once (replacing whatever the AI wrote for them),
// keeps genuine source links from the old description, and keeps hashtags at the very bottom.
function mergeChannelKitIntoDescription(aiDesc, origDesc = '', chId = state.selectedChannel, { promo } = {}) {
  let out = stripOtherChannelLinks(String(aiDesc || '').replace(/\*{2,}/g, '').replace(/\r\n/g, '\n'), chId).trim();
  origDesc = stripOtherChannelLinks(origDesc, chId);
  if (!out) return out;
  const kb = getChannelLinkBlocks(chId, { promo });
  const blockHead = /^(📣\s*Also Watch:|📺\s*Subscribe to Our Official Channels?:|🌐\s*(Official Website & )?Social Media:|🤝\s*Support Our Independent Research:|📌\s*Referenced Links:)/i;
  const urlKey = (ln) => { const m = ln.match(/https?:\/\/[^\s)>\]]+/i); return m ? canonicalizeUrlKey(m[0].replace(/[.,;!?]+$/, '')) : ''; };
  // 1. drop AI-written link blocks and stray copies of channel links
  const kept = [];
  let skipping = false;
  out.split('\n').forEach(raw => {
    const ln = raw.trim();
    if (blockHead.test(ln)) { skipping = true; return; }
    if (skipping) { if (!ln) { skipping = false; } return; }
    const k = urlKey(ln);
    if (k && kb.keys.has(k)) {
      const rest = raw.replace(/https?:\/\/[^\s)>\]]+/gi, (u) => kb.keys.has(canonicalizeUrlKey(u.replace(/[.,;!?]+$/, ''))) ? '' : u);
      if (rest.replace(/[^\w\u0900-\u097f]+/g, ' ').trim().length <= 30) return; // a bare link line: drop it
      kept.push(rest.replace(/\s{2,}/g, ' ').trimEnd()); // link inside a sentence: keep the sentence, drop the copy
      return;
    }
    kept.push(raw);
  });
  out = kept.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  // 2. source links from the old description that the new one lost (not videos, channels, socials)
  const have = new Set((out.match(/https?:\/\/[^\s)>\]]+/gi) || []).map(u => canonicalizeUrlKey(u.replace(/[.,;!?]+$/, ''))));
  // v252: sources, licence and credits he wrote stay word for word, not only their links
  const prot = window.SSIRO_DescKeep ? SSIRO_DescKeep.protectedLost(origDesc, out) : '';
  (prot.match(/https?:\/\/[^\s)>\]]+/gi) || []).forEach(u => have.add(canonicalizeUrlKey(u.replace(/[.,;!?]+$/, ''))));
  const refs = [];
  (String(origDesc || '').match(/https?:\/\/[^\s)>\]]+/gi) || []).forEach(u => {
    const clean = u.replace(/[.,;!?]+$/, '');
    const k = canonicalizeUrlKey(clean);
    if (!k || have.has(k) || kb.keys.has(k)) return;
    if (/(youtube\.com|youtu\.be)/i.test(clean) || SOCIAL_HOST_RE.test(clean) || SUPPORT_LINK_RE.test(clean)) return;
    have.add(k); refs.push(clean);
  });
  // 3. split off the tail: disclaimer + bottom hashtags
  const lines = out.split('\n');
  let tagLine = '';
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  if (lines.length && /^(#[^\s#]+\s*){1,}$/.test(lines[lines.length - 1].trim())) tagLine = lines.pop().trim().split(/\s+/).slice(0, 3).join(' '); // 3 shown above the title; >15 = all ignored
  // v232: a hashtag-only line the AI put higher up (above the disclaimer) moves to the bottom, so hashtags never appear twice
  const hashOnly = (l) => /^(#[^\s#]+\s*){1,}$/.test(l.trim());
  const stray = lines.filter(hashOnly);
  if (stray.length) { if (!tagLine) tagLine = stray[stray.length - 1].trim().split(/\s+/).slice(0, 3).join(' '); for (let i = lines.length - 1; i >= 0; i--) if (hashOnly(lines[i])) lines.splice(i, 1); }
  let body = lines.join('\n').trim();
  let disc = '';
  const dIdx = body.search(/(^|\n)(⚖️\s*)?(Disclaimer|Copyright Disclaimer|अस्वीकरण)/i);
  if (dIdx >= 0) { disc = body.slice(dIdx).trim(); body = body.slice(0, dIdx).trim(); }
  if (!disc) disc = (window.SSIRO_DescKeep && SSIRO_DescKeep.ownDisclaimer(origDesc)) || kb.disclaimer;
  const parts = [body, prot, refs.length && `📌 Referenced Links:\n${refs.slice(0, 6).map(u => `• ${u}`).join('\n')}`, kb.text, disc, tagLine].filter(Boolean);
  return parts.join('\n\n').trim();
}

function getRelevantChannelVideos(v, maxCount = 4) {
  const stop = new Set(['the', 'and', 'for', 'with', 'this', 'that', 'from', 'in', 'of', 'to', 'ka', 'ki', 'ke', 'hai', 'aur', 'mein', 'kya', 'kyon', 'kaise', 'video', 'full', 'part']);
  const tok = (s) => String(s || '').toLowerCase().replace(/[^\w\u0900-\u097f\s]/g, ' ').split(/\s+/).filter(w => w.length >= 3 && !stop.has(w));
  const targetTokens = new Set([...tok(v?.title), ...tok((v?.tags || []).join(' ')), ...tok(String(v?.description || '').slice(0, 300))]);
  const pool = [];
  const seenIds = new Set([v?.id]);
  const pushFrom = (arr) => {
    (arr || []).forEach(x => {
      if (!x || !x.id || seenIds.has(x.id) || !x.title) return;
      seenIds.add(x.id);
      pool.push(x);
    });
  };
  pushFrom(state.videos);
  (state.savedChannels || []).forEach(ch => pushFrom(ch.videos));
  const scored = pool.map(x => {
    const xt = tok(`${x.title} ${(x.tags || []).join(' ')}`);
    let hits = 0;
    xt.forEach(w => { if (targetTokens.has(w)) hits++; });
    const views = Number(x.views || 0);
    return { video: x, score: hits * 1000 + Math.log10(views + 1) * 10 };
  }).sort((a, b) => b.score - a.score);
  return scored.slice(0, Math.max(3, Math.min(4, maxCount))).map(s => ({
    title: String(s.video.title || '').replace(/\s+/g, ' ').trim(),
    url: `https://www.youtube.com/watch?v=${s.video.id}`
  }));
}

// Top videos in the niche (Competitor Watch scan) that share this video's topic.
// Their shared search phrases help YouTube place this video next to them as "related".
function getNichePeerVideos(v, n = 6) {
  const stop = new Set(['the', 'and', 'for', 'with', 'this', 'that', 'from', 'video', 'full', 'part', 'live', 'हैं', 'है', 'और', 'का', 'की', 'के', 'में', 'से', 'को', 'क्या', 'कैसे', 'क्यों', 'ने', 'पर', 'यह', 'वह']);
  const tok = (x) => String(x || '').toLowerCase().replace(/[^\w\u0900-\u097f\s]/g, ' ').split(/\s+/).filter(w => w.length >= 3 && !stop.has(w));
  const target = new Set([...tok(v?.title), ...tok((v?.tags || []).join(' ')), ...tok(String(v?.description || '').slice(0, 300))]);
  if (!target.size) return [];
  const pool = [...(state.compVideos || []), ...(Array.isArray(state.radarResults) ? state.radarResults.map(r => r?.ref) : [])].filter(x => x && x.id && x.title && x.id !== v?.id);
  const seen = new Set();
  return pool.map(x => {
    let hits = 0;
    new Set(tok(`${x.title} ${(x.tags || []).join(' ')}`)).forEach(w => { if (target.has(w)) hits++; });
    return { x, hits, score: hits * 100 + Math.log10(Number(x.views || 0) + 1) * 8 + Math.min(10, Number(x.outlier || 0)) * 3 };
  }).filter(r => r.hits >= 2 && !seen.has(r.x.id) && seen.add(r.x.id))
    .sort((a, b) => b.score - a.score).slice(0, n).map(r => r.x);
}

// Most-said words of a transcript (Hindi + English), to check that title/description/tags talk about what the video really says
const SEO_TR_STOP = new Set('है हैं और के की का को में से कि यह वह जो तो भी एक नहीं हम आप ये वो था थे थी पर लिए कर रहे रहा रही होता होती होते गया गई गए बात दोस्तों अब जब तब कुछ सब बहुत अपने अपना अपनी उनके उनकी उनका इस उस कोई क्या कैसे क्यों वाले वाला वाली देखिए देखो लेकिन साथ यहाँ वहाँ ऐसे वैसे मतलब बिल्कुल सकते सकता सकती हमारे हमारी हमारा आपके आपकी आपका किया करते करना करें कहा कहते कहना बोल बोला बोलते रहें जाता जाती जाते लोग लोगों चीज़ ठीक हाँ अगर इसमें उसमें इसको उसको इसके उसके इसकी उसकी वीडियो चैनल लाइक सब्सक्राइब नमस्ते नमस्कार लिखे लिखा लिखी दिया दिए दी हुआ हुई हुए जी दावा बाद पहले कहीं यानी the and for with this that from have was were are you your they them what which there their about will would into just like video channel subscribe'.split(' '));
function seoTranscriptKeywords(tr = '', n = 12) {
  const cnt = new Map();
  String(tr).replace(/\[?\d{1,2}:\d{2}(:\d{2})?\]?/g, ' ').toLowerCase().split(/[^a-z\u0900-\u0963\u0966-\u097f]+/).forEach(w => {
    if (!w || SEO_TR_STOP.has(w) || SEO_LOCAL_STOP.has(w)) return;
    if (/^[a-z]+$/.test(w) ? w.length < 4 : w.length < 3) return;
    cnt.set(w, (cnt.get(w) || 0) + 1);
  });
  return [...cnt.entries()].filter(([, c]) => c >= 2).sort((a, b) => b[1] - a[1]).slice(0, n).map(([w]) => w);
}
function realTranscript(v) {
  const t = String(v?.transcript || '').trim();
  if (t.length < 150 || /^Paste video transcript/i.test(t)) return '';
  return t;
}
function existingChapterLines(text) {
  return String(text || '').split('\n').map(l => l.trim()).filter(l => /^\(?\d{1,2}:\d{2}(:\d{2})?\)?\s+\S/.test(l));
}
function topChannelTitles(excludeId, n = 6) {
  return (state.videos || []).filter(x => x.id !== excludeId && x.title)
    .sort((a, b) => (Number(b.views) || 0) - (Number(a.views) || 0)).slice(0, n).map(x => `- ${x.title}`).join('\n');
}
function buildProSeoPrompts(v, curTitle, curDesc, curTags, surgicalOnly = false, thumb = null, trMax = 0) {
  const curAud = auditSeoMetadata(curTitle, curDesc, curTags, v?.type === 'Short' ? 'short' : 'long');
  // With the video's transcript in hand every part is checked against what the video really says:
  // title and tags are always reviewed (kept if they already fit), the description is rewritten if weak or off-topic.
  const trAll = realTranscript(v);
  const trKw = trAll ? seoTranscriptKeywords(trAll, 10) : [];
  const hookLow = String(curDesc || '').slice(0, 320).toLowerCase();
  const descOffTopic = trKw.length >= 4 && trKw.filter(k => hookLow.includes(k)).length < 2;
  // v231: three modes. surgicalOnly === true ("✨ Fix Weak"): only the parts that score weak.
  // 'full' ("Full AI SEO"): every part. false (Review Fix, auto-suggest): title + tags checked against the transcript, description only if weak.
  const weakTitle = curAud.titleScore < 80 || Boolean(thumb);
  const weakDesc = !curAud.descPassed || descOffTopic;
  const weakTags = curAud.tagsScore < 80 || curAud.tagCount < SEO_RULES.tags.checkMin;
  const full = surgicalOnly === 'full', weakOnly = surgicalOnly === true, tagsOnly = surgicalOnly === 'tags'; // v244: 'tags' = "Tags only" button
  const needTitle = !tagsOnly && (full || (weakOnly ? weakTitle : (Boolean(trAll) || weakTitle)));
  const needDesc = !tagsOnly && (full || weakDesc);
  const needTags = tagsOnly || full || (weakOnly ? weakTags : (Boolean(trAll) || weakTags));
  const allGood = !needTitle && !needDesc && !needTags;

  if (allGood) {
    return { curAud, needTitle, needDesc, needTags, allGood: true, systemPrompt: '', userPrompt: '' };
  }

  const linkBlocks = getChannelLinkBlocks();
  const peers = getNichePeerVideos(v, 6);
  const tr = realTranscript(v);
  const timedTr = /\b\d{1,2}:\d{2}\b/.test(tr.slice(0, 600));
  const oldChapters = existingChapterLines(curDesc || v.description);
  const chapterRule = oldChapters.length >= 3
    ? 'Keep the existing chapter timestamps starting with 00:00 cleanly.'
    : timedTr
      ? 'Build clean chapters ONLY from the real timestamps present in the transcript, always starting with 00:00.'
      : 'There are no real timestamps for this video: leave Block 3 out completely, header included. Never guess times.';
  const chaptersOk = oldChapters.length >= 3 || timedTr;
  const durSec = durTextToSec(v.duration);
  const relatedVids = getRelevantChannelVideos(v, 4);
  const relatedVideosContext = relatedVids.length
    ? relatedVids.map(rv => `• ${rv.title}: ${rv.url}`).join('\n')
    : '• (No other channel videos synced yet — omit empty links)';

  const jsonKeys = [];
  if (needTitle) jsonKeys.push(SEO_TITLES_JSON);
  if (needDesc) {
    jsonKeys.push('"description": string');
    jsonKeys.push('"hashtags": string[]');
    jsonKeys.push('"comment": string');
  }
  if (needTags) jsonKeys.push('"tags": string[]');

  const sections = [];
  if (needTitle) {
    sections.push(`TITLE
- Write the 3 title variants (hindi, hinglish, mix) of the LANGUAGE rule below, each ${SEO_RULES.title.min}-${SEO_RULES.title.max} characters, and mark the best one.
- The main search keyword appears in the first ${SEO_RULES.kwWithin} characters.
- Specific and honest: promise only what the video covers. No clickbait words (सनसनीखेज, चौंकाने वाला, होश उड़ जाएंगे), no ALL CAPS, no "**", at most one emoji and usually none.
- Prefer one concrete anchor that is really in the material (a number, date, name, place or object). Never repeat a word for effect; avoid empty words (रहस्य, पूरा सच, secret).
- Match the voice of the channel's best titles listed by the user.${thumb ? `
THUMBNAIL PAIR (the thumbnail is FINAL, write the title to go with it)
- The thumbnail already says: "${thumb.text || '(no text)'}"${thumb.shows ? ` and shows: ${thumb.shows}` : ''}.
- Title and thumbnail make one promise together: the title adds what the thumbnail does not say (who, where, which evidence, the question). Do not repeat the thumbnail's words, except the main search keyword if it is needed.
- If the current title already pairs well, keep it as the variant of its own style.` : ''}`);
  }
  if (needTitle || needDesc) {
    sections.push(`SEARCH TEST: silently decide the 3 exact phrases a viewer would type to find this video. The title and the first 2 description lines must contain those words naturally.`);
  }
  if (needDesc) {
    sections.push(`DESCRIPTION (STRICT 9-BLOCK YOUTUBE POLICY-COMPLIANT TEMPLATE — DO NOT DEVIATE, DO NOT CHANGE ICONS OR HEADERS, NO CONVERSATIONAL FILLER):
1. Above-the-Fold SEO Hook (Block 1): Strictly under 200 characters (2-line hook), containing primary keywords (written in English letters) without ANY emojis or links.
2. Detailed Context (Block 2): 1 detailed paragraph (60-80 words, 3-4 sentences) in scholarly Hindi explaining historical/research context, primary sources/texts referenced, and secondary SEO keywords naturally.
3. Timestamps / Chapters (Block 3): ${chapterRule}${chaptersOk ? ' At least 3 lines, each at least 10 seconds apart. Header MUST be exactly:\n⏱️ Chapters:\n00:00 [Chapter 1 Title]\n[MM:SS] [Chapter 2 Title]' : ''}
4. Viewer Engagement Question (Block 4): Header MUST be exactly:
💬 चर्चा में भाग लें:
[Write 1 thought-provoking Hindi question directly related to the video's core debate/topic]
5. Dynamic Related Videos Matching (Block 5): Select 3 to 4 most relevant videos from the Related Channel Videos list provided in user prompt. Header MUST be exactly:
🎥 Watch More Videos:
• [Exact Video Title]: [Video URL]
(Never label a video link as "Channel".)
6-8. Channel links (Blocks 6, 7, 8): copy EXACTLY, once, nothing added or removed:
${linkBlocks.text}
9. Disclaimer & Bottom Hashtags (Block 9): MUST end with this exact Disclaimer and exactly 3 relevant hashtags in English letters ONLY at the very bottom (never inside body paragraphs; YouTube shows the first 3 above the title):
${linkBlocks.disclaimer}

#[Tag1] #[Tag2] #[Tag3]

HASHTAGS JSON key: exactly 3 specific hashtags in English letters matching Block 9.
COMMENT JSON key: the same thought-provoking Hindi question from Block 4 (max 200 characters).`);
  }
  if (peers.length) {
    sections.push(`NICHE POSITIONING (top videos YouTube already recommends for this topic are listed by the user)
- Find the search phrases these videos share that THIS video truly covers; use them in the title's first ${SEO_RULES.kwWithin} characters, in Block 1-2 of the description and as tags, in the same word order people search.
- Goal: YouTube should see this video as a close match and suggest it next to them. Do not copy their titles, and never use another channel's name or brand as a title word, tag or hashtag.`);
  }
  if (trAll) {
    sections.push(`TRANSCRIPT FIRST (most important rule)
- Read the whole transcript before writing anything. Every title, description line and tag must describe what is really said in this video: its main question, the names, texts, places, inscriptions and evidence it discusses.
- If the current title or description promises something the video does not cover, or misses its main topic, rewrite it. If it already matches the video and is strong, keep it as the variant of its own style (and pick it as best only if it really is).${descOffTopic ? '\n- The current description does not talk about what the video says: rewrite it from the transcript.' : ''}`);
  }
  if (needTags) {
    sections.push(`TAGS (always return the full final list)
- Check each current tag against the transcript: keep tags that match what the video says and that people really search; drop the rest; add new ones from the transcript's main topics, names and texts.
- ${SEO_RULES.tags.min}-${SEO_RULES.tags.max} tags, total under ${SEO_RULES.tagChars} characters, no "#".
- Tag 1 is the exact main keyword. Then a few close variants, then the other people, places, texts and topics the transcript covers.
- Keep tags varied: no single word in more than 3 tags (the same word in almost every tag is tag stuffing and gets blocked).
- English-letter search phrases of 2-5 words (English, plus a few Hinglish phrases people type). No Devanagari tags.
- No single generic words like "history", "india", "video", no channel-unrelated trending terms, no duplicates.`);
  }

  const chName = (state.savedChannels || []).find(c => c.id === state.selectedChannel)?.title || state.channel?.title || state.oauth?.channelTitle || 'this channel';
  const systemPrompt = `You are an expert YouTube SEO and Policy-Compliant Description Writer for the YouTube channel "${chName}".
CHANNEL SEPARATION: write only as "${chName}". Never mention, name or link any other YouTube channel, website or social page except the ones in the channel links block below.
ONLY generate the weak fields requested below. Return STRICT JSON only: {${jsonKeys.join(', ')}}

${sections.join('\n\n')}
${SEO_COMPLETE_RULES}
FACT LOCK: use only facts present in the title, description or transcript. Do not add dates, numbers or claims of your own.`;

  const userPrompt = `Channel: ${chName}
${needTitle ? `Channel's best-performing titles (style reference):\n${topChannelTitles(v.id) || '-'}\n` : ''}
Video title: ${v.title}
Current edited title: ${curTitle} (score ${curAud.titleScore}/100${needTitle ? (curAud.titleScore >= 80 && trAll ? ' — check against the transcript' : ' — WEAK') : ' — STRONG, skip'})
Duration: ${v.duration || '-'}
${needDesc ? `Current description:\n${String(curDesc || '').slice(0, 3500)}\n${oldChapters.length >= 3 ? `\nExisting chapters:\n${oldChapters.join('\n')}\n` : ''}\nRelated Channel Videos (select 3-4 most relevant for "🎥 Watch More Videos:"):\n${relatedVideosContext}\n` : `Description summary: ${String(curDesc || '').slice(0, 400)} (STRONG — skip)`}
${needTags ? `Current tags: ${curTags.join(', ') || '-'}` : ''}
${peers.length ? `Top niche videos on this topic:\n${peers.map(p => `- "${p.title}" (${p.channel || 'channel'}, ${p.views || 0} views)${p.tags?.length ? ` tags: ${p.tags.slice(0, 8).join(', ')}` : ''}`).join('\n')}` : ''}
${tr ? `Video transcript (what is really said in the video; read all of it):\n${typeof uapFitTranscript === 'function' ? uapFitTranscript(tr, trMax || (needDesc ? 9000 : 6000)) : tr.slice(0, trMax || (needDesc ? 9000 : 6000))}` : ''}`.trim();

  return { curAud, needTitle, needDesc, needTags, allGood: false, systemPrompt, userPrompt, chaptersOk, durSec };
}

// One place that cleans an AI SEO reply, so every SEO button gives the same result.
function normalizeSeoAiReply(parsed, { needTitle = true, needDesc = true, needTags = true, origDesc = '', chaptersOk = true, durSec = 0 } = {}) {
  const p = parsed && typeof parsed === 'object' ? parsed : {};
  const out = {};
  out.cut = [];
  // same completeness rule everywhere: a cut-off title or description is dropped, never shown as ready
  if (needTitle && (p.title || (Array.isArray(p.titles) && p.titles.length))) { // v241: 3 variants, the AI's pick goes in the title box
    const set = seoTitleSetFrom(p);
    if (set) { out.titleSet = set; out.title = seoTitleSetBest(set); } else out.cut.push('Title');
  }
  const descMain = needDesc && p.description ? seoMainText(String(p.description)).split('\n').map(x => x.trim()).filter(x => x && !/^\d{1,2}:\d{2}/.test(x) && !/^#/.test(x)) : [];
  if (descMain.length && (!seoLineFinished(descMain[descMain.length - 1]) || descMain.some(l => l.length >= 40 && SEO_DANGLING_RE.test(l)))) out.cut.push('Description');
  if (needDesc && p.description && !out.cut.includes('Description')) {
    let d = mergeChannelKitIntoDescription(cleanSeoChapters(String(p.description), { dur: durSec, allow: chaptersOk }), origDesc);
    let tagsLine = (d.trim().split('\n').pop() || '').trim();
    let hs = /^(#[^\s#]+\s*)+$/.test(tagsLine) ? tagsLine.split(/\s+/) : [];
    if (!hs.length && Array.isArray(p.hashtags)) {
      hs = p.hashtags.map(h => `#${String(h).replace(/^#+/, '').replace(/\s+/g, '')}`).filter(h => h.length > 2).slice(0, 3);
      if (hs.length) d = `${d}\n\n${hs.join(' ')}`;
    }
    out.description = d;
    out.hashtags = [...new Set(hs)].slice(0, 3);
    if (p.comment) out.comment = String(p.comment).replace(/\*{2,}/g, '').trim().slice(0, 300);
  }
  if (needTags && Array.isArray(p.tags) && p.tags.length) {
    out.tags = trimTagsForYouTube(p.tags.map(t => String(t).replace(/^#/, '').trim()).filter(Boolean), 450, 15);
  }
  return out;
}

// When every AI fails: a real rule-based fix (keyword first, short hook title, missing description parts, better tags).
// Each part is used only if it scores better than what is there now.
const SEO_LOCAL_STOP = new Set(['the', 'and', 'for', 'with', 'this', 'that', 'from', 'ne', 'ka', 'ki', 'ke', 'ko', 'hai', 'hain', 'aur', 'mein', 'kyo', 'kyon', 'kya', 'bola', 'video', 'full', 'part', 'new', 'live']);
function seoLocalKeywords(title = '', desc = '', tags = []) {
  const hs = (String(desc).match(/#[\wऀ-ॿ]+/g) || []).map(h => h.slice(1).toLowerCase());
  const romanT = (String(title).match(/[A-Za-z]{4,}/g) || []).map(w => w.toLowerCase());
  const out = [];
  [...hs, ...romanT, ...tags.flatMap(t => String(t).toLowerCase().split(/\s+/))].forEach(w => {
    if (w.length >= 4 && w.length <= 18 && !SEO_LOCAL_STOP.has(w) && !out.includes(w)) out.push(w);
  });
  return out.slice(0, 12);
}
function seoLocalName(title = '') { // a person's name written in Roman letters, e.g. "Bhante Sumit Ratan"
  const m = String(title).match(/\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,3})\b/g) || [];
  const stop = /^(Ne|Kyo|Kyon|Bola|Jhuth|Kya|Hai|Ka|Ki|Ke|Baudh|Bauddh|Ji|Vs)$/;
  for (const c of m) { const w = c.split(/\s+/); while (w.length && stop.test(w[w.length - 1])) w.pop(); if (w.length >= 2) return w.join(' '); }
  return '';
}
function seoLocalTitle(t = '', d = '') {
  const segs = String(t).split(/\s*[|।]\s*/).map(x => x.trim()).filter(Boolean);
  if (!segs.length) return '';
  let main = segs[0].replace(/[?!.]+$/, '').trim();
  if (/^(क्या|क्यों|कैसे|कौन|किसने)/.test(main) || /\b(kya|kyo|kyon|kaise)\b/i.test(main)) main += '?';
  const name = seoLocalName(segs.slice(1).join(' ')) || seoLocalName(segs[0]);
  let cand = name && !main.includes(name) ? `${main} | ${name}` : main;
  if (cand.length > 70) { const w = cand.split(/\s+/); while (w.length > 3 && w.join(' ').length > 70) w.pop(); cand = w.join(' '); }
  return cand.trim();
}
function seoLocalTopics(t = '', d = '') { // topic words (sanskrit, pali…) without names, brand or filler
  const name = seoLocalName(t), nameW = new Set(name.toLowerCase().split(/\s+/)), nm = name.toLowerCase().replace(/\s+/g, '');
  const generic = /^(facts?|history|story|stories|news|shorts|video|viral|trending|hindi)$|samiksha|kbt|channel|story$/;
  const ok = (k) => !nameW.has(k) && !generic.test(k) && !(nm && k.includes(nm));
  const fromHash = seoLocalKeywords('', d, []).filter(ok);
  return fromHash.length >= 2 ? fromHash : seoLocalKeywords(t, d, []).filter(ok);
}
function seoLocalTags(t = '', d = '', oldTags = [], trKw = []) {
  const name = seoLocalName(t);
  const topics = seoLocalTopics(t, d);
  const romanPhrase = (String(t).split(/\s*[|।]\s*/)[0].match(/[A-Za-z]+(?:\s+[A-Za-z]+)+/) || [''])[0].toLowerCase();
  const main = String(t).split(/\s*[|।]\s*/)[0].replace(/[?!.]+$/, '').trim();
  const cand = [];
  const add = (x) => { x = String(x || '').replace(/\s+/g, ' ').trim(); if (x.length >= 3 && x.length <= 40 && !cand.some(c => c.toLowerCase() === x.toLowerCase())) cand.push(x); };
  if (name) add(name);
  if (romanPhrase) { add(romanPhrase); if (topics[0] && !romanPhrase.includes(topics[0])) add(`${topics[0]} ${romanPhrase}`); }
  if (main.length <= 40) add(main);
  if (name) topics.slice(0, 2).forEach(k => add(`${name} ${k}`));
  topics.slice(0, 5).forEach(k => add(`${k} history`));
  for (let i = 0; i + 1 < Math.min(topics.length, 5); i++) add(`${topics[i]} ${topics[i + 1]}`);
  oldTags.forEach(add);
  const ranked = rankSeoTags(cand, t, d).filter(x => x.score >= 50).map(x => x.tag);
  const base = ranked.length >= 5 ? ranked : cand;
  // words the video itself says most (transcript), so tags match the content and not only the title
  const fromTr = [];
  for (let i = 0; i < trKw.length; i++) { fromTr.push(trKw[i]); if (trKw[i + 1]) fromTr.push(`${trKw[i]} ${trKw[i + 1]}`); }
  const extra = fromTr.filter(x => !base.some(b => b.toLowerCase() === x.toLowerCase()));
  const all = trKw.length ? [...base.slice(0, 9), ...extra, ...base.slice(9)] : base;
  const roman = all.filter(x => !/[\u0900-\u097F]/.test(x)); // v241: search tags in English letters
  return trimTagsForYouTube(roman.length >= 5 ? roman : all, 450, 15);
}
function seoLocalDescription(v, t = '', d = '', missing = [], origTitle = '') {
  const tail = /(\n\s*#[^\s#]+(\s+#[^\s#]+)*\s*)+$/;
  const hashLine = (String(d).trim().match(tail) || [''])[0].trim();
  let body = String(d || '').replace(/\r\n/g, '\n').replace(tail, '').trim();
  const main = String(t).split(/\s*[|।]\s*/)[0].replace(/[?!.]+$/, '').trim();
  const name = seoLocalName(t);
  const kws = seoLocalTopics(t, d).slice(0, 5);
  // the old description often just repeats the title: drop that line, the hook says it better
  const first = body.split('\n')[0].trim();
  let needHook = missing.includes('Hook');
  if (first && first.replace(/\s+/g, ' ') === String(origTitle || t).replace(/\s+/g, ' ').trim()) { body = body.split('\n').slice(1).join('\n').trim(); needHook = true; }
  const parts = [];
  if (needHook) {
    parts.push(`${main}${/[?]$/.test(main) || /^(क्या|क्यों|कैसे)/.test(main) ? '?' : ''} इस वीडियो में ${name ? name + ' के दावे' : 'इस सवाल'} पर पूरी चर्चा है।\n${kws.length ? kws.slice(0, 4).join(', ') + ' — ' : ''}पूरा वीडियो देखें और अपनी राय कमेंट में लिखें।`.replace(/\?\?/g, '?'));
  }
  if (missing.includes('Detail')) {
    const tr = typeof realTranscript === 'function' ? String(realTranscript(v) || '') : '';
    const sents = tr.replace(/\[?\d{1,2}:\d{2}(:\d{2})?\]?/g, ' ').split(/(?<=[।?!.])\s+/).map(x => x.trim()).filter(x => x.length >= 25 && !/^(नमस्ते|नमस्कार|दोस्तों|hello|hi |welcome)/i.test(x)).slice(0, 4);
    if (sents.length) parts.push(`इस वीडियो में:\n${sents.map(x => '• ' + x.slice(0, 140)).join('\n')}`);
    else if (kws.length) parts.push(`इस वीडियो के मुख्य विषय: ${kws.join(', ')}।`);
  }
  let out = [parts.join('\n\n'), body].filter(Boolean).join('\n\n').trim();
  if (typeof mergeChannelKitIntoDescription === 'function') out = mergeChannelKitIntoDescription(out, d) || out; // links + disclaimer, once
  const hsAll = hashLine ? hashLine.split(/\s+/) : [];
  let tags3 = [...hsAll.filter(h => kws.includes(h.slice(1).toLowerCase())), ...hsAll].filter((h, i, a) => a.indexOf(h) === i).slice(0, 3);
  if (tags3.length < 3) kws.forEach(k => { const h = '#' + k.replace(/\s+/g, ''); if (tags3.length < 3 && !tags3.some(x => x.toLowerCase() === h)) tags3.push(h); });
  if (tags3.length && !/(^|\n)(#[^\s#]+\s*)+$/.test(out.trim())) out = `${out.trim()}\n\n${tags3.join(' ')}`;
  return out.trim();
}
function localSeoFallback(v, curT = '', curD = '', curTags = [], { needTitle = true, needDesc = true, needTags = true } = {}) {
  const kd = v?.type === 'Short' ? 'short' : 'long';
  const before = auditSeoMetadata(curT, curD, curTags, kd);
  const out = {};
  if (needTitle || before.titleIssues.length) {
    const nt = seoLocalTitle(curT, curD);
    if (nt && nt !== curT.trim() && auditSeoMetadata(nt, curD, curTags, kd).titleScore > before.titleScore) out.title = nt;
  }
  if (needDesc) {
    const nd = seoLocalDescription(v, out.title || curT, curD, before.descMissing, curT);
    if (nd && nd !== curD.trim() && auditSeoMetadata(out.title || curT, nd, curTags, kd).descScore > before.descScore) out.description = nd;
  }
  if (needTags) {
    const trW = seoTranscriptKeywords(realTranscript(v), 8);
    const ng = seoLocalTags(out.title || curT, out.description || curD, curTags, trW);
    if (ng.length && auditSeoMetadata(curT, curD, ng, kd).tagsScore > before.tagsScore) out.tags = ng;
  }
  return out;
}

function rankSeoTags(tags = [], title = '', desc = '') {
  const stop = new Set(['the', 'and', 'for', 'with', 'this', 'that', 'from', 'in', 'of', 'to', 'ka', 'ki', 'ke', 'hai', 'aur', 'mein']);
  const topicWords = new Set(
    `${title} ${String(desc || '').slice(0, 320)}`
      .toLowerCase()
      .replace(/[^\w\u0900-\u097f\s]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length >= 3 && !stop.has(w))
  );
  const seen = new Set();
  const scored = tags.map((rawTag, origIdx) => {
    const tag = String(rawTag || '').trim();
    const tLow = tag.toLowerCase();
    const isDup = seen.has(tLow);
    seen.add(tLow);
    const words = tLow.split(/\s+/).filter(Boolean);
    let score = 10;
    // Long-tail 2-4 words search phrase scores best; 1 generic word stays low/weak
    if (words.length >= 2 && words.length <= 4) score += 28;
    else if (words.length >= 5) score += 18;
    else score += 6;
    // Direct keyword overlap with video Title / Desc
    let hits = 0;
    words.forEach(w => { if (topicWords.has(w)) hits++; });
    if (hits >= 2) score += 40;
    else if (hits === 1) score += 22;
    // Clean specificity length (9-28 chars)
    if (tag.length >= 9 && tag.length <= 28) score += 18;
    else if (tag.length >= 5) score += 8;
    if (isDup || tag.length < 3) score -= 22;
    score = Math.max(12, Math.min(96, score));
    const tier = score >= 75 ? 'High' : score >= 50 ? 'Good' : 'Weak';
    return { tag, score, tier, origIdx };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored.map((item, idx) => ({ ...item, rank: idx + 1 }));
}

function renderRankedTagPill(rt, editable = false) {
  const cls = rt.score >= 75
    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
    : rt.score >= 50
      ? 'bg-amber-50 border-amber-200 text-amber-900'
      : 'bg-red-50 border-red-200 text-crimson';
  return `
    <span class="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-lg border ${cls}">
      <strong class="text-[9px]">#${rt.rank}</strong>
      <span class="font-medium">${escapeHtml(rt.tag)}</span>
      <span class="text-[9px] font-extrabold px-1 rounded bg-white/80">${rt.score}</span>
      ${editable ? `<button type="button" data-drop-seo-tag="${escapeHtml(rt.tag)}" class="drop-seo-tag-btn text-[10px] opacity-65 hover:opacity-100 font-bold ml-0.5">✕</button>` : ''}
    </span>
  `;
}

function estimateRealisticVideoRevenue(video, nicheKey = 'indology_edu', currency = 'INR') {
  const preset = REVENUE_RPM_PRESETS[nicheKey] || REVENUE_RPM_PRESETS.indology_edu;
  const isInr = currency !== 'USD';
  const durSec = parseIsoDuration(video?.duration || '').seconds;
  const isShort = video?.type === 'Short' || (durSec > 0 && durSec <= 180);
  const isLong = !isShort && durSec >= 480; // >= 8 min enables Mid-Roll ads
  const bucketKey = isShort ? (isInr ? 'shortInr' : 'shortUsd') : isLong ? (isInr ? 'longInr' : 'longUsd') : (isInr ? 'midInr' : 'midUsd');
  const [baseLow, baseHigh] = preset[bucketKey];
  const ret = Number(video?.avgRetention || 42);
  const views = Math.max(0, Number(video?.views || 0));
  const likes = Math.max(0, Number(video?.likes || 0));
  const retMult = ret >= 52 ? 1.15 : ret >= 38 ? 1.0 : 0.80;
  const engMult = views > 100 && (likes / views) >= 0.04 ? 1.08 : 0.96;
  const perfMult = retMult * engMult;
  const rpmLow = baseLow * perfMult;
  const rpmHigh = baseHigh * perfMult;
  const minRev = (views / 1000) * rpmLow;
  const maxRev = (views / 1000) * rpmHigh;
  const bucketLabel = isShort ? 'Short' : isLong ? 'Video 8m+' : 'Video <8m';
  return { minRev, maxRev, midRev: (minRev + maxRev) / 2, rpmLow, rpmHigh, isShort, bucketLabel, perfMult };
}

// Kept for old callers: the same single score as auditSeoMetadata (one SEO score everywhere)
function computeVidIqSeoScore(v) {
  if (!v) return { total: 0, checks: [], keyword: '' };
  // v232: what is live on YouTube now (a draft not pushed yet is scored only in the SEO tab's After column)
  const a = auditSeoMetadata(v.title || '', v.description || '', v.tags || [], v.type === 'Short' ? 'short' : 'long');
  return { total: a.overall, titleScore: a.titleScore, descScore: a.descScore, tagsScore: a.tagsScore, checks: a.checks, keyword: a.keyword, passed: a.checksPassed, of: a.checksTotal };
}

function getSelectedVideo() {
  if (!state.videos || state.videos.length === 0) return null;
  return state.videos.find(v => v.id === state.selectedVideoId) || state.videos[0];
}

